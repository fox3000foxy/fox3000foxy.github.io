---
title: "Ich habe versucht, die Voice-Filter von Discord wiederzubeleben"
description: "Ein alter Katalog nur knapp wiedergefunden, 512 MB ONNX-Modelle, ein natives Modul zum Zerlegen, stundenlange Audiotests und am Ende Flamingo, ein Vencord-Plugin, das die verschwundenen Voice-Filter von Discord wieder lebendig macht."
date: 2026-12-09
tags: ["discord", "flamingo", "reverse-engineering", "cpp", "onnx", "vencord", "audio"]
author_pubkey: "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEoFS9I15CAZojXYc6NMqggEYGct9o9b3JnWdXWOtlzgs2lclmqw8adtWgXUeeBMRHvm5LoajQ+OcImaAyA8jwYA=="
author_sig: "yp6101Km5yEutYdXBieXKBnAelxYBlUvgzw07q8ipTMpAWt7OeXe9MEUJomXrwS/U535X+D6hlzOEkwsyaKcGw=="
---

Vor ein paar Tagen habe ich eine Idee wieder aufgegriffen, die mir schon länger im Kopf herumging: **die alten Voice-Filter von Discord wiederzufinden**. Nicht einfach nur eine Oberfläche nachbauen, die ihnen ähnlich sieht. Ich wollte verstehen, wie sie funktionierten und sie, wenn möglich, wieder zum Laufen bringen.

![Historische Oberfläche der Voice-Filter von Discord, Referenzabbildung aus der Discord-Dokumentation](assets/flamingo/discord-historical-interface.png)

*Historische Discord-Oberfläche, als visuelle Referenz aufbewahrt. Das ist kein Screenshot des aktuellen Flamingo-Plugins. Quelle: [Discord Support](https://support.discord.com/hc/en-us/articles/30152512891543-How-to-Use-Voice-Filters-on-Discord).*

Zur Einordnung: Discord hatte mit Filtern experimentiert, die die Stimme in Echtzeit veränderten. Einige davon waren klassische Audioeffekte, andere nutzten neuronale Modelle. Das Experiment ist inzwischen verschwunden, aber ich erinnerte mich an die Stimmen, die Previews und vor allem an die Dateien, die damals im Umlauf waren.

![Flamingo-Sprachfilter: Vencord leitet Mikrofonblöcke für DSP-Effekte oder das separate MeanVC2-Backend an eine native Engine.](assets/editorial/flamingo-architecture.svg)

*Der MeanVC2-Pfad stellt nicht Discords historischen neuronalen Verarbeitungspfad wieder her.*


Ich dachte, das Schwierigste wäre, die Modelle wiederzufinden. Tatsächlich war das erst der Anfang.

## Der Katalog, den wir beinahe verpasst hätten

Anfangs suchten wir nach ONNX-Dateien, deren Existenz wir kannten, aber wir hatten weder die richtigen URLs noch ein brauchbares Inventar. Dann stießen wir auf eine alte Nachricht mit den Angaben eines Katalogs von März 2025. Das war wirklich der Punkt, der die Suche ins Rollen brachte.

Darin standen die Zuordnungen zwischen den Stimmen und den Modellen, mit Verweisen auf die Dateien, die Discord ausgeliefert hatte. Und Überraschung: **Einige der URLs funktionierten noch**.

Wir konnten vier Modelle herunterladen:

| Modell | Ungefährer Größe | Zweck |
| --- | ---: | --- |
| `asr_large` | 383 MB | Merkmale aus der Sprache extrahieren |
| `pitch_small_3` | 11,6 MB | Die Tonhöhe der Stimme schätzen |
| `energy_small_1` | 5,3 MB | Energieinformationen extrahieren |
| `vocoder_large_2` | 112,4 MB | Das Audiosignal rekonstruieren |

Insgesamt etwas mehr als **512 MB**. Wir hatten einen großen Teil der Puzzleteile beisammen, aber nicht die Art, wie man sie richtig zusammensetzt.

Ich wollte auch die Referenzen samt ihrer SHA-256-Fingerabdrücke festhalten. Einige Dateien ließen sich über die Wayback Machine verifizieren, andere nicht. Ziel war es, zu dokumentieren, was wir wiedergefunden hatten, nicht zu behaupten, die Archivierung sei vollständig gewesen.

## Den Originalmotor wiederfinden

Die Modelle allein reichten nicht. Wir mussten wissen, in welcher Reihenfolge man sie aufruft, wie man das Audio vorbereitet, wie man die Zustände zwischen zwei Blöcken verwaltet und wie Discord einen Filter ausgewählt hat.

Beim Durchgehen der alten Manifeste von `discord-datamining` fanden wir die Distribution des Moduls `discord_voice_filters` für einen Windows-Client von Discord. Darin: eine native `.node`-Datei, ONNX Runtime, DirectML und JavaScript, das die Verbindung zum Client herstellt.

An diesem Punkt kam Ghidra ins Spiel. Wir begannen, das Modul zu disassemblieren und zu dekompilieren, um die Funktionen, die Konstanten und die Verarbeitungspfade zu verstehen. Das ist natürlich nicht der Original-Quelltext: Das Pseudo-C eines Dekompilers bleibt eine Interpretation der Binärdatei. Aber es liefert sehr konkrete Ausgangspunkte.

Wir fanden unter anderem die Stimmen-Vektoren, Konstruktoren von DSP-Effekten, Verweise auf Entwicklungsfilter und die wiederkehrenden Zustände des Vocoders. Einige Namen, die in der Binärdatei versteckt waren, tauchten nicht einmal im bekannten Katalog auf. Das heißt nicht, dass sie öffentlich verteilt wurden, sondern nur, dass sie in dieser Version des Moduls existierten.

## Der Moment, in dem wir endlich etwas hörten

Wir bauten eine erste Test-Engine mit ONNX Runtime und nutzten dann Referenzaufnahmen, um WAVs zu erzeugen. **Skye** war eines der ersten hörbaren Ergebnisse.

Nur: Eine erzeugte WAV-Datei ist keine geglückte Rekonstruktion. Sie kann die richtige Länge und eine erkennbare Stimme haben und sich trotzdem stark vom Originalfilter unterscheiden. Also begannen wir, die Aufnahmen zu vergleichen, die Spektren, die Wellenformen, und vor allem, die Ergebnisse anzuhören.

Es gab einige ziemlich absurde Momente. Eine Version von **Villain** erzeugte zwar Ton, aber das Ergebnis entsprach nicht dem, was wir suchten. **Ghost** war deutlich komplexer als ein einfacher Hall. **Space Bunny** schien bei bestimmten Messwerten nah dran, ohne dass das ausreichte, um eine perzeptive Äquivalenz zu belegen. Und manche Vergleiche waren verfälscht, weil die Aufnahmen nicht einmal zeitlich ausgerichtet waren.

Das hat mich an eines erinnert: Beim Audio **ersetzt ein Benchmark das Anhören nicht**. Eine Korrelation oder ein gemitteltes Spektrum kann ermutigend sein, aber wenn das Ergebnis falsch klingt, dann klingt es falsch.

## Acht DSP-Effekte und sieben neuronale Stimmen

Am Ende haben wir die Arbeit um die **15 Filter** herum strukturiert: acht DSP-Effekte und sieben neuronale Stimmen. Bei den DSPs bestand das Ziel darin, die Verarbeitung in C++ nachzubauen, mit reproduzierbaren Tests. Bei den Stimmen musste man zusätzlich den Aufwand der Modelle, das Laden, die Latenz und die Kontinuität des Audios in den Griff bekommen.

Wir haben uns intensiv mit der Frage nach dem Determinismus beschäftigt. Um eine nachgebaute Funktion mit einer Referenz zu vergleichen, kann es sehr hilfreich sein, exakt dieselben Ausgaben zu erhalten. Aber wenn man bestimmte Verhaltensweisen künstlich im finalen Motor einfriert, konnte das das Ergebnis ebenfalls verschlechtern. Deshalb haben wir die Anforderungen der Tests von denen des echten Hörens getrennt.

Gleiches gilt für die Performanz. Ein **RTF unter 1** bedeutet, dass man eine Sekunde Audio in weniger als einer Sekunde Rechenzeit verarbeitet, aber das garantiert kein gutes Live-Erlebnis. Die Ruckler, der Start, die Puffer und die Übergänge zwischen den Blöcken zählen genauso viel. Wir haben mit Threads, dem Vorladen der Modelle und mehreren Backends experimentiert.

## Und wenn wir daraus ein richtiges Discord-Plugin machen?

Irgendwann reichten die Demo-WAVs nicht mehr. Ich wollte einen Filter direkt in Discord auswählen, seine Vorschau hören und ihn tatsächlich am Mikrofon benutzen.

Also gingen wir zu einer **Vencord**-Integration über. Das bedeutete, an der PCM-Erfassung zu arbeiten, an der Injektion in den Audiopfad, an den Interaktionen mit WebRTC, an der Benutzeroberfläche des Mikrofonmenüs und an einem nativen Server, der die Samples verarbeitet.

Der erste große Meilenstein war, die DSP-Effekte zum Laufen zu bringen. Für die neuronalen Stimmen haben wir uns schließlich für ein separates **MeanVC2**-Backend entschieden, statt uns auf die originale neuronale Pipeline von Discord zu stützen. Das ist eine wichtige Unterscheidung: Das Projekt stellt das Erlebnis der Filter wieder her, aber der aktuelle neuronale Motor ist keine exakte Nachbildung des historischen Motors.

Wir haben außerdem die Installation automatisiert: Download der passenden Runtime für die Plattform, Prüfung der SHA-256-Werte, Installation der nötigen Ressourcen und Wiederverwendung bereits vorhandener Dateien. Die Idee war, den Leuten nicht zuzumuten, vor dem ersten Versuch manuell alle Modelle und Binärdateien zusammenzusuchen.

## Der Last-Minute-Bug, natürlich

Kurz vor der Veröffentlichung liefen die neuronalen Stimmen unter Windows, aber einige DSP-Effekte ließen den nativen Server mit einem **Code 3** abstürzen. Das Problem lag nicht in Space Bunny selbst.

Der Server versuchte, **Skye beim Start zu laden**, auch wenn wir nur einen DSP-Effekt wollten. Nur wurden die alten neuronalen Modelle von Discord vom Installer nicht mehr heruntergeladen, weil die Stimmen inzwischen MeanVC2 nutzten. Folglich beendete sich der Server, bevor er überhaupt einen einzigen Effekt verarbeiten konnte.

Die Korrektur war am Ende ziemlich einfach: den historischen neuronalen Motor in diesem Server nicht mehr initialisieren und den angeforderten DSP in dem Moment laden, in dem er benutzt wird. So ein Bug wirkt im Nachhinein offensichtlich, aber er kann einen jede Menge Zeit kosten, wenn man zuerst beim Filter sucht, der gerade fehlschlägt.

## Samstag, 5. Dezember: das Originalmodul zum Sprechen bringen

Am Samstag verbrachten wir einen guten Teil der Zeit damit, eine ziemlich grundlegende Frage zu beantworten: **Wie bekommt man eine Audioausgabe aus dem echten Discord-Modul, ohne Discord im Rücken?** Auf dem Papier genügte es, die `.node`-Datei zu laden und die exportierten Funktionen aufzurufen. In der Praxis erwartete das Modul eine ganze Electron-Umgebung und spezifische native Abhängigkeiten.

Wir versuchten mehrere Wege unter Wine, untersuchten die N-API-Aufrufe, suchten heraus, wie man den Katalog initialisiert, und verstanden, warum manche Ausführungen mit einem Code `-3` abbrachen. Es brauchte Signaturänderungen und einen CPU-Modus, um eine nutzbare Umgebung zu bekommen. Ziel war es nicht, diese veränderte Binärdatei zu verbreiten, sondern einen **Oracle** zu bauen, also eine Referenz, mit der wir unseren künftigen Motor vergleichen können.

Das erste nicht-stille PCM-Signal nach der Auswahl von Skye war ein echter Meilenstein. Nur war die Ausgabe noch nicht verlässlich. Manche Tests überschritten 10 ms Rechenzeit für ein 10-ms-Audiofenster. Anders gesagt: Wir sammelten Verzögerung an. Und wenn die Verarbeitung asynchron geschieht, sagt allein die Messung der Aufrufzeit auf der JavaScript-Seite nicht viel aus.

Am Ende zeichneten wir die acht originalen DSP-Effekte auf einer einzigen Referenzdatei auf, **Record 17**, indem wir das Modul mit Blöcken von 480 Samples bei 48 kHz speisten. Das entspricht 10 ms Audio pro Block. Um die Erfassung abzusichern, ließ das Harness absichtlich 25 ms zwischen den Blöcken. Die Ausgaben waren hörbar, aber das bewies absolut nicht, dass wir sie in Echtzeit laufen lassen könnten.

Diese Feinheit zog sich durch das ganze Projekt: Eine korrekte Audiodatei heißt nicht, dass man einen Motor fertig für einen Discord-Anruf hat.

## Die ersten Rekonstruktionen: viele WAVs, etliche falsche Fährten

Anfangs versuchten wir vor allem, einen Effekt nachzubauen, den man am Ohr erkennt. **Robot**, das wir auch DR01D nannten, durchlief mehrere Versionen, bis das Ergebnis überzeugte. Die fünfte Version wurde beim Anhören akzeptiert. Wobei wir wussten, dass der Pseudozufallsgenerator und manche Resonatoren noch nicht die des nativen Moduls waren.

**Deep Fried** folgte. Da war es fast umgekehrt: Das Ergebnis schien schnell zu funktionieren, aber der Ausgangspegel war sehr hoch. Auf der Referenz-WAV maßen wir einen RMS um 0,627 und einen Peak nahe 0,99. Nicht ideal, wenn man vor der Sättigung eine komfortable Reserve behalten will. Wir behielten es als funktionsfähigen Prototyp, mit dem Vermerk, dass ein Qualitätsdurchgang nötig sein würde.

**Cave** begann als eigenständige Reverberation in C++, mit einer Schroeder-artigen Struktur, Delay-Lines und Allpass-Diffusoren. Das ergab den erwarteten Eindruck einer Stimme in einer Höhle, aber die Koeffizienten und die exakte Topologie des Discord-Motors waren nicht belegt. Man muss diese beiden Aussagen wirklich auseinanderhalten: „klingt wie Cave" und „wir haben Cave portiert".

**Megaphone** war direkter. Wir konnten eine Version mit Limiter vergleichen und eine Validierung beim Anhören bekommen. Zu diesem Zeitpunkt galten vier DSPs in unseren Prototypen als funktionsfähig: Robot, Deep Fried, Cave und Megaphone.

Dann kam Ghost.

## Ghost, oder wie man Zeit mit einer guten schlechten Idee verliert

Anfangs dachte ich, man könnte Ghost mit modulierten Delays, etwas Diffusion und einem Hall annähern. Erste Version: Das Ergebnis hatte nichts mit der Referenz zu tun. Dann versuchten wir eine zweite, spektralere Version, mit FFT, Magnituden-Speicher und zufälligen Phasen. Immer noch nicht.

Also gingen wir zurück in Ghidra. Der echte Verarbeitungspfad nutzte Bänke aus spektralem Speicher, interne Zustände und eine deutlich kompliziertere Logik als die anfänglich erdachte Reverberation. Parallel dazu fragten wir uns, ob unsere sogenannte „native" Erfassung wirklich den richtigen Filter auf die richtige Session anwendete. Die erste Prüfung des Harness ließ das verneinen. Ein isolierter Baseline-Test gegen Ghost zeigte dann, dass die Auswahl die Ausgabe tatsächlich veränderte. Wir mussten unsere Interpretation korrigieren, nicht das Experiment löschen.

Das ist ein ziemlich typisches Beispiel für diese Tage. Wir kamen voran, formulierten eine Hypothese, ein Test schien sie zu bestätigen, dann zwang ein besser kontrollierter Test dazu, die Schlussfolgerung zu überdenken. Ich entschied schließlich, dass wir Ghost zurückstellen und die anderen Filter fertigstellen, bevor wir uns daran wieder setzten.

## Space Bunny und Tunetron: wenn zwei Spektren zwei Geschichten erzählen

**Space Bunny** und **Tunetron** stellten ein anderes Problem: Wie erkennt man, ob unser Ergebnis wirklich nah am Original ist, wenn die offiziellen Previews weder dieselbe Stimme noch denselben Satz nutzen wie unsere Tests? Ihre mittleren Spektren direkt zu vergleichen wäre verlockend gewesen, aber es hätte eine fragile Schlussfolgerung gegeben.

Daher zeichneten wir native Ausgaben auf **dieselbe Record 17** auf, mit einer Baseline und getrennten Sessions. Der Unterschied war frappierend. Für Tunetron enthielt das C++-Ergebnis im Band 500 bis 1 000 Hz etwa 9,89 % der Energie, gegenüber 40,05 % bei der nativen Erfassung. Für Space Bunny erreichte die Korrelation der RMS-Einhullenden bei diesem Vergleich 0,9647, was deutlich ermutigender war. Aber selbst dieser gute Wert reichte nicht aus, um zu behaupten, die Stimmen klangen identisch.

Wir versuchten außerdem, interne Verhaltensweisen nachzuvollziehen, wie die Tonhöhenvariationen und die Hallverarbeitung. Die ersten Implementierungen enthielten Annahmen, die wir Discord nicht mit Sicherheit zuschreiben konnten. Sie blieben als Versuche erhalten, statt künstlich in endgültige Versionen umgedeutet zu werden.

## Methodenwechsel: von „klingt ähnlich" zum exakten Bit

Eine der größten Umstellungen war, an isolierten nativen Funktionen zu arbeiten, statt zwei große Audiomotoren von Ende zu Ende zu vergleichen. Wir bauten deterministische Harnesses, fixierten Seeds und Uhr, erfassten interne Zustände und verglichen Arrays aus `float32` **bitweise**.

Das wirkt übertrieben für Voice-Filter, aber es war äußerst praktisch, um einen präzisen Fehler zu finden. Wenn eine FFT 12 288 identische Werte von 12 288 liefert, weiß man, dass man das Problem nicht in dieser FFT suchen muss. Wenn die Divergenz nach einer Multiplikation oder einer Envelope-Korrektur beginnt, weiß man, wo man hinschauen muss.

Das Journal dokumentiert auf diese Weise mehrere Zertifizierungen über kontrollierte Korpora: Tunetron, Deep Fried, Cave, dann Teile von Ghost und Villain. Für Ghost erhielten wir zunächst **110 927 identische Werte von 113 664** in einem Modulationsschritt. Die verbleibenden Unterschiede waren **signierte Nullen nach IEEE 754**. Indem wir die exakte Reihenfolge der Operationen beibehielten, kamen wir auf 113 664 von 113 664.

Das ist technisch faszinierend, wirft aber eine Frage auf: Muss man unbedingt eine Multiplikation mit null beibehalten, wenn sie den Klang nicht verändert? Für den Referenzmotor: ja, weil es für die Tests nützlich ist. Für eine optimierte Version: nicht unbedingt, solange man prüft, dass Verhalten und Qualität nicht einbüßen. Deshalb haben wir **bit-exakte Referenz** und **optimierten Motor** getrennt.

Die exakten Validierungen waren stets an präzise Bedingungen geknüpft: 48 kHz, Blöcke von 480 Samples, fixierter Seed und Uhr, manchmal erfasste Initialisierungstabellen. Das ist kein Beweis, dass alle Sample-Raten und alle Konfigurationen identisch mit Discord sind.

## Villain: ein Pitch-Detektor, versteckt hinter dem Klang

Villain ist ein gutes Beispiel für die Arbeit, die die vorherige Methode ermöglicht hat. Die ersten Versionen waren weit von der Referenz entfernt. Statt weiter an Equalizern zu basteln, isolierten wir den Pitch-Detektor, seine IIR-Filter, die Peaksuche, den Controller und den Pitch-Shifter.

Wir stellten fest, dass die Reihenfolge der Operationen bis in Details der Fließkommarechnung zählt. Ein mathematisch äquivalenter Ausdruck konnte andere Bits liefern, weil der Compiler oder der Dekompiler die Multiplikationen anders gruppiert hatte. Nachdem wir diese Punkte korrigiert hatten, begannen die Vergleiche der Stufen FFT, Magnitude, Envelope und Controller übereinzustimmen.

Das Journal berichtet schließlich von **30 720 identischen Samples von 30 720**, dann **245 760 von 245 760** für einen langen Korpus mit autonomem Controller. Das ist ein solider Beweis für diese Tests, ohne für sich zu nehmen, alle möglichen Eingaben zertifiziert zu haben.

## Die neuronalen Stimmen: vier Modelle, viele Zustände und eine echte Latenzfrage

Bei den neuronalen Stimmen war die originale Pipeline von einer anderen Natur. Die Modelle arbeiten nicht alle auf denselben Fenstern oder denselben Frequenzen. Man musste Merkmale extrahieren, Tonhöhe und Energie schätzen, die Eingaben des Vocoders aufbauen und seine Zustände von einem Aufruf zum anderen aufrechterhalten.

Das Journal vermerkt unter anderem **54 rekurrente Zustände** für den Vocoder und zu synchronisierende Merkmalsfenster. Ein Versatzfehler zwischen den Blöcken konnte eine hörbare Audiodatei ergeben und trotzdem die Übergänge beschädigen oder den Klangcharakter verändern.

Die sieben Stimmen wurden mit ihren Embeddings erkundet. Die ersten Ergebnisse hatten einen Untersuchungswert, aber keine allgemeine Validierung der Treue. Für die für den Gebrauch bestimmten Versionen experimentierten wir anschließend mit einem anderen Backend, basierend auf **MeanVC2**. Es ist dieses Backend, das am Ende für die neuronalen Stimmen des veröffentlichten Plugins gewählt wurde.

Bei der Performanz haben wir verschiedene Konfigurationen getestet: vorgeladenes ONNX, Thread-Anzahl, WebAssembly, WebGPU und nativer Server. Manche Versuche lagen unter Echtzeitdurchsatz, andere nicht. In unseren Experimenten konnte WebGPU auf einer Windows-Konfiguration auf etwa 0,6 RTF sinken, während WASM manchmal über 2 RTF lag. Diese Zahlen hängen von den Maschinen, den Modellen und dem Messprotokoll ab; es sind keine universellen Benchmarks.

![Experimenteller Vergleich von Spektrogrammen, erstellt während der Audioforschung](assets/flamingo/spectrogram-experiment.png)

*Spektraler Vergleich aus den Forschungsexperimenten. Er illustriert die Analysemethode, keinen Beweis der Treue aller Filter.*

Das Frustrierendste daran: Ein guter mittlerer RTF verhindert nicht die Aussetzer am Anfang einer Aufnahme. Wir hatten Dateien, die keine Samples verloren, aber deren erste Sekunden ruckelten, und schnelle Versionen, deren Ergebnis monotoner klang als die vorherige Vorschau. Das hat uns dazu gebracht, uns die Puffer, die Crossfades, die persistenten Zustände und das Vorladen anzusehen, statt einfach zu versuchen, die Modelle schneller laufen zu lassen.

## Sonntag, 6. und Montag, 7. Dezember: ein Labor in ein Vencord-Plugin verwandeln

Von da an begannen wir wirklich, die Oberfläche und die Integration zu bauen. Das Git-Repository erzählt eine recht dichte Abfolge von Änderungen: Kontextmenü des Mikrofons, Filterraster, Stimmenkarten, Porträts, Verläufe, Icons, Vor anhören, Auswahlindikatoren und das Aktualisieren der Discord-Einstellungen.

Ich wollte den Geist der historischen Oberfläche zurückholen, nicht einfach fünfzehn Buttons anzeigen. Deshalb überarbeiteten wir das Raster, die den Stimmen zugeordneten Farben, die Anordnung der Porträts, die leicht aus den Karten herausragen, und die Auswahlzustände. Die Details hatten es uns angetan: Der Stern auf dem Mikrofon sollte nur erscheinen, wenn ein Filter ausgewählt war, das rechte Menü sollte sich sofort aktualisieren, und die Recheneinstellungen hatten im Kontextmenü des Mikrofons nichts verloren.

Das große Problem blieb der Klang. Vencord kann die Oberfläche verändern, aber **transformiertes PCM in einen Discord-Anruf zu injizieren** ist deutlich komplizierter. Wir untersuchten die Voice-Verbindungen, die Callbacks für rohe Aufnahmen, die WebRTC-Einstiegspunkte und die Mechanismen der Medienfilterung. Manche Versuche schafften es, Samples zu holen, aber nicht, sie in den richtigen Pfad zurückzugeben. Andere brachten die Kamera oder die Bildschirmfreigabe durcheinander.

Deshalb machten wir mehrere Hin- und Herwege zwischen den Audiomotoren, mit einer einfachen Einschränkung: Ein Voice-Filter darf den Rest eines Discord-Anrufs nicht kaputt machen. Die finale Version des Plugins nutzt WebRTC standardmäßig in der getesteten Konfiguration.

## Montag, 7. Dezember: den Motor ohne Handarbeit installierbar machen

Anfangs setzte der Betrieb des Motors voraus, dass man die richtigen Pfade kannte, die Modelle, die DSP-Tabellen und die Abhängigkeiten. Das war akzeptabel, um auf Stella zu experimentieren, viel weniger für jemanden, der das Repository unter Windows klont.

Deshalb haben wir Multi-Plattform-Builds in GitHub Actions ergänzt, versionierte Archive und eine Datei `SHA256SUMS`. Das Plugin lädt seine Runtime je nach System herunter und prüft die Dateien. Es holt sich auch die Tabellen, die die DSPs brauchen. Später integrierten wir die Installation der MeanVC2-Ressourcen samt ihrer Abhängigkeiten.

Das macht Flamingo noch nicht per Mausklick installierbar: Man muss Vencord weiterhin mit dem *Userplugin* kompilieren. Aber immerhin muss man, sobald das Plugin vorhanden ist, nicht mehr jedes ONNX-Modell von Hand in den richtigen Ordner legen.

## Dienstag, 8. Dezember: die letzten Kilometer sind immer die längsten

Am Dienstag haben wir vor allem konsolidiert, was separat funktionierte. Das Menü konnte hübsch sein und der Motor gute WAVs erzeugen, ohne dass beide während eines echten Anrufs zusammenliefen.

Wir arbeiteten an der Kontinuität des Monitorings, der Mikrofonauswahl, der Verarbeitung der Audioblöcke, dem Beibehalten des Filterzustands und der Fehlerbehandlung. Das MeanVC2-Backend wurde an den Start des Plugins und an die Audioanrufe angebunden. Wir experimentierten außerdem mit einer eigenen Desktop-Anwendung, aber sie blieb im Vorschau-Stadium, ohne vollständiges virtuelles Mikrofon.

Eine weitere Fehlerquelle war der Unterschied zwischen der nativen Runtime und dem neuronalen Motor. Die DSP-Filter konnten funktionieren, während die Stimmen an einer Python-Umgebung oder einem fehlenden Modell scheiterten, und umgekehrt. Wir trennten die Prozesse schließlich, damit ein Filterwechsel keine unnötigen Reinitialisierungen auslöst.

Genau hier begannen wir auch, die Fehlermeldungen als echtes Feature zu behandeln. „Neural backend not connected yet" reichte nicht aus, um zu verstehen, ob das Problem an einem Download lag, an einer ONNX-Session oder am Prozess selbst. Es brauchte brauchbare Diagnosen, nicht einfach einen Button, der nichts tut.

## Mittwoch, 9. Dezember: der Release, dann der letzte Crash

Am Mittwochmorgen hatten wir endlich eine Integration, die unter Windows funktionierte. Die neuronalen Stimmen liefen durch, die Oberfläche reagierte, die Ressourcen installierten sich automatisch. Aber beim Prüfen der DSPs ließ Space Bunny den nativen Server mit einem Code 3 abstürzen.

Beim Untersuchen des Starts fanden wir die versteckte Abhängigkeit: Der DSP-Server initialisierte noch Skye mit den alten Modellen von Discord, während das Plugin inzwischen MeanVC2 für die Stimmen nutzte. Wir entfernten diese unnötige Initialisierung, behielten die DSP-Effekte und bauten die Binärdateien neu.

Der Release **v1.0.1** erschien anschließend mit seinen Archiven für Windows, Linux und macOS, den MeanVC2-Ressourcen und den Prüfsummen. Das Plugin wurde unter Windows erneut getestet und dann öffentlich angekündigt.

Am Ende bestanden die fünf Tage nicht darin, fünfzehn Filter und eine Oberfläche in einem Zug zu schreiben. Wir wechselten zwischen dem Bergen von Archiven, Reverse Engineering, Messungen, Anhören, verworfenen Prototypen, Korrekturen auf niedriger Ebene, Tests unter Wine, der Discord-Integration und dem Packaging. Und es gibt noch offene Spuren. Genau das macht dieses Projekt so erzählenswert.


## Flamingo v1.0.1

Am **9. Dezember 2026** haben wir [Flamingo v1.0.1](https://github.com/fox3000foxy/Flamingo/releases/tag/v1.0.1) veröffentlicht, mit dem nativen Motor und dem dokumentierten Vencord-Plugin. Das Repository ist öffentlich: [fox3000foxy/Flamingo](https://github.com/fox3000foxy/Flamingo).

Das ist kein offizielles Plugin von Discord und keine Garantie, dass jeder Filter bitweise identisch mit dem von 2025 ist. Das Vencord-Plugin wird derzeit als *Userplugin* installiert, das man mit Vencord kompilieren muss, nicht als eigenständige Erweiterung per Mausklick. Und die neuronalen Modelle nutzen unser MeanVC2-Backend.

Aber das Ergebnis steht: Wir sind von Erinnerungen an verschwundene Filter und einem alten Katalog zu einem C++-Projekt mit Audioeffekten, Stimmen, einer Oberfläche und Multi-Plattform-Releases gekommen.

Was mich am meisten beeindruckt hat, war nicht einmal die Menge an Code, die in ein paar Tagen geschrieben wurde. Es war die Zahl der Male, in denen wir zu den Beweisen zurückmussten: ein Hash, ein Manifest, ein nativer Aufruf, eine WAV, eine Messung, ein Windows-Test. Ohne das hätten wir leicht „es erzeugt Ton" mit „wir haben die ursprüngliche Funktionsweise wiedergefunden" verwechselt.

Und es bleibt noch einiges zu tun: die akustische Treue verbessern, die Latenz senken, die Tests festigen und weiterhin die Details des historischen Motors verstehen. Aber für eine erste brauchbare Version ist das schon eine ordentliche Stufe.

---

*Technische Quellen: [Flamingo-Repository](https://github.com/fox3000foxy/Flamingo), [Release v1.0.1](https://github.com/fox3000foxy/Flamingo/releases/tag/v1.0.1), [historisches Manifest des Moduls](https://github.com/xhyrom/discord-datamining/blob/a93b84477393985cdee4e32d15998b2b278cd238/data/client/channels/stable/host/modules/discord_voice_filters/info.json). Die historischen Modelle und Ressourcen unterliegen weiterhin den Rechten ihrer Inhaber.*
