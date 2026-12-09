---
title: "LeanMCP : donner des capacités agentiques à une IA, sans lui confier les clés du système"
description: "Pourquoi j'ai commencé par un serveur MCP Python, puis l'ai réécrit en C++20 : architecture, sessions, workers bornés et limites de sécurité."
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
author_sig: "oQkYEcNZM3kvBZAVHaSuN7i0bNvSsdmwJLMcb3CGEOsOzqRIQr3N101lNwgFRgACsAMadBAAHNQLktXNkBl6bw=="
---

Une IA qui sait expliquer une commande Linux, c'est pratique. Une IA qui peut consulter l'état d'une machine et lancer quelques opérations bien définies, c'est une autre catégorie d'outil. Mon objectif de départ était presque paradoxal : donner des capacités agentiques à une IA sans lui installer une collection d'outils spécifiques dans le client. Le [Model Context Protocol](https://modelcontextprotocol.io/) permet de déporter ces capacités dans un serveur explicite. C'est l'idée derrière [LeanMCP](https://github.com/fox3000foxy/LeanMCP) : relier un assistant compatible avec MCP à des diagnostics Linux, sans commencer par lui donner un shell sans limites.

Je me suis posé une question assez simple : peut-on rendre une IA plus utile sur une machine réelle sans transformer le serveur en porte dérobée ? La réponse n'est pas « il suffit d'utiliser MCP ». Le protocole apporte une interface pour découvrir et appeler des outils. Les permissions, l'authentification, les limites d'exécution et le choix des outils restent à concevoir.

Le projet est encore expérimental. Je préfère le dire d'entrée de jeu, parce que la différence entre une démonstration intéressante et un service prêt à exposer sur Internet est considérable.

## Donner des outils, mais lesquels ?

![Architecture LeanMCP : les requêtes MCP authentifiées choisissent des actions de diagnostic explicites, exécutées avec des commandes fixes et des workers limités.](assets/editorial/leanmcp-architecture.svg)

*Les limites des workers bornent les ressources, sans créer de bac à sable.*


Le mot « agentique » peut donner l'impression qu'une IA reçoit soudainement un accès général à l'ordinateur. Ce n'est pas nécessairement le cas. Un serveur MCP peut annoncer une liste explicite de fonctions, chacune avec des paramètres et une portée définis. Le client peut ensuite demander à l'une d'elles de s'exécuter.

Pour LeanMCP, le point de départ est le diagnostic d'une machine Linux. On peut exposer des informations telles que l'espace disque, la mémoire, le noyau, les processus, certains services, ou encore l'état de machines virtuelles quand les commandes correspondantes sont disponibles. La liste de commandes intégrée transforme un nom d'action connu en un programme et des arguments déterminés. Ce modèle est très différent d'une chaîne arbitraire passée à `/bin/sh`.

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

Le serveur ne devine donc pas ce que « vérifier la machine » veut dire. Il expose des opérations nommées, dont l'implémentation peut être relue. C'est une frontière utile : l'assistant choisit parmi les capacités proposées, mais le serveur garde la responsabilité de décider ce qu'il accepte et comment il l'exécute.

## Le premier prototype était en Python

L'histoire commence avec une version Python fondée sur FastMCP et Uvicorn. Elle m'a permis d'assembler rapidement le transport HTTP, la gestion MCP et des outils de diagnostic concrets. Le dépôt de référence est resté un prototype distinct, sans historique Git public exploitable ; les détails de cette première étape viennent donc de son code et de son README, pas d'une chronologie de commits.

Cette version utilisait Streamable HTTP, une URL `/mcp` et un jeton transmis en paramètre de requête. Le serveur comparait le jeton et pouvait exposer plusieurs outils : lister des commandes, exécuter une action prédéfinie, examiner des éléments temporaires et proposer un nettoyage avec prévisualisation. Un outil shell arbitraire existait comme option explicitement activée, avec une mise en garde claire sur ses privilèges.

Le prototype a également révélé une difficulté opérationnelle : le processus Python et son environnement de dépendances avaient un coût mémoire notable pour un service qui devait surtout attendre des requêtes. Dans une observation historique, le RSS de l'ensemble Python et `uv` approchait 97 Mio. Ce chiffre décrit cette installation et cette observation, pas une règle générale sur Python, ni une comparaison contrôlée entre implémentations. Mais il a suffi à me donner envie d'essayer une version native plus petite.

L'objectif n'était pas de prouver que le C++ est toujours meilleur. Je voulais surtout comprendre ce qui était réellement nécessaire au serveur, limiter les dépendances d'exécution et voir si une implémentation plus directe pouvait mieux correspondre au rôle d'un petit service Linux.

## La réécriture en C++20

Le dépôt public [LeanMCP](https://github.com/fox3000foxy/LeanMCP) contient une implémentation C++20 qui utilise notamment json-c et OpenSSL. Le serveur ouvre un socket local, traite des requêtes HTTP, vérifie le jeton et parle JSON-RPC/MCP. Le code est court par rapport à une pile web Python complète, mais « court » ne veut pas dire automatiquement « sûr » ou « complet ».

Le binaire natif observé dans l'arbre de travail fait environ 136 Kio. C'est la taille d'un exécutable précis, construit dans une configuration précise. Ce n'est ni la taille totale de l'installation, ni celle des bibliothèques partagées, des fichiers de configuration, des commandes système appelées ou des outils de développement. Le chiffre de 9,3 Mio évoqué pour le RSS natif vient d'une mesure historique et ne doit pas être confondu avec la taille de ce binaire. Les deux valeurs répondent à des questions différentes.

![Observations historiques du RSS LeanMCP : Python avec uv approchait 97 Mio et le C++ natif a été observé à 9,3 Mio.](assets/editorial/leanmcp-rss-observations.svg)

*Ces mesures ne sont pas contrôlées ni comparables à conditions égales.*

De même, les observations de mémoire Python et C++ ne sont pas un benchmark reproductible « toutes choses égales par ailleurs ». Les versions, les processus inclus, les bibliothèques chargées, les sessions et le moment de la mesure peuvent changer le RSS. Je les considère comme des indices qui ont motivé un prototype, pas comme une promesse de gain pour n'importe quel déploiement.

Une autre différence importante est que le serveur natif lance des exécutables par chemin et arguments explicites pour les actions prédéfinies. Certains contrôles sont bornés : le nombre de connexions simultanées est limité, les sessions ont une durée d'inactivité, et la table de sessions a une capacité maximale. Les limites rendent les comportements plus prévisibles en cas d'erreur ou de sollicitation excessive. Elles ne constituent pas une défense complète contre un attaquant.

## Les sessions MCP ne sont pas un détail

Un serveur MCP Streamable HTTP ne se résume pas à recevoir une requête JSON et à renvoyer du JSON. L'initialisation négocie une version de protocole et peut créer une session que le client devra réutiliser. Il faut ensuite traiter les en-têtes, les identifiants de session, les notifications, les appels d'outils et les réponses dans le bon ordre.

Les commits publics racontent quelques-uns des problèmes rencontrés. Après le premier squelette, j'ai dû corriger la gestion de plusieurs en-têtes `Accept`, traiter correctement l'Unicode dans le JSON, puis limiter la croissance des sessions avec expiration et éviction LRU. Un autre correctif visait le blocage des pipes et la saturation des workers lorsqu'un processus enfant conservait des descripteurs ouverts.

Ce sont des détails faciles à sous-estimer quand on regarde seulement une démonstration où `tools/list` fonctionne. Un client réel peut réutiliser une session, envoyer des requêtes concurrentes, se déconnecter pendant un traitement ou transmettre un en-tête sous une forme inattendue. Une implémentation doit réagir proprement à ces situations, ou documenter clairement ce qu'elle ne prend pas encore en charge.

La version actuelle demeure une préversion expérimentale. Le README public liste encore des limites de protocole et des tests à compléter, notamment autour des annulations, de la robustesse HTTP et de certains scénarios de nettoyage. Le fait qu'un client officiel ou ChatGPT ait été testé ne signifie pas que tous les clients MCP, toutes les versions du protocole et toutes les configurations sont compatibles.

## Un worker borné n'est pas une sandbox

Quand un service lance des processus, il faut maîtriser au moins trois choses : ce qui peut être lancé, combien de temps cela peut durer et combien de ressources cela peut consommer. La liste d'actions est une première barrière. Les délais et les plafonds de sortie réduisent certains risques de blocage. Les workers limités évitent que chaque connexion déclenche une quantité illimitée de threads.

Mais un plafond applicatif n'isole pas le processus. Un outil exécuté par LeanMCP hérite des permissions du compte qui fait tourner le serveur. Si ce compte peut lire un fichier, écrire dans un répertoire ou accéder à un socket local, un outil peut potentiellement faire de même. Le fait d'exécuter un programme sans être root est une bonne pratique de réduction des privilèges, mais cela ne crée pas une sandbox.

Et surtout, l'option shell est d'une autre nature que les actions prédéfinies. Si elle est activée, la commande reçue s'exécute avec les permissions du compte de service. Les annotations MCP qui indiquent qu'une opération est destructive ou ouvre le monde extérieur ne bloquent rien par elles-mêmes. Elles renseignent le client ; elles ne remplacent pas une politique d'autorisation côté serveur.

Pour cette raison, je ne présenterais pas LeanMCP comme un moyen sûr d'exposer un shell à une IA. Le README recommande un transport privé de confiance et précise que le serveur n'est pas un sandbox. Les paramètres transmis dans une URL peuvent également apparaître dans les journaux de proxies. Un jeton placé dans une query string reste un secret qui peut fuiter par des systèmes intermédiaires.

## L'outil de nettoyage demande une prudence particulière

L'inspection et la suppression de fichiers temporaires illustrent bien pourquoi une interface doit ralentir les actions dangereuses. Dans la version de référence Python, l'outil de nettoyage demandait d'abord un aperçu. L'utilisateur pouvait confirmer ensuite une suppression, et les candidats étaient soumis à plusieurs critères : fichier régulier, propriété du compte de service, ancienneté, nombre de liens et vérification de l'inode et du périphérique.

Même avec ces précautions, le README rappelle que l'inspection des fichiers ouverts avec `lsof` est une vérification best effort. Elle ne prouve pas qu'aucun autre processus n'utilise la cible, et une course peut subsister entre vérification et suppression. Cela ne doit pas être résumé par « le nettoyage est sans risque ». L'aperçu aide à éviter une erreur ; il ne rend pas une suppression atomique ni inoffensive.

Il faut aussi regarder la portée réelle de l'opération : l'inspection peut énumérer des entrées au premier niveau, mais les tailles de répertoires ne sont pas récursives. Quand un outil manipule un système de fichiers, la description précise de ces limites est aussi importante que son nom.

## Pourquoi écrire cela en open source ?

Je trouve passionnant de construire une interface entre un modèle et une vraie machine, mais le résultat n'est intéressant que si les limites sont visibles. Le protocole MCP facilite l'intégration. Le code et les outils sont inspectables. Les utilisateurs peuvent comprendre quelles capacités sont offertes et décider s'ils ont le niveau d'isolation nécessaire pour les activer.

C'est aussi une question d'accessibilité technique. Un petit serveur Linux, compilable localement et sans dépendre d'un gros service hébergé, peut être plus facile à étudier, modifier et adapter. L'open source ne supprime pas les coûts de maintenance, les risques ou les contraintes matérielles. Il permet au moins de vérifier ce qui se passe au lieu de demander de faire confiance à une boîte noire.

Je ne cherche pas à faire croire que l'infrastructure ne coûte rien. Une machine doit toujours être alimentée, maintenue et protégée. Une offre gratuite ou un ordinateur déjà disponible peut suffire pour un laboratoire personnel, mais ce n'est pas une capacité illimitée à offrir à tout le monde.

## La suite : de la preuve de concept à quelque chose de plus robuste

La réécriture native a été un exercice utile, mais il reste un écart entre « le serveur répond » et « on peut lui confier une machine ». Les axes évidents sont les tests de protocoles avec plusieurs clients, le comportement sous charge, les délais de nettoyage, les erreurs réseau et une politique d'accès qui ne repose pas sur une simple URL secrète.

Je veux aussi continuer à distinguer ce que le protocole garantit de ce que l'implémentation garantit. MCP décrit la manière d'annoncer et d'appeler des outils. Il ne rend pas magiquement les commandes sûres, ne décide pas qui a le droit de les exécuter et ne transforme pas Linux en bac à sable.

Pour moi, c'est justement là que l'expérience est intéressante. L'IA n'a pas besoin d'un accès total pour devenir plus utile. Une poignée de capacités bien choisies, chacune documentée et limitée, peut suffire à rendre les diagnostics plus interactifs. Et lorsque le périmètre doit s'élargir, la sécurité doit évoluer avec lui.

LeanMCP reste un projet expérimental, à utiliser en connaissance de cause et dans un environnement adapté. Le dépôt public permet de suivre le code et son évolution : [fox3000foxy/LeanMCP](https://github.com/fox3000foxy/LeanMCP).
