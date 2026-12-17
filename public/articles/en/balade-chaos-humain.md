---
title: "I tried to put human chaos into equations"
description: "How a few mathematical formulas, randomness and imperfections can make a virtual object seem to have a personality."
date: 2026-12-17
tags: ["balade", "mathematics", "psychology", "javascript", "research"]
author_pubkey: "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEoFS9I15CAZojXYc6NMqggEYGct9o9b3JnWdXWOtlzgs2lclmqw8adtWgXUeeBMRHvm5LoajQ+OcImaAyA8jwYA=="
author_sig: "3plKj0doFs5YNryAuqE3uJVNatr4DKQ30kJY7O9JVPk8Wq295FiUo0OnwYzo7tds1+ltMRzFJmhaJgZXnL6d+A=="
---

Move your mouse from one end of your screen to the other. Now try to reproduce exactly the same movement.

You'll probably reach the same destination, but you won't perfectly reproduce the accelerations, hesitations and small corrections of your first gesture. And yet, you don't feel like you're solving a particularly complex mathematical problem.

That's precisely what I tried to reproduce with Balade.

![Balade, Ghost theme](assets/balade/balade_ghost_promo_1140x560.png)

Balade is a browser extension that makes little autonomous cursors appear on web pages. They wander around, inspect elements, follow each other, bump into each other and can even seem bored.

Is it useful for anything? Not really. But behind those little arrows hides a question I find fascinating: how far can we go with mathematics before we start perceiving a personality behind a few pixels?

## The problem of perfection

To move an object from a point A to a point B, the most obvious solution is to interpolate its coordinates. Mathematically, it's clean. Visually, it's terribly mechanical.

We can add acceleration and deceleration. But something is still missing: the computer doesn't miss its target, doesn't change its mind and has no reason to take a detour.

With ChatGPT and Claude, I explored different mathematical approaches to reproduce not only the movement, but also the imperfections that come with it. Part of my research also focused on CursorSwarm, whose mechanisms I documented before building my own implementation without reusing its code.

And fairly quickly, I realized that some answers had existed long before web browsers.

## In 1954, someone already had part of the answer

Paul Fitts studies the relationship between speed and precision of human movements. Reaching a target takes longer when it is far away or small.

In Balade, I use a logarithmic formulation of this law:

**T = (0.08 + 0.085 × log₂(1 + D/W)) / v**

D represents the distance, W the width of the target (at least 4 pixels), and v the cursor's own speed. The duration before applying this speed is bounded between 0.12 and 0.75 seconds.

For a 24-pixel target and a unit speed, covering 100 pixels takes about 0.28 seconds, compared to 0.51 seconds for 800 pixels. Eight times farther, but less than twice as long.

We're starting to reproduce a constraint of the human motor system without reproducing the brain that controls it.

## The shape of a movement

Knowing how long a movement lasts doesn't tell us how to perform it.

In 1985, Tamar Flash and Neville Hogan published a model of human arm coordination based on minimizing jerk, the derivative of acceleration. For a normalized displacement with rest conditions at the endpoints, we get this function:

**s(t) = 10t³ - 15t⁴ + 6t⁵**

```javascript
function minimumJerk(t) {
    return t * t * t * (10 + t * (-15 + 6 * t));
}
```

A few multiplications are enough to produce progression that smoothly accelerates then decelerates.

In Balade, the trajectory is built from tangentially joined arcs of circles. We get curves, S shapes, hooks or undulations. A parametrization by arc length makes it possible to dissociate the shape of the path from the temporal progression.

Geometry determines the path. Fitts determines the duration. Minimum jerk determines the progression. And each cursor can distort this progression according to its own motor signature.

![Animated demonstration of Balade](assets/balade/promo-ghost.gif)

But even with all that, my cursors could still seem artificial. They were too good.

## Teaching a machine to make mistakes

When you try to reach a small button, sometimes you overshoot it before coming back to it. So I introduced this imperfection: a cursor can miss its destination, stop briefly and then make a more precise correction.

If every cursor missed its target exactly once, with exactly the same amplitude, we'd simply have replaced mechanical perfection with mechanical imperfection.

Uncertainty had to be introduced.

## Entropy, or why randomness isn't enough

In 1948, Claude Shannon introduced a measure of uncertainty in his information theory:

**H(X) = -∑ pᵢ log₂(pᵢ)**

Imagine four possible trajectories. If the cursor always takes the same one, the entropy of that choice is zero. If all four are equally likely, it is worth two bits.

Would maximizing this entropy make our cursor more human? No. A cursor whose position is completely random at every frame would look like a graphics bug.

What I'm looking for lies between the two: behavior whose logic we can understand without necessarily being able to predict every detail.

The destination remains understandable, but the way of getting there varies. Individual parameters, geometric constraints and internal states structure this variability.

I'm not measuring here the real entropy of human movements, and I'm not demonstrating deterministic chaos in the mathematical sense either. Informational entropy serves me as a framework for thinking about the uncertainty of these behaviors.

## Life, that strange resistance to disorder

In [Le Jeu de la Vie 2.0](https://youtu.be/cKkFzGMfWA8?t=470), EGO presents xenobots, biological structures designed from embryonic cells of Xenopus laevis. The work of Kriegman, Blackiston, Levin and Bongard combines algorithmic design and biological fabrication.

Around 8 minutes 50, EGO notably discusses injecting messenger RNAs to guide cell differentiation. But the passage that interests me most comes [around 22 minutes 20](https://youtu.be/cKkFzGMfWA8?t=1340), when he talks about entropy.

A cell maintains its organization, repairs its structures and spends energy to preserve its functioning. Life maintains order locally by exchanging matter and energy with its environment, without contradicting the second law of thermodynamics.

Obviously, I'm not comparing my JavaScript objects to biological organisms.

But this reflection interests me for another reason: in Balade, I try to maintain behavioral coherence despite the permanent introduction of uncertainty.

Thermodynamic entropy and informational entropy are not interchangeable. They nevertheless lead us here to think about a common question: how can an organization persist in the midst of fluctuations?

## Giving a personality to a variable

![The cursors of the Classic theme](assets/balade/theme-classic.png)

In Balade, some cursors are faster, others more hesitant. Some follow their peers, while others prefer to stay alone.

They have motor signatures, temperaments, social roles, moods and habits. Technically, we're still talking about parameters, probabilities and small state machines.

An impatient cursor feels no impatience. A lonely cursor feels no loneliness.

Yet, if one cursor is systematically more energetic than the others, we start to recognize it by the way it moves. A completely random personality would not be a personality, but a succession of behaviors without continuity.

Collective interactions are also inspired by Craig Reynolds' work on autonomous behaviors. Local rules can produce collective configurations without a conductor controlling every movement. A damped spring can notably simulate certain bumps.

## Simulating boredom

How do you make a cursor understand that it has inspected an element enough?

Balade uses a notion of satiation. The more an element is visited, the less interesting it becomes. This satiation decreases gradually, over a ten-minute scale. An element never explored becomes relatively more attractive.

The cursor may seem to lose interest in a button, go off and explore something else, then come back later.

It is not aware of being bored. I don't need to reproduce boredom itself, only some of its observable manifestations.

First-order Markov chains also make it possible to locally learn sequences of clicks and anticipate certain destinations. The cursors' ghost clicks and keystrokes remain visual simulations: they don't modify the page's fields.

![Balade, Field Notebook theme](assets/balade/theme-field-notebook.png)

## A few triangles and a circle

In 1944, Fritz Heider and Marianne Simmel presented participants with an animation made up of simple geometric shapes.

No faces, no dialogue. Only movements.

And yet, participants spontaneously describe stories, attribute intentions to the shapes and interpret their interactions as social relationships.

There is nothing in the geometry of a triangle that can feel anger. It's the observer who builds this interpretation from the movement.

More than 80 years later, I find this experiment particularly relevant when talking about virtual characters or even simple mouse cursors.

## Why do we get attached to pixels?

That's precisely the title of another EGO video: [Pourquoi est-ce qu'on s'attache à des pixels ?](https://youtu.be/lQsNrwK9Esk).

We can get attached to a fictional character, a virtual creature or an object we've given a name, even though we know it has no consciousness.

Knowing the artificial nature of something doesn't stop us from attributing human characteristics to it. This is notably what is called anthropomorphism.

In Balade, a cursor doesn't even have a face. It doesn't need to smile to seem happy, nor to speak to seem impatient.

It moves. And our brain does part of the rest.

Part of the personality we perceive is not directly in the source code. It is in the interpretation we make of its execution.

![Balade, Clay Pebbles theme](assets/balade/theme-clay-pebbles.png)

## And artificial intelligence in all this?

There is something rather ironic about the fact that I used two artificial intelligences to develop a system that uses no neural network.

ChatGPT and Claude accompanied me in exploring mathematical models, formulating hypotheses and running experiments.

But once Balade is running in your browser, no LLM decides the next action of a cursor. No remote inference, no generative model. Only classic mathematics, states, interactions and randomness.

Artificial intelligence participated in designing the system, not in its functioning.

## Even chaos has to be performant

Obviously, all of this had to run in a browser without turning every web page into a CPU benchmark.

On a bench of 200,000 gestures of 24 steps each, several substitutions were evaluated:

| Optimization | Result in the benchmark |
| --- | --- |
| Iterative heading rotation | About 4 times faster |
| Precomputed progression curves | Elimination of powers per frame |
| Triple-angle without atan2 | About 3 times faster |
| Squared distances | About 2 times faster |
| Sine table | About 3 times slower, rejected |

A mathematically appealing optimization is not necessarily a computing optimization. You have to measure. These results concern the operations tested, not a global acceleration of the extension.

## The scientific paper

I wanted to document this experimentation in a way other than through a GitHub README. So I wrote a paper entitled **Balade: How little arrows learned to seem alive**.

It details the mathematical models, their constants, the implemented behaviors, the performance experiments and the mistakes encountered during development. It is independent work, not peer-reviewed.

- [Read the paper in French (PDF)](https://github.com/fox3000foxy/balade-extension/releases/latest/download/balade.fr.pdf)
- [Read the paper in English (PDF)](https://github.com/fox3000foxy/balade-extension/releases/latest/download/balade.en.pdf)
- [LaTeX sources](https://github.com/fox3000foxy/balade-extension/tree/main/paper)
- [Balade site and demonstrations](https://fox3000foxy.github.io/balade-extension/)
- [Interactive explanations of the models](https://fox3000foxy.github.io/balade-extension/how-it-works.html)

## Finally, what have I really reproduced?

I have not reproduced a human brain. I have not created consciousness. I have also not demonstrated that my trajectories are statistically indistinguishable from those of a real user.

I simply tried to reproduce enough characteristics of human movement and behavior for a virtual object to seem animated by something.

The code feels nothing. The variables don't think. The cursors have no awareness of their own existence.

But if one of them were to disappear after spending several hours wandering on your screen, would you notice its absence?

And if so, what exactly would you miss?

A few pixels?

Or the personality you had given them?

## Sources and references

- Fitts (1954), [The Information Capacity of the Human Motor System in Controlling the Amplitude of Movement](https://doi.org/10.1037/h0055392).
- Shannon (1948), [A Mathematical Theory of Communication](https://doi.org/10.1002/j.1538-7305.1948.tb01338.x).
- Flash and Hogan (1985), [The Coordination of Arm Movements: An Experimentally Confirmed Mathematical Model](https://doi.org/10.1523/JNEUROSCI.05-07-01688.1985).
- Heider and Simmel (1944), [An Experimental Study of Apparent Behavior](https://doi.org/10.2307/1416950).
- Reynolds (1987), [Flocks, Herds and Schools](https://doi.org/10.1145/37401.37406).
- Reynolds (1999), [Steering Behaviors For Autonomous Characters](https://www.red3d.com/cwr/steer/).
- Nass and Moon (2000), [Machines and Mindlessness](https://doi.org/10.1111/0022-4537.00153).
- Epley, Waytz and Cacioppo (2007), [On Seeing Human](https://doi.org/10.1037/0033-295X.114.4.864).
- Kriegman, Blackiston, Levin and Bongard (2020), [A scalable pipeline for designing reconfigurable organisms](https://doi.org/10.1073/pnas.1910837117).
- EGO, [Le Jeu de la Vie 2.0](https://youtu.be/cKkFzGMfWA8) and [Pourquoi est-ce qu'on s'attache à des pixels ?](https://youtu.be/lQsNrwK9Esk).
- Fox3000foxy, [Balade: How little arrows learned to seem alive](https://github.com/fox3000foxy/balade-extension/releases/latest/download/balade.fr.pdf).
- [Research notes on CursorSwarm](https://github.com/fox3000foxy/balade-extension/blob/main/docs/research.fr.md).
- [Balade source code](https://github.com/fox3000foxy/balade-extension).
