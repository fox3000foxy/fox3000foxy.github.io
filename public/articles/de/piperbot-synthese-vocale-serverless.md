---
title: "PiperBot: einen Discord-Bot mit serverloser Sprachsynthese sprechen lassen"
description: "Vom persistenten ONNX-Cache auf einem Rechner über eine Piper-API in WebAssembly bis hin zu einem Discord-Endpunkt auf Cloudflare Workers."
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
author_sig: "x1n4okDVUiD8srMoXWPyxcu0DS2eteGAYSfrhKwAWmZwdNGl+ONlNML2/udp6Tnuq5VPYDsWHPg2ohphKOenuw=="
---

Ein Discord-Bot, der Text in eine Audiodatei umwandelt, klingt beinahe banal. Hinter einem Befehl wie `/infer run` stecken jedoch einige versteckte Aufgaben: Stimmen finden, Modelle herunterladen, den Text phonemisieren, ONNX ausführen, eine WAV-Datei erstellen und sie an Discord senden, ohne dauerhaft einen Rechner zu belegen.

Diesen Weg habe ich mit [PiperBot](https://github.com/fox3000foxy/piperbot) erkundet. Das Projekt begann als TypeScript-Bot, der eine native Piper-Engine mit einer im Speicher gehaltenen ONNX-Sitzung verwendet. Später kamen eine HTTP-API und schließlich eine serverlose Variante hinzu, bei der Engine und Discord-Bot auf zwei verschiedenen Umgebungen verteilt sind.

Die Chronologie ist aufschlussreich. Am 15. Oktober suchte ich bereits nach einer Möglichkeit, die Engine nicht bei jeder Synthese neu zu starten. Am folgenden Tag kam die HTTP-API hinzu. Am 14. November probierte ich einen völlig anderen Weg aus: eSpeak-Phonemisierung in WebAssembly, ONNX-WASM-Inferenz auf Vercel und in einem Cloudflare Worker verifizierte Discord-Interaktionen.

![PiperBot-Pfade: native Piper-Inferenz mit Warteschlange oder Discord-Interaktionen über Worker und WASM-API.](assets/editorial/piperbot-architecture.svg)

*Die Wege unterscheiden sich bei Laufzeit, Bereitstellung und Cache-Verhalten.*

## Erster Schritt: Piper nicht für jeden Satz neu starten

Die erste Version des Bots ist ein dauerhaft laufender TypeScript-Prozess mit `discord.js`. Er stellt Befehle wie `/infer run`, `/models`, `/dataset list` und `/help` bereit. Nutzer wählen ein Modell, geben Text ein und können verschiedene Syntheseparameter einstellen: `length_scale`, `noise_scale`, `noise_w`, den Sprecher bei Modellen mit mehreren Stimmen, die Stille zwischen Sätzen oder die Lautstärke.

Im Mittelpunkt stand die Lebensdauer der Engine. Piper für jeden Text in einem neuen Prozess aufzurufen, ist eine einfache Möglichkeit. Sie funktioniert, wiederholt aber kostspielige Schritte: den Start, das Laden des Modells und die Initialisierung der Laufzeitumgebung. Die native Integration `pipertts` hält dagegen eine ONNX-Sitzung geöffnet. Im Projektprotokoll wurde für eine laufende Inferenz eine Zeit von etwa 260 ms vermerkt, verglichen mit rund 2,5 Sekunden bei der als Vergleich herangezogenen CLI-Startstrategie. Dieses Ergebnis gilt für den damaligen Kontext und die damalige Konfiguration. Es ist kein allgemeiner Piper-Benchmark.

Die Modelle werden über den Stimmenkatalog ermittelt und bei Bedarf von Hugging Face heruntergeladen. Die Dateien werden im RAM abgelegt, wenn verfügbar in `/dev/shm`. Ein Cache hält die verwendete Stimme fünf Minuten lang ohne Aktivität vor, danach entfernt die Bereinigung die zugehörigen Dateien. So muss nicht jedes Modell unbegrenzt im Speicher bleiben, während wiederholte Anfragen trotzdem schneller beantwortet werden.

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

Ich habe mich für eine FIFO-Warteschlange entschieden, die jeweils nur eine Synthese verarbeitet. Das ist eine bewusste Begrenzung, keine Parallelisierungstechnik. Sie macht die Auslastung vorhersehbarer und verhindert, dass mehrere aufwendige Inferenzen im selben Prozess miteinander konkurrieren. Dafür müssen Anfragen warten. Der Bot sieht eine Wartezeit von 60 Sekunden in der Warteschlange vor: Überschreitet eine Anfrage diese Frist, bevor ihre Verarbeitung beginnt, wird sie abgebrochen, statt unbegrenzt festzuhängen.

## Eine kleine API zur Trennung von Discord und Engine

Am 16. Oktober ergänzte das Repository eine lokale HTTP-API. Sie stellt unter anderem `/health`, `/models`, `/speakers` und `/synthesize` bereit. Dadurch werden zwei Aufgaben getrennt: Eine Discord-Schnittstelle verwaltet Interaktionen und präsentiert Ergebnisse, während ein Inferenzdienst Audio erzeugt.

Diese Entkopplung ist auch unabhängig von Serverless nützlich. Die API lässt sich getrennt vom Bot testen und kann auch auf Anfragen anderer Clients reagieren. Für die Synthese löst der Handler das Modell auf, prüft den Text und übergibt die Optionen an die geladene Stimme. Die Antwort besteht direkt aus einer WAV-Datei, während ein Header die Inferenzzeit angibt.

Die Warteschlange bleibt sequenziell. Das ist kein Implementierungsdetail, das ich verbergen möchte: Erhält der Dienst mehr Arbeit, als er bewältigen kann, steigt die Latenz. Eine Warteschlange braucht eine Strategie für Überlastung und ein Betriebsbudget. Sie sollte Anfragen nicht einfach nur ansammeln.

Bis zu diesem Punkt laufen Bot und API in einem Prozess, der gestartet und am Laufen gehalten werden muss. Für ein persönliches Projekt kann das sinnvoll sein. Ich wollte aber auch herausfinden, ob sich die Verarbeitung in Funktionen verlagern lässt, die erst bei Bedarf ausgeführt werden.

## Der Vercel-Ansatz: Bausteine kompilieren, statt Piper zu starten

Das Repository [piper-vercel](https://github.com/fox3000foxy/piper-vercel) untersucht eine andere Architektur. Statt das native Modul zu laden, verwendet die Vercel-Funktion einen in WebAssembly kompilierten eSpeak-Phonemisierer und anschließend `onnxruntime-web` mit dem WASM-Backend, um das Piper-Modell auszuführen.

Der Ablauf sieht nun so aus:

```text
Texte
  -> eSpeak / piper-phonemize en WASM
  -> phonèmes IPA
  -> identifiants du modèle
  -> ONNX Runtime Web en WASM
  -> échantillons PCM
  -> WAV
```

Die Unterscheidung zwischen „WASM ist verfügbar“ und „das Paket funktioniert unverändert in einer serverlosen Funktion“ erforderte einiges an Arbeit. Das Phonemisierungspaket enthält auch eine native `.node`-Bridge, die nicht zur Ziel-Laufzeitumgebung passt. Der Code verwendet daher die WASM-Schnittstelle, ohne diese Bridge zu laden, initialisiert die eSpeak-Daten explizit und kopiert deren Verzeichnisstruktur nach `/tmp`, das in dieser Umgebung beschreibbar ist.

Die Entwicklungsgeschichte zeigt die einzelnen Schritte: zuerst eine Piper-Inferenz mit WASM, dann der Wechsel zu einem reinen WASM-Phonemisierer, anschließend die vollständigen eSpeak-Daten und schließlich die Unterstützung mehrerer Stimmen und Modelle. Die WASM-Dateien und Phonemisierungsdaten sind im Funktions-Bundle enthalten. Die Modelle hingegen werden über den Katalog ermittelt und bei Bedarf von Hugging Face heruntergeladen.

Der Code hält ONNX-Sitzungen in einem LRU-Cache mit Platz für höchstens zwei Stimmen im Speicher. Der Speicher ist also nicht unbegrenzt. Bei einem Kaltstart muss eine Funktion möglicherweise erst ein Modell herunterladen und initialisieren, bevor sie Sprache synthetisiert. In einer Umgebung mit variabler Laufzeit ist ein In-Memory-Cache eine opportunistische Optimierung: Er beschleunigt Anfragen bei warmen Starts, aber man sollte nicht davon ausgehen, dass er bei jedem Aufruf erhalten bleibt.

Auch die Umwandlung von PCM in WAV erfolgt in der API. Dabei werden ein RIFF-Header, ein Monoformat mit 16 Bit und eine Abtastrate verwendet, die sich aus der Modellkonfiguration ergibt. Die Audioantwort wird in dieser Implementierung nicht fortlaufend erzeugt: Erst wird das Ergebnis durch die Inferenz erstellt, dann sendet der Handler die vollständige Datei zurück.

## Ein Worker für den Empfang von Discord-Interaktionen

Der dritte Baustein ist [piper-interactions-worker](https://github.com/fox3000foxy/piper-interactions-worker), ein Cloudflare Worker mit Hono. Statt einer dauerhaft offenen Gateway-Verbindung verwendet die Integration Discords URL für den Interactions Endpoint. Discord sendet die HTTP-Ereignisse an den Worker.

Entscheidend ist die Ed25519-Prüfung. Der Worker liest den unveränderten Request-Body und die Signatur-Header und verifiziert die Signatur anhand des öffentlichen Discord-Schlüssels, bevor er die Interaktion parst und verarbeitet. So lassen sich Anfragen zurückweisen, die nicht über den erwarteten signierten Mechanismus eingehen. Die übrigen Konfigurationsgeheimnisse, etwa das Anwendungstoken oder der Zugang zur Inferenz-API, müssen trotzdem geschützt werden.

Bei einem Befehl antwortet der Worker zunächst mit einer schnellen verzögerten Bestätigung und startet die weitere Verarbeitung anschließend mit `waitUntil`. Er ruft über die API die Modelldefinition ab, sendet Text und Parameter an den Synthese-Endpunkt, lädt die WAV-Bytes herunter und ändert die Discord-Antwort über den Webhook. In dieser Architektur führt der Worker das Modell nicht selbst aus: Er orchestriert eine auf Vercel gehostete Synthese-API.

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

Die Antworten auf `/models` und `/dataset` lassen sich über Schaltflächen paginieren. Der Status der Seitennavigation ist in der `custom_id` der Schaltfläche kodiert, statt in einer dauerhaft gespeicherten Anwendungssitzung abgelegt zu werden. Ganz ohne Verlauf geht es trotzdem nicht: Das Ergebnis enthält eine mit unsichtbaren Zeichen kodierte Spur, die über die Schaltfläche „Stats“ decodiert werden kann, um Informationen wie Modell, Sprecher, bestimmte Parameter und Gesamtdauer anzuzeigen.

Das ist eine nette Idee, muss aber präzise beschrieben werden. Es ist weder eine dauerhafte Datenbank noch eine Datenschutztechnik. Die Information wird im Inhalt der Interaktion mitgeführt und bleibt mit der Discord-Nachricht verknüpft. Der Mechanismus dient dazu, für diesen Darstellungsstatus keine sitzungsbezogene Tabelle im Worker vorhalten zu müssen.

## Verbindung zu einem anderen Serverless-Experiment

Diese Architektur erinnert mich an [Konosuba RPG](/blog/konosuba-rpg), das ich in einem anderen Artikel beschrieben habe. In beiden Fällen kann Discord signierte HTTP-Interaktionen an einen Endpunkt senden, sodass die Anwendung nicht auf einen Prozess angewiesen ist, der dauerhaft eine Gateway-Verbindung aufrechterhält. Beide Projekte zeigen, wie sich Interaktionen ohne dauerhaft gespeicherten Anwendungszustand für jeden Klick umsetzen lassen.

Dort endet der Vergleich, wo die Anforderungen auseinandergehen. Konosuba RPG berechnet einen Kampfzustand neu und rendert ein Bild. PiperBot fordert eine Audioinferenz bei einem anderen Dienst an und sendet eine Datei zurück. Ich behaupte nicht, dass Konosuba RPG PiperBot oder diese TTS-Pipeline verwendet. Es handelt sich um eine architektonische Analogie rund um HTTP-Interaktionen, nicht um eine technische Abhängigkeit zwischen den beiden Projekten.

## Die Kompromisse von Serverless

Serverless verändert die Form der Infrastruktur, nicht die physikalischen Grenzen. Eine Funktion mit Kaltstart muss ihre Umgebung laden, möglicherweise ein Modell abrufen und eine WASM-Engine initialisieren. Eine Funktion mit Warmstart kann einen In-Memory-Cache wiederverwenden, aber das ist kein garantierter Speicher. Ein großes Modell kann zudem die Downloadzeit, den Speicherbedarf und die Größe der Artefakte erhöhen.

Auch die Nebenläufigkeit muss bedacht werden. Die erste native Version serialisierte Synthesen ausdrücklich in einer FIFO-Warteschlange. In der serverlosen API leben der Stimmen-Cache und die Inferenzfunktion zwar in einer Umgebung, die wiederverwendet werden kann. Daraus sollte man jedoch keine Garantie für eine globale Serialisierung oder gemeinsam genutzten Speicher zwischen Instanzen ableiten. Plattformen können mehrere unabhängige Instanzen starten, und die jeweiligen Kontingente und Tarifgrenzen gelten weiterhin.

Ich möchte diese Konstruktion deshalb nicht als kostenlose und unbegrenzte Infrastruktur darstellen. Kostenlose Tarife machen Experimente zugänglicher, haben aber Budgets, Bedingungen und Grenzen, die sich ändern können. Heruntergeladene Modelle verbrauchen Netzwerk, Ausführungen Rechenleistung und Discord setzt eigene Antwort- und Anhangsgrößenlimits.

Auch Fragen zum Datenschutz bleiben offen. Im serverlosen Ablauf wird der zu synthetisierende Text über die Vercel-API an die Engine gesendet. Sensible Daten sollte man dort nicht einreichen, ohne Bereitstellung, Protokolle und Bedingungen der Anbieter geprüft zu haben. Dass eine Funktion nur kurzlebig ist, garantiert für sich genommen nicht, dass der Inhalt nie protokolliert wurde.

## Was mir an diesem Projekt gefällt

PiperBot vereint sehr unterschiedliche Entscheidungen unter einer leicht verständlichen Idee: Community-Stimmen durchsuchen und direkt in Discord ausprobieren zu können. Der dauerhaft laufende native Prozess zeigt, warum es nützlich ist, Modelle geladen zu halten. Die HTTP-API zeigt, wie sich Oberfläche und Engine entkoppeln lassen. Der Vercel-Prototyp zeigt, dass sich eine native Bridge durch WebAssembly-Komponenten ersetzen lässt, allerdings um den Preis eines anderen Integrationswegs. Der Worker zeigt, dass ein Bot Interaktionen verarbeiten kann, ohne eine permanente Verbindung zu halten.

Das sind keine drei austauschbaren Versionen. Die native Variante ist ein TypeScript-Bot mit einer dauerhaft laufenden Abhängigkeit. Die lokale API ergänzt einen Integrationspunkt. Die Vercel/Cloudflare-Version verteilt die Verarbeitung auf mehrere Dienste. Jede Möglichkeit verschiebt die Kompromisse: Arbeitsspeicher, Kaltstart, Modelldownloads, Wartung und Einblick in die Daten.

Ich zeige diese Kompromisse lieber, statt mit dem Schlagwort „serverless“ zu werben. Eine Architektur ohne dauerhaft laufenden Anwendungsserver kann praktisch sein, aber Funktionen brauchen weiterhin Rechenleistung, Modelle müssen irgendwoher kommen und jemand muss das Ganze warten.

Die verschiedenen Bestandteile des Projekts finden sich in diesen Repositories: [PiperBot](https://github.com/fox3000foxy/piperbot), [Vercel-Synthese-API](https://github.com/fox3000foxy/piper-vercel) und [Cloudflare-Discord-Endpunkt](https://github.com/fox3000foxy/piper-interactions-worker). Die Verläufe vom 15. und 16. Oktober sowie vom 14. November zeigen, dass die Architektur nicht auf einen Schlag entstanden ist. Gerade dieser Weg des Experimentierens interessiert mich.
