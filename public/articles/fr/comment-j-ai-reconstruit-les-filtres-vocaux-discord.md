---
title: "J'ai essayé de ressusciter les filtres vocaux de Discord"
description: "Un vieux catalogue retrouvé de justesse, 512 Mo de modèles ONNX, un module natif à décortiquer, des heures de tests audio et finalement Flamingo, un plugin Vencord qui fait revivre les filtres vocaux disparus de Discord."
date: 2026-12-09
tags: ["discord", "flamingo", "reverse-engineering", "cpp", "onnx", "vencord", "audio"]
---

Il y a quelques jours, je suis reparti sur une idée que j'avais en tête depuis un moment : **retrouver les anciens filtres vocaux de Discord**. Pas simplement refaire une interface qui leur ressemble. Je voulais comprendre comment ils fonctionnaient et, si possible, les faire tourner à nouveau.

Pour situer, Discord avait expérimenté des filtres qui transformaient la voix en direct. Certains étaient des effets audio classiques, d'autres utilisaient des modèles neuronaux. L'expérience avait disparu, mais je me souvenais des voix, des aperçus et surtout des fichiers qui avaient circulé à l'époque.

Je pensais que le plus compliqué serait de retrouver les modèles. En fait, c'était seulement le début.

## Le catalogue qu'on a failli rater

Au départ, on cherchait des fichiers ONNX dont on connaissait l'existence, mais sans avoir les bonnes URL ni un inventaire exploitable. Puis on a retrouvé un ancien message contenant les informations d'un catalogue de mars 2025. C'est vraiment le truc qui a débloqué la recherche.

Il y avait les associations entre les voix et les modèles, avec des références vers les fichiers distribués par Discord. Et surprise : **certaines URL fonctionnaient encore**.

On a pu récupérer quatre modèles :

| Modèle | Taille approximative | Utilité |
| --- | ---: | --- |
| `asr_large` | 383 Mo | Extraire des caractéristiques de la parole |
| `pitch_small_3` | 11,6 Mo | Estimer la hauteur de la voix |
| `energy_small_1` | 5,3 Mo | Extraire des informations d'énergie |
| `vocoder_large_2` | 112,4 Mo | Reconstruire le signal audio |

Un peu plus de **512 Mo** au total. On avait récupéré une grosse partie des pièces du puzzle, mais pas la manière de les assembler correctement.

J'ai aussi voulu conserver les références et leurs empreintes SHA-256. Certains fichiers ont pu être vérifiés via Wayback Machine, mais pas tous. Le but était de documenter ce qu'on avait retrouvé, pas de prétendre que l'archivage était complet.

## Retrouver le moteur d'origine

Les modèles seuls ne suffisaient pas. Il fallait savoir dans quel ordre les appeler, comment préparer l'audio, comment gérer les états entre deux blocs et comment Discord sélectionnait un filtre.

En remontant les anciens manifestes de `discord-datamining`, on a retrouvé la distribution du module `discord_voice_filters` pour un client Windows de Discord. Dedans : un fichier natif `.node`, ONNX Runtime, DirectML et du JavaScript pour faire le lien avec le client.

C'est là que Ghidra est entré dans l'histoire. On a commencé à désassembler et décompiler le module pour comprendre les fonctions, les constantes et les chemins de traitement. Ce n'est évidemment pas le code source original : le pseudo-C généré par un décompilateur reste une interprétation du binaire. Mais ça donne des points de départ très concrets.

On a notamment retrouvé les vecteurs de voix, des constructeurs d'effets DSP, des références à des filtres de développement et les états récurrents du vocoder. Certains noms cachés dans le binaire ne figuraient même pas dans le catalogue connu. Ça ne veut pas dire qu'ils ont été distribués publiquement, seulement qu'ils existaient dans cette version du module.

## Le moment où on a enfin entendu quelque chose

On a monté un premier moteur de test avec ONNX Runtime, puis utilisé des enregistrements de référence pour produire des WAV. **Skye** a été l'un des premiers résultats audibles.

Sauf qu'un fichier WAV généré, ce n'est pas une reconstruction réussie. Il peut avoir la bonne durée et une voix reconnaissable tout en étant très différent du filtre d'origine. On a donc commencé à comparer les captures, les spectres, les formes d'onde et surtout à écouter les résultats.

Il y a eu des moments assez absurdes. Une version de **Villain** produisait bien du son, mais le rendu ne correspondait pas à ce qu'on cherchait. **Ghost** était beaucoup plus complexe qu'une simple réverbération. **Space Bunny** semblait proche sur certaines mesures, sans que cela suffise à démontrer une équivalence perceptive. Et certaines comparaisons étaient faussées parce que les enregistrements n'étaient même pas alignés dans le temps.

Ça m'a rappelé une chose : en audio, **un benchmark ne remplace pas une écoute**. Une corrélation ou un spectre moyen peut être encourageant, mais si le résultat sonne faux, il sonne faux.

## Huit effets DSP et sept voix neuronales

On a fini par structurer le travail autour des **15 filtres** : huit effets DSP et sept voix neuronales. Pour les DSP, l'objectif était de reconstruire le traitement en C++, avec des tests reproductibles. Pour les voix, il fallait aussi gérer le coût des modèles, le chargement, la latence et la continuité de l'audio.

On s'est beaucoup posé la question du déterminisme. Pour comparer une fonction reconstruite à une référence, obtenir exactement les mêmes sorties peut être très utile. Mais figer artificiellement certains comportements dans le moteur final pouvait aussi dégrader le rendu. On a donc séparé les besoins des tests de ceux de l'écoute réelle.

Même chose pour les performances. Un **RTF inférieur à 1** signifie qu'on traite une seconde d'audio en moins d'une seconde de calcul, mais ça ne garantit pas une bonne expérience en direct. Les à-coups, le démarrage, les buffers et les transitions entre blocs comptent tout autant. On a expérimenté avec les threads, le préchargement des modèles et plusieurs backends.

## Et si on en faisait un vrai plugin Discord ?

À un moment, avoir des WAV de démonstration ne suffisait plus. Je voulais sélectionner un filtre depuis Discord, entendre sa prévisualisation et l'utiliser réellement au micro.

On est donc passés à une intégration **Vencord**. Ça a impliqué de travailler sur la capture PCM, l'injection dans le chemin audio, les interactions avec WebRTC, l'interface du menu micro et un serveur natif chargé de traiter les échantillons.

Le premier gros cap a été de faire fonctionner les effets DSP. Pour les voix neuronales, on a finalement choisi un backend **MeanVC2** distinct plutôt que de dépendre du pipeline neuronal original de Discord. C'est une distinction importante : le projet restaure l'expérience des filtres, mais le moteur neuronal actuel n'est pas une reproduction exacte du moteur historique.

On a également automatisé l'installation : téléchargement du runtime adapté à la plateforme, vérification des SHA-256, installation des ressources nécessaires et réutilisation des fichiers déjà présents. L'idée était d'éviter de demander aux gens de bricoler manuellement tous les modèles et binaires avant le premier essai.

## Le bug de dernière minute, évidemment

Juste avant la publication, les voix neuronales fonctionnaient sur Windows, mais certains effets DSP faisaient quitter le serveur natif avec un **code 3**. Le problème n'était pas dans Space Bunny lui-même.

Le serveur essayait de charger **Skye au démarrage**, même quand on voulait uniquement un effet DSP. Sauf que les anciens modèles neuronaux de Discord n'étaient plus téléchargés par l'installateur, puisque les voix utilisaient désormais MeanVC2. Résultat : le serveur s'arrêtait avant même de pouvoir traiter le moindre effet.

La correction était finalement assez simple : ne plus initialiser le moteur neuronal historique dans ce serveur et charger le DSP demandé au moment où il est utilisé. C'est le genre de bug qui paraît évident une fois trouvé, mais qui peut faire perdre beaucoup de temps quand on regarde d'abord du côté du filtre qui échoue.

## Flamingo v1.0.1

Le **9 décembre 2026**, on a publié [Flamingo v1.0.1](https://github.com/fox3000foxy/Flamingo/releases/tag/v1.0.1), avec le moteur natif et le plugin Vencord documenté. Le dépôt est public : [fox3000foxy/Flamingo](https://github.com/fox3000foxy/Flamingo).

Ce n'est pas un plugin officiel de Discord, ni une garantie que chaque filtre est identique bit pour bit à celui de 2025. Le plugin Vencord s'installe actuellement comme *userplugin* à compiler avec Vencord, pas comme une extension autonome à installer en un clic. Et les modèles neuronaux utilisent notre backend MeanVC2.

Mais le résultat est là : on est passés de souvenirs de filtres disparus et d'un vieux catalogue à un projet C++ avec des effets audio, des voix, une interface et des releases multi-plateformes.

Ce qui m'a le plus marqué, ce n'est même pas la quantité de code écrite en quelques jours. C'est le nombre de fois où on a dû revenir aux preuves : un hash, un manifeste, un appel natif, un WAV, une mesure, un test Windows. Sans ça, on aurait facilement pu confondre « ça produit du son » avec « on a retrouvé le fonctionnement original ».

Et il reste encore de quoi faire : améliorer la fidélité acoustique, réduire la latence, consolider les tests et continuer à comprendre les détails du moteur historique. Mais pour une première version utilisable, c'est déjà une sacrée étape.

---

*Sources techniques : [dépôt Flamingo](https://github.com/fox3000foxy/Flamingo), [release v1.0.1](https://github.com/fox3000foxy/Flamingo/releases/tag/v1.0.1), [manifeste historique du module](https://github.com/xhyrom/discord-datamining/blob/a93b84477393985cdee4e32d15998b2b278cd238/data/client/channels/stable/host/modules/discord_voice_filters/info.json). Les modèles et ressources historiques restent soumis aux droits de leurs titulaires.*
