---
title: "Commettre le crime parfait (signez vos commits par pitié)"
description: "Un sabotage GitHub, une identité usurpée et dix ans de carrière menacés : pourquoi la signature des commits et la sécurité des workflows comptent."
date: 2026-12-22
tags: ["git", "github", "security", "cryptography", "devops"]
authors:
  - fox3000foxy
author_pubkey: "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEoFS9I15CAZojXYc6NMqggEYGct9o9b3JnWdXWOtlzgs2lclmqw8adtWgXUeeBMRHvm5LoajQ+OcImaAyA8jwYA=="
author_sig: "lVgoH1rS8JWt/fk59vSQe+XZkauq3WTjT/QjANjv12UWV3XbfEtkAxAcwXLZWXwGjsDl+MDIjsX9bCrItRQ5Hw=="
---

Imaginez le scénario suivant : l'entreprise dans laquelle vous travaillez depuis dix ans héberge son code sur GitHub. Une organisation privée, des permissions bien gérées, une CI, des tests, des workflows de déploiement. Tout ce qu'il faut, du moins en apparence, pour protéger `main` (ou `master`, le nom de la branche n'est franchement pas le sujet).

Vendredi, 17 h. Vous fermez votre IDE. Vous rentrez chez vous. Vous avez prévu un week-end tranquille, sans une seule alerte de production.

À 21 h 43, votre téléphone sonne.

C'est votre patron.

« La prod est morte. Les clients n'ont plus accès à rien. Qu'est-ce que tu as fait ? »

Vous ouvrez GitHub. Le dépôt principal est **vide**. Plus de code, plus de tests, plus de documentation. Il ne reste que le workflow qui déploie vers la production.

Vous ouvrez le dernier commit.

**Votre photo. Votre nom. Votre adresse e-mail.**

What ?? Vous étiez à la maison. Votre ordinateur professionnel était éteint. Vous n'avez rien poussé. Vous actualisez la page. Même résultat.

Dix ans de travail et, en une soirée, vous êtes devenu le premier suspect de la destruction de l'infrastructure que vous aviez contribué à construire.

## Un workflow douteux

Vous plongez dans l'historique de GitHub Actions. Un workflow planifié s'est exécuté juste avant les alertes. Son fichier a été supprimé, mais son exécution figure encore dans l'historique des workflows. Vous pouvez lire ses logs, à condition que leur période de conservation ne soit pas déjà dépassée.

Les sorties montrent des opérations Git destructrices : création d'un nouvel historique, remplacement de la branche principale, publication du workflow de déploiement uniquement. Puis vous tombez sur des lignes `git config user.name` et `git config user.email`.

Elles contiennent **vos** coordonnées.

Une commande récupère également un script distant. Vous ne savez pas exactement ce qu'il exécutait, mais vous comprenez qu'il s'agit d'une automatisation hostile. Et qu'elle a volontairement emprunté votre identité.

Votre patron vous demande qui a créé le workflow. Vous cherchez. Les informations sont lacunaires, certains événements d'audit ne sont plus disponibles et l'historique du dépôt a été réécrit.

Vous avez trouvé le mécanisme. Pas son auteur.

## Quatre ans plus tôt

Remontons en pleine pandémie. Appelons le protagoniste **Philibert**. C'est un collègue apprécié, parfois en retard le matin, parfois un peu trop longtemps à la machine à café. L'entreprise traverse une crise financière. Elle supprime des postes. Dans notre histoire, elle instrumentalise ses petits manquements pour se séparer de lui en économisant sur son départ.

Philibert reçoit un mois de préavis et conserve des accès sensibles pendant cette période. Il est furieux. Il se sait bientôt sans revenu, en pleine crise sanitaire, et pense que son employeur l'a trahi.

Il ne laisse pas un message rageur sur Slack. Il prépare quelque chose de plus silencieux : un sabotage dormant au sein de l'automatisation du dépôt. Puis il part. Ses collègues passent à autre chose. Les équipes changent. Les dépendances sont mises à jour. Quatre années s'écoulent.

Un vendredi soir, la bombe logique se déclenche. Dans les métadonnées du commit, ce n'est pas le nom de Philibert qui apparaît.

C'est le vôtre.

Cette histoire est fictive, mais les mécanismes techniques sur lesquels elle repose sont réels.

## Git ne sait pas qui vous êtes

Un commit Git contient notamment deux identités : `author`, l'auteur initial des changements, et `committer`, celui qui a créé le commit final. Ces champs sont **déclaratifs**. On peut y inscrire un nom et une adresse e-mail sans prouver qu'on en est propriétaire.

GitHub peut associer visuellement un commit à un profil lorsque son adresse e-mail correspond à celle d'un compte. Votre avatar à côté d'un commit ne prouve donc pas, à lui seul, que vous avez écrit ou poussé ce commit.

L'identité qui **authentifie le push** est encore autre chose : utilisateur, PAT, GitHub App, clé de déploiement ou `GITHUB_TOKEN` d'un workflow. Des journaux peuvent aider à retracer cet accès, mais l'authentification d'une automatisation ne désigne pas nécessairement la personne physique qui en est responsable.

Et non, votre double authentification GitHub ne change rien au caractère déclaratif des champs `author` et `committer`. Elle protège votre compte. Elle ne transforme pas ces chaînes de caractères en pièce d'identité.

## Les traces disparaissent, les soupçons restent

L'entreprise contacte GitHub. Peut-être des journaux subsistent-ils ; peut-être leur durée de rétention est-elle écoulée. Un compte supprimé ou une demande d'effacement ne signifie **pas** que toutes les preuves ont disparu : le RGPD prévoit des exceptions, notamment pour la défense de droits en justice. Mais il n'existe pas non plus de garantie que l'entreprise puisse obtenir, quatre ans plus tard, une attribution certaine.

Les sauvegardes sont incomplètes. Des clients exigent réparation. Le service juridique cherche des responsabilités. Votre nom est toujours affiché sur le commit.

On vous retire vos accès. Des collègues prennent leurs distances. Vous devez expliquer à des personnes qui n'ont jamais utilisé Git pourquoi une photo de profil et une adresse e-mail ne constituent pas une preuve d'identité.

**Une condamnation pénale ne devrait évidemment pas reposer sur cette seule attribution :** la présomption d'innocence et l'exigence de preuves restent fondamentales. Mais la réputation, les frais de défense et dix ans de confiance peuvent être détruits bien avant la fin d'une enquête.

## On aurait pu éviter une partie du piège : signer les commits

Git prend en charge les signatures GPG, SSH et X.509 (S/MIME). Lorsque vous signez un commit, vous créez une preuve cryptographique liée à son contenu et à ses métadonnées. GitHub peut vérifier cette signature et afficher `Verified` lorsqu'elle satisfait ses critères.

Sans la clé privée appropriée, quelqu'un qui copie votre nom et votre adresse ne peut pas produire **votre** signature valide. C'est la différence entre « je prétends être cette personne » et « une clé reconnue a signé cet objet ».

Pour utiliser une clé SSH dédiée à la signature :

```bash
ssh-keygen -t ed25519 -f ~/.ssh/git_signing
```

Ajoutez `~/.ssh/git_signing.pub` à GitHub sous **SSH and GPG keys**, avec le type **Signing Key**, puis configurez Git :

```bash
git config --global gpg.format ssh
git config --global user.signingkey ~/.ssh/git_signing.pub
git config --global commit.gpgsign true
git config --global tag.gpgSign true
```

Vous pouvez aussi signer avec GPG :

```bash
gpg --full-generate-key
gpg --list-secret-keys --keyid-format=long
git config --global gpg.format openpgp
git config --global user.signingkey VOTRE_KEY_ID
git config --global commit.gpgsign true
```

Publiez alors votre clé publique GPG sur GitHub. Attention : les clés privées doivent être protégées et révoquées en cas de compromission.

## Bloquer les commits non signés, avant et après le push

Un hook Git `pre-push` peut examiner les commits à envoyer et bloquer ceux qui ne sont pas signés ou dont la signature n'est pas acceptée. La commande de base est :

```bash
git verify-commit COMMIT_HASH
```

Pour vérifier des signatures SSH localement, configurez un fichier de signataires autorisés :

```bash
git config --global gpg.ssh.allowedSignersFile ~/.config/git/allowed_signers
```

C'est utile pour éviter les oublis **avant le push**. Mais un hook local peut être contourné : il ne constitue jamais une frontière de sécurité.

La vraie règle doit vivre **côté serveur**. Sur GitHub, activez **Require signed commits** dans les règles de protection de branche ou les rulesets compatibles. Combinez cela avec des pull requests obligatoires, des revues `CODEOWNERS`, l'interdiction des force pushes, des permissions minimales pour `GITHUB_TOKEN`, des protections d'environnement, des journaux d'audit exportés et des sauvegardes testées.

Attention également aux acteurs bénéficiant d'exemptions, notamment certaines applications ou certains administrateurs. Les politiques ne valent que si leurs contournements sont maîtrisés.

## Verified n'est pas un verdict

Une signature prouve qu'une clé a signé un objet, pas qui tenait physiquement le clavier, ni que le code était légitime. Une clé peut être volée ; une automatisation peut être compromise ; un développeur peut signer volontairement un commit malveillant.

La signature aurait compliqué l'usurpation d'identité de notre scénario. **Elle n'aurait pas, à elle seule, empêché le sabotage**. Pour cela, il fallait aussi auditer les workflows et restreindre leurs permissions.

## La morale

Aux entreprises : ne confondez jamais une identité affichée et une identité prouvée. Protégez vos branches, vos workflows, vos secrets et vos journaux. Préparez aussi la restauration, pas seulement la prévention.

Aux employés : signez vos commits pour rendre votre travail vérifiable. Protégez vos clés. Et ne laissez personne faire de votre avatar GitHub une présomption de culpabilité.

Un hash Git garantit l'intégrité de l'objet. **Pas l'identité de son auteur.**

Un nom n'est pas une preuve. Une adresse e-mail n'est pas une preuve. Une photo de profil n'est pas une preuve.

**Alors, par pitié, signez vos commits.**

## Pour aller plus loin

- [Git : Signing Your Work](https://git-scm.com/book/en/v2/Git-Tools-Signing-Your-Work)
- [GitHub : About commit signature verification](https://docs.github.com/en/authentication/managing-commit-signature-verification/about-commit-signature-verification)
- [GitHub : Available rules for rulesets](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets)
- [GitHub : Security hardening for GitHub Actions](https://docs.github.com/en/actions/security-for-github-actions/security-guides/security-hardening-for-github-actions)
- [Git : githooks](https://git-scm.com/docs/githooks)
- [RGPD : article 17](https://eur-lex.europa.eu/eli/reg/2016/679/oj?locale=fr)
