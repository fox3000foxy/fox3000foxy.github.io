---
title: "AuroFlow: e se GitHub Actions potesse ospitare una macchina virtuale Windows?"
description: "Un esperimento di virtualizzazione con QEMU/KVM, Windows, GitHub Actions e archiviazione persistente su Hugging Face."
date: 2026-12-09
tags:
  - github
  - virtualization
  - open-source
  - infrastructure
authors:
  - fox3000foxy
author_pubkey: "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEoFS9I15CAZojXYc6NMqggEYGct9o9b3JnWdXWOtlzgs2lclmqw8adtWgXUeeBMRHvm5LoajQ+OcImaAyA8jwYA=="
author_sig: "3X2T3ApgQ1KAjyEzOtweJ5dbOOwsV5w1Fa5RFeY9y36KQQMEt11gdEyR7Qn9OkK6FCeEwBpLA8n3/JWWOEWk5g=="
---

Probabilmente conoscete GitHub Actions per compilare un progetto, eseguire test o distribuire un sito web. Ma, in fondo, cos'è un runner di GitHub Actions? È una macchina sulla quale è possibile eseguire codice per un periodo limitato.

E se il programma da eseguire fosse semplicemente un hypervisor?

Immaginate di poter provare un vero sistema Windows senza acquistare una seconda macchina, senza noleggiare un server per un anno e senza dover mantenere un hypervisor in casa. E, soprattutto, di poter studiare il codice che rende possibile tutto questo.

Ciò che mi affascina è che i componenti necessari esistevano già: GitHub Actions per l'esecuzione, QEMU per la virtualizzazione, RDP per l'interazione e QCOW2 per la persistenza. Presi singolarmente, niente di rivoluzionario. Insieme, permettono di ripensare a ciò che un ambiente di integrazione continua può fare nell'ambito di una sperimentazione autorizzata.

È il genere di domanda che adoro pormi. Non necessariamente perché la soluzione sia più pratica di un VPS, ma perché mi piace capire fino a che punto si può spingere una tecnologia. È così che è nato [AuroFlow](https://github.com/fox3000foxy/auroflow).

## All'inizio non esisteva nemmeno AuroFlow

Ripercorrendo la cronologia Git, trovo 85 commit tra il 26 e il 27 novembre: 32 per il motore e 53 per l'interfaccia. Il primo commit del motore risale al 26 novembre alle 10:22, ora francese. Il progetto si chiamava ancora Windows Golden e non c'era alcuna dashboard.

Alle 10:31 compare il primo workflow autonomo. Pochi minuti dopo, sto già lavorando alla persistenza e all'arresto corretto. Seguono le cache, il tunnel RDP e le correzioni per i processi che non terminano come dovrebbero.

Non ha funzionato tutto al primo tentativo. Ho provato, in particolare, a mettere in cache i pacchetti APT, ho sostituito una prima implementazione difettosa e infine ho eliminato quell'ottimizzazione. A volte è più interessante rimuovere codice che aggiungerne.

Alle 14:06 compare il primo Windows Golden Panel in un repository separato. La mattina seguente il progetto diventa AuroFlow. L'interfaccia si evolve poi in una dashboard capace di individuare i workspace e mostrare le risorse della VM.

Ecco alcune tracce di questa evoluzione nel motore: [primo workflow](https://github.com/fox3000foxy/auroflow-engine/commit/b138c0c), [persistenza QCOW2](https://github.com/fox3000foxy/auroflow-engine/commit/e53ec3f), [rimozione della cache APT](https://github.com/fox3000foxy/auroflow-engine/commit/e235c0e).

## Una macchina virtuale in un workflow

![Architettura AuroFlow: un runner temporaneo GitHub Actions avvia una VM Windows, offre RDP e salva le modifiche QCOW2 per ripristinarle.](assets/editorial/auroflow-architecture.svg)

*Workflow, accesso remoto e persistenza compongono il ciclo di vita della VM.*


L'idea è avviare una vera macchina virtuale con Windows 10 IoT Enterprise LTSC 2021 su un runner Linux, usando QEMU e l'accelerazione hardware KVM. Non è una simulazione di desktop nel browser: Windows viene eseguito davvero all'interno di una macchina virtuale.

Il motore del progetto, [auroflow-engine](https://github.com/fox3000foxy/auroflow-engine), prepara l'ambiente, recupera l'immagine del disco e avvia QEMU. I driver VirtIO sono già installati nell'immagine di riferimento, che pesa 4,82 GiB una volta compressa.

Il vantaggio di KVM è che non occorre emulare via software ogni istruzione del processore. Il sistema guest può sfruttare la virtualizzazione hardware quando il runner la mette a disposizione. La differenza è notevole se si vuole qualcosa di più di una schermata di avvio di Windows.

## Ma come si accede al desktop?

Una macchina virtuale in esecuzione su un runner remoto è una bella cosa. Poterci interagire è ancora meglio.

Uso RDP per accedere al desktop Windows e ngrok per stabilire la connessione di rete. La dashboard recupera lo stato della sessione e consente di generare un file di connessione RDP. L'indirizzo di connessione viene cifrato con una chiave pubblica Curve25519; la chiave privata rimane nel browser.

Questa cifratura, naturalmente, non sostituisce l'autenticazione di Windows. È necessario proteggere l'account guest con una password robusta e limitare l'accesso alla rete. Un tunnel non è una garanzia di sicurezza.

## Il problema delle macchine effimere

Il runner scompare al termine del workflow. Se modifico un file in Windows, installo un programma o cambio un'impostazione, non posso quindi contare sul disco del runner per ritrovare quelle modifiche.

Avrei potuto salvare un'immagine completa a ogni arresto. Ma trasferire diversi gigabyte per pochi file modificati non mi convinceva molto.

QCOW2 permette di creare un disco differenziale che fa riferimento a un'immagine di base immutabile. Le scritture di Windows finiscono in questo livello, anziché nell'immagine originale. Durante l'arresto corretto, il motore comprime il nuovo livello con Zstandard e lo salva in un dataset privato di Hugging Face, insieme agli stati UEFI e TPM.

Al successivo avvio, ripristina la catena di livelli prima di avviare Windows. È disponibile anche un'operazione di consolidamento: in un test documentato, tre livelli per un totale di 1090,3 MiB sono stati ridotti a 998,1 MiB, con una riduzione dell'8,5%, verificando il ripristino e l'avvio.

## La cache conviene davvero?

I primi benchmark del motore indicano 52,79 secondi per preparare l'immagine senza cache. Con la cache, la preparazione vera e propria scende a 3,46 secondi. Sembra incredibile, finché non si considerano i circa 39 secondi necessari anche per ripristinare la cache.

Nel complesso si passa quindi da 52,79 a circa 42,46 secondi, con una riduzione vicina al 20%. Non si tratta di misurazioni dell'avvio completo di Windows. Tengo molto a questa distinzione, perché un benchmark che ignora il costo del lavoro spostato altrove può dare un'impressione piuttosto fuorviante.

![Tempi storici di preparazione AuroFlow: 52,79 s senza cache contro 42,46 s includendo il ripristino.](assets/editorial/auroflow-benchmark.svg)

*Il totale include circa 39 s di ripristino e 3,46 s di preparazione; non è l’avvio completo di Windows.*

Il primo salvataggio differenziale documentato richiede circa 17 secondi. Il workflow riserva una finestra per questa operazione: con una durata massima configurata di 300 minuti, richiede un arresto ACPI dopo 287 minuti. Se l'arresto corretto non riesce, preferisce non pubblicare un disco potenzialmente incoerente.

La cache APT, invece, è stata infine rimossa: 42 righe eliminate e due aggiunte. A dimostrazione che ottimizzare non significa necessariamente accumulare meccanismi di cache.

Le misurazioni originali sono documentate nel [README del motore](https://github.com/fox3000foxy/auroflow-engine#caching-and-performance).

## Una dashboard senza server applicativo

Non volevo aggiungere un server permanente solo per avviare un workflow. La dashboard Astro comunica quindi direttamente con le API di GitHub e Hugging Face. Un piccolo Cloudflare Worker fa da intermediario per il Device Flow di GitHub, i cui endpoint OAuth non consentono richieste CORS dal browser.

La correzione del relay CORS, il primo giorno, ha richiesto modifiche in sette file e l'aggiunta di test. Il giorno seguente è stata integrata la cifratura delle sessioni su entrambi i lati, nel motore e nell'interfaccia, prima di rendere obbligatorie le sessioni cifrate.

Lo stato visualizzato non dipende soltanto da quello del workflow: tiene conto della fase effettivamente in esecuzione. Una VM che sta scaricando il disco non è ancora pronta, anche se GitHub indica che il job è in corso.

La dashboard distingue quindi tra avvio, disponibilità, arresto e salvataggio. Verifica inoltre che le informazioni di connessione corrispondano al workflow attivo.

## I limiti dell'esperimento

AuroFlow rimane un esperimento di virtualizzazione in un ambiente CI. Si applicano quote, durate massime, disponibilità di KVM e condizioni d'uso dei servizi. GitHub Actions non è un servizio VPS gratuito e illimitato. Questo tipo di esperimento va riservato agli usi autorizzati, rispettando le licenze di Windows e utilizzando un'infrastruttura adeguata per un desktop remoto permanente.

Un'interruzione improvvisa può anche impedire il salvataggio dell'ultimo livello. La persistenza non garantisce protezione da qualsiasi perdita di dati.

## Cosa mi piace davvero di questa idea

Spesso associamo l'accesso a un'infrastruttura informatica a un abbonamento. Eppure, per imparare, provare un hypervisor o capire la persistenza di un sistema, non è necessariamente necessario possedere tutta quell'infrastruttura.

AuroFlow illustra questa idea: usare risorse già disponibili per creare un ambiente sperimentale, con software open source che chiunque può studiare. I piani gratuiti possono rendere accessibili questi esperimenti senza costi aggiuntivi, purché l'uso rispetti i relativi limiti e condizioni. Il software, invece, non deve per forza diventare un abbonamento.

Non è una nuova invenzione nel campo della virtualizzazione. È un modo diverso di mettere insieme gli strumenti, ed è proprio questo che trovo fantastico.

## Perché condividere tutto questo?

Avrei potuto tenere questo progetto per me. Ma ciò che amo dell'open source è che chiunque possa leggere il motore, capire le scelte tecniche e magari trovare una soluzione migliore della mia.

Quello che mi interessa qui non è vendere una macchina virtuale. È mostrare che un workflow può anche diventare un laboratorio di virtualizzazione e condividere ciò che ho imparato costruendo questo sistema.

- [AuroFlow, la dashboard](https://github.com/fox3000foxy/auroflow)
- [AuroFlow Engine](https://github.com/fox3000foxy/auroflow-engine)
