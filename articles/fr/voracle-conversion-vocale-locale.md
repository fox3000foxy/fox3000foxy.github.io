---
title: "Voracle : convertir sa voix localement, du laboratoire à Android et Chromium"
description: "Comment j'ai prolongé les recherches audio de Flamingo vers une conversion vocale locale avec MeanVC2, Vocos, Android et Chromium."
date: 2026-12-09
tags:
  - audio
  - android
  - chromium
  - wasm
  - cpp
  - open-source
authors:
  - fox3000foxy
author_pubkey: "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEoFS9I15CAZojXYc6NMqggEYGct9o9b3JnWdXWOtlzgs2lclmqw8adtWgXUeeBMRHvm5LoajQ+OcImaAyA8jwYA=="
author_sig: "WBvUcfpqJL12WIAnEyGWg5z1Tdrp/BEUmvZe5LxGz+MKqSvi9wPYMYdDQFGvwy2/4ul3XkTxT93CUbkniE5bFQ=="
---

Un filtre vocal peut sembler simple vu de l'extérieur : on choisit une voix, on parle, le son change. Mais entre un modèle qui produit un WAV et une conversion agréable en direct, il y a beaucoup de choses à aligner : les fréquences d'échantillonnage, les fenêtres de traitement, les états récurrents du modèle, les buffers, les périphériques audio et les limites de la plateforme.

[Voracle](https://github.com/fox3000foxy/Voracle) est mon projet pour explorer cette conversion vocale localement, sur Android et dans Chromium. Il s'appuie sur le travail de recherche que j'ai raconté dans [mon article sur Flamingo](/blog/comment-j-ai-reconstruit-les-filtres-vocaux-discord), mais il faut bien distinguer les deux projets. Flamingo cherchait à retrouver et intégrer des filtres vocaux liés à Discord. Voracle est une application de conversion locale, avec un moteur MeanVC2 et un vocodeur Vocos dans la version décrite par son dépôt public.

Cette différence compte. Réutiliser des idées, des méthodes de test ou une expérience acquise sur un projet ne signifie pas que les modèles, les voix et les pipelines sont identiques. Je veux justement présenter Voracle à partir de ce qu'il fait et de ce qui reste expérimental, sans lui attribuer une fidélité qu'il ne revendique pas.

## L'objectif : garder le traitement sur l'appareil

![Pipeline vocal local de Voracle : les blocs du microphone passent par le prétraitement, MeanVC2, Vocos et le tampon de sortie.](assets/editorial/voracle-architecture.svg)

*Android et Chromium partagent les grandes étapes, mais ont des chemins audio propres.*


La promesse centrale de Voracle est que l'inférence audio se déroule localement. Le microphone alimente le moteur installé sur l'appareil ; les échantillons transformés repartent vers le monitoring ou vers le point d'entrée audio prévu par la plateforme.

Cela évite d'envoyer chaque bloc de voix à un serveur distant pour effectuer la conversion. C'est intéressant pour la latence, pour l'expérimentation hors ligne sur Android et pour limiter le transfert de l'audio. Cela ne signifie pas qu'aucun téléchargement n'a lieu : dans l'extension Chromium, les modèles sont téléchargés au premier usage et conservés dans le cache vérifié du navigateur.

Le modèle mental général ressemble à ceci :

```text
Microphone
   |
   v
capture audio et blocs continus
   |
   v
prétraitement et extraction de caractéristiques
   |
   v
conversion MeanVC2 avec profil de voix
   |
   v
vocodeur Vocos et reconstruction
   |
   v
buffer de sortie -> monitoring ou périphérique virtuel compatible
```

La chaîne peut varier selon le client. Le moteur Android natif, l'extension Chromium et le studio Web expérimental ne partagent pas nécessairement les mêmes filtres, resamplers ou stratégies de tampon. Une architecture commune n'implique pas que les comportements soient identiques bit pour bit.

## Le travail commencé avec Flamingo

Dans [l'article consacré à Flamingo](/blog/comment-j-ai-reconstruit-les-filtres-vocaux-discord), je décris les difficultés rencontrées pour comprendre des filtres audio, comparer des sorties et transformer une expérience de recherche en intégration utilisable. L'un des enseignements les plus importants était qu'un résultat sonore ne suffit pas à prouver que le système fonctionne en temps réel ou reproduit exactement une référence.

Un WAV peut sembler plausible et cacher un décalage entre blocs. Un benchmark peut afficher un bon temps moyen et laisser apparaître des coupures à la lecture. Une ressemblance à l'oreille peut être intéressante sans démontrer que l'on a recréé l'implémentation d'origine.

Voracle reprend cette prudence méthodologique, mais il ne poursuit pas la restauration du pipeline neuronal original de Discord. Les profils de voix et les modèles MeanVC2/Vocos constituent un backend distinct. Le rôle du projet est de proposer une conversion vocale exploitable dans les limites de ses plateformes, pas d'affirmer que chaque voix correspond exactement à un filtre historique.

## Pourquoi Android et Chromium ?

J'aime particulièrement les projets qui rendent une expérience audio accessible sans obliger chacun à installer un serveur Python complexe. Android et Chromium offrent deux environnements très différents pour y parvenir.

Sur Android, le moteur C++ est intégré à l'application. Le README décrit une capture mono à 48 kHz par blocs de 20 ms, avec inférence sur CPU et un service au premier plan pour conserver le flux audio lorsque l'activité change d'état. L'application peut surveiller le résultat localement. Elle propose également des réglages qui affectent le traitement et la lecture, comme le volume, les paramètres de conversion et la réduction du bruit selon la version.

Dans Chromium, l'extension peut agir comme un microphone virtuel au niveau du navigateur, pour les sites qui permettent de sélectionner explicitement leur entrée audio. Ce n'est pas un périphérique système global. Il faut l'extraire dans un emplacement stable, activer le mode développeur pour charger l'extension, accorder l'accès au microphone puis choisir Voracle dans le site concerné. La compatibilité dépend aussi du site et de la manière dont il énumère les entrées audio.

Ces détails peuvent sembler moins excitants qu'un diagramme de modèle, mais ils déterminent si une personne peut réellement se servir du projet. « Fonctionne dans le navigateur » ne veut pas dire « fonctionne dans toutes les applications de l'ordinateur ».

## Les blocs audio et la continuité

Le son en direct arrive en continu, mais les modèles travaillent sur des fenêtres discrètes. Il faut accumuler suffisamment d'échantillons pour former une fenêtre, préserver les états entre deux appels et reconstruire une sortie qui ne donne pas l'impression de redémarrer à chaque bloc.

Dans le code audio de Voracle, le chemin navigateur utilise un AudioWorklet pour capturer et restituer des échantillons. Le travail de conversion est déporté vers un worker, tandis qu'un buffer circulaire absorbe les différences de rythme entre l'entrée et la sortie. Le worklet suit notamment les sous-débits, les échantillons perdus et la quantité audio mise en attente.

Le prébuffer est un compromis. S'il est trop court, une inférence un peu lente peut provoquer un manque de données et un trou audible. S'il est plus long, la lecture est plus stable mais la latence augmente. Un ajustement de vitesse très léger peut aider le buffer à revenir vers sa cible, mais cela ne remplace pas une inférence assez rapide ni un traitement qui préserve correctement les frontières des blocs.

Le moteur garde également des informations qui traversent plusieurs appels : caches du modèle, contexte audio récent, chevauchement de fenêtres et état du vocodeur. Les réinitialiser trop souvent peut casser la continuité. Les conserver de manière incohérente peut, à l'inverse, mélanger deux sessions ou deux configurations. C'est une des raisons pour lesquelles changer de voix, de modèle ou de paramètres doit être traité comme une transition du pipeline, et pas simplement comme le changement d'une étiquette dans l'interface.

## RTF : utile, mais pas suffisant

Pour mesurer les performances audio, j'utilise notamment le RTF, ou *Real-Time Factor*. Le principe est de diviser le temps de calcul par la durée du son traité. Un RTF de 0,5 signifie qu'une seconde d'audio a demandé environ une demi-seconde de calcul dans les conditions de mesure. Un RTF inférieur à 1 est généralement nécessaire pour suivre le temps réel, mais ce n'est pas une garantie d'écoute fluide.

Il faut tenir compte de la latence avant le premier échantillon, de la distribution des temps de traitement, du prébuffer, des pauses du runtime et des tâches concurrentes sur le téléphone. Un moteur qui a un RTF moyen de 0,8 peut encore subir des pics qui dépassent la durée disponible pour traiter un bloc. Un bon score sur un fichier complet n'indique pas non plus comment se comporte l'application quand l'écran s'éteint ou que le système arbitre le microphone.

Le serveur natif expose des mesures de temps de traitement et de RTF pour les blocs audio, ce qui aide à observer ces phénomènes. Ces nombres dépendent du modèle, du nombre d'étapes, de l'appareil et de la configuration. Je ne les présente donc pas comme une promesse universelle de « conversion temps réel sur n'importe quel téléphone ».

La continuité est aussi une propriété perceptive. Il faut écouter les attaques de mots, les silences, les changements de hauteur et les transitions entre blocs. C'est exactement le genre de nuance que j'ai apprise à prendre au sérieux pendant les expériences décrites dans Flamingo.

## L'expérience WASM : une piste, pas une équivalence garantie

Le dépôt contient aussi des travaux autour d'un studio WebAssembly. Cette voie est passionnante parce qu'elle fait tourner les graphes ONNX dans le navigateur sans exiger une installation native classique. Le studio charge un worker dédié, exécute les étapes du modèle et connecte le résultat à une interface de monitoring.

Mais la documentation du dépôt est explicite : cette variante est expérimentale. Les filtres d'entrée et le resampling de sortie ne sont pas les mêmes que ceux du moteur natif, et la parité audio avec ce dernier n'est pas vérifiée. Le probe WASM peut exécuter séparément plusieurs graphes avec des entrées synthétiques et vérifier que les sorties sont finies. Cela confirme que ces graphes produisent des nombres exploitables dans ce test. Cela ne valide pas à lui seul une conversion complète, une fidélité acoustique, ni une expérience de microphone en direct identique au moteur C++.

C'est une distinction que j'aime rappeler : « le modèle s'exécute en WASM » est une étape ; « tout le pipeline fonctionne comme le natif » en est une autre. Il faut raccorder les états de streaming, le resampling, la reconstruction du vocodeur, les buffers et des fixtures audio contrôlées avant de pouvoir tirer une conclusion plus large.

## La limite Android du microphone virtuel

Android apporte une autre contrainte, encore plus visible : le système contrôle l'accès au microphone et l'arbitrage entre les applications. L'application peut capturer le son et le lire localement, mais injecter un microphone virtuel dans une autre application n'est pas une capacité générique fournie de la même façon sur tous les appareils.

Le dépôt décrit une route virtuelle expérimentale pour certains appareils Samsung, avec Shizuku et une action explicite pour armer puis démarrer le flux. Même dans ce contexte, Android peut arbitrer les sessions de capture de manière à empêcher une capture concurrente. Le README avertit que ce chemin n'est pas garanti sur chaque appareil compatible en apparence.

Cette fonctionnalité ne doit donc pas être présentée comme une sortie audio système universelle. Le monitoring local est une fonction distincte. La route de microphone virtuel est expérimentale, dépend de l'appareil et de sa politique de capture, et ne supprime pas ces restrictions. Un casque reste conseillé pendant les essais de monitoring pour éviter le retour acoustique.

## Modèles, cache et distribution

Les modèles représentent une part importante de l'expérience. Dans l'extension Chromium, le premier usage télécharge environ 176 Mio de modèles depuis GitHub. Les fichiers sont ensuite réutilisés depuis un cache local et leurs empreintes sont vérifiées. C'est plus pratique que de demander aux utilisateurs de récupérer chaque modèle manuellement, mais cela implique un téléchargement initial conséquent.

La version Android publiée inclut les modèles dans l'APK et peut donc fonctionner hors ligne une fois installée. Cette commodité augmente la taille du paquet. Pour des builds depuis les sources, il faut préparer les modèles et les embeddings attendus par le moteur. Les graphes, les voix, les embeddings et les bibliothèques tierces peuvent avoir des licences différentes : il faut vérifier les notices avant de redistribuer des fichiers.

Le dépôt public expose le code du moteur natif, de l'application Android, de l'extension Chromium, du catalogue et des expériences Web. Il décrit également les précautions de release et les limites de compatibilité. Je trouve important que l'accessibilité du logiciel ne soit pas confondue avec un droit automatique de redistribuer chaque poids de modèle.

## Ce qui est publié et ce qui reste à explorer

Voracle est disponible publiquement et présente des parcours d'installation concrets pour Android et Chromium. Le dépôt et ses releases sont consultables sur [GitHub](https://github.com/fox3000foxy/Voracle). Cela ne transforme pas toutes les pistes présentes dans l'arbre de travail en fonctions validées.

Le client Chromium publié peut utiliser un microphone virtuel au niveau du navigateur, avec les limites de sélection et de compatibilité déjà mentionnées. L'application Android fournit la conversion et le monitoring locaux sur les appareils ciblés ; son APK initial est debug-signé, pas un paquet Play Store signé pour la production. Le routage virtuel Samsung reste une expérience conditionnelle.

Le studio WASM autonome est également indiqué comme expérimental. Les probes qui exécutent des graphes individuellement ne sont pas des validations complètes du pipeline. Les variantes natives et WASM n'ont pas automatiquement la même qualité, les mêmes latences ou les mêmes comportements de tampon.

Je préfère faire cette séparation franchement. Un README qui distingue ce qui est livré de ce qui est en cours donne à chacun une meilleure base pour tester, contribuer ou choisir une autre solution. C'est moins spectaculaire qu'une promesse absolue, mais bien plus utile.

## Une expérience locale qui reste ouverte

Ce que j'aime dans Voracle, c'est le défi de faire tenir une chaîne audio moderne dans des environnements quotidiens. On peut étudier les composants, tester le moteur natif, comparer l'application Android et inspecter les essais du navigateur. Les décisions ne sont pas cachées derrière une API distante de conversion : elles sont dans le code public, et l'inférence principale a lieu localement.

Le projet n'efface pas les compromis. Les modèles prennent de la place, les téléphones ont des ressources limitées, le navigateur impose ses règles de capture et Android conserve le contrôle du microphone. Les offres d'hébergement et les téléchargements ont aussi leurs limites ; « open source » ne veut pas dire « infrastructure illimitée » ni « tous les modèles sont libres de toute condition ».

Pour moi, la vision reste motivante : rendre la conversion vocale plus accessible, préserver le traitement local autant que possible et documenter ce qui marche réellement. L'expérience acquise avec Flamingo a fourni un terrain d'apprentissage précieux, mais Voracle est maintenant un projet distinct avec ses propres moteurs, interfaces et contraintes.

Les sources, la documentation et les releases sont dans [fox3000foxy/Voracle](https://github.com/fox3000foxy/Voracle). Pour comprendre le point de départ de mes recherches audio, retrouvez aussi [l'article sur Flamingo](/blog/comment-j-ai-reconstruit-les-filtres-vocaux-discord).
