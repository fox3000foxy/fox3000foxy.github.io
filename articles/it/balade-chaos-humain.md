---
title: "Ho provato a mettere il caos umano in equazioni"
description: "Come alcune formule matematiche, il caso e le imperfezioni possono dare l'impressione che un oggetto virtuale possieda una personalità."
date: 2026-12-17
tags: ["balade", "mathematics", "psychology", "javascript", "research"]
author_pubkey: "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEoFS9I15CAZojXYc6NMqggEYGct9o9b3JnWdXWOtlzgs2lclmqw8adtWgXUeeBMRHvm5LoajQ+OcImaAyA8jwYA=="
author_sig: "I2070sadFmabqxi43Geh4wdMWsoiLAeYowIdG940HHOWMDdUdl2IayEnDUh8gAERMETvGiQSMzyBwgUGY99VKQ=="
---

Sposta il mouse da un'estremità all'altra dello schermo. Ora prova a riprodurre esattamente lo stesso movimento.

Probabilmente raggiungerai la stessa destinazione, ma non riprodurrai perfettamente le accelerazioni, le esitazioni e le piccole correzioni del tuo primo gesto. Eppure, non hai l'impressione di risolvere un problema matematico particolarmente complesso.

È proprio questo che ho cercato di riprodurre con Balade.

![Balade, tema Ghost](assets/balade/balade_ghost_promo_1140x560.png)

Balade è un'estensione del browser che fa comparire piccoli cursori autonomi nelle pagine web. Si aggirano, ispezionano elementi, si seguono a vicenda, si urtano e possono perfino sembrare annoiati.

Serve a qualcosa? Non proprio. Ma dietro queste piccole frecce si nasconde una domanda che trovo affascinante: fino a che punto si può spingere la matematica prima di iniziare a percepire una personalità dietro qualche pixel?

## Il problema della perfezione

Per spostare un oggetto da un punto A a un punto B, la soluzione più evidente consiste nell'interpolare le sue coordinate. Matematicamente, è pulito. Visivamente, è terribilmente meccanico.

Si può aggiungere un'accelerazione e un rallentamento. Ma manca ancora qualcosa: il computer non manca il bersaglio, non ci ripensa e non ha alcun motivo di fare una deviazione.

Con ChatGPT e Claude ho esplorato diverse piste matematiche per riprodurre non solo il movimento, ma anche le imperfezioni che lo accompagnano. Una parte delle mie ricerche ha riguardato anche CursorSwarm, di cui ho documentato i meccanismi prima di realizzare la mia implementazione senza riutilizzare il suo codice.

E abbastanza rapidamente mi sono reso conto che alcune risposte esistevano da molto prima dei browser web.

## Nel 1954, qualcuno aveva già una parte della risposta

Paul Fitts studia la relazione tra velocità e precisione dei movimenti umani. Raggiungere un bersaglio richiede più tempo quando è lontano o piccolo.

In Balade uso una formulazione logaritmica di questa legge:

**T = (0,08 + 0,085 × log₂(1 + D/W)) / v**

D rappresenta la distanza, W la larghezza del bersaglio (al minimo 4 pixel) e v la velocità propria del cursore. La durata prima dell'applicazione di questa velocità è compresa tra 0,12 e 0,75 secondi.

Per un bersaglio di 24 pixel e una velocità unitaria, percorrere 100 pixel richiede circa 0,28 secondi, contro 0,51 secondi per 800 pixel. Otto volte più lontano, ma meno di due volte più tempo.

Si comincia a riprodurre un vincolo del sistema motorio umano senza riprodurre il cervello che lo controlla.

## La forma di un movimento

Sapere quanto dura un movimento non ci dice come eseguirlo.

Nel 1985, Tamar Flash e Neville Hogan pubblicano un modello di coordinazione del braccio umano basato sulla minimizzazione del jerk, la derivata dell'accelerazione. Per uno spostamento normalizzato con condizioni di riposo alle estremità, si ottiene questa funzione:

**s(t) = 10t³ - 15t⁴ + 6t⁵**

```javascript
function minimumJerk(t) {
    return t * t * t * (10 + t * (-15 + 6 * t));
}
```

Alcune moltiplicazioni bastano a produrre una progressione che accelera e poi rallenta dolcemente.

In Balade, la traiettoria è costruita a partire da archi di cerchio raccordati tangenzialmente. Si ottengono curve, S, uncini o ondulazioni. Una parametrizzazione per lunghezza d'arco permette di dissociare la forma del percorso dalla progressione temporale.

La geometria determina il percorso. Fitts determina la durata. Il minimum jerk determina la progressione. E ogni cursore può deformare questa progressione secondo la propria firma motoria.

![Dimostrazione animata di Balade](assets/balade/promo-ghost.gif)

Ma anche con tutto questo, i miei cursori potevano ancora sembrare artificiali. Erano troppo bravi.

## Insegnare a una macchina a sbagliare

Quando provi a raggiungere un piccolo pulsante, capita di superarlo prima di tornarci sopra. Ho quindi introdotto questa imperfezione: un cursore può mancare la destinazione, fermarsi brevemente e poi effettuare una correzione più precisa.

Se ogni cursore mancasse il bersaglio esattamente una volta, con esattamente la stessa ampiezza, avremmo semplicemente sostituito una perfezione meccanica con un'imperfezione meccanica.

Bisognava introdurre incertezza.

## L'entropia, o perché il caso non basta

Nel 1948, Claude Shannon introduce una misura dell'incertezza nella sua teoria dell'informazione:

**H(X) = -∑ pᵢ log₂(pᵢ)**

Immagina quattro traiettorie possibili. Se il cursore ne percorre sempre la stessa, l'entropia di questa scelta è nulla. Se tutte e quattro sono equiprobabili, vale due bit.

Massimizzare questa entropia renderebbe il nostro cursore più umano? No. Un cursore la cui posizione fosse completamente casuale a ogni fotogramma assomiglierebbe a un bug grafico.

Ciò che cerco si trova tra i due: un comportamento di cui si può comprendere la logica senza necessariamente poter prevedere ogni dettaglio.

La destinazione resta comprensibile, ma il modo di raggiungerla varia. I parametri individuali, i vincoli geometrici e gli stati interni strutturano questa variabilità.

Qui non misuro l'entropia reale dei movimenti umani, né dimostro un caos deterministico in senso matematico. L'entropia informazionale mi serve da quadro per riflettere sull'incertezza di questi comportamenti.

## Il vivente, questa strana resistenza al disordine

In [Le Jeu de la Vie 2.0](https://youtu.be/cKkFzGMfWA8?t=470), EGO presenta gli xenobot, strutture biologiche progettate a partire da cellule embrionali di Xenopus laevis. I lavori di Kriegman, Blackiston, Levin e Bongard associano progettazione algoritmica e fabbricazione biologica.

Verso 8 minuti e 50, EGO affronta in particolare l'iniezione di RNA messaggeri per orientare il differenziamento cellulare. Ma il passaggio che mi interessa di più arriva [verso 22 minuti e 20](https://youtu.be/cKkFzGMfWA8?t=1340), quando parla di entropia.

Una cellula mantiene la propria organizzazione, ripara le proprie strutture e spende energia per preservare il proprio funzionamento. Il vivente mantiene localmente ordine scambiando materia ed energia con l'ambiente, senza contraddire il secondo principio della termodinamica.

Ovviamente non sto paragonando i miei oggetti JavaScript a organismi biologici.

Ma questa riflessione mi interessa per un altro motivo: in Balade cerco di mantenere una coerenza comportamentale nonostante l'introduzione permanente di incertezza.

L'entropia termodinamica e l'entropia informazionale non sono intercambiabili. Tuttavia, qui ci portano a riflettere su una domanda comune: come può un'organizzazione persistere in mezzo alle fluttuazioni?

## Dare una personalità a una variabile

![I cursori del tema Classic](assets/balade/theme-classic.png)

In Balade, alcuni cursori sono più veloci, altri più esitanti. Alcuni seguono i loro congeneri, mentre altri preferiscono restare soli.

Possiedono firme motorie, temperamenti, ruoli sociali, umori e abitudini. Tecnicamente si parla sempre di parametri, probabilità e piccole macchine a stati.

Un cursore impaziente non prova alcuna impazienza. Un cursore solitario non prova alcuna solitudine.

Tuttavia, se un cursore è sistematicamente più energico degli altri, si comincia a riconoscerlo dal suo modo di muoversi. Una personalità completamente casuale non sarebbe una personalità, ma una successione di comportamenti senza continuità.

Anche le interazioni collettive si ispirano ai lavori di Craig Reynolds sui comportamenti autonomi. Regole locali possono produrre configurazioni collettive senza che un direttore d'orchestra controlli ogni spostamento. Una molla smorzata permette in particolare di simulare alcune spinte.

## Simulare la noia

Come far capire a un cursore che ha ispezionato abbastanza un elemento?

Balade usa una nozione di sazietà. Più un elemento viene visitato, meno diventa interessante. Questa sazietà diminuisce progressivamente, su una scala di dieci minuti. Un elemento mai esplorato diventa relativamente più attraente.

Il cursore può sembrare perdere interesse per un pulsante, partire a esplorare altro e poi tornare più tardi.

Non ha coscienza di annoiarsi. Non ho bisogno di riprodurre la noia stessa, solo alcune delle sue manifestazioni osservabili.

Le catene di Markov di ordine uno permettono anche di apprendere localmente sequenze di clic e anticipare alcune destinazioni. I clic e le battiture fantasma dei cursori restano simulazioni visive: non modificano i campi della pagina.

![Balade, tema Field Notebook](assets/balade/theme-field-notebook.png)

## Qualche triangolo e un cerchio

Nel 1944, Fritz Heider e Marianne Simmel presentano ai partecipanti un'animazione composta da forme geometriche semplici.

Nessun viso, nessun dialogo. Solo movimenti.

Eppure, i partecipanti descrivono spontaneamente storie, attribuiscono intenzioni alle forme e interpretano le loro interazioni come relazioni sociali.

Nella geometria di un triangolo non c'è nulla che possa provare rabbia. È l'osservatore a costruire questa interpretazione a partire dal movimento.

Oltre 80 anni dopo, trovo questa esperienza particolarmente pertinente quando si parla di personaggi virtuali o perfino di semplici cursori del mouse.

## Perché ci si affeziona ai pixel?

È proprio il titolo di un altro video di EGO: [Perché ci si affeziona ai pixel?](https://youtu.be/lQsNrwK9Esk).

Ci si può affezionare a un personaggio fittizio, a una creatura virtuale o a un oggetto a cui si è dato un nome, anche se si sa che non possiede alcuna coscienza.

Il fatto di conoscere la natura artificiale di qualcosa non ci impedisce di attribuirle caratteristiche umane. È ciò che viene chiamato antropomorfismo.

In Balade, un cursore non ha nemmeno un viso. Non ha bisogno di sorridere per sembrare gioioso, né di parlare per sembrare impaziente.

Si muove. E il nostro cervello fa una parte del resto.

Una parte della personalità che si percepisce non si trova direttamente nel codice sorgente. Si trova nell'interpretazione che si fa della sua esecuzione.

![Balade, tema Clay Pebbles](assets/balade/theme-clay-pebbles.png)

## E l'intelligenza artificiale in tutto questo?

C'è qualcosa di piuttosto ironico nel fatto che ho usato due intelligenze artificiali per sviluppare un sistema che non usa alcuna rete neurale.

ChatGPT e Claude mi hanno accompagnato nell'esplorazione dei modelli matematici, nella formulazione delle ipotesi e nelle sperimentazioni.

Ma una volta che Balade viene eseguito nel tuo browser, nessun LLM decide la prossima azione di un cursore. Nessuna inferenza remota, nessun modello generativo. Solo matematica classica, stati, interazioni e caso.

L'intelligenza artificiale ha partecipato alla progettazione del sistema, non al suo funzionamento.

## Perfino il caos deve essere efficiente

Ovviamente bisognava che tutto questo girasse in un browser senza trasformare ogni pagina web in un benchmark della CPU.

Su un banco di 200.000 gesti di 24 passaggi ciascuno, sono state valutate diverse sostituzioni:

| Ottimizzazione | Risultato nel benchmark |
| --- | --- |
| Rotazione iterativa della direzione | Circa 4 volte più veloce |
| Curve di progressione precalcolate | Eliminazione delle potenze per fotogramma |
| Triplo angolo senza atan2 | Circa 3 volte più veloce |
| Distanze al quadrato | Circa 2 volte più veloce |
| Tabella dei seni | Circa 3 volte più lenta, scartata |

Un'ottimizzazione matematicamente seducente non è necessariamente un'ottimizzazione informatica. Bisogna misurare. Questi risultati riguardano le operazioni testate, non un'accelerazione globale dell'estensione.

## Il paper scientifico

Ho voluto documentare questa sperimentazione altrimenti che tramite un README GitHub. Ho quindi redatto un paper intitolato **Balade: Come piccole frecce hanno imparato a sembrare vive**.

Illustra in dettaglio i modelli matematici, le loro costanti, i comportamenti implementati, gli esperimenti di performance e gli errori incontrati durante lo sviluppo. Si tratta di un lavoro indipendente, non sottoposto a revisione tra pari.

- [Leggi il paper in francese (PDF)](https://github.com/fox3000foxy/balade-extension/releases/latest/download/balade.fr.pdf)
- [Read the paper in English (PDF)](https://github.com/fox3000foxy/balade-extension/releases/latest/download/balade.en.pdf)
- [Sorgenti LaTeX](https://github.com/fox3000foxy/balade-extension/tree/main/paper)
- [Sito di Balade e dimostrazioni](https://fox3000foxy.github.io/balade-extension/)
- [Spiegazioni interattive dei modelli](https://fox3000foxy.github.io/balade-extension/how-it-works.html)

## In definitiva, che cosa ho realmente riprodotto?

Non ho riprodotto un cervello umano. Non ho creato coscienza. Non ho nemmeno dimostrato che le mie traiettorie fossero statisticamente indistinguibili da quelle di un vero utente.

Ho semplicemente cercato di riprodurre abbastanza caratteristiche del movimento e del comportamento umano perché un oggetto virtuale possa sembrare animato da qualcosa.

Il codice non prova nulla. Le variabili non pensano. I cursori non hanno alcuna coscienza della propria esistenza.

Ma se uno di loro venisse a sparire dopo aver passato diverse ore ad aggirarsi sullo schermo, noteresti la sua assenza?

E se sì, che cosa ti mancherebbe esattamente?

Qualche pixel?

O la personalità che gli avevi dato?

## Fonti e riferimenti

- Fitts (1954), [The Information Capacity of the Human Motor System in Controlling the Amplitude of Movement](https://doi.org/10.1037/h0055392).
- Shannon (1948), [A Mathematical Theory of Communication](https://doi.org/10.1002/j.1538-7305.1948.tb01338.x).
- Flash e Hogan (1985), [The Coordination of Arm Movements: An Experimentally Confirmed Mathematical Model](https://doi.org/10.1523/JNEUROSCI.05-07-01688.1985).
- Heider e Simmel (1944), [An Experimental Study of Apparent Behavior](https://doi.org/10.2307/1416950).
- Reynolds (1987), [Flocks, Herds and Schools](https://doi.org/10.1145/37401.37406).
- Reynolds (1999), [Steering Behaviors For Autonomous Characters](https://www.red3d.com/cwr/steer/).
- Nass e Moon (2000), [Machines and Mindlessness](https://doi.org/10.1111/0022-4537.00153).
- Epley, Waytz e Cacioppo (2007), [On Seeing Human](https://doi.org/10.1037/0033-295X.114.4.864).
- Kriegman, Blackiston, Levin e Bongard (2020), [A scalable pipeline for designing reconfigurable organisms](https://doi.org/10.1073/pnas.1910837117).
- EGO, [Le Jeu de la Vie 2.0](https://youtu.be/cKkFzGMfWA8) e [Perché ci si affeziona ai pixel?](https://youtu.be/lQsNrwK9Esk).
- Fox3000foxy, [Balade: Come piccole frecce hanno imparato a sembrare vive](https://github.com/fox3000foxy/balade-extension/releases/latest/download/balade.fr.pdf).
- [Note di ricerca su CursorSwarm](https://github.com/fox3000foxy/balade-extension/blob/main/docs/research.fr.md).
- [Codice sorgente di Balade](https://github.com/fox3000foxy/balade-extension).
