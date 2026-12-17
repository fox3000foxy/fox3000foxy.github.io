---
title: "AuroFlow: Was wäre, wenn GitHub Actions eine Windows-VM hosten könnte?"
description: "Ein Virtualisierungsexperiment mit QEMU/KVM, Windows, GitHub Actions und persistentem Speicher auf Hugging Face."
date: 2026-12-09
tags:
  - github
  - virtualization
  - open-source
  - infrastructure
authors:
  - fox3000foxy
author_pubkey: "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEoFS9I15CAZojXYc6NMqggEYGct9o9b3JnWdXWOtlzgs2lclmqw8adtWgXUeeBMRHvm5LoajQ+OcImaAyA8jwYA=="
author_sig: "bXB3o8cqgxO+vi+hq9j+AUTyIT76+cgK9u8eHrha06fAV6Ea8QhdooT/G6OnanFPnnHJAB20KhgNeCCHqTndSg=="
---

GitHub Actions kennt ihr wahrscheinlich, um ein Projekt zu kompilieren, Tests auszuführen oder eine Website bereitzustellen. Aber was ist ein GitHub-Actions-Runner eigentlich? Eine Maschine, auf der sich für begrenzte Zeit Code ausführen lässt.

Was wäre, wenn das Programm, das wir darauf ausführen, einfach ein Hypervisor wäre?

Stellt euch vor, ihr könntet mit einem echten Windows-System experimentieren, ohne einen zweiten Rechner zu kaufen, einen Server für ein ganzes Jahr zu mieten oder zu Hause einen Hypervisor warten zu müssen. Und vor allem könntet ihr den Code untersuchen, der all das möglich macht.

Mich fasziniert, dass die Bausteine dafür bereits vorhanden waren: GitHub Actions für die Ausführung, QEMU für die Virtualisierung, RDP für die Interaktion und QCOW2 für die Persistenz. Für sich genommen ist daran nichts revolutionär. Zusammen eröffnen sie neue Möglichkeiten dafür, was eine CI-Umgebung im Rahmen eines autorisierten Experiments leisten kann.

Solche Fragen stelle ich mir besonders gern. Nicht unbedingt, weil die Lösung praktischer als ein VPS wäre, sondern weil ich gern herausfinde, wie weit sich eine Technologie ausreizen lässt. So ist [AuroFlow](https://github.com/fox3000foxy/auroflow) entstanden.

## Am Anfang gab es noch nicht einmal AuroFlow

Wenn ich die Git-Historie zurückverfolge, finde ich zwischen dem 26. und 27. November 85 Commits: 32 für die Engine und 53 für die Benutzeroberfläche. Der erste Engine-Commit stammt vom 26. November um 10:22 Uhr französischer Zeit. Das Projekt hieß damals noch Windows Golden, und ein Dashboard gab es noch nicht.

Um 10:31 Uhr kam der erste eigenständige Workflow hinzu. Nur wenige Minuten später arbeitete ich bereits an der Persistenz und am sauberen Herunterfahren. Danach folgten Caches, der RDP-Tunnel und Korrekturen für Prozesse, die nicht ordnungsgemäß beendet wurden.

Nicht alles funktionierte auf Anhieb. Ich habe unter anderem versucht, APT-Pakete zwischenzuspeichern, eine erste fehlerhafte Implementierung ersetzt und diese Optimierung schließlich wieder entfernt. Manchmal ist es interessanter, Code zu löschen, als neuen hinzuzufügen.

Um 14:06 Uhr entstand in einem separaten Repository das erste Windows Golden Panel. Am nächsten Morgen wurde das Projekt in AuroFlow umbenannt. Anschließend entwickelte sich die Oberfläche zu einem Dashboard, das Workspaces finden und die Ressourcen der VM anzeigen kann.

Einige Spuren dieser Entwicklung in der Engine: [erster Workflow](https://github.com/fox3000foxy/auroflow-engine/commit/b138c0c), [QCOW2-Persistenz](https://github.com/fox3000foxy/auroflow-engine/commit/e53ec3f), [Entfernung des APT-Caches](https://github.com/fox3000foxy/auroflow-engine/commit/e235c0e).

## Eine virtuelle Maschine in einem Workflow

![AuroFlow-Architektur: Ein temporärer GitHub-Actions-Runner startet eine Windows-VM, ermöglicht RDP und speichert QCOW2-Änderungen zur Wiederherstellung.](assets/editorial/auroflow-architecture.svg)

*Workflow, Fernzugriff und Persistenz bilden gemeinsam den VM-Lebenszyklus.*


Die Idee ist, eine echte virtuelle Maschine mit Windows 10 IoT Enterprise LTSC 2021 in einem Linux-Runner zu starten, mit QEMU und der Hardwarebeschleunigung durch KVM. Das ist keine simulierte Desktop-Umgebung im Browser: Windows läuft tatsächlich in einer virtuellen Maschine.

Die Engine des Projekts, [auroflow-engine](https://github.com/fox3000foxy/auroflow-engine), bereitet die Umgebung vor, lädt das Disk-Image herunter und startet QEMU. Die VirtIO-Treiber sind bereits im Referenz-Image installiert. Komprimiert ist es 4,82 GiB groß.

Der Vorteil von KVM: Prozessoreinzelbefehle müssen nicht in Software emuliert werden. Das Gastsystem kann die Hardwarevirtualisierung nutzen, sofern der Runner sie bereitstellt. Das macht einen erheblichen Unterschied, wenn man mehr als nur einen Windows-Startbildschirm sehen möchte.

## Aber wie kommt man an den Desktop?

Eine virtuelle Maschine auf einem entfernten Runner laufen zu lassen, ist schon gut. Mit ihr interagieren zu können, ist noch besser.

Für den Zugriff auf den Windows-Desktop nutze ich RDP und für die Netzwerkverbindung ngrok. Das Dashboard ruft den Sitzungsstatus ab und kann eine RDP-Verbindungsdatei erzeugen. Die Verbindungsadresse wird mit einem öffentlichen Curve25519-Schlüssel verschlüsselt; der private Schlüssel bleibt im Browser.

Diese Verschlüsselung ersetzt natürlich nicht die Windows-Authentifizierung. Das Gastkonto muss mit einem sicheren Passwort geschützt und der Netzwerkzugriff eingeschränkt werden. Ein Tunnel ist keine Sicherheitsgarantie.

## Das Problem mit kurzlebigen Maschinen

Der Runner verschwindet, sobald der Workflow beendet ist. Wenn ich also in Windows eine Datei ändere, eine Software installiere oder eine Einstellung anpasse, kann ich nicht darauf zählen, diese Änderungen auf der Runner-Festplatte wiederzufinden.

Ich hätte bei jedem Herunterfahren ein vollständiges Image sichern können. Aber mehrere Gigabyte für ein paar geänderte Dateien zu übertragen, gefiel mir nicht besonders.

Mit QCOW2 lässt sich eine differenzielle Festplatte erstellen, die auf ein unveränderliches Basis-Image verweist. Schreibvorgänge von Windows landen in dieser Ebene und nicht im ursprünglichen Image. Beim ordnungsgemäßen Herunterfahren komprimiert die Engine die neue Ebene mit Zstandard und speichert sie zusammen mit den UEFI- und TPM-Zuständen in einem privaten Hugging-Face-Dataset.

Beim nächsten Start stellt sie die Ebenenkette wieder her, bevor Windows gestartet wird. Außerdem gibt es eine Konsolidierungsfunktion: In einem dokumentierten Test wurden drei Ebenen mit insgesamt 1090,3 MiB auf 998,1 MiB verkleinert, also um 8,5 Prozent. Die Wiederherstellung und der Systemstart wurden dabei überprüft.

## Lohnt sich der Cache wirklich?

Die ersten Benchmarks der Engine ergeben 52,79 Sekunden für die Vorbereitung des Images ohne Cache. Mit Cache dauert die Vorbereitung selbst nur noch 3,46 Sekunden. Das klingt unglaublich, bis man die rund 39 Sekunden für die Wiederherstellung des Caches dazurechnet.

Insgesamt sinkt die Zeit also von 52,79 auf etwa 42,46 Sekunden, eine Verbesserung von knapp 20 Prozent. Das sind keine Messwerte für den vollständigen Start von Windows. Ich finde diese Unterscheidung wichtig, denn ein Benchmark kann ein ziemlich irreführendes Bild vermitteln, wenn er die Kosten der Arbeit ignoriert, die an anderer Stelle anfällt.

![Historische AuroFlow-Zeiten zur Image-Vorbereitung: 52,79 s ohne Cache gegenüber 42,46 s einschließlich Cache-Wiederherstellung.](assets/editorial/auroflow-benchmark.svg)

*Der Gesamtwert enthält etwa 39 s Wiederherstellung und 3,46 s Vorbereitung; kein vollständiger Windows-Start.*


Die erste dokumentierte Sicherung einer differenziellen Ebene dauert etwa 17 Sekunden. Der Workflow reserviert dafür ein Zeitfenster: Bei einer konfigurierten Höchstdauer von 300 Minuten fordert er nach 287 Minuten ein ACPI-Herunterfahren an. Schlägt das ordnungsgemäße Herunterfahren fehl, veröffentlicht er lieber keine möglicherweise inkonsistente Festplatte.

Der APT-Cache ist am Ende weggefallen: 42 Zeilen gelöscht, zwei hinzugefügt. Optimieren bedeutet offenbar nicht zwangsläufig, immer mehr Caching-Mechanismen anzuhäufen.

Die ursprünglichen Messwerte sind im [README der Engine](https://github.com/fox3000foxy/auroflow-engine#caching-and-performance) dokumentiert.

## Ein Dashboard ohne Anwendungsserver

Ich wollte keinen ständig laufenden Server hinzufügen, nur um einen Workflow zu starten. Das Astro-Dashboard kommuniziert deshalb direkt mit den APIs von GitHub und Hugging Face. Ein kleiner Cloudflare Worker dient als Relay für den GitHub Device Flow, dessen OAuth-Endpunkte keine CORS-Anfragen aus dem Browser zulassen.

Die Korrektur des CORS-Relays erforderte am ersten Tag Änderungen an sieben Dateien und das Hinzufügen von Tests. Am nächsten Tag wurde die Sitzungsverschlüsselung auf beiden Seiten integriert, in der Engine und in der Oberfläche, bevor verschlüsselte Sitzungen zur Pflicht wurden.

Der angezeigte Status hängt nicht nur vom Workflow-Status ab, sondern berücksichtigt auch den tatsächlich ausgeführten Schritt. Eine VM, die gerade ihre Festplatte herunterlädt, ist noch nicht bereit, auch wenn GitHub den Job als laufend meldet.

Das Dashboard unterscheidet daher zwischen Start, Verfügbarkeit, Herunterfahren und Sicherung. Außerdem überprüft es, ob die Verbindungsinformationen tatsächlich zum aktiven Workflow gehören.

## Die Grenzen des Experiments

AuroFlow bleibt ein Virtualisierungsexperiment in einer CI-Umgebung. Es gelten die Kontingente, Höchstdauern, die Verfügbarkeit von KVM und die Nutzungsbedingungen der Dienste. GitHub Actions ist kein kostenloser, unbegrenzter VPS-Dienst. Solche Experimente sollten auf autorisierte Anwendungsfälle beschränkt bleiben, Windows-Lizenzen müssen beachtet werden, und für einen dauerhaft verfügbaren Remote-Desktop sollte geeignete Infrastruktur verwendet werden.

Eine abrupte Unterbrechung kann außerdem verhindern, dass die letzte Ebene gesichert wird. Die Persistenz schützt nicht vor jedem Datenverlust.

## Was mir an der Idee wirklich gefällt

Den Zugang zu IT-Infrastruktur verbinden wir oft mit einem Abonnement. Doch zum Lernen, zum Testen eines Hypervisors oder um die Persistenz eines Systems zu verstehen, muss man nicht unbedingt die gesamte Infrastruktur besitzen.

AuroFlow veranschaulicht diese Idee: Vorhandene Ressourcen nutzen, um eine Experimentierumgebung aufzubauen, mit Open-Source-Software, die alle untersuchen können. Geeignete kostenlose Angebote können solche Experimente ohne zusätzliche Kosten ermöglichen, solange ihre Grenzen und Bedingungen eingehalten werden. Die Software selbst muss deshalb kein Abonnement werden.

Das ist keine neue Erfindung der Virtualisierung. Es ist eine andere Art, Werkzeuge zusammenzusetzen, und genau das finde ich großartig.

## Warum das alles teilen?

Ich hätte das Projekt für mich behalten können. Was ich an Open Source aber mag, ist, dass jemand die Engine lesen, die technischen Entscheidungen nachvollziehen und vielleicht eine bessere Lösung als meine finden kann.

Mir geht es hier nicht darum, eine virtuelle Maschine zu verkaufen. Ich möchte zeigen, dass ein Workflow auch zu einem Virtualisierungslabor werden kann, und teilen, was ich beim Aufbau dieses Systems gelernt habe.

- [AuroFlow, das Dashboard](https://github.com/fox3000foxy/auroflow)
- [AuroFlow Engine](https://github.com/fox3000foxy/auroflow-engine)
