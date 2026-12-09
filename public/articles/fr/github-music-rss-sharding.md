---
title: "Comment j'ai utilisé GitHub pour héberger ma bibliothèque musicale"
description: "Flux RSS, fichiers statiques, manifeste et sharding : retour sur une architecture de distribution musicale sans serveur applicatif."
date: 2026-12-09
tags:
  - github
  - rss
  - music
  - infrastructure
  - automation
authors:
  - fox3000foxy
---

J'adore coder en écoutant de la musique. Et j'adore aussi trouver des solutions à des problèmes que je pourrais probablement résoudre beaucoup plus simplement.

Cette fois, je voulais expérimenter une bibliothèque musicale accessible depuis un lecteur compatible RSS, sans avoir à maintenir un serveur applicatif uniquement pour servir des fichiers audio.

Pourquoi RSS ? Parce qu'un lecteur de podcasts sait déjà récupérer un catalogue, afficher les métadonnées et télécharger les fichiers associés. Je n'avais pas besoin de réinventer tout ça.

## Un catalogue qui n'est qu'un fichier XML

Un flux RSS de podcast contient des entrées avec un titre, des métadonnées et un élément `enclosure` qui référence un fichier audio. Le lecteur récupère le XML, puis demande le fichier à l'adresse indiquée.

Le catalogue et le stockage peuvent donc être complètement séparés. Le serveur qui fournit le flux n'a même pas besoin de posséder les fichiers audio.

Dans mon projet, un script Python génère le RSS à partir d'un manifeste JSON, `tracks.json`. Le manifeste représente la bibliothèque et permet de retrouver les informations nécessaires à la génération du flux. Le format audio utilisé est M4A, annoncé avec le type MIME `audio/mp4`.

## Pourquoi découper le stockage ?

Un site statique qui contient quelques fichiers audio, ce n'est pas bien compliqué. Une bibliothèque qui grossit pose d'autres questions : la taille du déploiement, le temps nécessaire pour récupérer les fichiers et le coût de republier tout le catalogue pour une modification minuscule.

J'ai expérimenté une architecture en shards. Un shard est simplement une partition de la bibliothèque, indépendante des autres. Le code actuel utilise des groupes de 100 titres, avec une estimation d'environ 250 Mo par groupe. Ce chiffre reste une estimation, puisque la taille des fichiers varie.

Le numéro d'une piste détermine sa partition. Les pistes déjà publiées ne sont pas redistribuées à chaque ajout. C'est important : un lecteur qui a mémorisé une URL ne devrait pas la voir changer simplement parce qu'un nouveau titre apparaît.

## Un manifeste plutôt qu'une multitude de catalogues

Le manifeste central reste la source de vérité. Le flux principal contient les références vers les différentes partitions ; chaque partition peut aussi posséder son propre fragment RSS.

Il n'y a pas besoin d'une base de données en fonctionnement permanent pour répondre à une requête de lecture. Le catalogue est généré en amont et le client lit ensuite des fichiers statiques.

C'est une séparation que j'aime beaucoup : le travail complexe est effectué au moment de la construction, pas à chaque visite.

## Automatiser les mises à jour

GitHub Actions permet de comparer deux versions du manifeste et d'identifier les partitions qui ont changé. Une modification de taille, une nouvelle entrée ou une suppression peut déclencher une reconstruction ciblée.

Les workflows utilisent également le sparse checkout pour ne récupérer que les fichiers nécessaires à une construction. Le résultat est assemblé sous forme d'artefact statique, sans avoir à recopier tous les fichiers binaires dans l'historique de chaque dépôt de publication.

Cette architecture m'a surtout appris à distinguer le stockage source, le catalogue et les artefacts distribués. Ce sont trois responsabilités différentes, même si elles peuvent sembler identiques au départ.

## Ce que je ferais pour une bibliothèque durable

GitHub Pages a des limites de taille, de trafic et d'usage. Répartir des fichiers entre plusieurs sites ne donne pas un droit à dépasser les quotas ou à contourner les conditions du service. Pour une bibliothèque importante ou un service de streaming permanent, un stockage objet ou un hébergement personnel adapté est préférable.

Il y a également une distinction essentielle entre posséder un fichier musical et avoir le droit de le redistribuer. Un dépôt source privé ne rend pas privé un fichier publié sur un site public. Une architecture de ce type doit être réservée aux enregistrements personnels, aux œuvres sous licence compatible ou aux fichiers dont on a obtenu les droits de diffusion.

## Ce que je retiens

Le plus intéressant dans cette expérience, ce n'est pas GitHub en lui-même. C'est de voir à quel point des technologies assez anciennes comme RSS restent utiles lorsqu'on les associe à des outils modernes d'automatisation.

Un manifeste, un générateur de XML et des fichiers statiques suffisent à construire une bonne partie d'un système de distribution. Pas besoin de créer une API pour chaque problème.

Et c'est exactement le genre de connaissances que j'aime partager gratuitement : les idées et les choix d'architecture, pour que d'autres puissent les réutiliser dans leurs propres projets.
