---
title: "AuroFlow : et si GitHub Actions pouvait héberger une machine virtuelle Windows ?"
description: "Une expérience de virtualisation avec QEMU/KVM, Windows, GitHub Actions et un stockage persistant sur Hugging Face."
date: 2026-12-09
tags:
  - github
  - virtualization
  - open-source
  - infrastructure
authors:
  - fox3000foxy
author_pubkey: "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEoFS9I15CAZojXYc6NMqggEYGct9o9b3JnWdXWOtlzgs2lclmqw8adtWgXUeeBMRHvm5LoajQ+OcImaAyA8jwYA=="
author_sig: "D9tpQ6+6llAiWVQzPc07x5TI3MFRV34LERvVUx2cE7NLAAtdIBcMiBkt9t9bP44xIij6h1WefEWo8vo2d17UKw=="
---

Vous connaissez probablement GitHub Actions pour compiler un projet, lancer des tests ou déployer un site web. Mais au fond, qu'est-ce qu'un runner GitHub Actions ? C'est une machine sur laquelle on peut exécuter du code pendant une durée limitée.

Et si le programme que l'on exécutait était tout simplement un hyperviseur ?

Imaginez pouvoir expérimenter avec un véritable système Windows sans acheter une deuxième machine, sans louer un serveur à l'année et sans avoir à maintenir un hyperviseur chez soi. Et surtout, pouvoir étudier le code qui rend tout ça possible.

Ce qui me fascine, c'est que les briques existaient déjà. GitHub Actions pour l'exécution, QEMU pour la virtualisation, RDP pour l'interaction et QCOW2 pour la persistance. Individuellement, rien de révolutionnaire. Ensemble, elles permettent de repenser ce qu'un environnement d'intégration continue peut faire dans le cadre d'une expérimentation autorisée.

C'est le genre de question que j'adore me poser. Pas forcément parce que la solution serait plus pratique qu'un VPS, mais parce que j'aime comprendre jusqu'où on peut pousser une technologie. C'est comme ça qu'est né [AuroFlow](https://github.com/fox3000foxy/auroflow).

## Au départ, il n'y avait même pas d'AuroFlow

En remontant l'historique Git, je retrouve 85 commits entre le 26 et le 27 novembre : 32 pour le moteur et 53 pour l'interface. Le premier commit du moteur date du 26 novembre à 10h22 (heure française). Le projet s'appelait encore Windows Golden, et il n'y avait pas de tableau de bord.

À 10h31, le premier workflow autonome apparaît. Quelques minutes plus tard, je travaille déjà sur la persistance et l'arrêt propre. Puis viennent les caches, le tunnel RDP et les corrections des processus qui ne se terminent pas correctement.

Tout n'a pas marché du premier coup. J'ai notamment essayé de mettre en cache les paquets APT, remplacé une première implémentation défectueuse, puis finalement supprimé cette optimisation. C'est parfois plus intéressant de retirer du code que d'en ajouter.

À 14h06, le premier Windows Golden Panel apparaît dans un dépôt séparé. Le lendemain matin, le projet devient AuroFlow. L'interface évolue ensuite vers un tableau de bord capable de découvrir les workspaces et d'afficher les ressources de la VM.

Quelques traces de cette évolution dans le moteur : [premier workflow](https://github.com/fox3000foxy/auroflow-engine/commit/b138c0c), [persistance QCOW2](https://github.com/fox3000foxy/auroflow-engine/commit/e53ec3f), [suppression du cache APT](https://github.com/fox3000foxy/auroflow-engine/commit/e235c0e).

## Une machine virtuelle dans un workflow

![Architecture AuroFlow : un runner GitHub Actions temporaire lance une VM Windows, fournit l’accès RDP et sauvegarde les changements QCOW2 pour les restaurer.](assets/editorial/auroflow-architecture.svg)

*Workflow, accès distant et persistance composent le cycle de vie de la VM.*


L'idée est de démarrer une véritable machine virtuelle Windows 10 IoT Enterprise LTSC 2021 dans un runner Linux, avec QEMU et l'accélération matérielle KVM. Ce n'est pas une simulation de bureau dans le navigateur : Windows tourne réellement dans une machine virtuelle.

Le moteur du projet, [auroflow-engine](https://github.com/fox3000foxy/auroflow-engine), s'occupe de préparer l'environnement, de récupérer l'image disque et de démarrer QEMU. Les pilotes VirtIO sont déjà installés dans l'image de référence. Elle pèse 4,82 Gio une fois compressée.

L'intérêt de KVM, c'est de ne pas avoir à émuler chaque instruction du processeur en logiciel. Le système invité bénéficie de la virtualisation matérielle lorsque le runner la met à disposition. C'est une différence assez importante lorsqu'on veut autre chose qu'un écran de démarrage Windows.

## Mais comment accéder au bureau ?

Une machine virtuelle qui tourne sur un runner distant, c'est bien. Pouvoir interagir avec elle, c'est mieux.

J'utilise RDP pour accéder au bureau Windows et ngrok pour établir la connexion réseau. Le tableau de bord récupère l'état de la session et permet de générer un fichier de connexion RDP. L'adresse de connexion est chiffrée avec une clé publique Curve25519 ; la clé privée reste dans le navigateur.

Ce chiffrement ne remplace évidemment pas l'authentification Windows. Il faut protéger le compte invité avec un mot de passe solide et limiter l'accès réseau. Un tunnel n'est pas une garantie de sécurité.

## Le problème des machines éphémères

Le runner disparaît à la fin du workflow. Si je modifie un fichier dans Windows, installe un logiciel ou change un paramètre, je ne peux donc pas compter sur le disque du runner pour retrouver ces modifications.

J'aurais pu sauvegarder une image complète à chaque arrêt. Mais transférer plusieurs gigaoctets pour quelques fichiers modifiés, ça m'embêtait un peu.

QCOW2 permet de créer un disque différentiel qui référence une image de base immuable. Les écritures de Windows vont dans cette couche plutôt que dans l'image d'origine. Lors de l'arrêt propre, le moteur compresse la nouvelle couche avec Zstandard et la sauvegarde dans un dataset privé Hugging Face, avec les états UEFI et TPM.

Au prochain démarrage, il restaure la chaîne de couches avant de lancer Windows. Il existe aussi une opération de consolidation : dans un test documenté, trois couches totalisant 1090,3 Mio ont été ramenées à 998,1 Mio, soit 8,5 % de réduction, avec vérification de la restauration et du démarrage.

## Est-ce que le cache vaut vraiment le coup ?

Les premiers benchmarks du moteur donnent 52,79 secondes pour préparer l'image sans cache. Avec le cache, la préparation elle-même tombe à 3,46 secondes. Ça paraît incroyable, sauf qu'il faut aussi compter environ 39 secondes pour restaurer le cache.

Au total, on passe donc de 52,79 à environ 42,46 secondes, soit une réduction proche de 20 %. Ce ne sont pas des mesures du démarrage complet de Windows. J'aime bien cette distinction, parce qu'un benchmark qui ignore le coût du travail déplacé ailleurs peut donner une impression assez trompeuse.

![Mesures historiques de préparation AuroFlow : 52,79 s sans cache contre 42,46 s avec la restauration du cache incluse.](assets/editorial/auroflow-benchmark.svg)

*Le total avec cache comprend environ 39 s de restauration et 3,46 s de préparation ; ce n’est pas le démarrage complet de Windows.*

La première sauvegarde différentielle documentée prend environ 17 secondes. Le workflow réserve une fenêtre pour cette opération : sur une durée maximale configurée à 300 minutes, il demande un arrêt ACPI après 287 minutes. Si l'arrêt propre échoue, il préfère ne pas publier un disque potentiellement incohérent.

Le cache APT, lui, a fini par disparaître : 42 lignes supprimées, deux ajoutées. Comme quoi optimiser, ce n'est pas forcément accumuler des mécanismes de cache.

Les mesures d'origine sont documentées dans le [README du moteur](https://github.com/fox3000foxy/auroflow-engine#caching-and-performance).

## Un tableau de bord sans serveur applicatif

Je ne voulais pas ajouter un serveur permanent uniquement pour démarrer un workflow. Le tableau de bord Astro communique donc directement avec les API GitHub et Hugging Face. Un petit Cloudflare Worker sert de relais pour le Device Flow GitHub, dont les endpoints OAuth ne permettent pas les requêtes CORS du navigateur.

La correction du relais CORS, le premier jour, a nécessité des changements dans sept fichiers et l'ajout de tests. Le lendemain, le chiffrement des sessions a été intégré des deux côtés, moteur et interface, avant de rendre les sessions chiffrées obligatoires.

L'état affiché ne dépend pas seulement du statut du workflow : il tient compte de l'étape réellement exécutée. Une VM qui télécharge son disque n'est pas encore prête, même si GitHub indique que le job est en cours.

Le tableau de bord distingue ainsi le démarrage, la disponibilité, l'arrêt et la sauvegarde. Il vérifie également que les informations de connexion correspondent bien au workflow actif.

## Les limites de l'expérience

AuroFlow reste une expérience de virtualisation dans un environnement CI. Les quotas, les durées maximales, la disponibilité de KVM et les conditions d'utilisation des services s'appliquent. GitHub Actions n'est pas un service de VPS gratuit et illimité. Il faut réserver ce type d'expérimentation aux usages autorisés, respecter les licences Windows et utiliser une infrastructure adaptée pour un bureau distant permanent.

Une interruption brutale peut également empêcher la sauvegarde de la dernière couche. La persistance n'est pas une garantie contre toute perte de données.

## Ce qui me plaît vraiment dans cette idée

On associe souvent l'accès à une infrastructure informatique à un abonnement. Pourtant, pour apprendre, tester un hyperviseur ou comprendre la persistance d'un système, on n'a pas nécessairement besoin de posséder toute cette infrastructure.

AuroFlow illustre cette idée : utiliser des ressources déjà disponibles pour construire un environnement expérimental, avec un logiciel open source que chacun peut étudier. Les offres gratuites peuvent rendre ces expériences accessibles sans dépense supplémentaire, tant que l'usage reste dans leurs limites et leurs conditions. Le logiciel, lui, n'a pas besoin de devenir un abonnement.

Ce n'est pas une nouvelle invention de la virtualisation. C'est une autre façon d'assembler les outils, et c'est justement ce que je trouve génial.

## Pourquoi partager tout ça ?

J'aurais pu garder ce projet pour moi. Mais ce que j'aime dans l'open source, c'est que quelqu'un puisse lire le moteur, comprendre les choix techniques et éventuellement trouver une meilleure solution que la mienne.

Ce qui m'intéresse ici, ce n'est pas de vendre une machine virtuelle. C'est de montrer qu'un workflow peut aussi devenir un laboratoire de virtualisation, et de partager ce que j'ai appris en construisant ce système.

- [AuroFlow, le tableau de bord](https://github.com/fox3000foxy/auroflow)
- [AuroFlow Engine](https://github.com/fox3000foxy/auroflow-engine)
