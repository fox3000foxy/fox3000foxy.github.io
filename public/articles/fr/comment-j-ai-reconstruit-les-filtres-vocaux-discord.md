---
title: "J'ai essayé de ressusciter les filtres vocaux de Discord"
description: "Un vieux catalogue retrouvé de justesse, 512 Mo de modèles ONNX, un module natif à décortiquer, des heures de tests audio et finalement Flamingo, un plugin Vencord qui fait revivre les filtres vocaux disparus de Discord."
date: 2026-12-09
tags: ["discord", "flamingo", "reverse-engineering", "cpp", "onnx", "vencord", "audio"]
author_pubkey: "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEoFS9I15CAZojXYc6NMqggEYGct9o9b3JnWdXWOtlzgs2lclmqw8adtWgXUeeBMRHvm5LoajQ+OcImaAyA8jwYA=="
author_sig: "RJkpTuKRUzxRsUjKdxWI3CZ4ioTjYoOJEpwNVGkf8XChuNCdLVkwLgVQQdPnW6DyrZmztgYow31Hy31yVodNJg=="
---

Il y a quelques jours, je suis reparti sur une idée que j'avais en tête depuis un moment : **retrouver les anciens filtres vocaux de Discord**. Pas simplement refaire une interface qui leur ressemble. Je voulais comprendre comment ils fonctionnaient et, si possible, les faire tourner à nouveau.

![Interface historique des filtres vocaux de Discord, illustration de référence issue de la documentation Discord](assets/flamingo/discord-historical-interface.png)

*Interface historique de Discord, conservée comme référence visuelle. Ce n'est pas une capture du plugin Flamingo actuel. Source : [Discord Support](https://support.discord.com/hc/en-us/articles/30152512891543-How-to-Use-Voice-Filters-on-Discord).*

Pour situer, Discord avait expérimenté des filtres qui transformaient la voix en direct. Certains étaient des effets audio classiques, d'autres utilisaient des modèles neuronaux. L'expérience avait disparu, mais je me souvenais des voix, des aperçus et surtout des fichiers qui avaient circulé à l'époque.

![Filtrage Flamingo : Vencord envoie les blocs du microphone au moteur natif pour les effets DSP ou au backend MeanVC2 distinct.](assets/editorial/flamingo-architecture.svg)

*Le chemin MeanVC2 ne restaure pas le pipeline neural historique de Discord.*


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

## Samedi 5 décembre : faire parler le module d'origine

Le samedi, on a passé une bonne partie du temps à essayer de répondre à une question assez basique : **comment obtenir une sortie audio du vrai module Discord sans avoir Discord autour ?** Sur le papier, il suffisait de charger le `.node` et d'appeler les fonctions exposées. Dans la pratique, le module attendait tout un environnement Electron et des dépendances natives spécifiques.

On a tenté plusieurs chemins sous Wine, exploré les appels N-API, cherché comment initialiser le catalogue et compris pourquoi certaines exécutions s'arrêtaient avec un code `-3`. Il a fallu passer par des modifications de signature et un mode CPU pour obtenir un environnement exploitable. L'objectif n'était pas de distribuer ce binaire modifié, mais de construire un **oracle**, c'est-à-dire une référence à laquelle comparer notre futur moteur.

Le premier signal PCM non silencieux après la sélection de Skye a été un vrai jalon. Sauf que la sortie n'était pas encore fiable. Certains tests dépassaient les 10 ms de calcul pour une fenêtre audio de 10 ms. Autrement dit, on accumulait du retard. Et quand le traitement se fait de manière asynchrone, mesurer uniquement le temps de l'appel côté JavaScript ne raconte pas grand-chose.

On a fini par enregistrer les huit effets DSP originaux sur un même fichier de référence, **Record 17**, en alimentant le module par blocs de 480 échantillons à 48 kHz. C'est l'équivalent de 10 ms d'audio par bloc. Pour fiabiliser la capture, le harnais laissait volontairement 25 ms entre les blocs. Les sorties étaient écoutables, mais ça ne prouvait absolument pas qu'on pouvait les faire tourner en temps réel.

Cette nuance est revenue tout au long du projet : un fichier audio correct ne veut pas dire qu'on a un moteur prêt pour un appel Discord.

## Les premières reconstructions : beaucoup de WAV, pas mal de fausses pistes

Au début, on essayait surtout de reconstruire un effet reconnaissable à l'oreille. **Robot**, qu'on appelait aussi DR01D, est passé par plusieurs versions avant d'obtenir un rendu convaincant. La cinquième version a été acceptée à l'écoute. On savait pourtant que le générateur pseudo-aléatoire et certains résonateurs n'étaient pas encore ceux du module natif.

**Deep Fried** a suivi. Là, c'était presque l'inverse : le résultat semblait fonctionner rapidement, mais le niveau de sortie était très élevé. Sur le WAV de référence, on mesurait un RMS autour de 0,627 et un pic proche de 0,99. Pas idéal si on veut conserver une marge confortable avant saturation. On l'a gardé comme prototype fonctionnel, en notant qu'une passe qualité serait nécessaire.

**Cave** a commencé comme une réverbération indépendante en C++, avec une structure de type Schroeder, des lignes à retard et des diffuseurs allpass. Ça donnait l'impression attendue d'une voix dans une grotte, mais les coefficients et la topologie exacte du moteur Discord n'étaient pas démontrés. Il faut vraiment séparer ces deux affirmations : « ça ressemble à Cave » et « on a porté Cave ».

**Megaphone** a été plus direct. On a pu comparer une version avec limiteur et obtenir une validation à l'écoute. À ce stade, quatre DSP étaient considérés fonctionnels dans nos prototypes : Robot, Deep Fried, Cave et Megaphone.

Puis il y a eu Ghost.

## Ghost, ou comment perdre du temps avec une bonne mauvaise idée

Je pensais au départ qu'on pouvait approcher Ghost avec des retards modulés, un peu de diffusion et une réverbération. Première version : le rendu n'avait rien à voir avec la référence. On a alors tenté une deuxième version plus spectrale, avec FFT, mémoire de magnitudes et phases aléatoires. Toujours pas.

On est donc retournés dans Ghidra. Le véritable chemin de traitement utilisait des banques de mémoire spectrale, des états internes et une logique nettement plus compliquée que la réverbération imaginée au départ. En parallèle, on s'est demandé si notre capture dite « native » appliquait réellement le bon filtre à la bonne session. Le premier audit du harnais faisait penser que non. Un test isolé baseline contre Ghost a ensuite montré que la sélection modifiait bien la sortie. Il fallait corriger notre interprétation, pas effacer l'expérience.

C'est un exemple assez représentatif de ces journées. On avançait, on formulait une hypothèse, un test semblait la confirmer, puis un test mieux contrôlé obligeait à revoir la conclusion. J'ai fini par demander qu'on reporte Ghost et qu'on termine les autres filtres avant de revenir dessus.

## Space Bunny et Tunetron : quand deux spectres racontent deux histoires

**Space Bunny** et **Tunetron** ont posé un autre problème : comment savoir si notre rendu est vraiment proche de l'original quand les aperçus officiels n'utilisent pas la même voix ni la même phrase que nos tests ? Comparer directement leurs spectres moyens aurait été tentant, mais ça aurait donné une conclusion fragile.

On a donc enregistré des sorties natives sur **le même Record 17**, avec une baseline et des sessions séparées. La différence était frappante. Pour Tunetron, dans la bande 500 à 1 000 Hz, le rendu C++ contenait environ 9,89 % de l'énergie contre 40,05 % pour la capture native. Pour Space Bunny, la corrélation des enveloppes RMS atteignait 0,9647 sur cette comparaison, ce qui était beaucoup plus encourageant. Mais même cette bonne valeur ne suffisait pas à dire que les voix sonnaient identiquement.

On a également essayé de retrouver des comportements internes, comme les variations de hauteur et les traitements de réverbération. Les premières implémentations comportaient des hypothèses qu'on ne pouvait pas attribuer avec certitude à Discord. Elles ont été conservées comme essais, pas transformées artificiellement en versions définitives.

## Changer de méthode : du « ça ressemble » au bit exact

Un des plus gros changements a été de travailler sur des fonctions natives isolées plutôt que de comparer deux gros moteurs audio de bout en bout. On a construit des harnais déterministes, fixé les graines et l'horloge, capturé les états internes et comparé des tableaux de `float32` **bit par bit**.

Ça paraît excessif pour des filtres vocaux, mais c'était très pratique pour trouver une erreur précise. Quand une FFT produit 12 288 valeurs identiques sur 12 288, on sait qu'on n'a pas besoin de chercher le problème dans cette FFT. Quand la divergence commence après une multiplication ou une correction d'enveloppe, on sait où regarder.

Le journal documente ainsi plusieurs certifications sur des corpus contrôlés : Tunetron, Deep Fried, Cave, puis des morceaux de Ghost et Villain. Pour Ghost, on a d'abord obtenu **110 927 valeurs identiques sur 113 664** dans une étape de modulation. Les différences restantes étaient des **zéros signés IEEE 754**. En conservant l'ordre exact des opérations, on est passé à 113 664 sur 113 664.

C'est fascinant techniquement, mais ça pose une question : est-ce qu'on doit absolument conserver une multiplication par zéro si elle ne change pas le son ? Pour le moteur de référence, oui, parce que c'est utile pour les tests. Pour une version optimisée, pas forcément, tant qu'on vérifie que le comportement et la qualité ne régressent pas. On a donc distingué **référence bit-exacte** et **moteur optimisé**.

Les validations exactes étaient toujours liées à des conditions précises : 48 kHz, blocs de 480 échantillons, graine et horloge fixées, parfois tables d'initialisation capturées. Ce n'est pas une preuve que tous les taux d'échantillonnage et toutes les configurations sont identiques à Discord.

## Villain : un détecteur de hauteur caché derrière le rendu

Villain est un bon exemple du travail que la méthode précédente a permis. Les premières versions étaient très loin de la référence. Plutôt que de continuer à bricoler des égalisations, on a isolé le détecteur de hauteur, ses filtres IIR, la recherche de pics, le contrôleur et le pitch shifter.

On a découvert que l'ordre des opérations comptait jusque dans des détails de calcul flottant. Une expression mathématiquement équivalente pouvait donner des bits différents parce que le compilateur ou le décompilateur avait regroupé les multiplications autrement. Après avoir corrigé ces points, les comparaisons des étapes FFT, magnitude, enveloppe et contrôleur ont commencé à correspondre.

Le journal finit par rapporter **30 720 échantillons identiques sur 30 720**, puis **245 760 sur 245 760** pour un corpus long avec contrôleur autonome. C'est une preuve solide sur ces tests, sans prétendre pour autant qu'on a certifié toutes les entrées possibles.

## Les voix neuronales : quatre modèles, beaucoup d'états et une vraie question de latence

Pour les voix neuronales, le pipeline original était d'une autre nature. Les modèles ne travaillent pas tous sur les mêmes fenêtres ni les mêmes fréquences. Il fallait extraire des caractéristiques, estimer la hauteur et l'énergie, construire les entrées du vocoder et maintenir ses états d'un appel à l'autre.

Le journal note notamment **54 états récurrents** pour le vocoder et des fenêtres de caractéristiques à synchroniser. Une erreur de décalage entre les blocs pouvait donner un fichier audio audible tout en abîmant les transitions ou en modifiant le timbre.

Les sept voix ont été explorées avec leurs embeddings. Les premiers rendus avaient une valeur de recherche, mais pas de validation générale de fidélité. Pour les versions destinées à l'usage, on a ensuite expérimenté un autre backend, basé sur **MeanVC2**. C'est lui qui a finalement été retenu pour les voix neuronales du plugin publié.

Côté performance, on a testé différentes configurations : ONNX préchargé, nombre de threads, WebAssembly, WebGPU et serveur natif. Certains essais avaient un débit inférieur au temps réel, d'autres non. Dans nos expérimentations, WebGPU a pu descendre autour de 0,6 RTF sur une configuration Windows, tandis que WASM dépassait parfois 2 RTF. Ces chiffres dépendent des machines, des modèles et du protocole de mesure ; ce ne sont pas des benchmarks universels.

![Comparaison expérimentale de spectrogrammes réalisée pendant les recherches audio](assets/flamingo/spectrogram-experiment.png)

*Comparaison spectrale issue des expériences de recherche. Elle illustre la méthode d'analyse, pas une preuve de fidélité de tous les filtres.*

Le plus frustrant, c'est qu'un bon RTF moyen n'empêche pas les coupures au début d'un enregistrement. On a eu des fichiers qui ne perdaient pas d'échantillons mais dont les premières secondes saccadaient, et des versions rapides dont le rendu était plus monotone que la prévisualisation précédente. Ça nous a poussés à regarder les buffers, les crossfades, les états persistants et le préchargement plutôt que de simplement chercher à faire tourner les modèles plus vite.

## Dimanche 6 et lundi 7 : transformer un laboratoire en plugin Vencord

À partir de là, on a vraiment commencé à construire l'interface et l'intégration. Le dépôt Git raconte une succession assez dense de changements : menu contextuel du micro, grille de filtres, cartes de voix, portraits, dégradés, icônes, préécoute, indicateurs de sélection et mise à jour des paramètres Discord.

Je voulais retrouver l'esprit de l'interface historique, pas juste afficher quinze boutons. On a donc retravaillé la grille, les couleurs associées aux voix, la disposition des portraits qui dépassent légèrement des cartes et les états de sélection. Les détails avaient leur importance : l'étoile sur le micro ne devait apparaître que lorsqu'un filtre était sélectionné, le menu de droite devait se rafraîchir immédiatement, et les paramètres de calcul n'avaient rien à faire dans le menu contextuel du micro.

Le gros problème restait le son. Vencord peut modifier l'interface, mais **injecter du PCM transformé dans un appel Discord** est beaucoup plus compliqué. On a exploré les connexions vocales, les callbacks d'enregistrement brut, les points d'entrée WebRTC et les mécanismes de filtrage média. Certains essais arrivaient à récupérer des échantillons, mais pas à les réinjecter dans le bon chemin. D'autres perturbaient la caméra ou le partage d'écran.

On a donc fait plusieurs allers-retours entre les moteurs audio, avec une contrainte simple : un filtre vocal ne doit pas casser le reste d'un appel Discord. La version finale du plugin utilise WebRTC par défaut dans la configuration testée.

## Lundi 7 : rendre le moteur installable sans tout faire à la main

Au départ, faire tourner le moteur supposait de connaître les bons chemins, les modèles, les tables DSP et les dépendances. C'était acceptable pour expérimenter sur Stella, beaucoup moins pour quelqu'un qui clone le dépôt sur Windows.

On a donc ajouté des builds multi-plateformes dans GitHub Actions, des archives versionnées et un fichier `SHA256SUMS`. Le plugin télécharge son runtime en fonction du système et vérifie les fichiers. Il récupère aussi les tables nécessaires aux DSP. Plus tard, on a intégré l'installation des ressources MeanVC2 et de leurs dépendances.

Ça ne rend pas encore Flamingo installable en un clic : il faut toujours compiler Vencord avec le *userplugin*. Mais au moins, une fois le plugin présent, il n'est plus nécessaire de placer manuellement chaque modèle ONNX dans le bon dossier.

## Mardi 8 : les derniers kilomètres sont toujours les plus longs

Le mardi, on a surtout consolidé ce qui fonctionnait séparément. Le menu pouvait être joli et le moteur produire de bons WAV sans que les deux fonctionnent ensemble pendant un vrai appel.

On a travaillé sur la continuité du monitoring, la sélection du micro, le traitement des blocs audio, la conservation de l'état des filtres et la gestion des erreurs. Le backend MeanVC2 a été branché au démarrage du plugin et aux appels audio. On a également expérimenté une application de bureau distincte, mais elle est restée à l'état de prévisualisation, sans microphone virtuel complet.

Une autre source de problèmes était la différence entre le runtime natif et le moteur neuronal. Les filtres DSP pouvaient fonctionner alors que les voix échouaient à cause d'un environnement Python ou d'un modèle manquant, et inversement. On a fini par séparer les processus pour éviter qu'un changement de filtre provoque des réinitialisations inutiles.

C'est aussi là qu'on a commencé à traiter les messages d'erreur comme une vraie fonctionnalité. « Neural backend not connected yet » ne suffisait pas à comprendre si le problème venait d'un téléchargement, d'une session ONNX ou du processus lui-même. Il fallait des diagnostics exploitables, pas simplement un bouton qui ne fait rien.

## Mercredi 9 : la release, puis le dernier crash

Le mercredi matin, on avait enfin une intégration qui fonctionnait sur Windows. Les voix neuronales passaient, l'interface répondait, les ressources s'installaient automatiquement. Mais au moment de vérifier les DSP, Space Bunny faisait quitter le serveur natif avec un code 3.

Après inspection du démarrage, on a trouvé la dépendance cachée : le serveur DSP initialisait encore Skye avec les anciens modèles de Discord, alors que le plugin utilisait maintenant MeanVC2 pour les voix. On a supprimé cette initialisation inutile, conservé les effets DSP et régénéré les binaires.

La release **v1.0.1** a ensuite été publiée avec ses archives pour Windows, Linux et macOS, les ressources MeanVC2 et les sommes de contrôle. Le plugin a été retesté sur Windows, puis annoncé publiquement.

Au final, les cinq jours n'ont pas consisté à écrire quinze filtres et une interface d'un seul trait. On a alterné récupération d'archives, reverse engineering, mesures, écoute, prototypes jetés, corrections de bas niveau, tests sous Wine, intégration Discord et packaging. Et il y a encore des pistes ouvertes. C'est justement ce qui rend ce projet intéressant à raconter.


## Flamingo v1.0.1

Le **9 décembre 2026**, on a publié [Flamingo v1.0.1](https://github.com/fox3000foxy/Flamingo/releases/tag/v1.0.1), avec le moteur natif et le plugin Vencord documenté. Le dépôt est public : [fox3000foxy/Flamingo](https://github.com/fox3000foxy/Flamingo).

Ce n'est pas un plugin officiel de Discord, ni une garantie que chaque filtre est identique bit pour bit à celui de 2025. Le plugin Vencord s'installe actuellement comme *userplugin* à compiler avec Vencord, pas comme une extension autonome à installer en un clic. Et les modèles neuronaux utilisent notre backend MeanVC2.

Mais le résultat est là : on est passés de souvenirs de filtres disparus et d'un vieux catalogue à un projet C++ avec des effets audio, des voix, une interface et des releases multi-plateformes.

Ce qui m'a le plus marqué, ce n'est même pas la quantité de code écrite en quelques jours. C'est le nombre de fois où on a dû revenir aux preuves : un hash, un manifeste, un appel natif, un WAV, une mesure, un test Windows. Sans ça, on aurait facilement pu confondre « ça produit du son » avec « on a retrouvé le fonctionnement original ».

Et il reste encore de quoi faire : améliorer la fidélité acoustique, réduire la latence, consolider les tests et continuer à comprendre les détails du moteur historique. Mais pour une première version utilisable, c'est déjà une sacrée étape.

---

*Sources techniques : [dépôt Flamingo](https://github.com/fox3000foxy/Flamingo), [release v1.0.1](https://github.com/fox3000foxy/Flamingo/releases/tag/v1.0.1), [manifeste historique du module](https://github.com/xhyrom/discord-datamining/blob/a93b84477393985cdee4e32d15998b2b278cd238/data/client/channels/stable/host/modules/discord_voice_filters/info.json). Les modèles et ressources historiques restent soumis aux droits de leurs titulaires.*
