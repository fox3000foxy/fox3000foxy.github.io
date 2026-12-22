---
title: "Das perfekte Verbrechen begehen (bitte signiert eure Commits)"
description: "Ein GitHub-Sabotageakt, eine gefälschte Identität und zehn Jahre Karriere auf dem Spiel: Warum signierte Commits wichtig sind."
date: 2026-12-22
tags: ["git", "github", "security", "cryptography", "devops"]
authors:
  - fox3000foxy
author_pubkey: "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEoFS9I15CAZojXYc6NMqggEYGct9o9b3JnWdXWOtlzgs2lclmqw8adtWgXUeeBMRHvm5LoajQ+OcImaAyA8jwYA=="
author_sig: "40Gn8ac0xtRJ4Qzpw1iI6OWXes0SrOJXCSJg1UexZk2qZtAmCSzWxwa3KgqE8E2P/nEPeaQYcmbMveKtMPbVWA=="
---

Stell dir vor, du arbeitest seit zehn Jahren in derselben Firma. Der gesamte Quellcode liegt auf GitHub: private Repositories, sauber verteilte Berechtigungen, Tests, CI und Deployment-Workflows. Klingt solide. Ob die Hauptbranch `main` oder `master` heißt? Völlig egal.

Freitag, 17 Uhr. Du klappst den Laptop zu und freust dich auf dein Wochenende.

Um 21:43 Uhr klingelt das Telefon.

Dein Chef: „Die Produktion ist tot. Kein Kunde kommt mehr rein. Was zur Hölle hast du gemacht?“

Du öffnest GitHub. Das Hauptrepository ist **leer**. Quellcode weg, Tests weg, Dokumentation weg. Nur der Workflow für das Produktiv-Deployment ist noch da.

Du klickst auf den letzten Commit. **Dein Profilbild. Dein Name. Deine E-Mail-Adresse.**

Wie bitte?! Dein Arbeitsrechner ist aus. Du warst längst zu Hause. Du hast keinen einzigen Commit gepusht. Trotzdem starrt dich dein eigener Name an.

## Ein Workflow, den niemand kennt

In GitHub Actions findest du einen geplanten Lauf kurz vor dem Ausfall. Die Workflow-Datei wurde gelöscht, der Lauf ist aber noch in der Historie sichtbar, und seine Logs lassen sich lesen, sofern sie nicht bereits abgelaufen sind.

Du siehst zerstörerische Git-Operationen: eine neue Historie, eine ersetzte Hauptbranch und am Ende nur noch die Deployment-Datei. Dann die Zeilen `git config user.name` und `git config user.email`. Beide tragen **deine** Angaben. Außerdem wird ein fremdes Skript nachgeladen.

Du hast den Mechanismus gefunden, nicht den Täter. Ein Teil der Audit-Ereignisse ist nicht mehr verfügbar. Die Historie wurde überschrieben. Dein Chef will einen Namen. Du kannst ihm keinen liefern.

## Vier Jahre zuvor

Nennen wir den Kollegen **Philipp**. Nett, manchmal morgens zu spät, manchmal etwas zu lange an der Kaffeemaschine. Während der Pandemie spart die Firma Personal ein. In unserer erfundenen Geschichte benutzt die Geschäftsleitung solche Kleinigkeiten als Vorwand, um seine Entlassung billiger zu machen.

Philipp hat einen Monat Kündigungsfrist und weiterhin sensible Zugänge. Er fühlt sich hintergangen. Statt laut zu drohen, hinterlässt er etwas Leises in der Automatisierung: eine schlafende Sabotage. Dann verschwindet er aus der Firma.

Vier Jahre vergehen. Entwickler kommen und gehen, Abhängigkeiten ändern sich. Niemand prüft die alte Automatisierung gründlich. Am Freitagabend schlägt sie zu. Auf dem Commit steht nicht Philipps Name, sondern **deiner**.

Die Geschichte ist erfunden. Das Git-Problem dahinter ist echt.

## Git kennt deine Identität nicht

Ein Git-Commit hat einen `author` und einen `committer`. Diese Felder sind **Behauptungen**. Jeder, der einen Commit erzeugt, kann dort Namen und E-Mail-Adressen eintragen. GitHub kann anhand der Adresse ein Profilbild anzeigen. Das beweist weder, wer den Code geschrieben, noch wer den Push authentifiziert hat.

Der Push kann über ein Konto, ein PAT, eine GitHub App, einen Deploy Key oder das `GITHUB_TOKEN` eines Workflows erfolgen. Audit-Logs können Hinweise geben, aber die verwendete Berechtigung benennt nicht automatisch die Person dahinter.

Auch Zwei-Faktor-Authentifizierung hilft hier nur beim Schutz deines GitHub-Kontos. Sie verifiziert nicht die Metadaten eines Git-Commits.

## Der Verdacht bleibt

GitHub wird kontaktiert. Manche Logs existieren vielleicht noch, andere liegen außerhalb ihrer Aufbewahrungsfrist. Ein gelöschtes Konto oder ein Löschantrag nach der DSGVO löscht nicht zwangsläufig sämtliche Beweise; für Rechtsansprüche gelten Ausnahmen. Dennoch kann eine Firma nach vier Jahren ohne ausreichende Spuren dastehen.

Deine Zugänge werden gesperrt. Kollegen werden misstrauisch. Anwälte tauchen auf. Du erklärst Menschen ohne Git-Erfahrung, warum ein Avatar kein Identitätsnachweis ist.

**Für eine strafrechtliche Verurteilung reicht diese Zuordnung allein nicht aus.** Die Unschuldsvermutung und echte Beweise zählen. Ruf, Geld und Vertrauen können trotzdem schon vorher verloren gehen.

## Der Ausweg: Commits signieren

Git unterstützt Signaturen mit GPG, SSH und X.509 (S/MIME). Eine Signatur verbindet einen Commit kryptografisch mit einem privaten Schlüssel. GitHub kann sie prüfen und bei erfüllten Bedingungen `Verified` anzeigen.

Jemand kann deinen Namen fälschen. **Deine gültige Signatur** kann er ohne deinen privaten Schlüssel nicht einfach nachmachen.

Erzeuge beispielsweise einen eigenen SSH-Signaturschlüssel:

```bash
ssh-keygen -t ed25519 -f ~/.ssh/git_signing
```

Hinterlege `~/.ssh/git_signing.pub` bei GitHub unter **SSH and GPG keys** als **Signing Key**. Aktiviere die automatische Signatur:

```bash
git config --global gpg.format ssh
git config --global user.signingkey ~/.ssh/git_signing.pub
git config --global commit.gpgsign true
git config --global tag.gpgSign true
```

Oder benutze GPG, veröffentliche den öffentlichen Schlüssel bei GitHub und konfiguriere Git:

```bash
gpg --full-generate-key
gpg --list-secret-keys --keyid-format=long
git config --global gpg.format openpgp
git config --global user.signingkey DEINE_KEY_ID
git config --global commit.gpgsign true
```

Private Schlüssel müssen geschützt und bei einem Vorfall widerrufen werden.

## Schon vor dem Push blockieren

Ein lokaler Git-Hook `pre-push` kann ausgehende Commits prüfen und nicht signierte Änderungen ablehnen:

```bash
git verify-commit COMMIT_HASH
```

Für die SSH-Prüfung benötigt Git eine Datei erlaubter Signierer:

```bash
git config --global gpg.ssh.allowedSignersFile ~/.config/git/allowed_signers
```

Lokale Hooks lassen sich allerdings umgehen. Deshalb muss die eigentliche Regel serverseitig gelten: bei GitHub **Require signed commits** in Branch-Schutzregeln oder Rulesets aktivieren. Dazu gehören verpflichtende Pull Requests, `CODEOWNERS`-Reviews, gesperrte Force-Pushes, minimale `GITHUB_TOKEN`-Rechte, geprüfte Backups und extern gespeicherte Audit-Logs. Achtet auch auf Admin- und App-Ausnahmen.

## Verified ist kein Freispruch

Eine Signatur beweist, dass ein Schlüssel den Commit signiert hat, nicht wer an der Tastatur saß oder ob der Code harmlos ist. Schlüssel können gestohlen, Automatisierungen kompromittiert und schädliche Änderungen absichtlich signiert werden.

Signaturen hätten die Identitätsfälschung erschwert. **Die Sabotage allein hätten sie nicht verhindert.** Dafür hätte es strengere Rechte und Workflow-Prüfungen gebraucht.

## Was bleibt

Unternehmen: Verwechselt angezeigte Namen nicht mit nachgewiesenen Identitäten. Sichert Workflows, Berechtigungen, Logs und Wiederherstellungsmöglichkeiten.

Entwicklerinnen und Entwickler: Signiert eure Arbeit. Schützt eure Schlüssel. Lasst nicht zu, dass ein GitHub-Profilbild zur vermeintlichen Schuldzuweisung wird.

Ein Git-Hash schützt die Integrität eines Objekts, **nicht dessen Urheberschaft**.

Ein Name ist kein Beweis. Eine E-Mail-Adresse ist kein Beweis. Ein Avatar ist kein Beweis.

**Also bitte: Signiert eure Commits.**
