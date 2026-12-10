---
title: "PiperBot: far parlare un bot Discord con la sintesi vocale serverless"
description: "Dalla cache ONNX persistente su una macchina a un'API Piper in WebAssembly, fino a un endpoint Discord su Cloudflare Workers."
date: 2026-12-09
tags:
  - discord
  - tts
  - serverless
  - wasm
  - cloudflare
  - vercel
authors:
  - fox3000foxy
author_pubkey: "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEoFS9I15CAZojXYc6NMqggEYGct9o9b3JnWdXWOtlzgs2lclmqw8adtWgXUeeBMRHvm5LoajQ+OcImaAyA8jwYA=="
author_sig: "cCeK9fTS0WwToPwgwzwHj0y9WAmA2MTuQyApcOaOgs1oMj/8wz3+hawc4etpTT0cLWEfupQ3N2nCEUsC4MZBuA=="
---

Un bot Discord che trasforma il testo in un file audio sembra una cosa quasi banale. Eppure, dietro a un comando come `/infer run` si nascondono diversi passaggi: trovare le voci, scaricare i modelli, convertire il testo in fonemi, eseguire ONNX, creare un WAV e infine inviare il file a Discord senza tenere una macchina occupata in permanenza.

È il percorso che ho esplorato con [PiperBot](https://github.com/fox3000foxy/piperbot). Il progetto è nato come bot TypeScript che usa un motore Piper nativo con una sessione ONNX mantenuta in memoria. In seguito si è arricchito di un'API HTTP, poi di una variante serverless in cui il motore e il bot Discord sono distribuiti in due ambienti distinti.

La cronologia è piuttosto eloquente. Il 15 ottobre cercavo già di evitare di riavviare l'intero motore a ogni sintesi. Il giorno dopo è arrivata l'API HTTP. Il 14 novembre ho sperimentato un approccio completamente diverso: conversione in fonemi con eSpeak in WebAssembly, inferenza ONNX WASM su Vercel e interazioni Discord verificate in un Cloudflare Worker.

![Percorsi PiperBot: inferenza Piper nativa in coda oppure interazioni Discord tramite Worker e API WASM.](assets/editorial/piperbot-architecture.svg)

*I percorsi hanno compromessi diversi per runtime, distribuzione e cache.*

## Primo passo: non riavviare Piper per ogni frase

La prima versione del bot è un processo TypeScript persistente con `discord.js`. Espone comandi come `/infer run`, `/models`, `/dataset list` e `/help`. Si sceglie un modello, si inserisce un testo e si possono regolare diversi parametri di sintesi: `length_scale`, `noise_scale`, `noise_w`, lo speaker per i modelli multi-voce, la pausa tra le frasi o il volume.

Il punto centrale era il ciclo di vita del motore. Un modo semplice per invocare Piper consiste nell'avviare un nuovo processo per ogni testo. Funziona, ma ripete operazioni costose: avvio, caricamento del modello e inizializzazione del runtime. L'integrazione nativa `pipertts`, invece, mantiene aperta una sessione ONNX. Il registro del progetto riporta un'inferenza a regime intorno ai 260 ms, contro circa 2,5 secondi per la strategia di avvio della CLI usata come termine di confronto. Il risultato vale in questo contesto e con questa configurazione, non è un benchmark generale di Piper.

I modelli vengono individuati nel catalogo delle voci e scaricati su richiesta da Hugging Face. I file vengono caricati in RAM, in `/dev/shm` quando disponibile. Una cache mantiene la voce usata per cinque minuti di inattività, poi l'espulsione rimuove i file corrispondenti. In questo modo non si tengono tutti i modelli in memoria senza limiti, ma le richieste ripetute sono più rapide.

```text
Commande Discord
      |
      v
Queue FIFO --> voix résolue --> modèle en cache RAM
                                |
                                v
                         session ONNX
                                |
                                v
                              WAV
```

Ho scelto una coda FIFO che elabora una sola sintesi alla volta. È un limite intenzionale, non una tecnica di parallelizzazione. Rende il carico più prevedibile ed evita che più inferenze pesanti competano nello stesso processo. Di contro, le richieste devono aspettare il proprio turno. Il bot prevede un tempo massimo in coda di 60 secondi: se una richiesta non può iniziare entro quella finestra, viene annullata invece di restare in attesa all'infinito.

## Una piccola API per separare Discord dal motore

Il 16 ottobre il repository ha aggiunto un'API HTTP locale. Espone, tra gli altri, `/health`, `/models`, `/speakers` e `/synthesize`. In questo modo si separano due responsabilità: un'interfaccia Discord può gestire le interazioni e presentare i risultati, mentre un servizio di inferenza si occupa di produrre l'audio.

Questa separazione è utile anche prima di parlare di serverless. L'API può essere testata indipendentemente dal bot e può rispondere a client diversi da Discord. Per la sintesi, il gestore individua il modello, convalida il testo e passa le opzioni alla voce caricata. La risposta è direttamente un WAV, mentre un'intestazione riporta il tempo di inferenza.

La coda resta sequenziale. Non è un dettaglio implementativo che vorrei nascondere: se il servizio riceve più lavoro di quanto riesca a elaborarne, la latenza aumenta. Una coda ha bisogno di una strategia per gestire la saturazione e di un budget operativo, non solo di accumulare richieste.

A questo punto, il bot e l'API vivono in un processo che deve essere avviato e mantenuto. Per un progetto personale può essere una soluzione ragionevole. Volevo però verificare anche se fosse possibile spostare l'elaborazione in funzioni avviate su richiesta.

## La strada di Vercel: compilare i componenti invece di avviare Piper

Il repository [piper-vercel](https://github.com/fox3000foxy/piper-vercel) esplora un'altra architettura. Invece di caricare il modulo nativo, la funzione Vercel usa un convertitore in fonemi eSpeak compilato in WebAssembly, poi `onnxruntime-web` con il backend WASM per eseguire il modello Piper.

Il percorso diventa:

```text
Texte
  -> eSpeak / piper-phonemize en WASM
  -> phonèmes IPA
  -> identifiants du modèle
  -> ONNX Runtime Web en WASM
  -> échantillons PCM
  -> WAV
```

È stato necessario lavorare sulla differenza tra «WASM è disponibile» e «il pacchetto funziona così com'è in una funzione serverless». Il pacchetto di conversione in fonemi contiene anche un bridge nativo `.node`, incompatibile con il runtime scelto. Il codice usa quindi l'interfaccia WASM senza caricare quel bridge, inizializza esplicitamente i dati eSpeak e copia la relativa struttura di directory in `/tmp`, che in questo ambiente è scrivibile.

La cronologia mostra i vari passaggi: prima inferenza Piper in WASM, poi passaggio al solo convertitore in fonemi WASM, aggiunta dell'intero set di dati eSpeak e infine supporto per più voci e modelli. I file WASM e i dati per la conversione in fonemi sono inclusi nel bundle della funzione. I modelli, invece, vengono individuati nel catalogo e scaricati da Hugging Face quando necessario.

Il codice mantiene in memoria le sessioni ONNX con una cache LRU limitata a due voci. La memoria non è quindi illimitata e una funzione avviata a freddo può dover scaricare e inizializzare un modello prima di sintetizzare. In un ambiente con durata variabile, una cache in memoria è un'ottimizzazione opportunistica: accelera le richieste a caldo, ma non bisogna presumere che sopravviva a ogni invocazione.

Anche la conversione da PCM a WAV avviene nell'API. Il file ha un'intestazione RIFF, formato mono a 16 bit e frequenza di campionamento indicata dalla configurazione del modello. In questa implementazione l'audio non viene generato in streaming: l'inferenza produce il risultato, poi il gestore restituisce il file completo.

## Un Worker per ricevere le interazioni Discord

Il terzo componente è [piper-interactions-worker](https://github.com/fox3000foxy/piper-interactions-worker), un Worker Cloudflare basato su Hono. Invece di mantenere una connessione Gateway persistente, l'integrazione usa l'URL dell'endpoint per le interazioni di Discord. Discord invia gli eventi HTTP al Worker.

L'aspetto essenziale è la verifica Ed25519. Il Worker legge il corpo grezzo e le intestazioni di firma, poi verifica la firma con la chiave pubblica di Discord prima di analizzare e gestire l'interazione. In questo modo può respingere le richieste che non provengono dal meccanismo firmato previsto. Ciò non elimina la necessità di proteggere gli altri segreti di configurazione, come il token dell'applicazione o l'accesso all'API di inferenza.

Per un comando, il Worker risponde rapidamente con una conferma differita, poi avvia il resto dell'elaborazione con `waitUntil`. Recupera la definizione del modello tramite l'API, invia il testo e i parametri all'endpoint di sintesi, riceve i byte WAV e modifica la risposta di Discord tramite il webhook. In questa architettura il Worker non esegue il modello: orchestra un'API di sintesi ospitata su Vercel.

```text
Discord
  | POST signé
  v
Cloudflare Worker
  | vérification Ed25519
  | accusé de réception rapide
  +-----------------------> API Vercel
                              | WASM phonemizer
                              | ONNX Runtime Web
                              v
                         audio WAV
  <--------------------- Worker modifie le message
```

Le risposte di `/models` e `/dataset` possono essere paginate con pulsanti. Lo stato della paginazione è codificato nel `custom_id` del pulsante, anziché essere salvato in una sessione applicativa persistente. Questo non significa che lo storico sia del tutto assente: il risultato contiene una traccia codificata con caratteri invisibili, che il pulsante «Stats» può decodificare per mostrare informazioni come modello, speaker, alcuni parametri e durata complessiva.

È un'idea interessante, ma va descritta con precisione. Non è un database durevole né una tecnica per garantire la riservatezza. L'informazione è trasportata nel contenuto dell'interazione e resta associata al messaggio Discord. Il meccanismo evita di conservare nel Worker una tabella di sessioni per quello stato di presentazione.

## Il collegamento con un altro esperimento serverless

Questa architettura mi ricorda [Konosuba RPG](/blog/konosuba-rpg), di cui ho parlato in un altro articolo. In entrambi i casi, Discord può inviare interazioni HTTP firmate a un endpoint e l'applicazione evita di dipendere da un processo che mantenga una connessione Gateway permanente. I due progetti mostrano come gestire le interazioni senza uno stato applicativo durevole per ogni clic.

Il confronto si ferma dove cambiano le esigenze. Konosuba RPG ricalcola lo stato di un combattimento e genera un'immagine; PiperBot richiede un'inferenza audio a un altro servizio e restituisce un file. Non sostengo che Konosuba RPG usi PiperBot o questa pipeline TTS. È un'analogia architetturale sulle interazioni HTTP, non una dipendenza tecnica tra i due progetti.

## I compromessi del serverless

Il serverless cambia la forma dell'infrastruttura, non i vincoli fisici. Una funzione avviata a freddo deve caricare il proprio ambiente, recuperare eventualmente un modello e inizializzare un motore WASM. Una funzione a caldo può riutilizzare una cache in memoria, ma non si tratta di uno storage garantito. Un modello pesante può anche aumentare i tempi di download, la memoria necessaria e le dimensioni degli artefatti.

Bisogna considerare anche la concorrenza. La prima versione nativa serializzava esplicitamente le sintesi in una coda FIFO. Nell'API serverless, la cache delle voci e la funzione di inferenza vivono in un ambiente potenzialmente riutilizzabile, ma non bisogna trasformare questo fatto in una promessa di serializzazione globale o di memoria condivisa tra istanze. Le piattaforme possono creare più istanze indipendenti e si applicano quote e limiti previsti da ciascun piano.

Non voglio quindi presentare questa configurazione come un'infrastruttura gratuita e illimitata. I piani gratuiti rendono più accessibile la sperimentazione, ma hanno budget, condizioni e limiti che possono cambiare. I modelli scaricati consumano rete, le esecuzioni consumano risorse di calcolo e Discord impone vincoli propri sui tempi di risposta e sulle dimensioni degli allegati.

Restano anche questioni di protezione dei dati. Nel flusso serverless, il testo da sintetizzare passa dall'API Vercel, che lo invia al motore. Non andrebbero trasmessi dati sensibili senza aver analizzato la distribuzione, i log e le condizioni dei fornitori. Il fatto che la funzione sia effimera non garantisce, da solo, che il contenuto non venga mai registrato.

## Cosa mi piace di questo progetto

PiperBot riunisce scelte molto diverse intorno a un'idea accessibile: esplorare voci della community e provarle direttamente su Discord. Il processo nativo persistente mostra il vantaggio di mantenere i modelli caricati. L'API HTTP illustra come separare interfaccia e motore. Il prototipo Vercel dimostra che è possibile sostituire un bridge nativo con componenti WebAssembly, adottando un diverso percorso di integrazione. Il Worker mostra che un bot può gestire le interazioni senza mantenere una connessione permanente.

Non si tratta di tre versioni intercambiabili. La versione nativa è un bot TypeScript che richiede una dipendenza di runtime persistente. L'API locale aggiunge un punto di integrazione. La versione Vercel/Cloudflare distribuisce l'elaborazione tra più servizi. Ogni opzione sposta i compromessi: memoria, avvio a freddo, download dei modelli, manutenzione e visibilità dei dati.

Preferisco mostrare questi compromessi invece di vendere lo slogan «serverless». Un'architettura senza un server applicativo permanente può essere comoda, ma le funzioni hanno comunque bisogno di risorse di calcolo, i modelli devono arrivare da qualche parte e qualcuno deve mantenere il sistema.

Per seguire i vari componenti del progetto, ecco i repository: [PiperBot](https://github.com/fox3000foxy/piperbot), [API di sintesi Vercel](https://github.com/fox3000foxy/piper-vercel) e [endpoint Discord Cloudflare](https://github.com/fox3000foxy/piper-interactions-worker). Le cronologie del 15 e 16 ottobre e poi del 14 novembre mostrano bene che l'architettura non è comparsa tutta in una volta. È proprio questo percorso di sperimentazione a interessarmi.
