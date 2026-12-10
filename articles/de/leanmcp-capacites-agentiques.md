---
title: "LeanMCP: einer KI agentische Fähigkeiten geben, ohne ihr die Schlüssel zum System anzuvertrauen"
description: "Warum ich mit einem Python-MCP-Server angefangen und ihn dann in C++20 neu geschrieben habe: Architektur, Sitzungen, begrenzte Worker und Sicherheitsgrenzen."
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
author_sig: "mHrOUrLA9/qeLp21mycwvLSMtz8dp8UchcWFmj35OiGFRfOr+GkPJsXCp/vWlE82J3MUShn55t0kva6ofV5zgQ=="
---

Eine KI, die einen Linux-Befehl erklären kann, ist praktisch. Eine KI, die den Zustand eines Rechners prüfen und einige klar definierte Aktionen ausführen kann, ist eine ganz andere Art von Werkzeug. Mein ursprüngliches Ziel war beinahe paradox: einer KI agentische Fähigkeiten geben, ohne dem Client eine Sammlung spezieller Werkzeuge installieren zu müssen. Das [Model Context Protocol](https://modelcontextprotocol.io/) ermöglicht es, diese Fähigkeiten in einen eigenen Server auszulagern. Das ist die Idee hinter [LeanMCP](https://github.com/fox3000foxy/LeanMCP): einen MCP-kompatiblen Assistenten mit Linux-Diagnosen zu verbinden, ohne ihm gleich eine uneingeschränkte Shell zu geben.

Ich habe mir eine recht einfache Frage gestellt: Kann man eine KI auf einem echten Rechner nützlicher machen, ohne den Server in eine Hintertür zu verwandeln? Die Antwort lautet nicht: „Man muss nur MCP verwenden.“ Das Protokoll stellt eine Schnittstelle zum Entdecken und Aufrufen von Werkzeugen bereit. Berechtigungen, Authentifizierung, Ausführungsgrenzen und die Auswahl der Werkzeuge müssen weiterhin durchdacht werden.

Das Projekt ist noch experimentell. Das sage ich lieber gleich zu Beginn, denn zwischen einer interessanten Demonstration und einem Dienst, den man ins Internet stellen kann, liegt ein erheblicher Unterschied.

## Werkzeuge bereitstellen, aber welche?

![LeanMCP-Architektur: Authentifizierte MCP-Anfragen wählen explizite Diagnoseaktionen mit festen Befehlen und begrenzten Workern.](assets/editorial/leanmcp-architecture.svg)

*Worker-Limits begrenzen Ressourcen, sind aber keine Sandbox.*


Das Wort „agentisch“ kann den Eindruck erwecken, eine KI erhalte plötzlich allgemeinen Zugriff auf den Computer. Das muss nicht so sein. Ein MCP-Server kann eine explizite Liste von Funktionen mit jeweils genau festgelegten Parametern und Zuständigkeiten bereitstellen. Der Client kann anschließend die Ausführung einer dieser Funktionen anfordern.

Bei LeanMCP steht zunächst die Diagnose eines Linux-Rechners im Mittelpunkt. Angezeigt werden können Informationen wie Festplattenspeicher, Arbeitsspeicher, Kernel, Prozesse, bestimmte Dienste oder auch der Zustand virtueller Maschinen, sofern die entsprechenden Befehle verfügbar sind. Die integrierte Befehlsliste ordnet einem bekannten Aktionsnamen ein bestimmtes Programm mit festgelegten Argumenten zu. Das unterscheidet sich grundlegend von einer beliebigen Zeichenkette, die an `/bin/sh` übergeben wird.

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

Der Server muss also nicht erraten, was „den Rechner überprüfen“ bedeutet. Er stellt benannte Operationen bereit, deren Implementierung sich überprüfen lässt. Das schafft eine nützliche Grenze: Der Assistent wählt aus den angebotenen Fähigkeiten aus, aber der Server behält die Verantwortung dafür, was er zulässt und wie er es ausführt.

## Der erste Prototyp war in Python geschrieben

Die Geschichte beginnt mit einer Python-Version auf Basis von FastMCP und Uvicorn. Damit konnte ich HTTP-Transport, MCP-Verwaltung und konkrete Diagnosewerkzeuge schnell zusammenbringen. Das Referenz-Repository blieb ein eigenständiger Prototyp ohne öffentlich nachvollziehbare Git-Historie. Die Einzelheiten dieser ersten Phase stammen daher aus seinem Code und README, nicht aus einer Abfolge von Commits.

Diese Version verwendete Streamable HTTP, eine URL `/mcp` und ein als Query-Parameter übergebenes Token. Der Server verglich das Token und konnte mehrere Werkzeuge bereitstellen: Befehle auflisten, eine vordefinierte Aktion ausführen, temporäre Dateien untersuchen und eine Bereinigung mit Vorschau anbieten. Ein beliebiges Shell-Werkzeug war als ausdrücklich zu aktivierende Option vorhanden, versehen mit einem klaren Hinweis auf die damit verbundenen Berechtigungen.

Der Prototyp machte außerdem eine betriebliche Schwierigkeit sichtbar: Der Python-Prozess und seine Abhängigkeitsumgebung beanspruchten für einen Dienst, der hauptsächlich auf Anfragen warten sollte, merklich Arbeitsspeicher. Bei einer historischen Messung lag der RSS des gesamten Python- und `uv`-Setups bei fast 97 MiB. Dieser Wert beschreibt genau diese Installation und Messung, nicht eine allgemeine Regel für Python oder einen kontrollierten Vergleich verschiedener Implementierungen. Er genügte mir jedoch als Anstoß, eine kleinere native Variante auszuprobieren.

Es ging nicht darum zu beweisen, dass C++ immer besser ist. Ich wollte vor allem verstehen, was der Server tatsächlich benötigt, Laufzeitabhängigkeiten begrenzen und herausfinden, ob eine direktere Implementierung besser zur Rolle eines kleinen Linux-Dienstes passt.

## Die Neufassung in C++20

Das öffentliche Repository [LeanMCP](https://github.com/fox3000foxy/LeanMCP) enthält eine C++20-Implementierung, die unter anderem json-c und OpenSSL verwendet. Der Server öffnet einen lokalen Socket, verarbeitet HTTP-Anfragen, prüft das Token und kommuniziert über JSON-RPC/MCP. Im Vergleich zu einem vollständigen Python-Web-Stack ist der Code kurz, doch „kurz“ bedeutet nicht automatisch „sicher“ oder „vollständig“.

Die im Arbeitsverzeichnis beobachtete native Binärdatei ist etwa 136 KiB groß. Das ist die Größe einer konkreten ausführbaren Datei, die mit einer bestimmten Konfiguration erstellt wurde. Es ist weder die Gesamtgröße der Installation noch die der gemeinsam genutzten Bibliotheken, Konfigurationsdateien, aufgerufenen Systemprogramme oder Entwicklungswerkzeuge. Der für RSS genannte Wert von 9,3 MiB bei der nativen Variante stammt aus einer historischen Messung und darf nicht mit der Größe der Binärdatei verwechselt werden. Beide Werte beantworten unterschiedliche Fragen.

![Historische LeanMCP-RSS-Beobachtungen: Python plus uv erreichte fast 97 MiB, natives C++ wurde mit 9,3 MiB beobachtet.](assets/editorial/leanmcp-rss-observations.svg)

*Die Messungen waren weder kontrolliert noch ein Vergleich unter gleichen Bedingungen.*


Auch die Beobachtungen zum Speicherverbrauch von Python und C++ sind kein reproduzierbarer Benchmark unter „gleichen Bedingungen“. Versionen, einbezogene Prozesse, geladene Bibliotheken, Sitzungen und Messzeitpunkt können den RSS verändern. Ich betrachte die Werte als Hinweise, die mich zu einem Prototyp motiviert haben, nicht als Versprechen eines Leistungsgewinns für beliebige Bereitstellungen.

Ein weiterer wichtiger Unterschied besteht darin, dass der native Server für vordefinierte Aktionen ausführbare Dateien mit explizitem Pfad und festgelegten Argumenten startet. Einige Kontrollen sind begrenzt: Die Zahl gleichzeitiger Verbindungen ist eingeschränkt, Sitzungen laufen nach einer Inaktivitätsdauer ab und die Sitzungstabelle hat eine maximale Kapazität. Solche Grenzen machen das Verhalten bei Fehlern oder übermäßiger Auslastung vorhersehbarer. Einen vollständigen Schutz vor Angreifern bieten sie nicht.

## MCP-Sitzungen sind kein nebensächliches Detail

Ein MCP-Server mit Streamable HTTP beschränkt sich nicht darauf, eine JSON-Anfrage entgegenzunehmen und JSON zurückzusenden. Bei der Initialisierung wird eine Protokollversion ausgehandelt, und es kann eine Sitzung entstehen, die der Client wiederverwenden muss. Anschließend müssen Header, Sitzungs-IDs, Benachrichtigungen, Werkzeugaufrufe und Antworten in der richtigen Reihenfolge verarbeitet werden.

Einige der aufgetretenen Probleme lassen sich anhand der öffentlichen Commits nachvollziehen. Nach dem ersten Grundgerüst musste ich die Verarbeitung mehrerer `Accept`-Header korrigieren, Unicode im JSON richtig behandeln und anschließend das Anwachsen der Sitzungen durch Ablaufzeiten und LRU-Verdrängung begrenzen. Ein weiterer Fix betraf blockierte Pipes und überlastete Worker, wenn ein Kindprozess offene Dateideskriptoren behielt.

Diese Details werden leicht unterschätzt, wenn man nur eine Demonstration betrachtet, in der `tools/list` funktioniert. Ein echter Client kann eine Sitzung wiederverwenden, parallele Anfragen senden, während einer Verarbeitung die Verbindung trennen oder einen Header in unerwarteter Form übermitteln. Eine Implementierung muss auf solche Situationen angemessen reagieren oder klar dokumentieren, was sie noch nicht unterstützt.

Die aktuelle Version ist weiterhin eine experimentelle Vorabversion. Im öffentlichen README sind noch Protokollgrenzen und ausstehende Tests aufgeführt, insbesondere bei Abbrüchen, der HTTP-Robustheit und bestimmten Bereinigungsszenarien. Dass ein offizieller Client oder ChatGPT getestet wurde, bedeutet nicht, dass alle MCP-Clients, alle Protokollversionen und alle Konfigurationen kompatibel sind.

## Ein begrenzter Worker ist keine Sandbox

Wenn ein Dienst Prozesse startet, müssen mindestens drei Dinge kontrolliert werden: Was darf gestartet werden, wie lange darf es laufen und wie viele Ressourcen darf es verbrauchen? Die Aktionsliste ist eine erste Schutzmaßnahme. Zeitlimits und Ausgabelimits verringern bestimmte Blockierungsrisiken. Begrenzte Worker verhindern, dass jede Verbindung eine unbegrenzte Zahl von Threads auslöst.

Eine Anwendungsgrenze isoliert den Prozess jedoch nicht. Ein von LeanMCP gestartetes Werkzeug erbt die Berechtigungen des Kontos, unter dem der Server läuft. Kann dieses Konto eine Datei lesen, in ein Verzeichnis schreiben oder auf einen lokalen Socket zugreifen, kann ein Werkzeug dies möglicherweise ebenfalls. Ein Programm nicht als Root auszuführen, ist eine gute Maßnahme zur Verringerung von Berechtigungen, schafft aber keine Sandbox.

Vor allem ist die Shell-Option etwas anderes als die vordefinierten Aktionen. Ist sie aktiviert, wird der empfangene Befehl mit den Berechtigungen des Dienstkontos ausgeführt. MCP-Annotationen, die eine Operation als destruktiv oder mit der Außenwelt verbunden kennzeichnen, blockieren für sich genommen nichts. Sie informieren den Client, ersetzen aber keine Autorisierungsrichtlinie auf dem Server.

Deshalb würde ich LeanMCP nicht als sichere Möglichkeit darstellen, einer KI eine Shell bereitzustellen. Das README empfiehlt einen vertrauenswürdigen privaten Transport und weist ausdrücklich darauf hin, dass der Server keine Sandbox ist. Parameter in einer URL können außerdem in Proxy-Protokollen auftauchen. Ein Token in einer Query-String bleibt ein Geheimnis, das über zwischengeschaltete Systeme nach außen dringen kann.

## Das Bereinigungswerkzeug erfordert besondere Vorsicht

Die Untersuchung und Löschung temporärer Dateien zeigt anschaulich, warum eine Schnittstelle gefährliche Aktionen abbremsen sollte. In der Python-Referenzversion verlangte das Bereinigungswerkzeug zunächst eine Vorschau. Anschließend konnte der Benutzer die Löschung bestätigen. Für die Kandidaten galten mehrere Kriterien: reguläre Datei, Eigentum des Dienstkontos, Mindestalter, Anzahl der Links sowie eine Prüfung von Inode und Gerät.

Selbst mit diesen Vorsichtsmaßnahmen erinnert das README daran, dass die Prüfung auf geöffnete Dateien mit `lsof` nur best effort ist. Sie beweist nicht, dass kein anderer Prozess das Ziel verwendet, und zwischen Prüfung und Löschung kann ein Wettlauf entstehen. Das sollte man nicht mit „die Bereinigung ist risikofrei“ zusammenfassen. Die Vorschau hilft, Fehler zu vermeiden, macht eine Löschung aber weder atomar noch harmlos.

Auch der tatsächliche Umfang der Operation ist zu beachten: Die Untersuchung kann Einträge der obersten Ebene auflisten, die Größen von Verzeichnissen werden jedoch nicht rekursiv ermittelt. Wenn ein Werkzeug mit einem Dateisystem arbeitet, ist eine genaue Beschreibung solcher Grenzen ebenso wichtig wie sein Name.

## Warum das als Open Source veröffentlichen?

Ich finde es faszinierend, eine Schnittstelle zwischen einem Modell und einem echten Rechner zu bauen. Das Ergebnis ist aber nur dann interessant, wenn seine Grenzen sichtbar sind. Das MCP-Protokoll erleichtert die Integration. Code und Werkzeuge lassen sich überprüfen. Nutzer können nachvollziehen, welche Fähigkeiten bereitgestellt werden, und entscheiden, ob sie über die nötige Isolation verfügen, um sie zu aktivieren.

Es geht auch um technische Zugänglichkeit. Ein kleiner Linux-Server, den man lokal kompilieren kann und der nicht von einem großen gehosteten Dienst abhängt, lässt sich möglicherweise leichter untersuchen, verändern und anpassen. Open Source beseitigt weder Wartungskosten und Risiken noch die Anforderungen an die Hardware. Es ermöglicht aber zumindest, nachzusehen, was geschieht, statt einer Blackbox vertrauen zu müssen.

Ich möchte nicht den Eindruck erwecken, Infrastruktur koste nichts. Ein Rechner muss weiterhin mit Strom versorgt, gewartet und geschützt werden. Ein kostenloses Angebot oder ein bereits vorhandener Computer kann für ein persönliches Labor genügen, ist aber keine unbegrenzte Kapazität, die man allen anbieten kann.

## Als Nächstes: vom Proof of Concept zu mehr Robustheit

Die Neufassung als native Anwendung war eine nützliche Übung, doch zwischen „der Server antwortet“ und „man kann ihm einen Rechner anvertrauen“ liegt noch ein weiter Weg. Naheliegende nächste Schritte sind Protokolltests mit mehreren Clients, das Verhalten unter Last, Bereinigungsfristen, Netzwerkfehler und eine Zugriffspolitik, die nicht nur auf einer geheimen URL beruht.

Ich möchte außerdem weiterhin klar unterscheiden, was das Protokoll garantiert und was die Implementierung garantiert. MCP beschreibt, wie Werkzeuge angekündigt und aufgerufen werden. Es macht Befehle nicht auf magische Weise sicher, entscheidet nicht, wer sie ausführen darf, und verwandelt Linux nicht in eine Sandbox.

Genau das macht das Experiment für mich interessant. Eine KI braucht keinen uneingeschränkten Zugriff, um nützlicher zu werden. Eine Handvoll sorgfältig ausgewählter, dokumentierter und begrenzter Fähigkeiten kann genügen, um Diagnosen interaktiver zu gestalten. Und wenn der Umfang wachsen soll, muss auch die Sicherheit mitwachsen.

LeanMCP bleibt ein experimentelles Projekt, das mit Bedacht und in einer geeigneten Umgebung eingesetzt werden sollte. Den Code und seine Weiterentwicklung kann man im öffentlichen Repository verfolgen: [fox3000foxy/LeanMCP](https://github.com/fox3000foxy/LeanMCP).
