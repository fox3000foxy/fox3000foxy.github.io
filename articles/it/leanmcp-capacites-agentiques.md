---
title: "LeanMCP: dare capacità agentiche a un'IA senza affidarle le chiavi del sistema"
description: "Perché ho iniziato con un server MCP in Python e poi l'ho riscritto in C++20: architettura, sessioni, worker limitati e limiti di sicurezza."
date: 2026-12-09
tags:
  - linux
  - mcp
  - cpp
  - open-source
  - security
authors:
  - fox3000foxy
author_pubkey: "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEoFS9I15CAZojXYc6NMqggEYGct9o9b3JnWdXWOtlzgs2lclmqw8adtWgXUeeBMRHvm5LoajQ+OcImaAyA8jwYA=="
author_sig: "e7m2tEL/leAkxfdEfpuRBgR16jJ1uFNv8Yx6H9vzImgXj2HU/8qMowc3U+l+PGSLx/3APSH7RvsCbYZbN9cwjg=="
---

Un'IA capace di spiegare un comando Linux è utile. Un'IA che può controllare lo stato di una macchina e avviare alcune operazioni ben definite appartiene a un'altra categoria di strumenti. Il mio obiettivo iniziale era quasi paradossale: dare capacità agentiche a un'IA senza installare nel client una raccolta di strumenti specifici. Il [Model Context Protocol](https://modelcontextprotocol.io/) permette di delegare queste capacità a un server esplicito. È l'idea alla base di [LeanMCP](https://github.com/fox3000foxy/LeanMCP): collegare un assistente compatibile con MCP alla diagnostica Linux, senza cominciare dandogli una shell senza limiti.

Mi sono posto una domanda piuttosto semplice: è possibile rendere un'IA più utile su una macchina reale senza trasformare il server in una backdoor? La risposta non è «basta usare MCP». Il protocollo offre un'interfaccia per individuare e chiamare gli strumenti. Permessi, autenticazione, limiti di esecuzione e scelta degli strumenti restano tutti aspetti da progettare.

Il progetto è ancora sperimentale. Preferisco dirlo subito, perché la differenza tra una dimostrazione interessante e un servizio pronto per essere esposto su Internet è notevole.

## Quali strumenti offrire?

![Architettura LeanMCP: richieste MCP autenticate scelgono azioni diagnostiche esplicite eseguite con comandi fissi e worker limitati.](assets/editorial/leanmcp-architecture.svg)

*I limiti dei worker contengono le risorse ma non creano una sandbox.*


La parola «agentico» può far pensare che un'IA ottenga all'improvviso accesso completo al computer. Non è necessariamente così. Un server MCP può annunciare un elenco esplicito di funzioni, ciascuna con parametri e ambito definiti. Il client può quindi chiederne l'esecuzione.

Per LeanMCP, il punto di partenza è la diagnostica di una macchina Linux. Si possono esporre informazioni come spazio su disco, memoria, kernel, processi, alcuni servizi e persino lo stato delle macchine virtuali, quando sono disponibili i comandi necessari. L'elenco integrato di comandi converte il nome di un'azione nota in un programma e in argomenti determinati. È un modello molto diverso dal passare una stringa arbitraria a `/bin/sh`.

```text
Assistant
   |
   | requête MCP authentifiée
   v
LeanMCP
   |
   +--> outil de diagnostic explicitement listé
   |
   +--> réponse structurée
```

Il server, quindi, non deve indovinare cosa significhi «controllare la macchina». Espone operazioni con un nome, la cui implementazione può essere esaminata. È un confine utile: l'assistente sceglie tra le capacità offerte, ma il server mantiene la responsabilità di decidere cosa accettare e come eseguirlo.

## Il primo prototipo era in Python

La storia comincia con una versione in Python basata su FastMCP e Uvicorn. Mi ha permesso di assemblare rapidamente il trasporto HTTP, la gestione MCP e strumenti di diagnostica concreti. Il repository di riferimento è rimasto un prototipo separato, senza una cronologia Git pubblica consultabile; i dettagli di questa prima fase provengono quindi dal suo codice e dal README, non dalla sequenza dei commit.

Questa versione usava Streamable HTTP, un URL `/mcp` e un token trasmesso come parametro della richiesta. Il server confrontava il token e poteva esporre diversi strumenti: elencare comandi, eseguire un'azione predefinita, esaminare file temporanei e proporne la pulizia con un'anteprima. Era disponibile anche uno strumento shell arbitrario, come opzione da attivare esplicitamente, accompagnata da un chiaro avvertimento sui privilegi.

Il prototipo ha anche messo in luce una difficoltà operativa: il processo Python e il relativo ambiente di dipendenze avevano un costo in memoria considerevole per un servizio che avrebbe dovuto soprattutto attendere richieste. In una misurazione storica, l'RSS dell'insieme Python e `uv` si avvicinava a 97 MiB. Questo dato descrive quella specifica installazione e misurazione, non una regola generale su Python né un confronto controllato tra implementazioni. È bastato però a farmi venire voglia di provare una versione nativa più piccola.

L'obiettivo non era dimostrare che il C++ sia sempre migliore. Volevo soprattutto capire cosa fosse davvero necessario al server, limitare le dipendenze di runtime e verificare se un'implementazione più diretta fosse più adatta al ruolo di un piccolo servizio Linux.

## La riscrittura in C++20

Il repository pubblico [LeanMCP](https://github.com/fox3000foxy/LeanMCP) contiene un'implementazione in C++20 che usa, tra le altre cose, json-c e OpenSSL. Il server apre un socket locale, gestisce richieste HTTP, verifica il token e comunica tramite JSON-RPC/MCP. Rispetto a uno stack web Python completo, il codice è breve, ma «breve» non significa automaticamente «sicuro» o «completo».

Il binario nativo osservato nell'albero di lavoro è di circa 136 KiB. È la dimensione di uno specifico eseguibile, compilato con una determinata configurazione. Non corrisponde alla dimensione totale dell'installazione, né a quella delle librerie condivise, dei file di configurazione, dei comandi di sistema invocati o degli strumenti di sviluppo. Il dato di 9,3 MiB citato per l'RSS nativo proviene da una misurazione storica e non va confuso con la dimensione del binario. Sono due valori che rispondono a domande diverse.

![Osservazioni RSS storiche LeanMCP: Python con uv si avvicinava a 97 MiB e il C++ nativo è stato osservato a 9,3 MiB.](assets/editorial/leanmcp-rss-observations.svg)

*Non era una misurazione controllata né un confronto a parità di condizioni.*

Allo stesso modo, le misurazioni di memoria di Python e C++ non sono un benchmark riproducibile «a parità di condizioni». Versioni, processi inclusi, librerie caricate, sessioni e momento della misurazione possono modificare l'RSS. Le considero indizi che hanno motivato un prototipo, non una promessa di risparmio per qualsiasi distribuzione.

Un'altra differenza importante è che il server nativo avvia gli eseguibili usando percorsi e argomenti espliciti per le azioni predefinite. Alcuni controlli impongono limiti: il numero di connessioni simultanee è limitato, le sessioni scadono dopo un periodo di inattività e la tabella delle sessioni ha una capacità massima. Questi limiti rendono il comportamento più prevedibile in caso di errori o richieste eccessive. Non costituiscono una difesa completa contro un attaccante.

## Le sessioni MCP non sono un dettaglio

Un server MCP Streamable HTTP non si limita a ricevere una richiesta JSON e a restituire JSON. L'inizializzazione negozia una versione del protocollo e può creare una sessione che il client dovrà riutilizzare. In seguito bisogna gestire correttamente intestazioni, identificativi di sessione, notifiche, chiamate agli strumenti e risposte.

I commit pubblici raccontano alcuni dei problemi incontrati. Dopo il primo scheletro, ho dovuto correggere la gestione di più intestazioni `Accept`, elaborare correttamente Unicode nel JSON e limitare la crescita delle sessioni con scadenza ed espulsione LRU. Un'altra correzione riguardava il blocco delle pipe e la saturazione dei worker quando un processo figlio manteneva aperti dei descrittori.

Sono dettagli facili da sottovalutare quando si guarda solo una dimostrazione in cui `tools/list` funziona. Un client reale può riutilizzare una sessione, inviare richieste concorrenti, disconnettersi durante l'elaborazione o trasmettere un'intestazione in un formato inatteso. Un'implementazione deve reagire correttamente a queste situazioni oppure documentare con chiarezza cosa non supporta ancora.

La versione attuale resta una release sperimentale. Il README pubblico elenca ancora limiti del protocollo e test da completare, soprattutto per quanto riguarda le cancellazioni, la robustezza HTTP e alcuni scenari di pulizia. Il fatto che sia stato testato un client ufficiale o ChatGPT non significa che siano compatibili tutti i client MCP, tutte le versioni del protocollo e tutte le configurazioni.

## Un worker limitato non è una sandbox

Quando un servizio avvia processi, bisogna controllare almeno tre aspetti: cosa può essere avviato, quanto può durare e quante risorse può consumare. L'elenco delle azioni è una prima barriera. I timeout e i limiti all'output riducono alcuni rischi di blocco. Un numero limitato di worker evita che ogni connessione generi una quantità illimitata di thread.

Ma un limite applicativo non isola il processo. Uno strumento eseguito da LeanMCP eredita i permessi dell'account che esegue il server. Se quell'account può leggere un file, scrivere in una directory o accedere a un socket locale, uno strumento potrebbe fare altrettanto. Eseguire un programma senza essere root è una buona pratica per ridurre i privilegi, ma non crea una sandbox.

E soprattutto, l'opzione shell è di natura diversa dalle azioni predefinite. Se è attivata, il comando ricevuto viene eseguito con i permessi dell'account di servizio. Le annotazioni MCP che indicano che un'operazione è distruttiva o accede a risorse esterne non la bloccano da sole. Informano il client, ma non sostituiscono una politica di autorizzazione lato server.

Per questo non presenterei LeanMCP come un modo sicuro per esporre una shell a un'IA. Il README raccomanda un trasporto privato e fidato e specifica che il server non è una sandbox. Inoltre, i parametri trasmessi in un URL possono comparire nei log dei proxy. Un token inserito nella query string resta un segreto che può trapelare attraverso i sistemi intermedi.

## Lo strumento di pulizia richiede particolare cautela

L'ispezione e l'eliminazione dei file temporanei mostrano bene perché un'interfaccia dovrebbe rallentare le azioni pericolose. Nella versione Python di riferimento, lo strumento di pulizia richiedeva prima un'anteprima. L'utente poteva poi confermare l'eliminazione e i file candidati dovevano soddisfare diversi criteri: file regolare, proprietà dell'account di servizio, anzianità, numero di collegamenti e verifica dell'inode e del dispositivo.

Anche con queste precauzioni, il README ricorda che l'ispezione dei file aperti con `lsof` è una verifica best effort. Non dimostra che nessun altro processo stia usando il file e può rimanere una condizione di gara tra verifica ed eliminazione. Non si può riassumere tutto con «la pulizia è senza rischi». L'anteprima aiuta a evitare errori, ma non rende l'eliminazione atomica né innocua.

Bisogna anche considerare l'ambito reale dell'operazione: l'ispezione può elencare le voci del primo livello, ma le dimensioni delle directory non sono calcolate ricorsivamente. Quando uno strumento manipola un file system, descrivere con precisione questi limiti è importante quanto il suo nome.

## Perché svilupparlo open source?

Trovo entusiasmante costruire un'interfaccia tra un modello e una macchina reale, ma il risultato è interessante solo se i limiti sono visibili. Il protocollo MCP semplifica l'integrazione. Il codice e gli strumenti sono ispezionabili. Gli utenti possono capire quali capacità vengono offerte e decidere se dispongono del livello di isolamento necessario per abilitarle.

È anche una questione di accessibilità tecnica. Un piccolo server Linux, compilabile in locale e senza dipendere da un grande servizio ospitato, può essere più facile da studiare, modificare e adattare. L'open source non elimina i costi di manutenzione, i rischi o i vincoli hardware. Permette almeno di verificare cosa succede invece di dover fare affidamento su una scatola nera.

Non voglio far credere che l'infrastruttura non abbia costi. Una macchina deve comunque essere alimentata, mantenuta e protetta. Un piano gratuito o un computer già disponibile possono bastare per un laboratorio personale, ma non rappresentano una capacità illimitata da offrire a tutti.

## Il passo successivo: dalla prova di concetto a qualcosa di più robusto

La riscrittura nativa è stata un esercizio utile, ma c'è ancora una differenza tra «il server risponde» e «possiamo affidargli una macchina». Tra gli interventi più ovvi ci sono i test del protocollo con più client, il comportamento sotto carico, i timeout di pulizia, gli errori di rete e una politica di accesso che non si basi su un semplice URL segreto.

Voglio anche continuare a distinguere ciò che garantisce il protocollo da ciò che garantisce l'implementazione. MCP descrive come annunciare e invocare gli strumenti. Non rende magicamente sicuri i comandi, non decide chi è autorizzato a eseguirli e non trasforma Linux in una sandbox.

È proprio qui che, per me, l'esperimento diventa interessante. L'IA non ha bisogno di accesso completo per diventare più utile. Una manciata di capacità ben scelte, ciascuna documentata e limitata, può bastare a rendere la diagnostica più interattiva. E quando occorre ampliare l'ambito, la sicurezza deve evolvere di pari passo.

LeanMCP resta un progetto sperimentale, da usare con cognizione di causa e in un ambiente adeguato. Il repository pubblico permette di seguire il codice e la sua evoluzione: [fox3000foxy/LeanMCP](https://github.com/fox3000foxy/LeanMCP).
