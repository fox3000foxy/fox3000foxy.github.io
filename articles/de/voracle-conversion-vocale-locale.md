---
title: "Voracle: die eigene Stimme lokal umwandeln, vom Labor bis zu Android und Chromium"
description: "Wie ich die Audioforschung zu Flamingo mit lokaler Sprachumwandlung auf Basis von MeanVC2, Vocos, Android und Chromium weitergeführt habe."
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
author_sig: "Hh/VD4/iG9GyMRTTYWcjzGMGyZxgMaXmaTuSP68E+51rIf430hkCEY/jWIx4dG3+kYdAhhP9+H3i4+cMWsovcw=="
---

Ein Stimmfilter wirkt von außen betrachtet einfach: Man wählt eine Stimme aus, spricht und der Klang verändert sich. Zwischen einem Modell, das eine WAV-Datei erzeugt, und einer angenehmen Umwandlung in Echtzeit müssen jedoch viele Dinge aufeinander abgestimmt werden: Abtastraten, Verarbeitungsfenster, wiederkehrende Modellzustände, Puffer, Audiogeräte und Plattformgrenzen.

[Voracle](https://github.com/fox3000foxy/Voracle) ist mein Projekt, um diese Sprachumwandlung lokal auf Android und in Chromium zu erforschen. Es baut auf der Forschungsarbeit auf, über die ich in [meinem Artikel zu Flamingo](/blog/comment-j-ai-reconstruit-les-filtres-vocaux-discord) berichtet habe. Die beiden Projekte müssen jedoch klar voneinander unterschieden werden. Bei Flamingo ging es darum, mit Discord verbundene Stimmfilter wiederzufinden und zu integrieren. Voracle ist eine Anwendung zur lokalen Sprachumwandlung mit einer MeanVC2-Engine und einem Vocos-Vocoder in der Version, die im öffentlichen Repository beschrieben ist.

Dieser Unterschied ist wichtig. Ideen, Testmethoden oder Erfahrungen aus einem Projekt weiterzuverwenden bedeutet nicht, dass Modelle, Stimmen und Pipelines identisch sind. Ich möchte Voracle anhand dessen vorstellen, was es tatsächlich tut und was noch experimentell ist, ohne ihm eine Wiedergabetreue zuzuschreiben, die es nicht beansprucht.

## Das Ziel: Die Verarbeitung auf dem Gerät belassen

![Lokale Voracle-Audio-Pipeline: Mikrofonblöcke laufen durch Vorverarbeitung, MeanVC2, Vocos und den Ausgabepuffer.](assets/editorial/voracle-architecture.svg)

*Android und Chromium teilen die groben Schritte, verwenden aber plattformspezifische Audiopfade.*


Das zentrale Versprechen von Voracle ist die lokale Verarbeitung der Audioinferenz. Das Mikrofon speist die auf dem Gerät installierte Engine. Die umgewandelten Samples werden anschließend an die lokale Wiedergabe oder an den von der Plattform vorgesehenen Audioausgang weitergegeben.

Dadurch muss nicht jeder Sprachabschnitt zur Umwandlung an einen entfernten Server gesendet werden. Das ist interessant für die Latenz, für Offline-Experimente auf Android und zur Begrenzung der Audioübertragung. Es bedeutet nicht, dass überhaupt nichts heruntergeladen wird: Bei der Chromium-Erweiterung werden die Modelle bei der ersten Verwendung heruntergeladen und im verifizierten Cache des Browsers gespeichert.

Das allgemeine Denkmodell sieht so aus:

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

Die Verarbeitungskette kann je nach Client variieren. Die native Android-Engine, die Chromium-Erweiterung und das experimentelle Webstudio verwenden nicht zwangsläufig dieselben Filter, Resampler oder Pufferstrategien. Eine gemeinsame Architektur bedeutet nicht, dass sich alle Verhaltensweisen bis auf die einzelnen Bits gleichen.

## Die Arbeit begann mit Flamingo

Im [Artikel über Flamingo](/blog/comment-j-ai-reconstruit-les-filtres-vocaux-discord) beschreibe ich die Schwierigkeiten, auf die ich beim Verständnis von Audiofiltern, beim Vergleich von Ausgaben und bei der Überführung eines Forschungsexperiments in eine nutzbare Integration gestoßen bin. Eine der wichtigsten Erkenntnisse war, dass ein klanglich plausibles Ergebnis nicht belegt, dass ein System in Echtzeit arbeitet oder eine Referenz exakt nachbildet.

Eine WAV-Datei kann plausibel klingen und trotzdem einen Versatz zwischen einzelnen Blöcken verbergen. Ein Benchmark kann eine gute Durchschnittszeit anzeigen und bei der Wiedergabe dennoch Aussetzer offenbaren. Eine klangliche Ähnlichkeit kann interessant sein, ohne zu beweisen, dass die ursprüngliche Implementierung rekonstruiert wurde.

Voracle übernimmt diese methodische Vorsicht, setzt aber nicht die Wiederherstellung der ursprünglichen neuronalen Pipeline von Discord fort. Die Stimmprofile und MeanVC2/Vocos-Modelle bilden ein separates Backend. Das Projekt soll eine Sprachumwandlung innerhalb der Grenzen seiner Plattformen ermöglichen, nicht behaupten, dass jede Stimme exakt einem historischen Filter entspricht.

## Warum Android und Chromium?

Besonders gefallen mir Projekte, die ein Audioerlebnis zugänglich machen, ohne dass alle einen komplexen Python-Server installieren müssen. Android und Chromium bieten dafür zwei sehr unterschiedliche Umgebungen.

Unter Android ist die C++-Engine in die Anwendung integriert. Das README beschreibt eine Monoaufnahme mit 48 kHz in Blöcken von 20 ms, eine Inferenz auf der CPU und einen Vordergrunddienst, damit der Audiostream bei einem Zustandswechsel der Aktivität erhalten bleibt. Die Anwendung kann das Ergebnis lokal wiedergeben. Je nach Version bietet sie außerdem Einstellungen für die Verarbeitung und Wiedergabe, etwa die Lautstärke, Umwandlungsparameter und Rauschunterdrückung.

In Chromium kann die Erweiterung auf Browser-Ebene als virtuelles Mikrofon auftreten, und zwar für Websites, auf denen sich der Audioeingang ausdrücklich auswählen lässt. Es handelt sich nicht um ein systemweites Audiogerät. Die Erweiterung muss an einen stabilen Speicherort entpackt, im Entwicklermodus geladen und mit Mikrofonzugriff versehen werden. Anschließend wählt man Voracle auf der gewünschten Website aus. Die Kompatibilität hängt auch von der Website und davon ab, wie sie Audioeingänge auflistet.

Diese Details mögen weniger aufregend klingen als ein Modelldiagramm, entscheiden aber darüber, ob jemand das Projekt tatsächlich verwenden kann. „Funktioniert im Browser“ bedeutet nicht „funktioniert in jeder Anwendung des Computers“.

## Audioblöcke und Kontinuität

Live-Audio kommt kontinuierlich an, Modelle arbeiten jedoch mit diskreten Fenstern. Es müssen genügend Samples für ein Fenster gesammelt, Zustände zwischen zwei Aufrufen erhalten und Ausgaben rekonstruiert werden, die nicht bei jedem Block neu einzusetzen scheinen.

Der Audiopfad von Voracle verwendet im Browser ein AudioWorklet, um Samples aufzunehmen und wiederzugeben. Die Umwandlungsarbeit wird an einen Worker ausgelagert, während ein Ringpuffer die unterschiedlichen Geschwindigkeiten von Ein- und Ausgabe abfängt. Das Worklet erfasst unter anderem Unterläufe, verlorene Samples und die Menge der zwischengespeicherten Audiodaten.

Der Vorpuffer ist ein Kompromiss. Ist er zu kurz, kann eine etwas langsamere Inferenz zu fehlenden Daten und einer hörbaren Unterbrechung führen. Ist er länger, wird die Wiedergabe stabiler, aber die Latenz steigt. Eine sehr leichte Geschwindigkeitsanpassung kann dem Puffer helfen, zu seinem Zielwert zurückzukehren. Sie ersetzt jedoch weder eine ausreichend schnelle Inferenz noch eine Verarbeitung, die die Blockgrenzen korrekt erhält.

Die Engine bewahrt außerdem Informationen über mehrere Aufrufe hinweg auf: Modell-Caches, jüngsten Audiokontext, Fensterüberlappungen und den Zustand des Vocoders. Werden diese zu häufig zurückgesetzt, kann die Kontinuität leiden. Werden sie dagegen inkonsistent beibehalten, können sich zwei Sitzungen oder Konfigurationen vermischen. Deshalb sollte ein Wechsel der Stimme, des Modells oder der Parameter als Übergang in der Pipeline behandelt werden und nicht bloß als Änderung einer Beschriftung in der Oberfläche.

## RTF: nützlich, aber nicht ausreichend

Zur Messung der Audioleistung verwende ich unter anderem den RTF, den *Real-Time Factor*. Dabei wird die Berechnungszeit durch die Dauer des verarbeiteten Audios geteilt. Ein RTF von 0,5 bedeutet, dass eine Sekunde Audio unter den Messbedingungen etwa eine halbe Sekunde Rechenzeit beansprucht hat. Ein RTF unter 1 ist in der Regel nötig, um mit der Echtzeit Schritt zu halten, garantiert aber noch keine unterbrechungsfreie Wiedergabe.

Berücksichtigt werden müssen die Latenz bis zum ersten Sample, die Verteilung der Verarbeitungszeiten, der Vorpuffer, Laufzeitpausen und konkurrierende Aufgaben auf dem Telefon. Eine Engine mit einem durchschnittlichen RTF von 0,8 kann trotzdem Spitzen aufweisen, die länger dauern, als für die Verarbeitung eines Blocks zur Verfügung steht. Ein guter Wert für eine vollständige Datei verrät auch nicht, wie sich die Anwendung verhält, wenn sich der Bildschirm ausschaltet oder das System über den Mikrofonzugriff entscheidet.

Der native Server stellt Messwerte zur Verarbeitungszeit und zum RTF für Audioblöcke bereit, mit denen sich solche Effekte beobachten lassen. Diese Zahlen hängen vom Modell, der Anzahl der Schritte, dem Gerät und der Konfiguration ab. Ich stelle sie deshalb nicht als allgemeines Versprechen einer „Echtzeitumwandlung auf jedem beliebigen Telefon“ dar.

Kontinuität ist auch eine Frage der Wahrnehmung. Man muss Wortanfänge, Pausen, Tonhöhenänderungen und Übergänge zwischen Blöcken anhören. Genau auf solche Feinheiten habe ich bei den in Flamingo beschriebenen Experimenten gelernt zu achten.

## Das WASM-Experiment: ein Ansatz, keine garantierte Gleichwertigkeit

Das Repository enthält auch Arbeiten an einem WebAssembly-Studio. Dieser Weg ist spannend, weil er ONNX-Graphen im Browser ausführt, ohne eine herkömmliche native Installation zu verlangen. Das Studio lädt einen dedizierten Worker, führt die Modellschritte aus und verbindet das Ergebnis mit einer Monitoring-Oberfläche.

Die Dokumentation des Repositories stellt jedoch ausdrücklich klar: Diese Variante ist experimentell. Eingangsfilter und Resampling der Ausgabe sind nicht dieselben wie bei der nativen Engine, und die Audio-Parität mit dieser wurde nicht überprüft. Die WASM-Probe kann mehrere Graphen einzeln mit synthetischen Eingaben ausführen und prüfen, ob die Ausgaben endliche Werte enthalten. Damit ist bestätigt, dass diese Graphen in diesem Test brauchbare Zahlen liefern. Das allein bestätigt weder eine vollständige Umwandlung noch akustische Wiedergabetreue oder ein mit der C++-Engine identisches Live-Mikrofonerlebnis.

Diese Unterscheidung möchte ich immer wieder hervorheben: „Das Modell läuft in WASM“ ist ein Schritt. „Die gesamte Pipeline funktioniert wie die native Variante“ ist ein anderer. Bevor sich umfassendere Schlussfolgerungen ziehen lassen, müssen Streaming-Zustände, Resampling, Rekonstruktion des Vocoders, Puffer und kontrollierte Audio-Testdaten zusammengeführt werden.

## Die Android-Grenze beim virtuellen Mikrofon

Android bringt eine weitere, noch deutlichere Einschränkung mit sich: Das System kontrolliert den Mikrofonzugriff und die Zuteilung zwischen Anwendungen. Die Anwendung kann Audio aufnehmen und lokal wiedergeben. Ein virtuelles Mikrofon in eine andere Anwendung einzuspeisen, ist jedoch keine allgemeine Funktion, die auf allen Geräten gleich zur Verfügung steht.

Das Repository beschreibt einen experimentellen virtuellen Audioausgang für bestimmte Samsung-Geräte, der Shizuku und eine ausdrückliche Aktion zum Freischalten und Starten des Streams voraussetzt. Selbst in diesem Umfeld kann Android die Aufnahmesitzungen so verwalten, dass gleichzeitige Aufnahmen verhindert werden. Das README weist darauf hin, dass dieser Weg nicht auf jedem Gerät garantiert ist, das auf den ersten Blick kompatibel erscheint.

Diese Funktion sollte daher nicht als universeller Systemaudioausgang dargestellt werden. Die lokale Wiedergabe ist eine davon getrennte Funktion. Der virtuelle Mikrofonweg ist experimentell und hängt vom Gerät und dessen Aufnahmerichtlinien ab; diese Einschränkungen werden dadurch nicht aufgehoben. Bei Wiedergabetests wird ein Kopfhörer empfohlen, um akustische Rückkopplungen zu vermeiden.

## Modelle, Cache und Verteilung

Die Modelle machen einen beträchtlichen Teil des Erlebnisses aus. Bei der Chromium-Erweiterung werden bei der ersten Verwendung etwa 176 MiB Modelle von GitHub heruntergeladen. Anschließend werden die Dateien aus einem lokalen Cache wiederverwendet und ihre Prüfsummen verifiziert. Das ist bequemer, als Nutzer jedes Modell von Hand herunterladen zu lassen, bringt aber einen beträchtlichen Erst-Download mit sich.

Die veröffentlichte Android-Version enthält die Modelle in der APK und kann nach der Installation daher offline funktionieren. Dieser Komfort vergrößert das Paket. Für Builds aus dem Quellcode müssen die vom Motor erwarteten Modelle und Embeddings vorbereitet werden. Für Graphen, Stimmen, Embeddings und Drittanbieterbibliotheken können unterschiedliche Lizenzen gelten. Vor einer Weiterverbreitung von Dateien müssen die Hinweise dazu geprüft werden.

Das öffentliche Repository stellt den Code für die native Engine, die Android-Anwendung, die Chromium-Erweiterung, den Katalog und die Web-Experimente bereit. Es beschreibt auch Vorsichtsmaßnahmen für Veröffentlichungen und Kompatibilitätsgrenzen. Ich finde es wichtig, den freien Zugang zur Software nicht mit einem automatischen Recht gleichzusetzen, sämtliche Modellgewichte weiterzuverbreiten.

## Was veröffentlicht ist und was noch erforscht wird

Voracle ist öffentlich verfügbar und enthält konkrete Installationsanleitungen für Android und Chromium. Das Repository und seine Releases sind auf [GitHub](https://github.com/fox3000foxy/Voracle) zu finden. Daraus folgt nicht, dass alle im Arbeitsverzeichnis vorhandenen Ansätze bereits geprüfte Funktionen sind.

Der veröffentlichte Chromium-Client kann mit den bereits beschriebenen Auswahl- und Kompatibilitätsgrenzen ein virtuelles Mikrofon auf Browser-Ebene verwenden. Die Android-Anwendung bietet auf den vorgesehenen Geräten lokale Umwandlung und Wiedergabe. Ihre erste APK ist debug-signiert und kein für die Produktion signiertes Play-Store-Paket. Die Samsung-Route für ein virtuelles Mikrofon bleibt ein bedingtes Experiment.

Auch das eigenständige WASM-Studio ist als experimentell gekennzeichnet. Probes, die einzelne Graphen ausführen, sind keine vollständige Validierung der Pipeline. Die nativen und WASM-Varianten haben nicht automatisch dieselbe Qualität, Latenz oder dasselbe Pufferverhalten.

Diese Unterscheidung möchte ich offen darstellen. Ein README, das zwischen ausgelieferten Funktionen und laufenden Arbeiten unterscheidet, bietet allen eine bessere Grundlage zum Testen, Mitwirken oder zur Wahl einer anderen Lösung. Das ist weniger spektakulär als ein uneingeschränktes Versprechen, aber deutlich nützlicher.

## Ein lokales Experiment, das weitergeht

Was mir an Voracle gefällt, ist die Herausforderung, eine moderne Audiokette in alltäglichen Umgebungen unterzubringen. Man kann die Komponenten untersuchen, die native Engine testen, die Android-Anwendung vergleichen und die Browserexperimente prüfen. Die Entscheidungen verbergen sich nicht hinter einer entfernten Umwandlungs-API: Sie stehen im öffentlichen Code, und die zentrale Inferenz findet lokal statt.

Das Projekt beseitigt die Kompromisse nicht. Modelle brauchen Speicherplatz, Telefone haben begrenzte Ressourcen, der Browser setzt Regeln für die Audioaufnahme und Android behält die Kontrolle über das Mikrofon. Auch Hosting-Angebote und Downloads haben ihre Grenzen. „Open Source“ bedeutet weder „unbegrenzte Infrastruktur“ noch „für alle Modelle gelten keinerlei Bedingungen“.

Für mich bleibt die Vision motivierend: Sprachumwandlung zugänglicher machen, die Verarbeitung so weit wie möglich lokal halten und dokumentieren, was tatsächlich funktioniert. Die mit Flamingo gesammelten Erfahrungen waren eine wertvolle Lernbasis. Voracle ist inzwischen jedoch ein eigenständiges Projekt mit eigenen Engines, Schnittstellen und Einschränkungen.

Quellcode, Dokumentation und Releases finden sich unter [fox3000foxy/Voracle](https://github.com/fox3000foxy/Voracle). Wer mehr über den Ausgangspunkt meiner Audioforschung erfahren möchte, findet hier auch [den Artikel über Flamingo](/blog/comment-j-ai-reconstruit-les-filtres-vocaux-discord).
