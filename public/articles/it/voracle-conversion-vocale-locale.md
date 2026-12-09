---
title: "Voracle: convertire la voce in locale, dal laboratorio ad Android e Chromium"
description: "Come ho sviluppato le ricerche audio di Flamingo verso la conversione vocale locale con MeanVC2, Vocos, Android e Chromium."
date: 2026-12-09
tags:
  - audio
  - android
  - chromium
  - wasm
  - cpp
  - open-source
authors:
  - fox3000foxy
author_pubkey: "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEoFS9I15CAZojXYc6NMqggEYGct9o9b3JnWdXWOtlzgs2lclmqw8adtWgXUeeBMRHvm5LoajQ+OcImaAyA8jwYA=="
author_sig: "5AmJLBPi/wHa203Asq5UfbG48O8Yy/E1txGMfk/4S6dKR1d/HrJEhLAEIAbSI6KeO9E6GHsE0bSELvxL3xnbKg=="
---

Un filtro vocale può sembrare semplice dall'esterno: si sceglie una voce, si parla e il suono cambia. Ma tra un modello che produce un WAV e una conversione piacevole dal vivo ci sono molti elementi da allineare: frequenze di campionamento, finestre di elaborazione, stati ricorrenti del modello, buffer, dispositivi audio e limiti della piattaforma.

[Voracle](https://github.com/fox3000foxy/Voracle) è il mio progetto per esplorare questa conversione vocale in locale, su Android e in Chromium. Si basa sul lavoro di ricerca che ho raccontato nel [mio articolo su Flamingo](/blog/comment-j-ai-reconstruit-les-filtres-vocaux-discord), ma è importante distinguere i due progetti. Flamingo mirava a individuare e integrare filtri vocali legati a Discord. Voracle è un'applicazione di conversione locale, con un motore MeanVC2 e un vocoder Vocos nella versione descritta dal suo repository pubblico.

Questa differenza è importante. Riutilizzare idee, metodi di test o l'esperienza maturata in un progetto non significa che modelli, voci e pipeline siano identici. Voglio presentare Voracle per quello che fa e per ciò che è ancora sperimentale, senza attribuirgli una fedeltà che non dichiara.

## L'obiettivo: mantenere l'elaborazione sul dispositivo

![Pipeline audio locale Voracle: i blocchi del microfono passano per pre-elaborazione, MeanVC2, Vocos e buffer di uscita.](assets/editorial/voracle-architecture.svg)

*Android e Chromium condividono le fasi generali ma usano percorsi audio specifici.*


La promessa centrale di Voracle è che l'inferenza audio avviene in locale. Il microfono alimenta il motore installato sul dispositivo; i campioni trasformati vengono poi inviati al monitoraggio o al punto di ingresso audio previsto dalla piattaforma.

In questo modo, non è necessario inviare ogni blocco audio a un server remoto per convertirlo. È interessante per la latenza, per sperimentare offline su Android e per limitare il trasferimento dell'audio. Non significa che non avvenga alcun download: nell'estensione Chromium, i modelli vengono scaricati al primo utilizzo e conservati nella cache verificata del browser.

Il modello generale è questo:

```text
Microphone
   |
   v
capture audio et blocs continus
   |
   v
prétraitement et extraction de caractéristiques
   |
   v
conversion MeanVC2 avec profil de voix
   |
   v
vocodeur Vocos et reconstruction
   |
   v
buffer de sortie -> monitoring ou périphérique virtuel compatible
```

La pipeline può variare in base al client. Il motore Android nativo, l'estensione Chromium e lo studio Web sperimentale non condividono necessariamente gli stessi filtri, ricampionatori o strategie di buffering. Un'architettura comune non implica che il comportamento sia identico bit per bit.

## Il lavoro iniziato con Flamingo

Nell'[articolo dedicato a Flamingo](/blog/comment-j-ai-reconstruit-les-filtres-vocaux-discord) descrivo le difficoltà incontrate per comprendere i filtri audio, confrontare i risultati e trasformare un esperimento di ricerca in un'integrazione utilizzabile. Una delle lezioni più importanti è stata che un risultato sonoro plausibile non basta a dimostrare che il sistema funzioni in tempo reale o riproduca esattamente un riferimento.

Un WAV può sembrare convincente e nascondere una discontinuità tra i blocchi. Un benchmark può mostrare un buon tempo medio e rivelare comunque interruzioni durante la riproduzione. Una somiglianza percepita all'ascolto può essere interessante senza dimostrare che si è ricreata l'implementazione originale.

Voracle riprende questa prudenza metodologica, ma non prosegue il ripristino della pipeline neurale originale di Discord. I profili vocali e i modelli MeanVC2/Vocos costituiscono un backend distinto. Lo scopo del progetto è offrire una conversione vocale utilizzabile entro i limiti delle piattaforme supportate, non sostenere che ogni voce corrisponda esattamente a un filtro storico.

## Perché Android e Chromium?

Mi piacciono in particolare i progetti che rendono accessibile un'esperienza audio senza obbligare tutti a installare un complesso server Python. Android e Chromium offrono due ambienti molto diversi per riuscirci.

Su Android, il motore C++ è integrato nell'applicazione. Il README descrive un'acquisizione mono a 48 kHz, in blocchi da 20 ms, con inferenza sulla CPU e un servizio in primo piano che mantiene attivo il flusso audio quando cambia lo stato dell'app. L'applicazione può monitorare il risultato in locale. Offre anche impostazioni che influiscono sull'elaborazione e sulla riproduzione, come il volume, i parametri di conversione e la riduzione del rumore, a seconda della versione.

In Chromium, l'estensione può fungere da microfono virtuale a livello del browser per i siti che consentono di selezionare esplicitamente l'ingresso audio. Non è un dispositivo globale del sistema. Bisogna estrarre l'estensione in una posizione stabile, attivare la modalità sviluppatore per caricarla, concedere l'accesso al microfono e poi scegliere Voracle nel sito interessato. La compatibilità dipende anche dal sito e dal modo in cui elenca gli ingressi audio.

Questi dettagli possono sembrare meno entusiasmanti di un diagramma del modello, ma determinano se qualcuno può davvero usare il progetto. «Funziona nel browser» non significa «funziona in tutte le applicazioni del computer».

## I blocchi audio e la continuità

Il suono dal vivo arriva in modo continuo, ma i modelli lavorano su finestre discrete. Bisogna accumulare abbastanza campioni per formare una finestra, preservare gli stati tra una chiamata e l'altra e ricostruire un'uscita che non dia l'impressione di ripartire da zero a ogni blocco.

Nel codice audio di Voracle, il percorso del browser usa un AudioWorklet per acquisire e riprodurre i campioni. L'elaborazione della conversione è delegata a un worker, mentre un buffer circolare assorbe le differenze di ritmo tra ingresso e uscita. Il worklet monitora, tra le altre cose, i sottoscorrimenti, i campioni persi e la quantità di audio in attesa.

Il prebuffer è un compromesso. Se è troppo breve, un'inferenza un po' lenta può causare una carenza di dati e un'interruzione udibile. Se è più lungo, la riproduzione è più stabile ma la latenza aumenta. Una correzione minima della velocità può aiutare il buffer a tornare verso il valore desiderato, ma non sostituisce un'inferenza sufficientemente rapida né un'elaborazione che preservi correttamente i confini dei blocchi.

Il motore mantiene anche informazioni che attraversano più chiamate: cache del modello, contesto audio recente, sovrapposizione delle finestre e stato del vocoder. Reimpostarle troppo spesso può compromettere la continuità. Al contrario, mantenerle in modo incoerente può mescolare due sessioni o due configurazioni. Per questo il cambio di voce, modello o parametri va trattato come una transizione della pipeline, non come la semplice modifica di un'etichetta nell'interfaccia.

## RTF: utile, ma non sufficiente

Per misurare le prestazioni audio uso, tra le altre cose, l'RTF, ovvero il *Real-Time Factor*. Si calcola dividendo il tempo di elaborazione per la durata dell'audio elaborato. Un RTF pari a 0,5 significa che, nelle condizioni di misurazione, un secondo di audio ha richiesto circa mezzo secondo di calcolo. In genere serve un RTF inferiore a 1 per stare al passo con il tempo reale, ma questo non garantisce un ascolto fluido.

Bisogna considerare la latenza prima del primo campione, la distribuzione dei tempi di elaborazione, il prebuffer, le pause del runtime e le attività concorrenti sul telefono. Un motore con RTF medio di 0,8 può comunque avere picchi superiori al tempo disponibile per elaborare un blocco. Un buon risultato su un file completo non dice nemmeno come si comporta l'app quando lo schermo si spegne o il sistema gestisce l'accesso al microfono.

Il server nativo espone le misure del tempo di elaborazione e dell'RTF per i blocchi audio, aiutando a osservare questi fenomeni. I valori dipendono dal modello, dal numero di passaggi, dal dispositivo e dalla configurazione. Non li presento quindi come una promessa universale di «conversione in tempo reale su qualsiasi telefono».

Anche la continuità è una proprietà percettiva. Bisogna ascoltare gli attacchi delle parole, i silenzi, i cambi di intonazione e le transizioni tra i blocchi. È proprio una delle sfumature che ho imparato a prendere sul serio durante gli esperimenti descritti in Flamingo.

## L'esperimento WASM: una possibilità, non un'equivalenza garantita

Il repository include anche lavori su uno studio WebAssembly. È una strada entusiasmante perché consente di eseguire i grafi ONNX nel browser senza richiedere la classica installazione nativa. Lo studio carica un worker dedicato, esegue le fasi del modello e collega il risultato a un'interfaccia di monitoraggio.

La documentazione del repository è però esplicita: questa variante è sperimentale. I filtri di ingresso e il ricampionamento in uscita non sono gli stessi del motore nativo e la parità audio con quest'ultimo non è verificata. Il probe WASM può eseguire separatamente più grafi con ingressi sintetici e verificare che le uscite siano finite. Questo conferma che, in quel test, i grafi producono valori utilizzabili. Da solo, però, non convalida una conversione completa, la fedeltà acustica né un'esperienza con microfono dal vivo identica a quella del motore C++.

È una distinzione che mi piace ricordare: «il modello viene eseguito in WASM» è un passaggio; «l'intera pipeline funziona come quella nativa» è un altro. Prima di trarre conclusioni più ampie bisogna collegare gli stati dello streaming, il ricampionamento, la ricostruzione del vocoder, i buffer e campioni audio di riferimento controllati.

## Il limite del microfono virtuale su Android

Android introduce un altro vincolo, ancora più evidente: è il sistema a controllare l'accesso al microfono e la gestione delle risorse tra le applicazioni. L'app può acquisire il suono e riprodurlo in locale, ma iniettare un microfono virtuale in un'altra app non è una capacità generica disponibile allo stesso modo su tutti i dispositivi.

Il repository descrive un percorso virtuale sperimentale per alcuni dispositivi Samsung, tramite Shizuku e un'azione esplicita per armare e poi avviare il flusso. Anche in questo contesto, Android può gestire le sessioni di acquisizione impedendo acquisizioni simultanee. Il README avverte che questo percorso non è garantito su tutti i dispositivi che sembrano compatibili.

Questa funzione non va quindi presentata come un'uscita audio di sistema universale. Il monitoraggio locale è una funzione distinta. Il percorso del microfono virtuale è sperimentale, dipende dal dispositivo e dalle sue regole di acquisizione e non elimina tali restrizioni. Durante le prove di monitoraggio è consigliabile usare cuffie per evitare il feedback acustico.

## Modelli, cache e distribuzione

I modelli sono una parte importante dell'esperienza. Al primo utilizzo, l'estensione Chromium scarica circa 176 MiB di modelli da GitHub. I file vengono poi riutilizzati dalla cache locale e le relative impronte vengono verificate. È più comodo che chiedere agli utenti di scaricare ogni modello manualmente, ma comporta un download iniziale considerevole.

La versione Android pubblicata include i modelli nell'APK e quindi può funzionare offline una volta installata. Questa comodità aumenta le dimensioni del pacchetto. Per compilare dai sorgenti, bisogna preparare i modelli e gli embedding richiesti dal motore. Grafi, voci, embedding e librerie di terze parti possono avere licenze diverse: prima di ridistribuire i file occorre verificare le relative note.

Il repository pubblico espone il codice del motore nativo, dell'app Android, dell'estensione Chromium, del catalogo e degli esperimenti Web. Descrive anche le precauzioni per il rilascio e i limiti di compatibilità. Ritengo importante non confondere l'accessibilità del software con il diritto automatico di ridistribuire ogni peso dei modelli.

## Cosa è stato pubblicato e cosa resta da esplorare

Voracle è disponibile pubblicamente e offre procedure concrete di installazione per Android e Chromium. Il repository e le release sono consultabili su [GitHub](https://github.com/fox3000foxy/Voracle). Questo non significa che tutte le possibilità presenti nell'albero di lavoro siano funzioni convalidate.

Il client Chromium pubblicato può usare un microfono virtuale a livello del browser, con i limiti di selezione e compatibilità già descritti. L'app Android offre conversione e monitoraggio locali sui dispositivi previsti; il suo APK iniziale è firmato in modalità debug, non è un pacchetto del Play Store firmato per la produzione. Il routing virtuale Samsung resta un esperimento condizionato.

Anche lo studio WASM autonomo è indicato come sperimentale. I probe che eseguono i grafi singolarmente non costituiscono una convalida completa della pipeline. Le varianti native e WASM non hanno automaticamente la stessa qualità, latenza o comportamento dei buffer.

Preferisco fare questa distinzione con chiarezza. Un README che separa ciò che è già disponibile da ciò che è ancora in corso offre a tutti una base migliore per provare, contribuire o scegliere un'altra soluzione. È meno spettacolare di una promessa assoluta, ma molto più utile.

## Un'esperienza locale ancora in evoluzione

Ciò che mi piace di Voracle è la sfida di adattare una moderna pipeline audio agli ambienti di tutti i giorni. Si possono studiare i componenti, provare il motore nativo, confrontare l'app Android e ispezionare gli esperimenti nel browser. Le scelte non sono nascoste dietro un'API remota di conversione: sono nel codice pubblico e l'inferenza principale avviene in locale.

Il progetto non elimina i compromessi. I modelli occupano spazio, i telefoni hanno risorse limitate, il browser impone le proprie regole di acquisizione e Android mantiene il controllo del microfono. Anche i piani di hosting e i download hanno i loro limiti: «open source» non significa «infrastruttura illimitata» né «tutti i modelli sono liberi da qualsiasi condizione».

Per me, la visione resta stimolante: rendere la conversione vocale più accessibile, mantenere l'elaborazione in locale per quanto possibile e documentare ciò che funziona davvero. L'esperienza acquisita con Flamingo è stata preziosa, ma Voracle è ormai un progetto distinto, con motori, interfacce e vincoli propri.

Il codice sorgente, la documentazione e le release sono disponibili in [fox3000foxy/Voracle](https://github.com/fox3000foxy/Voracle). Per conoscere il punto di partenza delle mie ricerche audio, leggi anche [l'articolo su Flamingo](/blog/comment-j-ai-reconstruit-les-filtres-vocaux-discord).
