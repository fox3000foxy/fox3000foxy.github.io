---
title: "Ho provato a resuscitare i filtri vocali di Discord"
description: "Un vecchio catalogo recuperato alla bell'e meglio, 512 MB di modelli ONNX, un modulo nativo da dissezionare, ore di test audio e alla fine Flamingo, un plugin Vencord che fa rivivere i filtri vocali scomparsi di Discord."
date: 2026-12-09
tags: ["discord", "flamingo", "reverse-engineering", "cpp", "onnx", "vencord", "audio"]
author_pubkey: "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEoFS9I15CAZojXYc6NMqggEYGct9o9b3JnWdXWOtlzgs2lclmqw8adtWgXUeeBMRHvm5LoajQ+OcImaAyA8jwYA=="
author_sig: "WjTbIb+2qjfyCTPgNSlJ5K7/ErXSEFqPZ9TmYEY8Iykag35+eVJGbdGfh9pAxeRQ2QnkTS4NxjoT33bdmg662g=="
---

Qualche giorno fa sono ripartito da un'idea che avevo in testa da un po' di tempo: **ritrovare i vecchi filtri vocali di Discord**. Non semplicemente ricreare un'interfaccia che somigliasse a quella di allora. Volevo capire come funzionavano e, se possibile, farli girare di nuovo.

![Interfaccia storica dei filtri vocali di Discord, immagine di riferimento tratta dalla documentazione di Discord](assets/flamingo/discord-historical-interface.png)

*Interfaccia storica di Discord, conservata come riferimento visivo. Non è uno screenshot dell'attuale plugin Flamingo. Fonte: [Discord Support](https://support.discord.com/hc/en-us/articles/30152512891543-How-to-Use-Voice-Filters-on-Discord).*

Per contestualizzare, Discord aveva sperimentato dei filtri che trasformavano la voce in tempo reale. Alcuni erano effetti audio classici, altri usavano modelli neurali. L'esperienza era poi sparita, ma mi ricordavo le voci, le anteprime e soprattutto i file che avevano cominciato a circolare all'epoca.

![Filtri vocali Flamingo: Vencord invia blocchi del microfono al motore nativo per effetti DSP o al backend MeanVC2 separato.](assets/editorial/flamingo-architecture.svg)

*Il percorso MeanVC2 non ripristina la pipeline neurale storica di Discord.*


Pensavo che la parte più difficile fosse ritrovare i modelli. In realtà era solo l'inizio.

## Il catalogo che abbiamo rischiato di perdere

All'inizio cercavamo dei file ONNX di cui conoscevamo l'esistenza, ma senza avere gli URL giusti né un inventario utilizzabile. Poi abbiamo ritrovato un vecchio messaggio contenente le informazioni di un catalogo di marzo 2025. È stato davvero l'elemento che ha sbloccato la ricerca.

C'erano le associazioni tra le voci e i modelli, con riferimenti ai file distribuiti da Discord. E sorpresa: **alcuni URL funzionavano ancora**.

Abbiamo recuperato quattro modelli:

| Modello | Dimensione approssimativa | Utilità |
| --- | ---: | --- |
| `asr_large` | 383 MB | Estrarre caratteristiche dal parlato |
| `pitch_small_3` | 11,6 MB | Stimare l'altezza della voce |
| `energy_small_1` | 5,3 MB | Estrarre informazioni sull'energia |
| `vocoder_large_2` | 112,4 MB | Ricostruire il segnale audio |

Poco più di **512 MB** in totale. Avevamo recuperato una buona parte dei pezzi del puzzle, ma non il modo di assemblarli correttamente.

Ho anche voluto conservare i riferimenti e le loro impronte SHA-256. Alcuni file hanno potuto essere verificati tramite Wayback Machine, ma non tutti. L'obiettivo era documentare ciò che avevamo ritrovato, non dichiarare che l'archiviazione fosse completa.

## Ritrovare il motore originale

I modelli da soli non bastavano. Occorreva sapere in quale ordine richiamarli, come preparare l'audio, come gestire gli stati tra un blocco e l'altro e come Discord selezionava un filtro.

Risalendo ai vecchi manifest di `discord-datamining`, abbiamo ritrovato la distribuzione del modulo `discord_voice_filters` per un client Windows di Discord. Dentro: un file nativo `.node`, ONNX Runtime, DirectML e del JavaScript per fare il collegamento con il client.

È lì che Ghidra è entrato nella storia. Abbiamo cominciato a disassemblare e decompilare il modulo per capire le funzioni, le costanti e i percorsi di elaborazione. Ovviamente non è il codice sorgente originale: lo pseudo-C generato da un decompilatore resta un'interpretazione del binario. Ma fornisce punti di partenza molto concreti.

Abbiamo in particolare ritrovato i vettori delle voci, dei costruttori di effetti DSP, riferimenti a filtri di sviluppo e gli stati ricorrenti del vocoder. Alcuni nomi nascosti nel binario non figuravano nemmeno nel catalogo noto. Non significa che siano stati distribuiti pubblicamente, solo che esistevano in quella versione del modulo.

## Il momento in cui abbiamo finalmente sentito qualcosa

Abbiamo allestito un primo motore di test con ONNX Runtime, poi usato delle registrazioni di riferimento per produrre dei WAV. **Skye** è stato uno dei primi risultati udibili.

Solo che un file WAV generato non è una ricostruzione riuscita. Può avere la durata giusta e una voce riconoscibile pur essendo molto diverso dal filtro originale. Abbiamo quindi cominciato a confrontare le registrazioni, gli spettri, le forme d'onda e soprattutto ad ascoltare i risultati.

Ci sono stati momenti piuttosto assurdi. Una versione di **Villain** produceva del suono, ma il risultato non corrispondeva a quello che cercavamo. **Ghost** era molto più complesso di una semplice riverberazione. **Space Bunny** sembrava vicino su alcune misure, senza che questo bastasse a dimostrare un'equivalenza percettiva. E alcuni confronti erano falsati perché le registrazioni non erano nemmeno allineate nel tempo.

Mi ha ricordato una cosa: in campo audio, **un benchmark non sostituisce un ascolto**. Una correlazione o uno spettro medio possono incoraggiare, ma se il risultato suona falso, suona falso.

## Otto effetti DSP e sette voci neurali

Alla fine abbiamo strutturato il lavoro attorno ai **15 filtri**: otto effetti DSP e sette voci neurali. Per i DSP, l'obiettivo era ricostruire l'elaborazione in C++, con test riproducibili. Per le voci, occorreva anche gestire il costo dei modelli, il caricamento, la latenza e la continuità dell'audio.

Ci siamo fatti molte domande sul determinismo. Per confrontare una funzione ricostruita con una riferimento, ottenere esattamente le stesse uscite può essere molto utile. Ma congelare artificialmente certi comportamenti nel motore finale poteva anche peggiorare il risultato. Abbiamo quindi separato le esigenze dei test da quelle dell'ascolto reale.

Stesso discorso per le prestazioni. Un **RTF inferiore a 1** significa che elaboriamo un secondo di audio in meno di un secondo di calcolo, ma non garantisce una buona esperienza in diretta. Glitch, avvio, buffer e transizioni tra blocchi contano quanto tutto il resto. Abbiamo sperimentato con i thread, il precaricamento dei modelli e diversi backend.

## E se ne facevamo un vero plugin Discord?

A un certo punto, avere dei WAV dimostrativi non bastava più. Volevo selezionare un filtro da Discord, sentirne l'anteprima e usarlo davvero al microfono.

Siamo quindi passati a un'integrazione **Vencord**. Ha comportato lavorare sulla cattura PCM, sull'iniezione nel percorso audio, sulle interazioni con WebRTC, sull'interfaccia del menu micro e su un server nativo incaricato di elaborare i campioni.

La prima grande sfida è stata far funzionare gli effetti DSP. Per le voci neurali, alla fine abbiamo scelto un backend **MeanVC2** separato invece di dipendere dalla pipeline neurale originale di Discord. È una distinzione importante: il progetto ripristina l'esperienza dei filtri, ma l'attuale motore neurale non è una riproduzione esatta del motore storico.

Abbiamo anche automatizzato l'installazione: download del runtime adatto alla piattaforma, verifica degli SHA-256, installazione delle risorse necessarie e riutilizzo dei file già presenti. L'idea era evitare di chiedere alla gente di assemblare manualmente tutti i modelli e i binari prima del primo tentativo.

## Il bug dell'ultimo minuto, ovviamente

Poco prima della pubblicazione, le voci neurali funzionavano su Windows, ma alcuni effetti DSP facevano terminare il server nativo con un **codice 3**. Il problema non era in Space Bunny in sé.

Il server provava a caricare **Skye all'avvio**, anche quando si voleva soltanto un effetto DSP. Solo che i vecchi modelli neurali di Discord non venivano più scaricati dall'installatore, dato che le voci usavano ormai MeanVC2. Risultato: il server si fermava prima ancora di poter elaborare il minimo effetto.

La correzione si è rivelata alla fine piuttosto semplice: non inizializzare più il motore neurale storico in quel server e caricare il DSP richiesto nel momento in cui viene usato. È il tipo di bug che sembra ovvio una volta trovato, ma che può far perdere un sacco di tempo quando si guarda prima di tutto dal lato del filtro che fallisce.

## Sabato 5 dicembre: far parlare il modulo originale

Sabato abbiamo passato una buona parte del tempo a cercare di rispondere a una domanda piuttosto basilare: **come ottenere un'uscita audio dal vero modulo Discord senza avere Discord attorno?** Sulla carta, bastava caricare il `.node` e chiamare le funzioni esposte. In pratica, il modulo si aspettava un intero ambiente Electron e dipendenze native specifiche.

Abbiamo provato diversi percorsi sotto Wine, esplorato le chiamate N-API, cercato come inizializzare il catalogo e capito perché alcune esecuzioni terminavano con un codice `-3`. È stato necessario passare per modifiche di firma e una modalità CPU per ottenere un ambiente utilizzabile. L'obiettivo non era distribuire quel binario modificato, ma costruire un **oracolo**, cioè un riferimento con cui confrontare il nostro futuro motore.

Il primo segnale PCM non silenzioso dopo la selezione di Skye è stato una vera pietra miliare. Solo che l'uscita non era ancora affidabile. Alcuni test superavano i 10 ms di calcolo per una finestra audio di 10 ms. In altre parole, accumulavamo ritardo. E quando l'elaborazione avviene in modo asincrono, misurare soltanto il tempo della chiamata lato JavaScript non racconta molto.

Abbiamo finito per registrare gli otto effetti DSP originali su uno stesso file di riferimento, **Record 17**, alimentando il modulo a blocchi di 480 campioni a 48 kHz. È l'equivalente di 10 ms di audio per blocco. Per rendere affidabile la cattura, l'harness lasciava volutamente 25 ms tra i blocchi. Le uscite erano ascoltabili, ma questo non dimostrava affatto che potessimo farle girare in tempo reale.

Questa sfumatura è tornata lungo tutto il progetto: un file audio corretto non significa avere un motore pronto per una chiamata Discord.

## Le prime ricostruzioni: tanti WAV, non pochi vicoli ciechi

All'inizio cercavamo soprattutto di ricostruire un effetto riconoscibile a orecchio. **Robot**, che chiamavamo anche DR01D, è passato per diverse versioni prima di ottenere un risultato convincente. La quinta versione è stata accettata all'ascolto. Eppure sapevamo che il generatore pseudo-casuale e certi risonatori non erano ancora quelli del modulo nativo.

**Deep Fried** è seguito. Lì era quasi il contrario: il risultato sembrava funzionare rapidamente, ma il livello di uscita era molto alto. Sul WAV di riferimento misuravamo un RMS attorno a 0,627 e un picco vicino a 0,99. Non l'ideale se si vuole conservare un margine comodo prima della saturazione. Lo abbiamo tenuto come prototipo funzionante, annotando che sarebbe stata necessaria una passata di qualità.

**Cave** è cominciato come una riverberazione indipendente in C++, con una struttura di tipo Schroeder, linee di ritardo e diffusori allpass. Dava l'impressione attesa di una voce in una grotta, ma i coefficienti e la topologia esatta del motore Discord non erano dimostrati. Bisogna davvero separare queste due affermazioni: «suona come Cave» e «abbiamo portato Cave».

**Megaphone** è stato più diretto. Abbiamo potuto confrontare una versione con limitatore e ottenere una validazione all'ascolto. A questo punto, quattro DSP erano considerati funzionanti nei nostri prototipi: Robot, Deep Fried, Cave e Megaphone.

Poi c'è stato Ghost.

## Ghost, ovvero come perdere tempo con una buona cattiva idea

All'inizio pensavo che si potesse avvicinare Ghost con ritardi modulati, un po' di diffusione e una riverberazione. Prima versione: il risultato non c'entrava nulla con la riferimento. Abbiamo allora tentato una seconda versione più spettrale, con FFT, memoria di magnitudini e fasi casuali. Ancora niente.

Siamo quindi tornati in Ghidra. Il vero percorso di elaborazione usava banche di memoria spettrale, stati interni e una logica nettamente più complicata della riverberazione immaginata all'inizio. In parallelo, ci siamo chiesti se la nostra cattura detta «nativa» applicasse davvero il filtro giusto alla sessione giusta. Il primo audit dell'harness faceva pensare di no. Un test isolato baseline contro Ghost ha poi mostrato che la selezione modificava davvero l'uscita. Occorreva correggere la nostra interpretazione, non cancellare l'esperimento.

È un esempio abbastanza rappresentativo di quelle giornate. Si avanzava, si formulava un'ipotesi, un test sembrava confermarla, poi un test meglio controllato obbligava a rivedere la conclusione. Ho finito per chiedere di rimandare Ghost e di terminare gli altri filtri prima di tornarci sopra.

## Space Bunny e Tunetron: quando due spettri raccontano due storie

**Space Bunny** e **Tunetron** hanno posto un altro problema: come capire se il nostro risultato è davvero vicino all'originale quando le anteprime ufficiali non usano né la stessa voce né la stessa frase dei nostri test? Confrontare direttamente i loro spettri medi sarebbe stato allettante, ma avrebbe dato una conclusione fragile.

Abbiamo quindi registrato delle uscite native su **lo stesso Record 17**, con una baseline e sessioni separate. La differenza era notevole. Per Tunetron, nella banda da 500 a 1 000 Hz, il risultato C++ conteneva circa il 9,89 % dell'energia contro il 40,05 % della cattura nativa. Per Space Bunny, la correlazione degli inviluppi RMS raggiungeva 0,9647 su questo confronto, il che era molto più incoraggiante. Ma anche questo buon valore non bastava per dire che le voci suonassero identiche.

Abbiamo anche provato a ritrovare comportamenti interni, come le variazioni di altezza e i trattamenti di riverberazione. Le prime implementazioni contenevano ipotesi che non potevamo attribuire con certezza a Discord. Sono state conservate come tentativi, non trasformate artificialmente in versioni definitive.

## Cambiare metodo: dal «suona simile» al bit esatto

Uno dei cambiamenti più grandi è stato lavorare su funzioni native isolate invece di confrontare due grandi motori audio end-to-end. Abbiamo costruito harness deterministici, fissato i seed e l'orologio, catturato gli stati interni e confrontato array di `float32` **bit per bit**.

Può sembrare eccessivo per dei filtri vocali, ma era molto pratico per trovare un errore preciso. Quando una FFT produce 12 288 valori identici su 12 288, si sa che non serve cercare il problema in quella FFT. Quando la divergenza comincia dopo una moltiplicazione o una correzione di inviluppo, si sa dove guardare.

Il journal documenta così diverse certificazioni su corpora controllati: Tunetron, Deep Fried, Cave, poi alcuni pezzi di Ghost e Villain. Per Ghost, avevamo inizialmente ottenuto **110 927 valori identici su 113 664** in una fase di modulazione. Le differenze restanti erano degli **zeri con segno IEEE 754**. Conservando l'ordine esatto delle operazioni, siamo passati a 113 664 su 113 664.

È tecnicamente affascinante, ma pone una domanda: dobbiamo assolutamente conservare una moltiplicazione per zero se non cambia il suono? Per il motore di riferimento, sì, perché è utile per i test. Per una versione ottimizzata, non necessariamente, purché si verifichi che comportamento e qualità non regrediscano. Abbiamo quindi distinto **riferimento bit-esatto** e **motore ottimizzato**.

Le validazioni esatte erano sempre legate a condizioni precise: 48 kHz, blocchi di 480 campioni, seed e orologio fissati, talvolta tabelle di inizializzazione catturate. Non è una prova che tutti i sample rate e tutte le configurazioni siano identici a Discord.

## Villain: un rilevatore di altezza nascosto dietro il rendering

Villain è un buon esempio del lavoro reso possibile dal metodo precedente. Le prime versioni erano lontanissime dalla riferimento. Invece di continuare a ritoccare equalizzazioni, abbiamo isolato il rilevatore di altezza, i suoi filtri IIR, la ricerca dei picchi, il controller e il pitch shifter.

Abbiamo scoperto che l'ordine delle operazioni contava fino nei dettagli del calcolo in virgola mobile. Un'espressione matematicamente equivalente poteva dare bit diversi perché il compilatore o il decompilatore aveva raggruppato le moltiplicazioni in modo diverso. Dopo aver corretto questi punti, i confronti delle fasi FFT, magnitudine, inviluppo e controller hanno cominciato a corrispondere.

Il journal finisce per riportare **30 720 campioni identici su 30 720**, poi **245 760 su 245 760** per un corpus lungo con controller autonomo. È una prova solida su questi test, senza pretendere di aver certificato tutte le possibili entrate.

## Le voci neurali: quattro modelli, tanti stati e una vera questione di latenza

Per le voci neurali, la pipeline originale era di altra natura. I modelli non lavorano tutti sulle stesse finestre né sulle stesse frequenze. Occorreva estrarre caratteristiche, stimare altezza ed energia, costruire le entrate del vocoder e mantenerne gli stati da una chiamata all'altra.

Il journal annota in particolare **54 stati ricorrenti** per il vocoder e finestre di caratteristiche da sincronizzare. Un errore di sfasamento tra i blocchi poteva dare un file audio udibile pur danneggiando le transizioni o alterando il timbro.

Le sette voci sono state esplorate con i loro embedding. I primi risultati avevano un valore di ricerca, ma nessuna validazione generale di fedeltà. Per le versioni destinate all'uso, abbiamo poi sperimentato un altro backend, basato su **MeanVC2**. È quello che alla fine è stato scelto per le voci neurali del plugin pubblicato.

Sul fronte prestazioni, abbiamo testato configurazioni diverse: ONNX precaricato, numero di thread, WebAssembly, WebGPU e server nativo. Alcuni tentativi avevano una velocità inferiore al tempo reale, altri no. Nei nostri esperimenti, WebGPU è potuto scendere attorno a 0,6 RTF su una configurazione Windows, mentre WASM superava talvolta 2 RTF. Questi numeri dipendono dalle macchine, dai modelli e dal protocollo di misura; non sono benchmark universali.

![Confronto sperimentale di spettrogrammi realizzato durante le ricerche audio](assets/flamingo/spectrogram-experiment.png)

*Confronto spettrale tratto dagli esperimenti di ricerca. Illustra il metodo di analisi, non una prova di fedeltà di tutti i filtri.*

La cosa più frustrante è che un buon RTF medio non impedisce i tagli all'inizio di una registrazione. Abbiamo avuto file che non perdevano campioni ma le cui prime sequenze scattavano, e versioni rapide il cui risultato era più monotono dell'anteprima precedente. Ci ha spinto a guardare i buffer, i crossfade, gli stati persistenti e il precaricamento, invece di limitarci a cercare di far girare i modelli più velocemente.

## Domenica 6 e lunedì 7: trasformare un laboratorio in un plugin Vencord

Da lì in poi, abbiamo davvero cominciato a costruire l'interfaccia e l'integrazione. Il repository Git racconta una successione piuttosto fitta di cambiamenti: menu contestuale del microfono, griglia di filtri, schede delle voci, ritratti, sfumature, icone, preascolto, indicatori di selezione e aggiornamento delle impostazioni Discord.

Volevo ritrovare lo spirito dell'interfaccia storica, non limitarmi a mostrare quindici pulsanti. Abbiamo quindi rifinito la griglia, i colori associati alle voci, la disposizione dei ritratti che sporgono leggermente dalle schede e gli stati di selezione. I dettagli contavano: la stella sul microfono doveva apparire solo quando un filtro era selezionato, il menu di destra doveva aggiornarsi immediatamente e le impostazioni di calcolo non c'entravano nulla nel menu contestuale del microfono.

Il grosso problema restava il suono. Vencord può modificare l'interfaccia, ma **iniettare PCM trasformato in una chiamata Discord** è molto più complicato. Abbiamo esplorato le connessioni vocali, le callback di registrazione grezza, i punti di ingresso WebRTC e i meccanismi di filtraggio media. Alcuni tentativi riuscivano a recuperare i campioni, ma non a reiniettarli nel percorso giusto. Altri disturbavano la telecamera o la condivisione dello schermo.

Abbiamo quindi fatto diversi avanti e indietro tra i motori audio, con un vincolo semplice: un filtro vocale non deve rompere il resto di una chiamata Discord. La versione finale del plugin usa WebRTC di default nella configurazione testata.

## Lunedì 7: rendere il motore installabile senza fare tutto a mano

All'inizio, far girare il motore implicava conoscere i percorsi giusti, i modelli, le tabelle DSP e le dipendenze. Era accettabile per sperimentare su Stella, molto meno per chi clona il repository su Windows.

Abbiamo quindi aggiunto build multipiattaforma in GitHub Actions, archivi versionati e un file `SHA256SUMS`. Il plugin scarica il suo runtime in base al sistema e verifica i file. Recupera anche le tabelle necessarie ai DSP. Più tardi, abbiamo integrato l'installazione delle risorse MeanVC2 e delle loro dipendenze.

Questo non rende ancora Flamingo installabile con un clic: bisogna sempre compilare Vencord con il *userplugin*. Ma quantomeno, una volta presente il plugin, non serve più piazzare a mano ogni modello ONNX nella cartella giusta.

## Martedì 8: gli ultimi chilometri sono sempre i più lunghi

Martedì abbiamo soprattutto consolidato ciò che funzionava separatamente. Il menu poteva essere bello e il motore produrre buoni WAV senza che i due funzionassero insieme durante una vera chiamata.

Abbiamo lavorato sulla continuità del monitoring, sulla selezione del microfono, sull'elaborazione dei blocchi audio, sulla conservazione dello stato dei filtri e sulla gestione degli errori. Il backend MeanVC2 è stato collegato all'avvio del plugin e alle chiamate audio. Abbiamo anche sperimentato un'app desktop separata, ma è rimasta allo stato di anteprima, senza microfono virtuale completo.

Un'altra fonte di problemi era la differenza tra il runtime nativo e il motore neurale. I filtri DSP potevano funzionare mentre le voci fallivano a causa di un ambiente Python o di un modello mancante, e viceversa. Abbiamo finito per separare i processi per evitare che un cambio di filtro provocasse reinizializzazioni inutili.

È anche qui che abbiamo cominciato a trattare i messaggi di errore come una vera funzionalità. «Neural backend not connected yet» non bastava per capire se il problema veniva da un download, da una sessione ONNX o dal processo stesso. Servivano diagnostici sfruttabili, non semplicemente un pulsante che non fa nulla.

## Mercoledì 9: la release, poi l'ultimo crash

Mercoledì mattina avevamo finalmente un'integrazione funzionante su Windows. Le voci neurali passavano, l'interfaccia rispondeva, le risorse si installavano automaticamente. Ma al momento di verificare i DSP, Space Bunny faceva terminare il server nativo con un codice 3.

Dopo un'ispezione dell'avvio, abbiamo trovato la dipendenza nascosta: il server DSP inizializzava ancora Skye con i vecchi modelli di Discord, mentre il plugin usava ormai MeanVC2 per le voci. Abbiamo rimosso questa inizializzazione inutile, conservato gli effetti DSP e rigenerato i binari.

La release **v1.0.1** è poi stata pubblicata con i suoi archivi per Windows, Linux e macOS, le risorse MeanVC2 e i checksum. Il plugin è stato ritestato su Windows, poi annunciato pubblicamente.

Alla fine, i cinque giorni non sono consistiti nello scrivere quindici filtri e un'interfaccia di getto. Abbiamo alternato recupero di archivi, reverse engineering, misure, ascolto, prototipi buttati, correzioni di basso livello, test sotto Wine, integrazione Discord e packaging. E restano ancora piste aperte. È proprio ciò che rende questo progetto interessante da raccontare.


## Flamingo v1.0.1

Il **9 dicembre 2026** abbiamo pubblicato [Flamingo v1.0.1](https://github.com/fox3000foxy/Flamingo/releases/tag/v1.0.1), con il motore nativo e il plugin Vencord documentati. Il repository è pubblico: [fox3000foxy/Flamingo](https://github.com/fox3000foxy/Flamingo).

Non è un plugin ufficiale di Discord, né una garanzia che ogni filtro sia identico bit per bit a quello del 2025. Il plugin Vencord attualmente si installa come *userplugin* da compilare con Vencord, non come un'estensione autonoma installabile con un clic. E i modelli neurali usano il nostro backend MeanVC2.

Ma il risultato c'è: siamo passati da ricordi di filtri scomparsi e da un vecchio catalogo a un progetto C++ con effetti audio, voci, un'interfaccia e release multipiattaforma.

Quello che mi ha colpito di più non è nemmeno la quantità di codice scritta in pochi giorni. È il numero di volte in cui abbiamo dovuto tornare alle prove: un hash, un manifest, una chiamata nativa, un WAV, una misura, un test Windows. Senza questo, avremmo facilmente potuto confondere «produce del suono» con «abbiamo ritrovato il funzionamento originale».

E resta ancora molto da fare: migliorare la fedeltà acustica, ridurre la latenza, consolidare i test e continuare a capire i dettagli del motore storico. Ma per una prima versione utilizzabile, è già una bella tappa.

---

*Fonti tecniche: [repository Flamingo](https://github.com/fox3000foxy/Flamingo), [release v1.0.1](https://github.com/fox3000foxy/Flamingo/releases/tag/v1.0.1), [manifest storico del modulo](https://github.com/xhyrom/discord-datamining/blob/a93b84477393985cdee4e32d15998b2b278cd238/data/client/channels/stable/host/modules/discord_voice_filters/info.json). I modelli e le risorse storiche restano soggetti ai diritti dei loro titolari.*
