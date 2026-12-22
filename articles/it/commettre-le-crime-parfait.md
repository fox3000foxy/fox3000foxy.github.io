---
title: "Commettere il crimine perfetto (firmate i vostri commit, per favore)"
description: "Un sabotaggio su GitHub, un’identità falsificata e dieci anni di carriera a rischio: perché firmare i commit è importante."
date: 2026-12-22
tags: ["git", "github", "security", "cryptography", "devops"]
authors:
  - fox3000foxy
author_pubkey: "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEoFS9I15CAZojXYc6NMqggEYGct9o9b3JnWdXWOtlzgs2lclmqw8adtWgXUeeBMRHvm5LoajQ+OcImaAyA8jwYA=="
author_sig: "TTxGpy9YaQ7z9v+LWef1SwV9yvFRO8Vj0raTTNLfdIem0nDIdXdkIaT0DxUCJchBzWobY6x8uQGLU+E7mQP6bQ=="
---

Immaginate di lavorare da dieci anni nella stessa azienda. Il codice sorgente è tutto su GitHub: repository privati, permessi ben gestiti, test automatici, pipeline e workflow di deploy. Sembra tutto sotto controllo. Che il ramo principale si chiami `main` o `master`, poi, chi se ne importa.

Venerdì, ore 17. Chiudete l'IDE e tornate a casa. Finalmente il weekend.

Alle 21:43 squilla il telefono. È il vostro capo.

«La produzione è giù. I clienti non riescono più a entrare. Che diavolo hai combinato?»

Aprite GitHub. Il repository principale è **vuoto**. Spariti il codice, i test, la documentazione. Resta solo il workflow che distribuisce in produzione.

Guardate l'ultimo commit: **la vostra foto, il vostro nome, la vostra email**.

Ma come?! Eravate a casa. Il computer di lavoro era spento. Non avete fatto alcun push. Ricaricate la pagina. Niente. Il vostro nome è ancora lì.

## Un workflow che puzza di guai

Nella cronologia di GitHub Actions trovate un'esecuzione programmata poco prima del disastro. Il file YAML del workflow è stato eliminato, ma l'esecuzione può ancora comparire nella cronologia e i log possono essere consultabili finché non scadono.

Nei log compaiono operazioni Git distruttive: una nuova cronologia, il ramo principale sostituito, solo il workflow di deploy mantenuto. Poi due righe: `git config user.name` e `git config user.email`, impostate sui **vostri** dati. C'è anche uno script scaricato da un indirizzo remoto.

Avete scoperto il meccanismo. Non il colpevole. I log di audit sono incompleti, la cronologia è stata riscritta e il capo vuole spiegazioni subito.

## Quattro anni prima

Chiamiamolo **Filippo**. Un collega simpatico, anche se qualche volta arrivava tardi e faceva pause caffè interminabili. Durante la pandemia l'azienda taglia i costi. Nella nostra storia immaginaria, la direzione usa queste piccolezze come pretesto per risparmiare sulla sua uscita.

Filippo ha un mese di preavviso e conserva ancora accessi importanti. È arrabbiato, spaventato dall'idea di restare senza reddito in piena emergenza sanitaria. Non urla, non minaccia nessuno: lascia nell'automazione un sabotaggio dormiente. Poi se ne va.

Passano quattro anni. Cambiano le persone, le librerie, i processi. Nessuno controlla davvero quel workflow dimenticato. Un venerdì sera il meccanismo si attiva. Sul commit non compare Filippo.

**Comparite voi.**

È una storia inventata. La debolezza tecnica, purtroppo, è reale.

## Git non sa chi siete

Un commit contiene `author` e `committer`. Sono **informazioni dichiarate**, non identità certificate. Chi crea un commit può scriverci un nome e una email qualsiasi. GitHub può associare quell'indirizzo a un profilo e mostrarne l'avatar, ma questo non dimostra chi ha scritto o inviato le modifiche.

Il push può essere autenticato tramite un account, un PAT, una GitHub App, una deploy key o il `GITHUB_TOKEN` di un workflow. I log possono aiutare, ma non identificano necessariamente la persona fisica responsabile.

E la 2FA? Protegge il vostro account. Non rende autentici i campi `author` e `committer`.

## Le prove spariscono. I sospetti no.

L'azienda contatta GitHub. Alcuni log potrebbero essere ancora disponibili; altri potrebbero aver superato i tempi di conservazione. La cancellazione di un account o una richiesta ai sensi del GDPR non eliminano automaticamente tutte le prove: esistono eccezioni per le controversie legali. Ma ricostruire i fatti dopo quattro anni può essere difficilissimo.

Vi revocano gli accessi. I colleghi si allontanano. Arrivano gli avvocati. Dovete spiegare perché una foto di profilo non è una prova informatica.

**Una condanna penale non dovrebbe fondarsi soltanto su quell'attribuzione.** La presunzione d'innocenza conta. Eppure reputazione, soldi e fiducia possono già essere andati in fumo.

## La soluzione parziale: firmare i commit

Git supporta firme GPG, SSH e X.509 (S/MIME). Una firma collega crittograficamente il contenuto e i metadati di un commit a una chiave privata. GitHub può verificarla e mostrare `Verified` quando soddisfa i requisiti.

Copiare nome ed email è facile. Produrre **la vostra firma valida** senza possedere la chiave privata, no.

Create una chiave SSH dedicata:

```bash
ssh-keygen -t ed25519 -f ~/.ssh/git_signing
```

Caricate `~/.ssh/git_signing.pub` su GitHub in **SSH and GPG keys**, come **Signing Key**. Poi:

```bash
git config --global gpg.format ssh
git config --global user.signingkey ~/.ssh/git_signing.pub
git config --global commit.gpgsign true
git config --global tag.gpgSign true
```

Se preferite GPG, generate la chiave, pubblicate quella pubblica su GitHub e configurate Git:

```bash
gpg --full-generate-key
gpg --list-secret-keys --keyid-format=long
git config --global gpg.format openpgp
git config --global user.signingkey IL_TUO_KEY_ID
git config --global commit.gpgsign true
```

Custodite le chiavi private e revocatele se vengono compromesse.

## Fermare i commit prima del push

Un hook Git `pre-push` può controllare i commit in uscita e bloccare quelli non firmati:

```bash
git verify-commit COMMIT_HASH
```

Per verificare le firme SSH in locale serve un elenco di firmatari autorizzati:

```bash
git config --global gpg.ssh.allowedSignersFile ~/.config/git/allowed_signers
```

Gli hook locali, però, si possono aggirare. La regola seria va imposta **sul server**: attivate **Require signed commits** nelle protezioni dei branch o nei ruleset di GitHub. Aggiungete pull request obbligatorie, revisioni `CODEOWNERS`, divieto di force push, permessi minimi per `GITHUB_TOKEN`, audit esterni e backup verificati. Controllate anche le eccezioni concesse ad amministratori e app.

## Verified non è un'assoluzione

Una firma dimostra che una chiave ha firmato un oggetto. Non dimostra chi fosse alla tastiera o che la modifica fosse legittima. Le chiavi si rubano; le automazioni si compromettono.

La firma avrebbe reso più difficile il furto d'identità. **Da sola non avrebbe impedito il sabotaggio.** Servivano anche controlli sui workflow e sui privilegi.

## La morale

Aziende: un'identità mostrata non è un'identità dimostrata. Difendete branch, workflow, log e backup.

Sviluppatori: firmate il vostro lavoro e proteggete le chiavi. Non lasciate che un avatar diventi una presunta prova di colpevolezza.

Un hash Git garantisce l'integrità di un oggetto, **non chi l'ha creato**.

Un nome non è una prova. Un indirizzo email non è una prova. Un avatar non è una prova.

**Per favore, firmate i vostri commit.**
