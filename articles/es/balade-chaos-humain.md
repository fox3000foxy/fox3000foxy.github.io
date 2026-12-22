---
title: "Intenté poner el caos humano en ecuaciones"
description: "Cómo unas pocas fórmulas matemáticas, el azar y las imperfecciones pueden dar la impresión de que un objeto virtual posee una personalidad."
date: 2026-12-17
tags: ["balade", "mathematics", "psychology", "javascript", "research"]
author_pubkey: "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEoFS9I15CAZojXYc6NMqggEYGct9o9b3JnWdXWOtlzgs2lclmqw8adtWgXUeeBMRHvm5LoajQ+OcImaAyA8jwYA=="
author_sig: "MouxPMWumnbw5feISll8S2XyqQbeZW/2JIeiwPVtOUe9fDjbx3xAmFgIO9dHn7gkhFSJw97dbYNhq4qnF1pnzQ=="
---

Mueve el ratón de un extremo a otro de tu pantalla. Ahora intenta reproducir exactamente el mismo movimiento.

Probablemente llegarás al mismo destino, pero no reproducirás perfectamente las aceleraciones, las dudas y las pequeñas correcciones de tu primer gesto. Y sin embargo, no tienes la sensación de estar resolviendo un problema matemático especialmente complejo.

Es precisamente eso lo que intenté reproducir con Balade.

![Balade, tema Ghost](assets/balade/balade_ghost_promo_1140x560.png)

Balade es una extensión de navegador que hace aparecer pequeños cursores autónomos en las páginas web. Pasean, inspeccionan elementos, se siguen unos a otros, se empujan y pueden incluso parecer aburridos.

¿Sirve para algo? No realmente. Pero detrás de esas pequeñas flechas se esconde una pregunta que me parece fascinante: ¿hasta dónde podemos llegar con las matemáticas antes de empezar a percibir una personalidad detrás de unos pocos píxeles?

## El problema de la perfección

Para desplazar un objeto de un punto A a un punto B, la solución más evidente consiste en interpolar sus coordenadas. Matemáticamente, es limpio. Visualmente, es terriblemente mecánico.

Podemos añadir una aceleración y una desaceleración. Pero aún falta algo: el ordenador no falla su objetivo, no se lo replantea y no tiene ninguna razón para hacer un rodeo.

Con ChatGPT y Claude exploré diferentes vías matemáticas para reproducir no solo el movimiento, sino también sus imperfecciones. Parte de mi investigación también se centró en CursorSwarm, cuyos mecanismos documenté antes de realizar mi propia implementación sin reutilizar su código.

Y bastante rápido me di cuenta de que algunas respuestas existían desde mucho antes de los navegadores web.

## En 1954, alguien ya tenía parte de la respuesta

Paul Fitts estudia la relación entre velocidad y precisión de los movimientos humanos. Alcanzar un objetivo lleva más tiempo cuando está lejos o es pequeño.

En Balade utilizo una formulación logarítmica de esta ley:

**T = (0.08 + 0.085 × log₂(1 + D/W)) / v**

D representa la distancia, W la anchura del objetivo (como mínimo 4 píxeles), y v la velocidad propia del cursor. La duración antes de aplicar esta velocidad está acotada entre 0.12 y 0.75 segundos.

Para un objetivo de 24 píxeles y una velocidad unitaria, recorrer 100 píxeles lleva aproximadamente 0.28 segundos, frente a 0.51 segundos para 800 píxeles. Ocho veces más lejos, pero menos del doble de tiempo.

Empezamos a reproducir una restricción del sistema motor humano sin reproducir el cerebro que lo controla.

## La forma de un movimiento

Saber cuánto dura un movimiento no nos dice cómo efectuarlo.

En 1985, Tamar Flash y Neville Hogan publican un modelo de coordinación del brazo humano basado en la minimización del jerk, la derivada de la aceleración. Para un desplazamiento normalizado con condiciones de reposo en los extremos, se obtiene esta función:

**s(t) = 10t³ - 15t⁴ + 6t⁵**

```javascript
function minimumJerk(t) {
    return t * t * t * (10 + t * (-15 + 6 * t));
}
```

Unas pocas multiplicaciones bastan para producir una progresión que acelera y luego desacelera suavemente.

En Balade, la trayectoria se construye a partir de arcos de círculo unidos tangencialmente. Se obtienen curvas, formas en S, ganchos u ondulaciones. Una parametrización por longitud de arco permite disociar la forma del camino de la progresión temporal.

La geometría determina el camino. Fitts determina la duración. El minimum jerk determina la progresión. Y cada cursor puede deformar esta progresión según su propia firma motriz.

![Demostración animada de Balade](assets/balade/promo-ghost.gif)

Pero incluso con todo eso, mis cursores seguían pudiendo parecer artificiales. Eran demasiado buenos.

## Aprender a una máquina a equivocarse

Cuando intentas alcanzar un botón pequeño, a veces te pasas antes de volver a él. Así que introduje esta imperfección: un cursor puede fallar su destino, detenerse brevemente y luego efectuar una corrección más precisa.

Si cada cursor fallara su objetivo exactamente una vez, con exactamente la misma amplitud, simplemente habríamos sustituido una perfección mecánica por una imperfección mecánica.

Había que introducir incertidumbre.

## La entropía, o por qué el azar no basta

En 1948, Claude Shannon introduce una medida de la incertidumbre en su teoría de la información:

**H(X) = -∑ pᵢ log₂(pᵢ)**

Imagina cuatro trayectorias posibles. Si el cursor siempre toma la misma, la entropía de esa elección es nula. Si las cuatro son equiprobables, vale dos bits.

¿Maximizar esta entropía haría nuestro cursor más humano? No. Un cursor cuya posición fuera completamente aleatoria en cada imagen parecería un error gráfico.

Lo que busco está entre ambos: un comportamiento cuya lógica se puede comprender sin necesariamente poder predecir cada detalle.

El destino sigue siendo comprensible, pero la manera de alcanzarlo varía. Los parámetros individuales, las restricciones geométricas y los estados internos estructuran esta variabilidad.

No mido aquí la entropía real de los movimientos humanos, y tampoco demuestro un caos determinista en sentido matemático. La entropía informacional me sirve como marco para reflexionar sobre la incertidumbre de estos comportamientos.

## Lo vivo, esa extraña resistencia al desorden

En [Le Jeu de la Vie 2.0](https://youtu.be/cKkFzGMfWA8?t=470), EGO presenta los xenobots, estructuras biológicas concebidas a partir de células embrionarias de Xenopus laevis. Los trabajos de Kriegman, Blackiston, Levin y Bongard asocian diseño algorítmico y fabricación biológica.

Hacia los 8 minutos 50, EGO aborda en particular la inyección de ARN mensajeros para orientar la diferenciación celular. Pero el pasaje que más me interesa llega [hacia los 22 minutos 20](https://youtu.be/cKkFzGMfWA8?t=1340), cuando habla de la entropía.

Una célula mantiene su organización, repara sus estructuras y gasta energía para preservar su funcionamiento. Lo vivo mantiene localmente orden intercambiando materia y energía con su entorno, sin contradecir el segundo principio de la termodinámica.

Evidentemente no estoy comparando mis objetos JavaScript con organismos biológicos.

Pero esta reflexión me interesa por otra razón: en Balade busco mantener una coherencia comportamental a pesar de la introducción permanente de incertidumbre.

La entropía termodinámica y la entropía informacional no son intercambiables. Sin embargo, aquí nos llevan a reflexionar sobre una pregunta común: ¿cómo puede una organización persistir en medio de fluctuaciones?

## Dar una personalidad a una variable

![Los cursores del tema Classic](assets/balade/theme-classic.png)

En Balade, algunos cursores son más rápidos, otros más vacilantes. Algunos siguen a sus congéneres, mientras que otros prefieren quedarse solos.

Poseen firmas motrices, temperamentos, roles sociales, humores y hábitos. Técnicamente, seguimos hablando de parámetros, probabilidades y pequeñas máquinas de estados.

Un cursor impaciente no siente ninguna impaciencia. Un cursor solitario no siente ninguna soledad.

Sin embargo, si un cursor es sistemáticamente más enérgico que los demás, empezamos a reconocerlo por su manera de moverse. Una personalidad completamente aleatoria no sería una personalidad, sino una sucesión de comportamientos sin continuidad.

Las interacciones colectivas también se inspiran en los trabajos de Craig Reynolds sobre los comportamientos autónomos. Unas reglas locales pueden producir configuraciones colectivas sin que un director controle cada desplazamiento. Un resorte amortiguado permite en particular simular ciertos empujones.

## Simular el aburrimiento

¿Cómo hacer comprender a un cursor que ya ha inspeccionado suficientemente un elemento?

Balade utiliza una noción de saciedad. Cuanto más se visita un elemento, menos interesante se vuelve. Esta saciedad decrece progresivamente, en una escala de diez minutos. Un elemento nunca explorado se vuelve relativamente más atractivo.

El cursor puede parecer desinteresarse de un botón, partir a explorar otra cosa y volver más tarde.

No es consciente de aburrirse. No necesito reproducir el aburrimiento en sí, solo algunas de sus manifestaciones observables.

Las cadenas de Márkov de orden uno también permiten aprender localmente secuencias de clics y anticipar ciertos destinos. Los clics y pulsaciones fantasma de los cursores siguen siendo simulaciones visuales: no modifican los campos de la página.

![Balade, tema Field Notebook](assets/balade/theme-field-notebook.png)

## Unos triángulos y un círculo

En 1944, Fritz Heider y Marianne Simmel presentan a los participantes una animación compuesta de formas geométricas simples.

Sin rostros, sin diálogo. Únicamente movimientos.

Y sin embargo, los participantes describen espontáneamente historias, atribuyen intenciones a las formas e interpretan sus interacciones como relaciones sociales.

No hay nada en la geometría de un triángulo que pueda sentir ira. Es el observador quien construye esta interpretación a partir del movimiento.

Más de 80 años después, encuentro este experimento especialmente pertinente cuando se habla de personajes virtuales o incluso de simples cursores de ratón.

## ¿Por qué nos apegamos a los píxeles?

Es justamente el título de otro video de EGO: [Pourquoi est-ce qu'on s'attache à des pixels ?](https://youtu.be/lQsNrwK9Esk).

Podemos apegarnos a un personaje ficticio, a una criatura virtual o a un objeto al que hemos dado un nombre, aunque sepamos que no posee ninguna conciencia.

El hecho de conocer la naturaleza artificial de algo no nos impide atribuirle características humanas. Es en particular lo que se llama antropomorfismo.

En Balade, un cursor ni siquiera tiene rostro. No necesita sonreír para parecer alegre, ni hablar para parecer impaciente.

Se desplaza. Y nuestro cerebro hace parte del resto.

Parte de la personalidad que percibimos no se encuentra directamente en el código fuente. Se encuentra en la interpretación que hacemos de su ejecución.

![Balade, tema Clay Pebbles](assets/balade/theme-clay-pebbles.png)

## ¿Y la inteligencia artificial en todo esto?

Hay algo bastante irónico en el hecho de que haya utilizado dos inteligencias artificiales para desarrollar un sistema que no utiliza ninguna red neuronal.

ChatGPT y Claude me acompañaron en la exploración de los modelos matemáticos, la formulación de las hipótesis y las experimentaciones.

Pero una vez que Balade se ejecuta en tu navegador, ningún LLM decide la próxima acción de un cursor. Sin inferencia remota, sin modelo generativo. Solo matemáticas clásicas, estados, interacciones y azar.

La inteligencia artificial participó en el diseño del sistema, no en su funcionamiento.

## Incluso el caos debe ser eficiente

Evidentemente había que hacer que todo esto girara en un navegador sin transformar cada página web en un benchmark de CPU.

En un banco de 200 000 gestos de 24 etapas cada uno, se evaluaron varias sustituciones:

| Optimización | Resultado en el benchmark |
| --- | --- |
| Rotación iterativa del rumbo | Aproximadamente 4 veces más rápido |
| Curvas de progresión precalculadas | Eliminación de las potencias por imagen |
| Ángulo triple sin atan2 | Aproximadamente 3 veces más rápido |
| Distancias al cuadrado | Aproximadamente 2 veces más rápido |
| Tabla de senos | Aproximadamente 3 veces más lenta, rechazada |

Una optimización matemáticamente seductora no es necesariamente una optimización informática. Hay que medir. Estos resultados conciernen las operaciones probadas, no una aceleración global de la extensión.

## El artículo científico

Quise documentar esta experimentación de otro modo que a través de un README de GitHub. Así que redacté un artículo titulado **Balade: Cómo unas pequeñas flechas aprendieron a parecer vivas**.

Detalla los modelos matemáticos, sus constantes, los comportamientos implementados, las experimentaciones de rendimiento y los errores encontrados durante el desarrollo. Se trata de un trabajo independiente, no evaluado por pares.

- [Leer el artículo en francés (PDF)](https://github.com/fox3000foxy/balade-extension/releases/latest/download/balade.fr.pdf)
- [Leer el artículo en inglés (PDF)](https://github.com/fox3000foxy/balade-extension/releases/latest/download/balade.en.pdf)
- [Fuentes LaTeX](https://github.com/fox3000foxy/balade-extension/tree/main/paper)
- [Sitio de Balade y demostraciones](https://fox3000foxy.github.io/balade-extension/)
- [Explicaciones interactivas de los modelos](https://fox3000foxy.github.io/balade-extension/how-it-works.html)

## Al final, ¿qué he reproducido realmente?

No he reproducido un cerebro humano. No he creado conciencia. Tampoco he demostrado que mis trayectorias fueran estadísticamente indistinguibles de las de un verdadero usuario.

Simplemente intenté reproducir suficientes características del movimiento y del comportamiento humano para que un objeto virtual pudiera parecer animado por algo.

El código no siente nada. Las variables no piensan. Los cursores no tienen ninguna conciencia de su propia existencia.

Pero si uno de ellos desapareciera tras pasar varias horas paseándose por tu pantalla, ¿notarías su ausencia?

Y si es así, ¿qué echarías exactamente de menos?

¿Unos pocos píxeles?

¿O la personalidad que les habías dado?

## Fuentes y referencias

- Fitts (1954), [The Information Capacity of the Human Motor System in Controlling the Amplitude of Movement](https://doi.org/10.1037/h0055392).
- Shannon (1948), [A Mathematical Theory of Communication](https://doi.org/10.1002/j.1538-7305.1948.tb01338.x).
- Flash y Hogan (1985), [The Coordination of Arm Movements: An Experimentally Confirmed Mathematical Model](https://doi.org/10.1523/JNEUROSCI.05-07-01688.1985).
- Heider y Simmel (1944), [An Experimental Study of Apparent Behavior](https://doi.org/10.2307/1416950).
- Reynolds (1987), [Flocks, Herds and Schools](https://doi.org/10.1145/37401.37406).
- Reynolds (1999), [Steering Behaviors For Autonomous Characters](https://www.red3d.com/cwr/steer/).
- Nass y Moon (2000), [Machines and Mindlessness](https://doi.org/10.1111/0022-4537.00153).
- Epley, Waytz y Cacioppo (2007), [On Seeing Human](https://doi.org/10.1037/0033-295X.114.4.864).
- Kriegman, Blackiston, Levin y Bongard (2020), [A scalable pipeline for designing reconfigurable organisms](https://doi.org/10.1073/pnas.1910837117).
- EGO, [Le Jeu de la Vie 2.0](https://youtu.be/cKkFzGMfWA8) y [Pourquoi est-ce qu'on s'attache à des pixels ?](https://youtu.be/lQsNrwK9Esk).
- Fox3000foxy, [Balade: Cómo unas pequeñas flechas aprendieron a parecer vivas](https://github.com/fox3000foxy/balade-extension/releases/latest/download/balade.fr.pdf).
- [Notas de investigación sobre CursorSwarm](https://github.com/fox3000foxy/balade-extension/blob/main/docs/research.fr.md).
- [Código fuente de Balade](https://github.com/fox3000foxy/balade-extension).
