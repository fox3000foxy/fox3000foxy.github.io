---
title: "Come ho usato GitHub per ospitare la mia raccolta musicale"
description: "Feed RSS, file statici, manifesto e sharding: un'architettura per distribuire musica senza un server applicativo."
date: 2026-12-09
tags:
  - github
  - rss
  - music
  - infrastructure
  - automation
authors:
  - fox3000foxy
author_pubkey: "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEoFS9I15CAZojXYc6NMqggEYGct9o9b3JnWdXWOtlzgs2lclmqw8adtWgXUeeBMRHvm5LoajQ+OcImaAyA8jwYA=="
author_sig: "BfrYUWWzlRzM7PbRi4mLlDTWRwlAV5PPUnID4Q8qyAjzaqD8y7o6xCnQ1nJSBkn0OhWdv1dKxIHC/fbFXhPtKg=="
---

Adoro programmare ascoltando musica. E mi piace anche trovare soluzioni a problemi che probabilmente potrei risolvere in modo molto più semplice.

Questa volta volevo sperimentare una raccolta musicale accessibile da un lettore compatibile con RSS, senza dover mantenere un server applicativo solo per distribuire file audio.

Trovo fantastico che un lettore musicale, un catalogo e un server di file non debbano per forza far parte di un unico prodotto. Possiamo separarli e usare formati aperti per farli comunicare.

Immaginate una raccolta di registrazioni che avete il diritto di distribuire, accessibile da diversi lettori, senza un account su una piattaforma musicale proprietaria e senza un abbonamento a un software per gestire la libreria. Il catalogo è portatile, i file rimangono in un formato standard e il lettore si può sostituire.

Perché RSS? Perché un lettore di podcast sa già recuperare un catalogo, mostrare i metadati e scaricare i file associati. Non avevo bisogno di reinventare tutto questo.

## Un catalogo che è solo un file XML

![Sharding RSS musicale: un manifest genera feed di catalogo che fanno riferimento a shard audio statici.](assets/editorial/music-rss-sharding.svg)

*Il catalogo è generato prima della riproduzione; feed e audio sono file statici.*


Un feed RSS di podcast contiene elementi con un titolo, metadati e un elemento `enclosure` che fa riferimento a un file audio. Il lettore recupera l'XML e poi richiede il file all'indirizzo indicato.

Catalogo e archivio possono quindi essere completamente separati. Il server che fornisce il feed non deve nemmeno ospitare i file audio.

Nel mio progetto, uno script Python genera l'RSS a partire da un manifesto JSON, `tracks.json`. Il manifesto rappresenta la raccolta e permette di recuperare le informazioni necessarie per generare il feed. Il formato audio utilizzato è M4A, dichiarato con il tipo MIME `audio/mp4`.

## Non avevo iniziato con gli shard

Il 10 novembre, la prima versione si basava su un repository sorgente e un feed RSS. In seguito ho sperimentato Cloudflare R2 per separare l'archiviazione audio dal catalogo. Il manifesto JSON è comparso durante questa fase, soprattutto per evitare di ricostruire alla cieca tutto lo stato a ogni aggiornamento.

Poi mi sono ritrovato a lavorare su VLC. Ho provato una playlist XSPF, un feed specifico con il nome dell'artista nel titolo e vari modi di presentare i metadati. Il comportamento del lettore non corrispondeva sempre a ciò che mi aspettavo: alcune colonne dipendevano dall'analisi del file audio, anziché dalle informazioni del feed.

Alla fine ho rimosso le varianti e mantenuto solo l'RSS. Poche ore dopo i primi commit, anche l'architettura di archiviazione era cambiata.

## Perché suddividere l'archiviazione?

Un sito statico con qualche file audio non è difficile da gestire. Una raccolta che cresce pone altre questioni: le dimensioni della distribuzione, il tempo necessario per recuperare i file e il costo di ripubblicare l'intero catalogo per una modifica minima.

Ho sperimentato un'architettura suddivisa in shard. Uno shard è semplicemente una partizione della raccolta, indipendente dalle altre. Il codice attuale usa gruppi da 100 brani, con una stima di circa 250 MB per gruppo. Si tratta comunque di una stima, perché le dimensioni dei file variano.

Il numero di una traccia ne determina la partizione. Le tracce già pubblicate non vengono ridistribuite a ogni aggiunta. È importante: un lettore che ha memorizzato un URL non dovrebbe vederlo cambiare solo perché è stato aggiunto un nuovo brano.

## Un manifesto invece di una moltitudine di cataloghi

Il manifesto centrale rimane la fonte di verità. Il feed principale contiene i riferimenti alle diverse partizioni; ogni partizione può anche avere il proprio frammento RSS.

Non serve un database sempre attivo per rispondere a una richiesta di riproduzione. Il catalogo viene generato in anticipo e poi il client legge file statici.

È una separazione che apprezzo molto: il lavoro complesso viene svolto durante la compilazione, non a ogni visita.

## Automatizzare gli aggiornamenti

GitHub Actions permette di confrontare due versioni del manifesto e individuare le partizioni modificate. Una variazione delle dimensioni, una nuova voce o un'eliminazione può attivare una ricostruzione mirata.

I workflow usano anche lo sparse checkout per recuperare solo i file necessari alla compilazione. Il risultato viene assemblato come artefatto statico, senza dover ricopiare tutti i file binari nella cronologia di ogni repository di pubblicazione.

Questa architettura mi ha insegnato soprattutto a distinguere l'archiviazione sorgente, il catalogo e gli artefatti distribuiti. Sono tre responsabilità diverse, anche se all'inizio possono sembrare la stessa cosa.

## I dettagli che richiedono più tempo del previsto

La prima distribuzione di una partizione ha rivelato un problema piuttosto banale: i nomi dei file. Spazi, caratteri Unicode e parentesi quadre non hanno tutti lo stesso significato per Git e per le espressioni glob.

La cronologia mostra diversi tentativi di recuperare i file, tra cui `git archive` e `git cat-file`. Alcuni erano troppo lenti con un clone parziale. Alla fine il codice è tornato allo sparse checkout, con una gestione esplicita dei caratteri speciali.

Esaminando le cronologie dei dieci repository di pubblicazione, trovo tre primi prototipi che hanno ricevuto quasi contemporaneamente le stesse correzioni. Gli altri sette sono comparsi solo dopo questa fase. Il primo repository di pubblicazione contiene dieci commit, i due successivi nove ciascuno e gli ultimi sette soltanto due ciascuno.

È piuttosto indicativo di come si è evoluto il progetto: provare un'architettura su alcune partizioni, correggere i problemi di compilazione e poi riutilizzare lo stesso modello per le altre. Il template condiviso evita di mantenere dieci implementazioni diverse.

Nei giorni seguenti ho continuato a correggere la sincronizzazione: un manifesto che non corrispondeva ancora al commit distribuito, duplicati dopo la rinumerazione e aggiornamenti che dovevano essere attivati confrontando lo stato desiderato con quello effettivamente pubblicato.

Il 29 novembre ho anche rielaborato le copertine, passando da miniature di 120 pixel a immagini di 1080 pixel. Il commit della migrazione indica che i dati audio sono rimasti identici bit per bit.

Al 3 dicembre, il repository sorgente contiene 80 commit. Sommando i 9 commit del catalogo pubblico e i 42 commit dei dieci repository di pubblicazione, si arriva a 131 commit distribuiti su dodici repository. Non è quindi un sistema che ho progettato alla perfezione fin dal primo tentativo, ma una serie di piccole correzioni che alla fine hanno portato a un'architettura coerente.

## Cosa farei per una raccolta duratura

GitHub Pages ha limiti di dimensioni, traffico e utilizzo. Distribuire i file su più siti non dà diritto a superare le quote o ad aggirare le condizioni del servizio. Per una raccolta consistente o un servizio di streaming permanente, è preferibile usare un archivio di oggetti o un hosting personale adeguato.

È inoltre essenziale distinguere tra possedere un file musicale e avere il diritto di ridistribuirlo. Un repository sorgente privato non rende privato un file pubblicato su un sito pubblico. Un'architettura del genere va riservata a registrazioni personali, opere con una licenza compatibile o file per i quali si sono ottenuti i diritti di distribuzione.

## La gratuità come scelta progettuale

Ciò che mi interessa in questo esperimento è ridurre il numero di componenti da mantenere e finanziare. Un feed RSS non richiede un server di calcolo sempre attivo. Per riprodurre un file audio statico non serve un'API personalizzata.

Per una piccola raccolta autorizzata possono bastare piani gratuiti adeguati. Per una raccolta più ampia, la stessa architettura si può spostare su un hosting personale o su un archivio di oggetti. Il principio rimane invariato, anche se cambiano i costi di archiviazione e larghezza di banda.

È anche una forma di indipendenza: il catalogo non è vincolato a un'applicazione specifica. Si può cambiare lettore o hosting senza reinventare l'intero sistema.

## Cosa mi porto da questa esperienza

La cosa più interessante di questo esperimento non è GitHub in sé. È vedere quanto possano essere utili tecnologie piuttosto datate come RSS quando vengono abbinate a moderni strumenti di automazione.

Un manifesto, un generatore XML e file statici bastano per costruire buona parte di un sistema di distribuzione. Non serve creare un'API per ogni problema.

Ed è proprio il genere di conoscenze che mi piace condividere gratuitamente: idee e scelte architetturali che altri possono riutilizzare nei propri progetti.
