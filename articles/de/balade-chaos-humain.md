---
title: "Ich habe versucht, menschliches Chaos in Gleichungen zu packen"
description: "Wie ein paar mathematische Formeln, Zufall und Unvollkommenheiten den Eindruck erwecken können, ein virtuelles Objekt besitze eine Persönlichkeit."
date: 2026-12-17
tags: ["balade", "mathematics", "psychology", "javascript", "research"]
author_pubkey: "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEoFS9I15CAZojXYc6NMqggEYGct9o9b3JnWdXWOtlzgs2lclmqw8adtWgXUeeBMRHvm5LoajQ+OcImaAyA8jwYA=="
author_sig: "I9km/kQa1kn0CMeMqWYyVi7uh1U31xeaXBEtrS+3Nu06zknq3R2m+OUnhf2TqkOOUURM55lFOcoAo4pzS4TEGg=="
---

Bewege deine Maus von einem Ende deines Bildschirms zum anderen. Jetzt versuche, genau dieselbe Bewegung zu reproduzieren.

Du wirst wahrscheinlich dasselbe Ziel erreichen, aber du wirst die Beschleunigungen, Zögerungen und kleinen Korrekturen deiner ersten Geste nicht perfekt reproduzieren. Und trotzdem hast du nicht das Gefühl, ein besonders komplexes mathematisches Problem zu lösen.

Genau das habe ich versucht, mit Balade zu reproduzieren.

![Balade, Ghost-Theme](assets/balade/balade_ghost_promo_1140x560.png)

Balade ist eine Browser-Erweiterung, die kleine autonome Cursor auf Webseiten erscheinen lässt. Sie streifen umher, inspizieren Elemente, folgen einander, stoßen einander an und können sogar gelangweilt wirken.

Ist das zu irgendetwas gut? Nicht wirklich. Aber hinter diesen kleinen Pfeilen verbirgt sich eine Frage, die ich faszinierend finde: Wie weit kann man mit Mathematik gehen, bevor man hinter ein paar Pixeln eine Persönlichkeit zu erkennen beginnt?

## Das Problem der Perfektion

Um ein Objekt von einem Punkt A zu einem Punkt B zu bewegen, besteht die offensichtlichste Lösung darin, seine Koordinaten zu interpolieren. Mathematisch ist das sauber. Visuell ist es furchtbar mechanisch.

Man kann Beschleunigung und Abbremsung hinzufügen. Aber es fehlt noch etwas: Der Computer verfehlt sein Ziel nicht, entscheidet sich nicht um und hat keinen Grund, einen Umweg zu machen.

Mit ChatGPT und Claude habe ich verschiedene mathematische Ansätze erkundet, um nicht nur die Bewegung, sondern auch die Unvollkommenheiten, die sie begleiten, zu reproduzieren. Ein Teil meiner Forschung betraf auch CursorSwarm, dessen Mechanismen ich dokumentiert habe, bevor ich meine eigene Implementierung realisiert habe, ohne seinen Code wiederzuverwenden.

Und ziemlich schnell wurde mir klar, dass einige Antworten schon lange vor den Webbrowsern existierten.

## 1954 hatte jemand schon einen Teil der Antwort

Paul Fitts untersucht den Zusammenhang zwischen Geschwindigkeit und Präzision menschlicher Bewegungen. Ein Ziel zu erreichen dauert länger, wenn es weit entfernt oder klein ist.

In Balade verwende ich eine logarithmische Formulierung dieses Gesetzes:

**T = (0,08 + 0,085 × log₂(1 + D/W)) / v**

D steht für die Distanz, W für die Breite des Ziels (mindestens 4 Pixel) und v für die Eigengeschwindigkeit des Cursors. Die Dauer vor Anwendung dieser Geschwindigkeit ist auf Werte zwischen 0,12 und 0,75 Sekunden begrenzt.

Für ein Ziel von 24 Pixeln und eine Einheitsgeschwindigkeit dauert es etwa 0,28 Sekunden, 100 Pixel zurückzulegen, verglichen mit 0,51 Sekunden für 800 Pixel. Achtmal weiter entfernt, aber weniger als zweimal so lange.

Wir beginnen, eine Einschränkung des menschlichen motorischen Systems zu reproduzieren, ohne das Gehirn zu reproduzieren, das es kontrolliert.

## Die Form einer Bewegung

Zu wissen, wie lange eine Bewegung dauert, sagt uns nicht, wie man sie ausführt.

1985 veröffentlichen Tamar Flash und Neville Hogan ein Modell der Koordination des menschlichen Arms, das auf der Minimierung des Jerk beruht, der Ableitung der Beschleunigung. Für eine normalisierte Verschiebung mit Ruhebedingungen an den Endpunkten erhält man diese Funktion:

**s(t) = 10t³ - 15t⁴ + 6t⁵**

```javascript
function minimumJerk(t) {
    return t * t * t * (10 + t * (-15 + 6 * t));
}
```

Ein paar Multiplikationen genügen, um einen Fortschritt zu erzeugen, der sanft beschleunigt und dann abbremst.

In Balade wird die Flugbahn aus tangential verbundenen Kreisbögen aufgebaut. Man erhält Kurven, S-Formen, Haken oder Wellen. Eine Parametrisierung nach Bogenlänge erlaubt es, die Form des Weges vom zeitlichen Fortschritt zu trennen.

Die Geometrie bestimmt den Weg. Fitts bestimmt die Dauer. Der Minimum Jerk bestimmt den Fortschritt. Und jeder Cursor kann diesen Fortschritt gemäß seiner eigenen motorischen Signatur verformen.

![Animierte Demonstration von Balade](assets/balade/promo-ghost.gif)

Aber selbst mit all dem konnten meine Cursor noch künstlich wirken. Sie waren zu gut.

## Einer Maschine beibringen, sich zu irren

Wenn du versuchst, einen kleinen Button zu erreichen, kann es sein, dass du ihn überholst, bevor du zu ihm zurückkehrst. Also habe ich diese Unvollkommenheit eingeführt: Ein Cursor kann sein Ziel verfehlen, kurz anhalten und dann eine präzisere Korrektur durchführen.

Wenn jeder Cursor sein Ziel genau einmal, mit genau derselben Amplitude verfehlte, hätten wir einfach eine mechanische Perfektion durch eine mechanische Unvollkommenheit ersetzt.

Es musste Unsicherheit eingeführt werden.

## Entropie, oder warum Zufall nicht genügt

1948 führt Claude Shannon in seiner Informationstheorie ein Maß für Unsicherheit ein:

**H(X) = -∑ pᵢ log₂(pᵢ)**

Stell dir vier mögliche Flugbahnen vor. Wenn der Cursor immer dieselbe nimmt, ist die Entropie dieser Wahl null. Wenn alle vier gleich wahrscheinlich sind, beträgt sie zwei Bit.

Würde die Maximierung dieser Entropie unseren Cursor menschlicher machen? Nein. Ein Cursor, dessen Position bei jedem Bild völlig zufällig wäre, würde wie ein Grafikfehler aussehen.

Was ich suche, liegt zwischen den beiden: ein Verhalten, dessen Logik man verstehen kann, ohne notwendigerweise jedes Detail vorhersagen zu können.

Das Ziel bleibt verständlich, aber die Art, es zu erreichen, variiert. Individuelle Parameter, geometrische Einschränkungen und interne Zustände strukturieren diese Variabilität.

Ich messe hier nicht die echte Entropie menschlicher Bewegungen, und ich beweise auch kein deterministisches Chaos im mathematischen Sinne. Die informationelle Entropie dient mir als Rahmen, um über die Unsicherheit dieser Verhaltensweisen nachzudenken.

## Das Lebendige, diese seltsame Resistenz gegen Unordnung

In [Le Jeu de la Vie 2.0](https://youtu.be/cKkFzGMfWA8?t=470) stellt EGO Xenobots vor, biologische Strukturen, die aus embryonalen Zellen von Xenopus laevis entworfen wurden. Die Arbeiten von Kriegman, Blackiston, Levin und Bongard verbinden algorithmisches Design und biologische Herstellung.

Gegen 8 Minuten 50 behandelt EGO unter anderem die Injektion von Messenger-RNAs, um die Zelldifferenzierung zu steuern. Aber die Passage, die mich am meisten interessiert, kommt [gegen 22 Minuten 20](https://youtu.be/cKkFzGMfWA8?t=1340), wenn er über Entropie spricht.

Eine Zelle erhält ihre Organisation aufrecht, repariert ihre Strukturen und verbraucht Energie, um ihre Funktionsweise zu erhalten. Lebendiges erhält lokal Ordnung, indem es Materie und Energie mit seiner Umgebung austauscht, ohne dem zweiten Hauptsatz der Thermodynamik zu widersprechen.

Ich vergleiche meine JavaScript-Objekte natürlich nicht mit biologischen Organismen.

Aber diese Überlegung interessiert mich aus einem anderen Grund: In Balade versuche ich, trotz der permanenten Einführung von Unsicherheit eine Verhaltenskoherenz aufrechtzuerhalten.

Thermodynamische Entropie und informationelle Entropie sind nicht austauschbar. Sie führen uns hier jedoch zu einer gemeinsamen Frage: Wie kann eine Organisation inmitten von Schwankungen bestehen?

## Einer Variablen eine Persönlichkeit geben

![Die Cursor des Classic-Themes](assets/balade/theme-classic.png)

In Balade sind manche Cursor schneller, andere zögerlicher. Manche folgen ihren Artgenossen, während andere lieber allein bleiben.

Sie besitzen motorische Signaturen, Temperamente, soziale Rollen, Stimmungen und Gewohnheiten. Technisch sprechen wir immer noch von Parametern, Wahrscheinlichkeiten und kleinen Zustandsmaschinen.

Ein ungeduldiger Cursor empfindet keine Ungeduld. Ein einsamer Cursor empfindet keine Einsamkeit.

Und doch beginnen wir, einen Cursor an seiner Art sich zu bewegen zu erkennen, wenn er systematisch energischer ist als die anderen. Eine völlig zufällige Persönlichkeit wäre keine Persönlichkeit, sondern eine Abfolge von Verhaltensweisen ohne Kontinuität.

Kollektive Interaktionen sind auch von Craig Reynolds' Arbeiten über autonome Verhaltensweisen inspiriert. Lokale Regeln können kollektive Konfigurationen erzeugen, ohne dass ein Dirigent jede Bewegung kontrolliert. Eine gedämpfte Feder erlaubt es insbesondere, bestimmte Anstöße zu simulieren.

## Langeweile simulieren

Wie bringt man einem Cursor bei zu verstehen, dass er ein Element genug inspiziert hat?

Balade verwendet einen Begriff von Sättigung. Je mehr ein Element besucht wird, desto weniger interessant wird es. Diese Sättigung nimmt allmählich ab, auf einer Skala von zehn Minuten. Ein nie erkundetes Element wird relativ attraktiver.

Der Cursor kann scheinbar das Interesse an einem Button verlieren, losziehen und etwas anderes erkunden und dann später zurückkehren.

Er ist sich nicht bewusst, sich zu langweilen. Ich muss nicht die Langeweile selbst reproduzieren, nur einige ihrer beobachtbaren Manifestationen.

Markov-Ketten erster Ordnung ermöglichen es ebenfalls, lokal Klicksequenzen zu lernen und bestimmte Ziele vorherzusehen. Die Geister-Klicks und -Tastenschläge der Cursor bleiben visuelle Simulationen: Sie verändern die Felder der Seite nicht.

![Balade, Field-Notebook-Theme](assets/balade/theme-field-notebook.png)

## Ein paar Dreiecke und ein Kreis

1944 präsentieren Fritz Heider und Marianne Simmel den Teilnehmern eine Animation aus einfachen geometrischen Formen.

Keine Gesichter, kein Dialog. Nur Bewegungen.

Und trotzdem beschreiben die Teilnehmer spontan Geschichten, schreiben den Formen Absichten zu und interpretieren ihre Interaktionen als soziale Beziehungen.

Es gibt nichts in der Geometrie eines Dreiecks, das Wut empfinden könnte. Es ist der Beobachter, der diese Interpretation aus der Bewegung aufbaut.

Mehr als 80 Jahre später finde ich dieses Experiment besonders relevant, wenn man von virtuellen Figuren oder sogar von einfachen Mauscursoren spricht.

## Warum hängen wir an Pixeln?

Das ist genau der Titel eines anderen Videos von EGO: [Pourquoi est-ce qu'on s'attache à des pixels ?](https://youtu.be/lQsNrwK9Esk).

Man kann sich an eine fiktive Figur, eine virtuelle Kreatur oder ein Objekt hängen, dem man einen Namen gegeben hat, selbst wenn man weiß, dass es kein Bewusstsein besitzt.

Zu wissen, dass etwas künstlich ist, hindert uns nicht daran, ihm menschliche Eigenschaften zuzuschreiben. Das ist insbesondere das, was man Anthropomorphismus nennt.

In Balade hat ein Cursor nicht einmal ein Gesicht. Er muss nicht lächeln, um glücklich zu wirken, noch sprechen, um ungeduldig zu wirken.

Er bewegt sich. Und unser Gehirn macht einen Teil des Restes.

Ein Teil der Persönlichkeit, die wir wahrnehmen, befindet sich nicht direkt im Quellcode. Er befindet sich in der Interpretation, die wir von seiner Ausführung machen.

![Balade, Clay-Pebbles-Theme](assets/balade/theme-clay-pebbles.png)

## Und künstliche Intelligenz in all dem?

Es gibt etwas ziemlich Ironisches daran, dass ich zwei künstliche Intelligenzen benutzt habe, um ein System zu entwickeln, das kein neuronales Netz verwendet.

ChatGPT und Claude haben mich bei der Erkundung mathematischer Modelle, der Formulierung von Hypothesen und den Experimenten begleitet.

Aber sobald Balade in deinem Browser läuft, entscheidet kein LLM über die nächste Aktion eines Cursors. Keine entfernte Inferenz, kein generatives Modell. Nur klassische Mathematik, Zustände, Interaktionen und Zufall.

Künstliche Intelligenz hat an der Konzeption des Systems teilgenommen, nicht an seinem Funktionieren.

## Selbst Chaos muss performant sein

Natürlich musste all dies in einem Browser laufen, ohne jede Webseite in einen CPU-Benchmark zu verwandeln.

Auf einer Bank von 200.000 Gesten mit jeweils 24 Schritten wurden mehrere Substitutionen bewertet:

| Optimierung | Ergebnis im Benchmark |
| --- | --- |
| Iterative Kursrotation | Etwa 4-mal schneller |
| Vorgeberechnete Fortschrittskurven | Wegfall der Potenzen pro Bild |
| Triple-Angle ohne atan2 | Etwa 3-mal schneller |
| Quadratische Distanzen | Etwa 2-mal schneller |
| Sinustabelle | Etwa 3-mal langsamer, verworfen |

Eine mathematisch verlockende Optimierung ist nicht notwendigerweise eine Informatik-Optimierung. Man muss messen. Diese Ergebnisse betreffen die getesteten Operationen, keine globale Beschleunigung der Erweiterung.

## Das wissenschaftliche Paper

Ich wollte diese Experimentierung anders dokumentieren als über eine GitHub-README. Also habe ich ein Paper mit dem Titel **Balade: Wie kleine Pfeile lernten, lebendig zu wirken** verfasst.

Es beschreibt im Detail die mathematischen Modelle, ihre Konstanten, die implementierten Verhaltensweisen, die Performance-Experimente und die während der Entwicklung gemachten Fehler. Es handelt sich um eine unabhängige Arbeit, nicht peer-reviewt.

- [Das Paper auf Französisch lesen (PDF)](https://github.com/fox3000foxy/balade-extension/releases/latest/download/balade.fr.pdf)
- [Das Paper auf Englisch lesen (PDF)](https://github.com/fox3000foxy/balade-extension/releases/latest/download/balade.en.pdf)
- [LaTeX-Quellen](https://github.com/fox3000foxy/balade-extension/tree/main/paper)
- [Balade-Website und Demonstrationen](https://fox3000foxy.github.io/balade-extension/)
- [Interaktive Erklärungen der Modelle](https://fox3000foxy.github.io/balade-extension/how-it-works.html)

## Letztendlich, was habe ich wirklich reproduziert?

Ich habe kein menschliches Gehirn reproduziert. Ich habe kein Bewusstsein geschaffen. Ich habe auch nicht bewiesen, dass meine Flugbahnen statistisch nicht von denen eines echten Benutzers zu unterscheiden sind.

Ich habe einfach versucht, genug Eigenschaften menschlicher Bewegung und menschlichen Verhaltens zu reproduzieren, damit ein virtuelles Objekt wirken kann, als wäre es von etwas animiert.

Der Code empfindet nichts. Die Variablen denken nicht. Die Cursor haben kein Bewusstsein ihrer eigenen Existenz.

Aber wenn einer von ihnen verschwinden würde, nachdem er mehrere Stunden auf deinem Bildschirm umhergewandert ist, würdest du seine Abwesenheit bemerken?

Und wenn ja, was genau würde dir fehlen?

Ein paar Pixel?

Oder die Persönlichkeit, die du ihnen gegeben hattest?

## Quellen und Referenzen

- Fitts (1954), [The Information Capacity of the Human Motor System in Controlling the Amplitude of Movement](https://doi.org/10.1037/h0055392).
- Shannon (1948), [A Mathematical Theory of Communication](https://doi.org/10.1002/j.1538-7305.1948.tb01338.x).
- Flash und Hogan (1985), [The Coordination of Arm Movements: An Experimentally Confirmed Mathematical Model](https://doi.org/10.1523/JNEUROSCI.05-07-01688.1985).
- Heider und Simmel (1944), [An Experimental Study of Apparent Behavior](https://doi.org/10.2307/1416950).
- Reynolds (1987), [Flocks, Herds and Schools](https://doi.org/10.1145/37401.37406).
- Reynolds (1999), [Steering Behaviors For Autonomous Characters](https://www.red3d.com/cwr/steer/).
- Nass und Moon (2000), [Machines and Mindlessness](https://doi.org/10.1111/0022-4537.00153).
- Epley, Waytz und Cacioppo (2007), [On Seeing Human](https://doi.org/10.1037/0033-295X.114.4.864).
- Kriegman, Blackiston, Levin und Bongard (2020), [A scalable pipeline for designing reconfigurable organisms](https://doi.org/10.1073/pnas.1910837117).
- EGO, [Le Jeu de la Vie 2.0](https://youtu.be/cKkFzGMfWA8) und [Pourquoi est-ce qu'on s'attache à des pixels ?](https://youtu.be/lQsNrwK9Esk).
- Fox3000foxy, [Balade: Wie kleine Pfeile lernten, lebendig zu wirken](https://github.com/fox3000foxy/balade-extension/releases/latest/download/balade.fr.pdf).
- [Forschungsnotizen zu CursorSwarm](https://github.com/fox3000foxy/balade-extension/blob/main/docs/research.fr.md).
- [Quellcode von Balade](https://github.com/fox3000foxy/balade-extension).
