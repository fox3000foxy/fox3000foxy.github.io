---
title: "Wie ich GitHub zum Hosten meiner Musiksammlung genutzt habe"
description: "RSS-Feeds, statische Dateien, Manifest und Sharding: ein Rückblick auf eine Architektur zur Musikdistribution ohne Anwendungsserver."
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
author_sig: "hFvlKYsdTsXqfZ7Na/KQ9MDAMvxmXijcexx0VI15KLxGl99AdKrWtImJMiFKKJ+k+Qz0Jxo2um2dB4MM0rCfoQ=="
---

Ich programmiere gern, während ich Musik höre. Und ich finde es auch großartig, Lösungen für Probleme zu suchen, die ich wahrscheinlich viel einfacher lösen könnte.

Diesmal wollte ich mit einer Musiksammlung experimentieren, auf die sich über einen RSS-kompatiblen Player zugreifen lässt, ohne einen Anwendungsserver nur für die Bereitstellung von Audiodateien warten zu müssen.

Ich finde den Gedanken spannend, dass Musikplayer, Katalog und Dateiserver nicht ein einziges Produkt bilden müssen. Man kann sie voneinander trennen und über offene Formate miteinander kommunizieren lassen.

Stellt euch eine Sammlung von Aufnahmen vor, die ihr verbreiten dürft und die über verschiedene Player zugänglich ist, ohne Konto bei einer proprietären Musikplattform und ohne Abonnement für eine Software zur Bibliotheksverwaltung. Der Katalog ist portabel, die Dateien bleiben in einem Standardformat und der Player lässt sich austauschen.

Warum RSS? Weil ein Podcast-Player bereits einen Katalog abrufen, Metadaten anzeigen und die zugehörigen Dateien herunterladen kann. Das alles musste ich nicht neu erfinden.

## Ein Katalog, der nur aus einer XML-Datei besteht

![Musik-RSS-Sharding: Ein Manifest erzeugt Katalog-Feeds mit Verweisen auf statische Audio-Shards.](assets/editorial/music-rss-sharding.svg)

*Der Katalog entsteht vor der Wiedergabe; Feeds und Audiodateien sind statisch.*


Ein Podcast-RSS-Feed enthält Einträge mit einem Titel, Metadaten und einem `enclosure`-Element, das auf eine Audiodatei verweist. Der Player ruft das XML ab und lädt anschließend die Datei von der angegebenen Adresse herunter.

Katalog und Speicher können also vollständig voneinander getrennt sein. Der Server, der den Feed bereitstellt, muss die Audiodateien nicht einmal selbst enthalten.

In meinem Projekt erzeugt ein Python-Skript den RSS-Feed aus einem JSON-Manifest namens `tracks.json`. Das Manifest bildet die Bibliothek ab und enthält die Informationen, die zum Erzeugen des Feeds benötigt werden. Als Audioformat kommt M4A zum Einsatz, angegeben mit dem MIME-Typ `audio/mp4`.

## Ich habe nicht mit Shards angefangen

Am 10. November basierte die erste Version auf einem Quell-Repository und einem RSS-Feed. Danach experimentierte ich mit Cloudflare R2, um den Audiospeicher vom Katalog zu trennen. Das JSON-Manifest kam in dieser Phase hinzu, unter anderem um bei jeder Aktualisierung nicht blind den gesamten Zustand neu aufbauen zu müssen.

Anschließend beschäftigte ich mich mit VLC. Ich probierte eine XSPF-Playlist, einen speziellen Feed, dessen Titel den Künstlernamen enthielt, und verschiedene Möglichkeiten, die Metadaten darzustellen. Das Verhalten des Players entsprach nicht immer meinen Erwartungen: Einige Spalten hingen von der Analyse der Audiodatei ab und nicht von den Feed-Informationen.

Schließlich entfernte ich die Varianten und behielt nur RSS bei. Nur wenige Stunden nach den ersten Commits hatte sich auch die Speicherarchitektur verändert.

## Warum den Speicher aufteilen?

Eine statische Website mit ein paar Audiodateien ist unkompliziert. Bei einer wachsenden Bibliothek stellen sich andere Fragen: Wie groß wird das Deployment? Wie lange dauert es, die Dateien abzurufen? Und wie teuer ist es, den ganzen Katalog wegen einer winzigen Änderung erneut zu veröffentlichen?

Ich habe eine Architektur mit Shards ausprobiert. Ein Shard ist einfach eine Partition der Bibliothek, die unabhängig von den anderen ist. Der aktuelle Code verwendet Gruppen von 100 Titeln mit einer geschätzten Größe von etwa 250 MB pro Gruppe. Das bleibt eine Schätzung, da die Dateien unterschiedlich groß sind.

Die Nummer eines Titels bestimmt seine Partition. Bereits veröffentlichte Titel werden bei jedem Hinzufügen nicht neu verteilt. Das ist wichtig: Eine URL, die ein Player gespeichert hat, sollte sich nicht allein deshalb ändern, weil ein neuer Titel hinzukommt.

## Ein Manifest statt einer Vielzahl von Katalogen

Das zentrale Manifest bleibt die maßgebliche Datenquelle. Der Hauptfeed enthält Verweise auf die verschiedenen Partitionen; jede Partition kann außerdem ein eigenes RSS-Fragment besitzen.

Für Leseanfragen braucht es keine permanent laufende Datenbank. Der Katalog wird im Voraus erzeugt, anschließend liest der Client statische Dateien.

Diese Trennung gefällt mir sehr: Die komplexe Arbeit findet beim Build statt und nicht bei jedem Aufruf.

## Aktualisierungen automatisieren

GitHub Actions kann zwei Versionen des Manifests vergleichen und feststellen, welche Partitionen sich geändert haben. Eine Änderung der Dateigröße, ein neuer Eintrag oder eine Löschung kann einen gezielten Neuaufbau auslösen.

Die Workflows verwenden außerdem Sparse Checkout, um nur die Dateien abzurufen, die für einen Build benötigt werden. Das Ergebnis wird zu einem statischen Artefakt zusammengesetzt, ohne alle Binärdateien in der Historie jedes Veröffentlichungs-Repositorys kopieren zu müssen.

Vor allem hat mir diese Architektur dabei geholfen, Quellspeicher, Katalog und verteilte Artefakte voneinander zu unterscheiden. Das sind drei unterschiedliche Aufgaben, auch wenn sie anfangs gleich aussehen können.

## Die Details, die mehr Zeit kosten als gedacht

Beim ersten Deployment einer Partition zeigte sich ein ziemlich alltägliches Problem: Dateinamen. Leerzeichen, Unicode-Zeichen und eckige Klammern haben für Git und Glob-Ausdrücke nicht dieselbe Bedeutung.

Die Historie zeigt mehrere Versuche, Dateien abzurufen, darunter mit `git archive` und `git cat-file`. Einige davon waren bei einem partiellen Klon zu langsam. Schließlich kehrte der Code zu Sparse Checkout zurück und behandelte Sonderzeichen explizit.

Beim Durchsehen der Historien der zehn Veröffentlichungs-Repositories finde ich drei erste Prototypen, die fast zeitgleich dieselben Korrekturen erhielten. Die übrigen sieben kamen erst nach dieser Phase hinzu. Das erste Veröffentlichungs-Repository enthält zehn Commits, die beiden folgenden jeweils neun und die letzten sieben jeweils nur zwei.

Das zeigt recht deutlich, wie sich das Projekt entwickelt hat: die Architektur zunächst an einigen Partitionen testen, Probleme beim Build beheben und dasselbe Modell anschließend für die übrigen wiederverwenden. Das gemeinsame Template erspart es, zehn verschiedene Implementierungen zu pflegen.

In den folgenden Tagen korrigierte ich weiter die Synchronisierung: ein Manifest, das noch nicht zum veröffentlichten Commit passte, Duplikate nach einer Neunummerierung und Aktualisierungen, die durch einen Vergleich des gewünschten Zustands mit dem tatsächlich veröffentlichten Zustand ausgelöst werden mussten.

Am 29. November überarbeitete ich außerdem die Coverbilder und wechselte von 120 Pixel großen Vorschaubildern zu 1080 Pixel großen Bildern. Laut Migrations-Commit blieben die Audiodaten bitgenau unverändert.

Am 3. Dezember enthält das Quell-Repository 80 Commits. Zusammen mit den 9 Commits des öffentlichen Katalogs und den 42 Commits der zehn Veröffentlichungs-Repositories ergibt das 131 Commits über zwölf Repositories. Das System ist also nicht auf Anhieb perfekt entstanden, sondern durch eine Reihe kleiner Korrekturen zu einer stimmigen Architektur geworden.

## Was ich für eine dauerhaft betriebene Bibliothek tun würde

GitHub Pages hat Grenzen bei Größe, Datenverkehr und Nutzung. Dateien auf mehrere Websites aufzuteilen, ist keine Erlaubnis, Kontingente zu überschreiten oder die Nutzungsbedingungen zu umgehen. Für eine große Bibliothek oder einen dauerhaft betriebenen Streamingdienst ist Objektspeicher oder ein geeigneter eigener Hosting-Server die bessere Wahl.

Außerdem muss man klar zwischen dem Besitz einer Musikdatei und dem Recht unterscheiden, sie weiterzuverbreiten. Ein privates Quell-Repository macht eine Datei, die auf einer öffentlichen Website veröffentlicht wurde, nicht privat. Eine solche Architektur sollte nur für eigene Aufnahmen, Werke mit einer passenden Lizenz oder Dateien verwendet werden, für die die Verbreitungsrechte vorliegen.

## Kostenlosigkeit als Designentscheidung

Bei diesem Experiment interessiert mich, die Zahl der Komponenten zu reduzieren, die gewartet und finanziert werden müssen. Ein RSS-Feed braucht keinen permanent laufenden Rechenserver. Eine statische Audiodatei benötigt keine eigene API, damit sie abgespielt werden kann.

Für eine kleine, zulässige Sammlung können passende kostenlose Angebote ausreichen. Für eine größere Bibliothek lässt sich dieselbe Architektur auf eigenes Hosting oder einen Objektspeicher verlagern. Das Prinzip bleibt gleich, auch wenn sich die Kosten für Speicher und Bandbreite ändern.

Das ist auch eine Form von Unabhängigkeit: Der Katalog ist nicht an eine bestimmte Anwendung gebunden. Man kann den Player oder den Hosting-Anbieter wechseln, ohne das ganze System neu erfinden zu müssen.

## Mein Fazit

Das Interessanteste an diesem Experiment ist nicht GitHub selbst. Es ist die Erkenntnis, wie nützlich vergleichsweise alte Technologien wie RSS noch immer sind, wenn man sie mit modernen Automatisierungswerkzeugen kombiniert.

Ein Manifest, ein XML-Generator und statische Dateien reichen aus, um einen großen Teil eines Distributionssystems aufzubauen. Man muss nicht für jedes Problem eine API erstellen.

Genau solche Erkenntnisse teile ich gern kostenlos: Ideen und Architekturentscheidungen, damit andere sie in ihren eigenen Projekten wiederverwenden können.
