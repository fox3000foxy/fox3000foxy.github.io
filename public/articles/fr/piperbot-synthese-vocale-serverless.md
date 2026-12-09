---
title: "PiperBot : faire parler un bot Discord avec une synthèse vocale serverless"
description: "Du cache ONNX persistant sur une machine à une API Piper en WebAssembly, puis un endpoint Discord sur Cloudflare Workers."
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
author_sig: "xc03jbrySJNaKDRB+rOH8vc30/DVlaDgHqHAN0DvqzuFfvvFrBwf17I7zbSpzuyMdl/ZzocacHZqib6sWEQWew=="
---

Un bot Discord qui transforme du texte en fichier audio, ça semble presque banal. Pourtant, il y a plusieurs problèmes cachés derrière une commande comme `/infer run` : découvrir les voix, télécharger les modèles, phonémiser le texte, exécuter ONNX, construire un WAV, puis envoyer le fichier à Discord sans laisser une machine occupée en permanence.

C'est ce chemin que j'ai exploré avec [PiperBot](https://github.com/fox3000foxy/piperbot). Le projet a commencé comme un bot TypeScript qui utilise un moteur Piper natif avec une session ONNX gardée en mémoire. Il s'est ensuite enrichi d'une API HTTP, puis d'une variante serverless où le moteur et le bot Discord sont distribués sur deux environnements différents.

La chronologie est assez parlante. Le 15 octobre, je cherchais déjà à éviter de relancer tout le moteur à chaque synthèse. Le lendemain, l'API HTTP apparaît. Le 14 novembre, je teste une voie entièrement différente : phonémisation eSpeak en WebAssembly, inférence ONNX WASM sur Vercel, et interactions Discord vérifiées dans un Cloudflare Worker.

![PiperBot, chemins persistant et serverless : inférence Piper native en file d’attente ou interactions Discord via Worker et API WASM.](assets/editorial/piperbot-architecture.svg)

*Ces chemins ont des compromis différents pour l’exécution, le déploiement et le cache.*

## Première étape : ne pas redémarrer Piper pour chaque phrase

La première version du bot est un processus TypeScript persistant avec `discord.js`. Elle expose des commandes comme `/infer run`, `/models`, `/dataset list` et `/help`. Une personne choisit un modèle, saisit un texte et peut régler plusieurs paramètres de synthèse : `length_scale`, `noise_scale`, `noise_w`, le speaker pour les modèles multi-voix, le silence entre phrases ou le volume.

Le point central était la durée de vie du moteur. Une manière simple d'appeler Piper consiste à lancer un nouveau processus pour chaque texte. Ça fonctionne, mais cela répète des opérations coûteuses : démarrage, chargement du modèle et initialisation du runtime. L'intégration native `pipertts` conserve au contraire une session ONNX ouverte. Le journal de projet a relevé une inférence à chaud autour de 260 ms, contre environ 2,5 secondes pour la stratégie de lancement du CLI utilisée comme comparaison. Ce résultat appartient à ce contexte et à cette configuration, il ne constitue pas un benchmark général de Piper.

Les modèles sont résolus depuis le catalogue de voix et téléchargés à la demande depuis Hugging Face. Les fichiers sont placés en RAM, dans `/dev/shm` lorsque cette zone est disponible. Un cache conserve la voix utilisée pendant cinq minutes d'inactivité, puis l'éviction retire les fichiers correspondants. Cela évite de garder chaque modèle en mémoire sans limite, tout en accélérant les demandes répétées.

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

J'ai choisi une queue FIFO qui ne traite qu'une synthèse à la fois. C'est une limite volontaire, pas une technique de parallélisation. Elle rend la charge plus prévisible et évite que plusieurs inférences lourdes se concurrencent dans le même processus. En contrepartie, les demandes attendent leur tour. Le bot prévoit un délai d'attente de 60 secondes en file : si une demande dépasse cette fenêtre avant de commencer, elle est annulée plutôt que de rester bloquée indéfiniment.

## Une petite API pour séparer Discord du moteur

Le 16 octobre, le dépôt ajoute une API HTTP locale. Elle expose notamment `/health`, `/models`, `/speakers` et `/synthesize`. Cela sépare deux responsabilités : une interface Discord sait gérer les interactions et présenter les résultats ; un service d'inférence sait produire de l'audio.

Ce découplage est utile même avant de parler de serverless. L'API peut être testée indépendamment du bot. Elle peut aussi répondre à d'autres clients que Discord. Pour la synthèse, le handler résout le modèle, vérifie le texte et transmet les options à la voix chargée. La réponse est directement un WAV, tandis qu'un en-tête rapporte le temps d'inférence.

La queue reste séquentielle. Ce n'est pas un détail de mise en œuvre que je voudrais cacher : si le service reçoit plus de travail qu'il ne peut en traiter, la latence augmente. Une queue doit avoir une stratégie de saturation et un budget opérationnel, pas seulement accumuler les demandes.

À ce stade, le bot et l'API vivent dans un processus qui a besoin d'être démarré et maintenu. Pour un projet personnel, cela peut être raisonnable. Mais je voulais aussi vérifier si l'on pouvait déplacer le traitement vers des fonctions déclenchées à la demande.

## La piste Vercel : compiler les briques plutôt que lancer Piper

Le dépôt [piper-vercel](https://github.com/fox3000foxy/piper-vercel) explore une autre architecture. Au lieu de charger le module natif, la fonction Vercel utilise un phonémiseur eSpeak compilé en WebAssembly, puis `onnxruntime-web` avec le backend WASM pour exécuter le modèle Piper.

Le chemin devient :

```text
Texte
  -> eSpeak / piper-phonemize en WASM
  -> phonèmes IPA
  -> identifiants du modèle
  -> ONNX Runtime Web en WASM
  -> échantillons PCM
  -> WAV
```

La distinction entre « WASM est disponible » et « le paquet fonctionne tel quel dans une fonction serverless » a demandé du travail. Le paquet de phonémisation contient aussi un pont natif `.node`, qui ne correspond pas au runtime ciblé. Le code utilise donc l'interface WASM sans charger ce pont, initialise explicitement les données eSpeak et copie leur arborescence dans `/tmp`, qui est inscriptible dans cet environnement.

L'historique montre les étapes successives : première inférence Piper en WASM, passage à un phonémiseur WASM seul, ajout des données eSpeak complètes, puis support de plusieurs voix et modèles. Les fichiers WASM et les données de phonémisation sont inclus dans le bundle de la fonction. Les modèles, eux, sont résolus depuis le catalogue et téléchargés depuis Hugging Face au besoin.

Le code maintient des sessions ONNX en mémoire avec un cache LRU limité à deux voix. La mémoire n'est donc pas illimitée, et une fonction froide peut devoir télécharger et initialiser un modèle avant de synthétiser. Dans un environnement à durée de vie variable, un cache en mémoire est une optimisation opportuniste : il accélère les requêtes chaudes, mais on ne doit pas supposer qu'il survivra à chaque invocation.

La conversion de PCM en WAV est également faite dans l'API. Il y a un en-tête RIFF, un format mono 16 bits et une fréquence d'échantillonnage fournie par la configuration du modèle. La réponse audio n'est pas générée progressivement dans cette implémentation : l'inférence fabrique le résultat, puis le handler renvoie le fichier complet.

## Un Worker pour recevoir les interactions Discord

Le troisième morceau est [piper-interactions-worker](https://github.com/fox3000foxy/piper-interactions-worker), un Worker Cloudflare avec Hono. Au lieu d'une connexion Gateway persistante, l'intégration utilise l'URL d'Interactions Endpoint de Discord. Discord envoie les événements HTTP au Worker.

Le point essentiel est la vérification Ed25519. Le Worker lit le corps brut et les en-têtes de signature, puis vérifie la signature avec la clé publique Discord avant de parser et traiter l'interaction. Cette étape permet de rejeter les requêtes qui ne viennent pas du mécanisme signé attendu. Elle ne dispense pas de protéger les autres secrets de configuration, comme le jeton de l'application ou l'accès à l'API d'inférence.

Pour une commande, le Worker répond rapidement par un accusé différé, puis lance la suite du travail avec `waitUntil`. Il récupère la définition du modèle via l'API, envoie le texte et les paramètres au endpoint de synthèse, récupère les octets WAV et modifie la réponse Discord via son webhook. Le Worker n'exécute pas le modèle lui-même dans cette architecture : il orchestre une API de synthèse hébergée sur Vercel.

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

Les réponses de `/models` et `/dataset` peuvent être paginées par des boutons. L'état de pagination est encodé dans le `custom_id` du bouton plutôt que stocké dans une session applicative persistante. L'historique n'est pas totalement absent pour autant : le résultat contient une trace encodée avec des caractères invisibles, que le bouton « Stats » peut décoder pour afficher des informations comme le modèle, le speaker, certains paramètres et la durée totale.

C'est une idée amusante, mais il faut la présenter avec précision. Ce n'est pas une base de données durable ni une technique de confidentialité. L'information est portée par le contenu de l'interaction et reste associée au message Discord. Le mécanisme sert à éviter de conserver une table de sessions côté Worker pour cet état de présentation.

## Le lien avec une autre expérience serverless

Cette architecture me rappelle [Konosuba RPG](/blog/konosuba-rpg), que j'ai décrit dans un autre article. Dans les deux cas, Discord peut envoyer des interactions HTTP signées à un endpoint, et l'application évite de dépendre d'un processus qui maintient une connexion Gateway en permanence. Les deux projets illustrent comment construire des interactions sans état applicatif durable pour chaque clic.

La comparaison s'arrête là où les besoins diffèrent. Konosuba RPG recalcule un état de combat et rend une image ; PiperBot demande une inférence audio à un autre service et renvoie un fichier. Je ne prétends pas que Konosuba RPG utilise PiperBot ou ce pipeline TTS. C'est une analogie d'architecture autour des interactions HTTP, pas une dépendance technique entre les deux projets.

## Les compromis du serverless

Le serverless change la forme de l'infrastructure, pas les contraintes physiques. Une fonction froide doit charger son environnement, récupérer potentiellement un modèle et initialiser un moteur WASM. Une fonction chaude peut réutiliser un cache en mémoire, mais ce comportement n'est pas un stockage garanti. Un modèle lourd peut aussi augmenter le temps de téléchargement, la mémoire requise et la taille des artefacts.

Il faut également penser à la concurrence. La première version native sérialisait explicitement les synthèses dans une FIFO. Dans l'API serverless, le cache des voix et la fonction d'inférence vivent dans un environnement qui peut être réutilisé, mais il ne faut pas transformer cela en promesse de sérialisation globale ou de mémoire partagée entre instances. Les plateformes peuvent créer plusieurs instances indépendantes, et les quotas ainsi que les limites de chaque offre s'appliquent.

Je ne veux donc pas présenter ce montage comme une infrastructure gratuite et illimitée. Les offres gratuites rendent l'expérimentation plus accessible, mais elles ont des budgets, des conditions et des limites qui peuvent évoluer. Les modèles téléchargés consomment du réseau, les exécutions consomment du calcul, et Discord impose ses propres contraintes de réponse et de taille de pièces jointes.

Il reste aussi des questions de protection des données. Dans le chemin serverless, le texte à synthétiser passe par l'API Vercel qui l'envoie au moteur. Il ne faut pas y soumettre des données sensibles sans analyser le déploiement, les journaux et les conditions des fournisseurs. Le fait que la fonction soit éphémère ne garantit pas à lui seul que le contenu n'a jamais été journalisé.

## Ce que j'aime dans ce projet

PiperBot rassemble des décisions très différentes autour d'une idée accessible : permettre de parcourir des voix communautaires et de les essayer directement dans Discord. Le processus natif persistant montre l'intérêt de garder les modèles chargés. L'API HTTP montre comment découpler interface et moteur. Le prototype Vercel montre qu'on peut remplacer un pont natif par des composants WebAssembly, au prix d'un autre chemin d'intégration. Le Worker montre qu'un bot peut traiter les interactions sans garder une connexion permanente.

Ce ne sont pas trois versions interchangeables. La version native est un bot TypeScript avec une dépendance d'exécution persistante. L'API locale ajoute un point d'intégration. La version Vercel/Cloudflare répartit le traitement entre plusieurs services. Chaque option déplace les compromis : mémoire, démarrage à froid, téléchargement des modèles, maintenance et visibilité des données.

Je préfère montrer ces compromis plutôt que de vendre un slogan « serverless ». Une architecture sans serveur applicatif permanent peut être pratique, mais les fonctions ont toujours besoin de calcul, les modèles doivent venir de quelque part et quelqu'un doit maintenir l'ensemble.

Pour suivre les différentes pièces du projet, voici les dépôts : [PiperBot](https://github.com/fox3000foxy/piperbot), [API de synthèse Vercel](https://github.com/fox3000foxy/piper-vercel) et [endpoint Discord Cloudflare](https://github.com/fox3000foxy/piper-interactions-worker). Les historiques du 15 et 16 octobre, puis du 14 novembre, montrent bien que l'architecture n'est pas apparue d'un seul coup. C'est précisément ce parcours d'expérimentation qui m'intéresse.
