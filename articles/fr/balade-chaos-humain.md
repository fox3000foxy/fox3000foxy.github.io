---
title: "J'ai essayé de mettre le chaos humain en équations"
description: "Comment quelques formules mathématiques, du hasard et des imperfections peuvent donner l'impression qu'un objet virtuel possède une personnalité."
date: 2026-12-17
tags: ["balade", "mathematics", "psychology", "javascript", "research"]
author_pubkey: "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEoFS9I15CAZojXYc6NMqggEYGct9o9b3JnWdXWOtlzgs2lclmqw8adtWgXUeeBMRHvm5LoajQ+OcImaAyA8jwYA=="
author_sig: "mIoF1VeA99NDTcPT49rbYAn25H4nzNdMeNgkpxqnlaj1o7aGxpIhFjz28EgVGz0ZqcdDfjIlpKAXtgg/EbMGqA=="
---

Bouge ta souris d'un bout à l'autre de ton écran. Maintenant, essaye de reproduire exactement le même mouvement.

Tu vas probablement atteindre la même destination, mais tu ne reproduiras pas parfaitement les accélérations, les hésitations et les petites corrections de ton premier geste. Et pourtant, tu n'as pas l'impression de résoudre un problème mathématique particulièrement complexe.

C'est précisément ce que j'ai essayé de reproduire avec Balade.

![Balade, thème Ghost](assets/balade/balade_ghost_promo_1140x560.png)

Balade est une extension de navigateur qui fait apparaître de petits curseurs autonomes sur les pages web. Ils se baladent, inspectent des éléments, se suivent, se bousculent et peuvent même sembler s'ennuyer.

Est-ce que ça sert à quelque chose ? Pas vraiment. Mais derrière ces petites flèches se cache une question que je trouve fascinante : jusqu'où peut-on aller avec des mathématiques avant de commencer à percevoir une personnalité derrière quelques pixels ?

## Le problème de la perfection

Pour déplacer un objet d'un point A vers un point B, la solution la plus évidente consiste à interpoler ses coordonnées. Mathématiquement, c'est propre. Visuellement, c'est terriblement mécanique.

On peut ajouter une accélération et un ralentissement. Mais il manque encore quelque chose : l'ordinateur ne rate pas sa cible, ne se ravise pas et n'a aucune raison de faire un détour.

Avec ChatGPT et Claude, j'ai exploré différentes pistes mathématiques pour reproduire non seulement le mouvement, mais aussi les imperfections qui l'accompagnent. Une partie de mes recherches a également porté sur CursorSwarm, dont j'ai documenté les mécanismes avant de réaliser ma propre implémentation sans réutiliser son code.

Et assez rapidement, je me suis rendu compte que certaines réponses existaient depuis bien avant les navigateurs web.

## En 1954, quelqu'un avait déjà une partie de la réponse

Paul Fitts étudie la relation entre vitesse et précision des mouvements humains. Atteindre une cible prend davantage de temps lorsqu'elle est éloignée ou petite.

Dans Balade, j'utilise une formulation logarithmique de cette loi :

**T = (0,08 + 0,085 × log₂(1 + D/W)) / v**

D représente la distance, W la largeur de la cible (au minimum 4 pixels), et v la vitesse propre au curseur. La durée avant application de cette vitesse est bornée entre 0,12 et 0,75 seconde.

Pour une cible de 24 pixels et une vitesse unitaire, parcourir 100 pixels prend environ 0,28 seconde, contre 0,51 seconde pour 800 pixels. Huit fois plus loin, mais moins de deux fois plus longtemps.

On commence à reproduire une contrainte du système moteur humain sans reproduire le cerveau qui le contrôle.

## La forme d'un mouvement

Savoir combien de temps dure un mouvement ne nous dit pas comment l'effectuer.

En 1985, Tamar Flash et Neville Hogan publient un modèle de coordination du bras humain fondé sur la minimisation du jerk, la dérivée de l'accélération. Pour un déplacement normalisé avec des conditions de repos aux extrémités, on obtient cette fonction :

**s(t) = 10t³ - 15t⁴ + 6t⁵**

```javascript
function minimumJerk(t) {
    return t * t * t * (10 + t * (-15 + 6 * t));
}
```

Quelques multiplications suffisent à produire une progression qui accélère puis ralentit en douceur.

Dans Balade, la trajectoire est construite à partir d'arcs de cercle raccordés tangentiellement. On obtient des courbes, des S, des crochets ou des ondulations. Une paramétrisation par longueur d'arc permet de dissocier la forme du chemin de la progression temporelle.

La géométrie détermine le chemin. Fitts détermine la durée. Le minimum jerk détermine la progression. Et chaque curseur peut déformer cette progression selon sa propre signature motrice.

![Démonstration animée de Balade](assets/balade/promo-ghost.gif)

Mais même avec tout ça, mes curseurs pouvaient encore sembler artificiels. Ils étaient trop bons.

## Apprendre à une machine à se tromper

Quand tu essayes d'atteindre un petit bouton, il t'arrive de le dépasser avant de revenir dessus. J'ai donc introduit cette imperfection : un curseur peut manquer sa destination, s'arrêter brièvement puis effectuer une correction plus précise.

Si chaque curseur ratait exactement une fois sa cible, avec exactement la même amplitude, on aurait simplement remplacé une perfection mécanique par une imperfection mécanique.

Il fallait introduire de l'incertitude.

## L'entropie, ou pourquoi le hasard ne suffit pas

En 1948, Claude Shannon introduit une mesure de l'incertitude dans sa théorie de l'information :

**H(X) = -∑ pᵢ log₂(pᵢ)**

Imagine quatre trajectoires possibles. Si le curseur emprunte toujours la même, l'entropie de ce choix est nulle. Si les quatre sont équiprobables, elle vaut deux bits.

Est-ce que maximiser cette entropie rendrait notre curseur plus humain ? Non. Un curseur dont la position est entièrement aléatoire à chaque image ressemblerait à un bug graphique.

Ce que je cherche se trouve entre les deux : un comportement dont on peut comprendre la logique sans nécessairement pouvoir prédire chaque détail.

La destination reste compréhensible, mais la manière de l'atteindre varie. Les paramètres individuels, les contraintes géométriques et les états internes structurent cette variabilité.

Je ne mesure pas ici l'entropie réelle des mouvements humains, et je ne démontre pas non plus un chaos déterministe au sens mathématique. L'entropie informationnelle me sert de cadre pour réfléchir à l'incertitude de ces comportements.

## Le vivant, cette étrange résistance au désordre

Dans [Le Jeu de la Vie 2.0](https://youtu.be/cKkFzGMfWA8?t=470), EGO présente les xénobots, des structures biologiques conçues à partir de cellules embryonnaires de Xenopus laevis. Les travaux de Kriegman, Blackiston, Levin et Bongard associent conception algorithmique et fabrication biologique.

Vers 8 minutes 50, EGO aborde notamment l'injection d'ARN messagers pour orienter la différenciation cellulaire. Mais le passage qui m'intéresse le plus arrive [vers 22 minutes 20](https://youtu.be/cKkFzGMfWA8?t=1340), lorsqu'il parle de l'entropie.

Une cellule maintient son organisation, répare ses structures et dépense de l'énergie pour préserver son fonctionnement. Le vivant maintient localement de l'ordre en échangeant matière et énergie avec son environnement, sans contredire le second principe de la thermodynamique.

Je ne suis évidemment pas en train de comparer mes objets JavaScript à des organismes biologiques.

Mais cette réflexion m'intéresse pour une autre raison : dans Balade, je cherche à maintenir une cohérence comportementale malgré l'introduction permanente d'incertitude.

L'entropie thermodynamique et l'entropie informationnelle ne sont pas interchangeables. Elles nous amènent néanmoins ici à réfléchir à une question commune : comment une organisation peut-elle persister au milieu de fluctuations ?

## Donner une personnalité à une variable

![Les curseurs du thème Classic](assets/balade/theme-classic.png)

Dans Balade, certains curseurs sont plus rapides, d'autres plus hésitants. Certains suivent leurs congénères, tandis que d'autres préfèrent rester seuls.

Ils possèdent des signatures motrices, des tempéraments, des rôles sociaux, des humeurs et des habitudes. Techniquement, on parle toujours de paramètres, de probabilités et de petites machines à états.

Un curseur impatient ne ressent aucune impatience. Un curseur solitaire ne ressent aucune solitude.

Pourtant, si un curseur est systématiquement plus énergique que les autres, on commence à le reconnaître à sa manière de bouger. Une personnalité entièrement aléatoire ne serait pas une personnalité, mais une succession de comportements sans continuité.

Les interactions collectives s'inspirent aussi des travaux de Craig Reynolds sur les comportements autonomes. Des règles locales peuvent produire des configurations collectives sans qu'un chef d'orchestre ne contrôle chaque déplacement. Un ressort amorti permet notamment de simuler certaines bousculades.

## Simuler l'ennui

Comment faire comprendre à un curseur qu'il a suffisamment inspecté un élément ?

Balade utilise une notion de satiété. Plus un élément est visité, moins il devient intéressant. Cette satiété décroît progressivement, sur une échelle de dix minutes. Un élément jamais exploré devient relativement plus attractif.

Le curseur peut sembler se désintéresser d'un bouton, partir explorer autre chose puis revenir plus tard.

Il n'a pas conscience de s'ennuyer. Je n'ai pas besoin de reproduire l'ennui lui-même, seulement certaines de ses manifestations observables.

Des chaînes de Markov d'ordre un permettent également d'apprendre localement des séquences de clics et d'anticiper certaines destinations. Les clics et frappes fantômes des curseurs restent des simulations visuelles : ils ne modifient pas les champs de la page.

![Balade, thème Field Notebook](assets/balade/theme-field-notebook.png)

## Quelques triangles et un cercle

En 1944, Fritz Heider et Marianne Simmel présentent à des participants une animation composée de formes géométriques simples.

Aucun visage, aucun dialogue. Uniquement des mouvements.

Et pourtant, les participants décrivent spontanément des histoires, attribuent des intentions aux formes et interprètent leurs interactions comme des relations sociales.

Il n'y a rien dans la géométrie d'un triangle qui puisse ressentir de la colère. C'est l'observateur qui construit cette interprétation à partir du mouvement.

Plus de 80 ans plus tard, je trouve cette expérience particulièrement pertinente lorsqu'on parle de personnages virtuels ou même de simples curseurs de souris.

## Pourquoi est-ce qu'on s'attache à des pixels ?

C'est justement le titre d'une autre vidéo d'EGO : [Pourquoi est-ce qu'on s'attache à des pixels ?](https://youtu.be/lQsNrwK9Esk).

On peut s'attacher à un personnage fictif, à une créature virtuelle ou à un objet auquel on a donné un nom, alors même qu'on sait qu'il ne possède aucune conscience.

Le fait de connaître la nature artificielle de quelque chose ne nous empêche pas de lui attribuer des caractéristiques humaines. C'est notamment ce qu'on appelle l'anthropomorphisme.

Dans Balade, un curseur n'a même pas de visage. Il n'a pas besoin de sourire pour sembler joyeux, ni de parler pour sembler impatient.

Il se déplace. Et notre cerveau fait une partie du reste.

Une partie de la personnalité que l'on perçoit ne se trouve pas directement dans le code source. Elle se trouve dans l'interprétation que l'on fait de son exécution.

![Balade, thème Clay Pebbles](assets/balade/theme-clay-pebbles.png)

## Et l'intelligence artificielle dans tout ça ?

Il y a quelque chose d'assez ironique dans le fait que j'ai utilisé deux intelligences artificielles pour développer un système qui n'utilise aucun réseau de neurones.

ChatGPT et Claude m'ont accompagné dans l'exploration des modèles mathématiques, la formulation des hypothèses et les expérimentations.

Mais une fois Balade exécuté dans ton navigateur, aucun LLM ne décide de la prochaine action d'un curseur. Pas d'inférence distante, pas de modèle génératif. Seulement des mathématiques classiques, des états, des interactions et du hasard.

L'intelligence artificielle a participé à la conception du système, pas à son fonctionnement.

## Même le chaos doit être performant

Il fallait évidemment que tout ça tourne dans un navigateur sans transformer chaque page web en benchmark CPU.

Sur un banc de 200 000 gestes de 24 étapes chacun, plusieurs substitutions ont été évaluées :

| Optimisation | Résultat dans le benchmark |
| --- | --- |
| Rotation itérative du cap | Environ 4 fois plus rapide |
| Courbes de progression précalculées | Suppression des puissances par image |
| Triple-angle sans atan2 | Environ 3 fois plus rapide |
| Distances au carré | Environ 2 fois plus rapide |
| Table de sinus | Environ 3 fois plus lente, rejetée |

Une optimisation mathématiquement séduisante n'est pas nécessairement une optimisation informatique. Il faut mesurer. Ces résultats concernent les opérations testées, pas une accélération globale de l'extension.

## Le papier scientifique

J'ai voulu documenter cette expérimentation autrement qu'à travers un README GitHub. J'ai donc rédigé un papier intitulé **Balade : Comment de petites flèches ont appris à sembler vivantes**.

Il détaille les modèles mathématiques, leurs constantes, les comportements implémentés, les expérimentations de performance et les erreurs rencontrées pendant le développement. Il s'agit d'un travail indépendant, non évalué par les pairs.

- [Lire le papier en français (PDF)](https://github.com/fox3000foxy/balade-extension/releases/latest/download/balade.fr.pdf)
- [Read the paper in English (PDF)](https://github.com/fox3000foxy/balade-extension/releases/latest/download/balade.en.pdf)
- [Sources LaTeX](https://github.com/fox3000foxy/balade-extension/tree/main/paper)
- [Site de Balade et démonstrations](https://fox3000foxy.github.io/balade-extension/)
- [Explications interactives des modèles](https://fox3000foxy.github.io/balade-extension/how-it-works.html)

## Finalement, qu'est-ce que j'ai réellement reproduit ?

Je n'ai pas reproduit un cerveau humain. Je n'ai pas créé de conscience. Je n'ai pas non plus démontré que mes trajectoires étaient statistiquement indiscernables de celles d'un véritable utilisateur.

J'ai simplement essayé de reproduire suffisamment de caractéristiques du mouvement et du comportement humain pour qu'un objet virtuel puisse sembler animé par quelque chose.

Le code ne ressent rien. Les variables ne pensent pas. Les curseurs n'ont aucune conscience de leur propre existence.

Mais si l'un d'entre eux venait à disparaître après avoir passé plusieurs heures à se balader sur ton écran, est-ce que tu remarquerais son absence ?

Et si oui, qu'est-ce qui te manquerait exactement ?

Quelques pixels ?

Ou la personnalité que tu leur avais donnée ?

## Sources et références

- Fitts (1954), [The Information Capacity of the Human Motor System in Controlling the Amplitude of Movement](https://doi.org/10.1037/h0055392).
- Shannon (1948), [A Mathematical Theory of Communication](https://doi.org/10.1002/j.1538-7305.1948.tb01338.x).
- Flash et Hogan (1985), [The Coordination of Arm Movements: An Experimentally Confirmed Mathematical Model](https://doi.org/10.1523/JNEUROSCI.05-07-01688.1985).
- Heider et Simmel (1944), [An Experimental Study of Apparent Behavior](https://doi.org/10.2307/1416950).
- Reynolds (1987), [Flocks, Herds and Schools](https://doi.org/10.1145/37401.37406).
- Reynolds (1999), [Steering Behaviors For Autonomous Characters](https://www.red3d.com/cwr/steer/).
- Nass et Moon (2000), [Machines and Mindlessness](https://doi.org/10.1111/0022-4537.00153).
- Epley, Waytz et Cacioppo (2007), [On Seeing Human](https://doi.org/10.1037/0033-295X.114.4.864).
- Kriegman, Blackiston, Levin et Bongard (2020), [A scalable pipeline for designing reconfigurable organisms](https://doi.org/10.1073/pnas.1910837117).
- EGO, [Le Jeu de la Vie 2.0](https://youtu.be/cKkFzGMfWA8) et [Pourquoi est-ce qu'on s'attache à des pixels ?](https://youtu.be/lQsNrwK9Esk).
- Fox3000foxy, [Balade : Comment de petites flèches ont appris à sembler vivantes](https://github.com/fox3000foxy/balade-extension/releases/latest/download/balade.fr.pdf).
- [Notes de recherche sur CursorSwarm](https://github.com/fox3000foxy/balade-extension/blob/main/docs/research.fr.md).
- [Code source de Balade](https://github.com/fox3000foxy/balade-extension).
