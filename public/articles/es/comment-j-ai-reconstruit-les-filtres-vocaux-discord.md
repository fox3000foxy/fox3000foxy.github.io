---
title: "Intenté resucitar los filtros de voz de Discord"
description: "Un catálogo antiguo recuperado de milagro, 512 MB de modelos ONNX, un módulo nativo que destripar, horas de pruebas de audio y finalmente Flamingo, un plugin de Vencord que devuelve a la vida los filtros de voz desaparecidos de Discord."
date: 2026-12-09
tags: ["discord", "flamingo", "reverse-engineering", "cpp", "onnx", "vencord", "audio"]
author_pubkey: "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEoFS9I15CAZojXYc6NMqggEYGct9o9b3JnWdXWOtlzgs2lclmqw8adtWgXUeeBMRHvm5LoajQ+OcImaAyA8jwYA=="
author_sig: "2x6QIjzi8s61pPWggyeiGBSnaRXRUxa5Jcxqrvs6h6bNC60cFqp/sE66scxw0NyBYJMjGr5Jg93XhdcLPyu23Q=="
---

Hace unos días volví a una idea que llevaba tiempo dándome vueltas en la cabeza: **recuperar los antiguos filtros de voz de Discord**. No se trataba de rehacer una interfaz que se les pareciera. Yo quería entender cómo funcionaban y, si era posible, volver a ponerlos en marcha.

![Interfaz histórica de los filtros de voz de Discord, ilustración de referencia tomada de la documentación de Discord](assets/flamingo/discord-historical-interface.png)

*Interfaz histórica de Discord, conservada como referencia visual. No es una captura del plugin Flamingo actual. Fuente: [Soporte de Discord](https://support.discord.com/hc/en-us/articles/30152512891543-How-to-Use-Voice-Filters-on-Discord).*

Para situar el contexto, Discord había experimentado con filtros que transformaban la voz en directo. Algunos eran efectos de audio clásicos, otros usaban modelos neuronales. La función había desaparecido, pero yo recordaba las voces, las vistas previas y, sobre todo, los archivos que circularon en su momento.

![Filtros de Flamingo: Vencord envía bloques del micrófono a un motor nativo para DSP o al backend MeanVC2 independiente.](assets/editorial/flamingo-architecture.svg)

*La ruta MeanVC2 no restaura el pipeline neuronal histórico de Discord.*


Creía que lo más difícil sería encontrar los modelos. En realidad, eso era solo el principio.

## El catálogo que estuvimos a punto de perder

Al principio buscábamos archivos ONNX cuya existencia conocíamos, pero sin las URL correctas ni un inventario aprovechable. Luego encontramos un mensaje antiguo con la información de un catálogo de marzo de 2025. Es de verdad la pieza que desbloqueó la búsqueda.

Había asociaciones entre las voces y los modelos, con referencias a los archivos que Discord distribuía. Y sorpresa: **algunas URL todavía funcionaban**.

Pudimos recuperar cuatro modelos:

| Modelo | Tamaño aproximado | Utilidad |
| --- | ---: | --- |
| `asr_large` | 383 MB | Extraer características del habla |
| `pitch_small_3` | 11,6 MB | Estimar la altura tonal de la voz |
| `energy_small_1` | 5,3 MB | Extraer información de energía |
| `vocoder_large_2` | 112,4 MB | Reconstruir la señal de audio |

Un poco más de **512 MB** en total. Teníamos una buena parte de las piezas del puzzle, pero no la forma de ensamblarlas correctamente.

También quise conservar las referencias y sus huellas SHA-256. Algunos archivos se pudieron verificar mediante Wayback Machine, pero no todos. El objetivo era documentar lo que habíamos recuperado, no pretender que el archivo estaba completo.

## Recuperar el motor original

Los modelos por sí solos no bastaban. Había que saber en qué orden llamarlos, cómo preparar el audio, cómo gestionar los estados entre bloques y cómo seleccionaba Discord un filtro.

Rastreando los manifiestos antiguos de `discord-datamining`, encontramos la distribución del módulo `discord_voice_filters` para un cliente de Discord en Windows. Dentro había un archivo nativo `.node`, ONNX Runtime, DirectML y JavaScript para hacer de puente con el cliente.

Ahí es donde entra Ghidra en la historia. Empezamos a desensamblar y descompilar el módulo para entender las funciones, las constantes y las rutas de procesamiento. Obviamente no es el código fuente original: el pseudo-C generado por un descompilador sigue siendo una interpretación del binario. Pero da puntos de partida muy concretos.

Entre otras cosas, encontramos los vectores de voces, constructores de efectos DSP, referencias a filtros de desarrollo y los estados recurrentes del vocoder. Algunos nombres escondidos en el binario ni siquiera figuraban en el catálogo conocido. Eso no significa que se hubieran distribuido públicamente, solo que existían en esa versión del módulo.

## El momento en el que por fin oímos algo

Montamos un primer motor de pruebas con ONNX Runtime y luego usamos grabaciones de referencia para producir archivos WAV. **Skye** fue uno de los primeros resultados audibles.

Eso sí, un WAV generado no es una reconstrucción lograda. Puede tener la duración correcta y una voz reconocible y aun así sonar muy distinto del filtro original. Así que empezamos a comparar capturas, espectros, formas de onda y, sobre todo, a escuchar los resultados.

Hubo momentos bastante absurdos. Una versión de **Villain** producía sonido, pero el resultado no se correspondía con lo que buscábamos. **Ghost** era mucho más complejo que una simple reverberación. **Space Bunny** parecía cercano en algunas mediciones, sin que eso bastara para demostrar una equivalencia perceptiva. Y algunas comparaciones estaban sesgadas porque las grabaciones ni siquiera estaban alineadas en el tiempo.

Aquello me recordó una cosa: en audio, **un benchmark no sustituye a la escucha**. Una correlación o un espectro medio pueden ser alentadores, pero si el resultado suena mal, suena mal.

## Ocho efectos DSP y siete voces neuronales

Acabamos estructurando el trabajo en torno a los **15 filtros**: ocho efectos DSP y siete voces neuronales. Para los DSP, el objetivo era reconstruir el procesamiento en C++, con pruebas reproducibles. Para las voces, había que gestionar además el coste de los modelos, la carga, la latencia y la continuidad del audio.

Nos planteamos mucho la cuestión del determinismo. Para comparar una función reconstruida con una referencia, obtener exactamente las mismas salidas puede resultar muy útil. Pero congelar artificialmente ciertos comportamientos en el motor final podía degradar el resultado. Así que separamos las necesidades de las pruebas de las de la escucha real.

Lo mismo con el rendimiento. Un **RTF inferior a 1** significa que procesamos un segundo de audio en menos de un segundo de cálculo, pero eso no garantiza una buena experiencia en directo. Los tirones, el arranque, los buffers y las transiciones entre bloques cuentan igual. Experimentamos con hilos, precarga de modelos y varios backends.

## ¿Y si lo convertimos en un plugin de Discord de verdad?

A cierto punto, tener WAV de demostración ya no era suficiente. Yo quería seleccionar un filtro desde Discord, oír su vista previa y usarlo de verdad con el micrófono.

Así que pasamos a una integración con **Vencord**. Eso implicó trabajar en la captura PCM, la inyección en la ruta de audio, las interacciones con WebRTC, la interfaz del menú del micrófono y un servidor nativo encargado de procesar las muestras.

El primer gran hito fue hacer funcionar los efectos DSP. Para las voces neuronales, finalmente elegimos un backend **MeanVC2** distinto en lugar de depender del pipeline neuronal original de Discord. Es una distinción importante: el proyecto restaura la experiencia de los filtros, pero el motor neuronal actual no es una reproducción exacta del motor histórico.

También automatizamos la instalación: descarga del runtime adecuado a la plataforma, verificación de los SHA-256, instalación de los recursos necesarios y reutilización de los archivos ya presentes. La idea era evitar pedir a la gente que pusiera a mano todos los modelos y binarios antes del primer intento.

## El bug de última hora, cómo no

Justo antes de la publicación, las voces neuronales funcionaban en Windows, pero algunos efectos DSP hacían que el servidor nativo cerrara con un **código 3**. El problema no estaba en Space Bunny en sí.

El servidor intentaba cargar **Skye al arrancar**, aunque uno solo quisiera un efecto DSP. La cosa es que los antiguos modelos neuronales de Discord ya no se descargaban con el instalador, ya que las voces usaban ahora MeanVC2. Resultado: el servidor se detenía antes incluso de poder procesar un solo efecto.

La corrección acabó siendo bastante sencilla: dejar de inicializar el motor neuronal histórico en ese servidor y cargar el DSP solicitado justo en el momento de usarlo. Es el tipo de bug que parece obvio una vez encontrado, pero que puede hacer perder mucho tiempo cuando uno mira primero del lado del filtro que falla.

## Sábado 5 de diciembre: hacer hablar al módulo original

El sábado dedicamos buena parte del tiempo a intentar responder a una pregunta bastante básica: **cómo obtener una salida de audio del módulo auténtico de Discord sin tener Discord alrededor**. Sobre el papel bastaba con cargar el `.node` y llamar a las funciones expuestas. En la práctica, el módulo esperaba todo un entorno de Electron y dependencias nativas específicas.

Lo intentamos por varios caminos con Wine, exploramos las llamadas de la N-API, buscamos cómo inicializar el catálogo y entendimos por qué ciertas ejecuciones se detenían con un código `-3`. Hubo que recurrir a modificaciones de firmas y a un modo CPU para conseguir un entorno aprovechable. El objetivo no era distribuir ese binario modificado, sino construir un **oráculo**, es decir, una referencia con la que comparar nuestro futuro motor.

La primera señal PCM no silenciosa tras seleccionar Skye fue un auténtico hito. Eso sí, la salida todavía no era fiable. Algunas pruebas superaban los 10 ms de cálculo para una ventana de audio de 10 ms. Dicho de otro modo, acumulábamos retraso. Y cuando el procesamiento se hace de forma asíncrona, medir solo el tiempo de la llamada desde JavaScript no cuenta gran cosa.

Acabamos grabando los ocho efectos DSP originales sobre un mismo archivo de referencia, **Record 17**, alimentando el módulo en bloques de 480 muestras a 48 kHz. Es el equivalente a 10 ms de audio por bloque. Para hacer fiable la captura, el arnés dejaba voluntariamente 25 ms entre bloques. Las salidas eran audibles, pero eso no demostraba en absoluto que pudiéramos hacerlas funcionar en tiempo real.

Ese matiz volvió a lo largo de todo el proyecto: un archivo de audio correcto no significa que tengamos un motor preparado para una llamada de Discord.

## Las primeras reconstrucciones: muchos WAV, unas cuantas pistas falsas

Al principio intentábamos sobre todo reconstruir un efecto reconocible de oído. **Robot**, al que también llamábamos DR01D, pasó por varias versiones antes de conseguir un resultado convincente. La quinta versión se aceptó a la escucha. Y eso que sabíamos que el generador pseudoaleatorio y algunos resonadores todavía no eran los del módulo nativo.

**Deep Fried** llegó después. Aquí era casi lo contrario: el resultado parecía funcionar rápido, pero el nivel de salida era muy alto. En el WAV de referencia medíamos un RMS en torno a 0,627 y un pico cercano a 0,99. No es lo ideal si quieres conservar un margen cómodo antes de la saturación. Lo conservamos como prototipo funcional, anotando que haría falta una pasada de calidad.

**Cave** empezó como una reverberación independiente en C++, con una estructura tipo Schroeder, líneas de retardo y difusores allpass. Daba la impresión esperada de una voz en una cueva, pero los coeficientes y la topología exacta del motor de Discord no estaban demostrados. Hay que separar bien estas dos afirmaciones: "suena como Cave" y "hemos portado Cave".

**Megaphone** fue más directo. Pudimos comparar una versión con limitador y obtener una validación a la escucha. A esa altura, cuatro DSP se consideraban funcionales en nuestros prototipos: Robot, Deep Fried, Cave y Megaphone.

Luego llegó Ghost.

## Ghost, o cómo perder el tiempo con una buena mala idea

Al principio pensaba que podíamos acercarnos a Ghost con retardos modulados, algo de difusión y una reverberación. Primera versión: el resultado no tenía nada que ver con la referencia. Entonces probamos una segunda versión más espectral, con FFT, memoria de magnitudes y fases aleatorias. Tampoco.

Así que volvimos a Ghidra. La ruta de procesamiento real usaba bancos de memoria espectral, estados internos y una lógica bastante más complicada que la reverberación imaginada al principio. En paralelo, nos preguntamos si nuestra captura supuestamente "nativa" aplicaba de verdad el filtro correcto a la sesión correcta. La primera auditoría del arnés hacía pensar que no. Una prueba aislada de línea base contra Ghost mostró después que la selección sí modificaba la salida. Había que corregir nuestra interpretación, no borrar el experimento.

Es un ejemplo bastante representativo de esos días. Avanzábamos, formulábamos una hipótesis, una prueba parecía confirmarla y luego una prueba mejor controlada obligaba a revisar la conclusión. Acabé pidiendo que dejáramos Ghost aparcado y termináramos los demás filtros antes de volver a él.

## Space Bunny y Tunetron: cuando dos espectros cuentan dos historias

**Space Bunny** y **Tunetron** plantearon otro problema: cómo saber si nuestro resultado es de verdad cercano al original cuando las vistas previas oficiales no usan la misma voz ni la misma frase que nuestras pruebas. Comparar directamente sus espectros medios habría sido tentador, pero nos habría llevado a una conclusión frágil.

Así que grabamos salidas nativas sobre **el mismo Record 17**, con una línea base y sesiones separadas. La diferencia fue llamativa. Para Tunetron, en la banda de 500 a 1 000 Hz, el resultado en C++ contenía alrededor del 9,89 % de la energía frente al 40,05 % de la captura nativa. Para Space Bunny, la correlación de las envolventes RMS alcanzaba 0,9647 en esa comparación, lo cual era mucho más alentador. Pero ni siquiera ese buen valor bastaba para decir que las voces sonaban idénticas.

También intentamos recuperar comportamientos internos, como las variaciones de altura tonal y los procesamientos de reverberación. Las primeras implementaciones incluían suposiciones que no podíamos atribuir con certeza a Discord. Se conservaron como ensayos, sin transformarlas artificialmente en versiones definitivas.

## Cambiar de método: del "suena parecido" al bit exacto

Uno de los mayores cambios fue trabajar sobre funciones nativas aisladas en lugar de comparar dos grandes motores de audio de extremo a extremo. Construimos arneses deterministas, fijamos las semillas y el reloj, capturamos los estados internos y comparamos matrices de `float32` **bit a bit**.

Puede parecer excesivo para filtros de voz, pero era muy práctico para encontrar un error concreto. Cuando una FFT produce 12 288 valores idénticos de 12 288, uno sabe que no tiene que buscar el problema en esa FFT. Cuando la divergencia empieza después de una multiplicación o de una corrección de envolvente, uno sabe dónde mirar.

El diario documenta así varias certificaciones sobre corpus controlados: Tunetron, Deep Fried, Cave y luego fragmentos de Ghost y Villain. Para Ghost, primero obtuvimos **110 927 valores idénticos de 113 664** en una etapa de modulación. Las diferencias restantes eran **ceros con signo IEEE 754**. Conservando el orden exacto de las operaciones pasamos a 113 664 de 113 664.

Técnicamente es fascinante, pero plantea una pregunta: ¿hay que conservar sí o sí una multiplicación por cero si no cambia el sonido? Para el motor de referencia, sí, porque es útil para las pruebas. Para una versión optimizada, no necesariamente, siempre que se verifique que el comportamiento y la calidad no retroceden. Así que distinguimos entre **referencia bit-exacta** y **motor optimizado**.

Las validaciones exactas estaban siempre ligadas a condiciones precisas: 48 kHz, bloques de 480 muestras, semilla y reloj fijados, a veces tablas de inicialización capturadas. No es una prueba de que todas las frecuencias de muestreo y todas las configuraciones sean idénticas a las de Discord.

## Villain: un detector de altura escondido detrás del resultado

Villain es un buen ejemplo del trabajo que permitió el método anterior. Las primeras versiones estaban muy lejos de la referencia. En lugar de seguir trasteando con ecualizaciones, aislamos el detector de altura tonal, sus filtros IIR, la búsqueda de picos, el controlador y el pitch shifter.

Descubrimos que el orden de las operaciones importaba hasta en los detalles del cálculo en coma flotante. Una expresión matemáticamente equivalente podía dar bits distintos porque el compilador o el descompilador había agrupado las multiplicaciones de otra manera. Tras corregir esos puntos, las comparaciones de las etapas de FFT, magnitud, envolvente y controlador empezaron a coincidir.

El diario acaba reportando **30 720 muestras idénticas de 30 720** y luego **245 760 de 245 760** para un corpus largo con controlador autónomo. Es una prueba sólida sobre esas pruebas, sin pretender por ello haber certificado todas las entradas posibles.

## Las voces neuronales: cuatro modelos, muchos estados y una verdadera cuestión de latencia

Para las voces neuronales, el pipeline original era de otra naturaleza. Los modelos no trabajan todos sobre las mismas ventanas ni las mismas frecuencias. Había que extraer características, estimar la altura tonal y la energía, construir las entradas del vocoder y mantener sus estados de una llamada a otra.

El diario señala, entre otras cosas, **54 estados recurrentes** para el vocoder y ventanas de características que había que sincronizar. Un error de desfase entre bloques podía dar un archivo de audio audible a la vez que estropeaba las transiciones o alteraba el timbre.

Las siete voces se exploraron con sus embeddings. Los primeros resultados tenían valor de investigación, pero ninguna validación general de fidelidad. Para las versiones destinadas al uso, después experimentamos con otro backend, basado en **MeanVC2**. Es el que finalmente se eligió para las voces neuronales del plugin publicado.

En cuanto al rendimiento, probamos varias configuraciones: ONNX precargado, número de hilos, WebAssembly, WebGPU y servidor nativo. Algunos ensayos iban por debajo del tiempo real, otros no. En nuestros experimentos, WebGPU llegó a bajar en torno a 0,6 de RTF en una configuración Windows, mientras que WASM a veces superaba los 2 de RTF. Estas cifras dependen de las máquinas, de los modelos y del protocolo de medición; no son benchmarks universales.

![Comparación experimental de espectrogramas realizada durante las investigaciones de audio](assets/flamingo/spectrogram-experiment.png)

*Comparación espectral obtenida en los experimentos de investigación. Ilustra el método de análisis, no una prueba de fidelidad de todos los filtros.*

Lo más frustrante es que un buen RTF medio no impide los cortes al principio de una grabación. Tuvimos archivos que no perdían muestras pero cuyos primeros segundos entrecortaban, y versiones rápidas cuyo resultado sonaba más monótono que la vista previa anterior. Eso nos empujó a mirar los buffers, los crossfades, los estados persistentes y la precarga en lugar de limitarnos a intentar que los modelos giraran más rápido.

## Domingo 6 y lunes 7: convertir un laboratorio en un plugin de Vencord

A partir de ahí empezamos de verdad a construir la interfaz y la integración. El repositorio Git cuenta una sucesión bastante densa de cambios: menú contextual del micrófono, rejilla de filtros, tarjetas de voces, retratos, degradados, iconos, escucha previa, indicadores de selección y actualización de los parámetros de Discord.

Yo quería recuperar el espíritu de la interfaz histórica, no simplemente mostrar quince botones. Así que rehicimos la rejilla, los colores asociados a las voces, la disposición de los retratos, que sobresalen ligeramente de las tarjetas, y los estados de selección. Los detalles importaban: la estrella sobre el micrófono debía aparecer solo cuando hubiera un filtro seleccionado, el menú de la derecha debía refrescarse de inmediato y los parámetros de cálculo no pintaban nada en el menú contextual del micrófono.

El gran problema seguía siendo el sonido. Vencord puede modificar la interfaz, pero **inyectar PCM transformado en una llamada de Discord** es mucho más complicado. Exploramos las conexiones de voz, los callbacks de grabación en bruto, los puntos de entrada de WebRTC y los mecanismos de filtrado de medios. Algunos ensayos conseguían capturar muestras pero no devolverlas a la ruta correcta. Otros estropeaban la cámara o el uso compartido de pantalla.

Así que hicimos varias idas y vueltas entre los motores de audio, con una restricción simple: un filtro de voz no debe romper el resto de una llamada de Discord. La versión final del plugin usa WebRTC por defecto en la configuración probada.

## Lunes 7: hacer que el motor se instale sin hacerlo todo a mano

Al principio, hacer funcionar el motor suponía conocer las rutas correctas, los modelos, las tablas DSP y las dependencias. Era aceptable para experimentar sobre Stella, mucho menos para alguien que clona el repositorio en Windows.

Así que añadimos builds multiplataforma en GitHub Actions, archivos versionados y un archivo `SHA256SUMS`. El plugin descarga su runtime según el sistema y verifica los archivos. También recupera las tablas necesarias para los DSP. Más adelante integramos la instalación de los recursos de MeanVC2 y de sus dependencias.

Eso todavía no hace que Flamingo se instale con un clic: sigue haciendo falta compilar Vencord con el *userplugin*. Pero al menos, una vez presente el plugin, ya no hace falta colocar a mano cada modelo ONNX en la carpeta correcta.

## Martes 8: los últimos kilómetros siempre son los más largos

El martes sobre todo consolidamos lo que funcionaba por separado. El menú podía estar bonito y el motor producir buenos WAV sin que los dos funcionaran juntos durante una llamada real.

Trabajamos en la continuidad del monitoreo, la selección del micrófono, el procesamiento de los bloques de audio, la conservación del estado de los filtros y la gestión de errores. El backend MeanVC2 se conectó al arranque del plugin y a las llamadas de audio. También experimentamos con una aplicación de escritorio aparte, pero se quedó en fase de vista previa, sin micrófono virtual completo.

Otra fuente de problemas era la diferencia entre el runtime nativo y el motor neuronal. Los filtros DSP podían funcionar mientras las voces fallaban por un entorno de Python o por un modelo que faltaba, y al revés. Acabamos separando los procesos para evitar que un cambio de filtro provocara reinicializaciones innecesarias.

Fue también ahí donde empezamos a tratar los mensajes de error como una función de verdad. "Neural backend not connected yet" no bastaba para entender si el problema venía de una descarga, de una sesión de ONNX o del propio proceso. Hacían falta diagnósticos aprovechables, no simplemente un botón que no hace nada.

## Miércoles 9: la release y el último crash

El miércoles por la mañana por fin teníamos una integración que funcionaba en Windows. Las voces neuronales pasaban, la interfaz respondía, los recursos se instalaban automáticamente. Pero al verificar los DSP, Space Bunny hacía que el servidor nativo cerrara con un código 3.

Tras inspeccionar el arranque, encontramos la dependencia oculta: el servidor DSP seguía inicializando Skye con los antiguos modelos de Discord, mientras que el plugin usaba ahora MeanVC2 para las voces. Eliminamos esa inicialización innecesaria, conservamos los efectos DSP y regeneramos los binarios.

La release **v1.0.1** se publicó después con sus archivos para Windows, Linux y macOS, los recursos de MeanVC2 y las sumas de comprobación. El plugin se volvió a probar en Windows y luego se anunció públicamente.

Al final, estos cinco días no consistieron en escribir quince filtros y una interfaz de un solo tirón. Alternamos recuperación de archivos, ingeniería inversa, mediciones, escucha, prototipos desechados, correcciones de bajo nivel, pruebas con Wine, integración en Discord y empaquetado. Y todavía quedan caminos abiertos. Es justamente eso lo que hace que este proyecto merezca la pena contar.


## Flamingo v1.0.1

El **9 de diciembre de 2026** publicamos [Flamingo v1.0.1](https://github.com/fox3000foxy/Flamingo/releases/tag/v1.0.1), con el motor nativo y el plugin de Vencord documentados. El repositorio es público: [fox3000foxy/Flamingo](https://github.com/fox3000foxy/Flamingo).

No es un plugin oficial de Discord, ni una garantía de que cada filtro sea idéntico bit a bit al de 2025. El plugin de Vencord se instala actualmente como *userplugin* para compilar con Vencord, no como una extensión autónoma instalable con un clic. Y los modelos neuronales usan nuestro backend MeanVC2.

Pero el resultado está ahí: pasamos de recuerdos de filtros desaparecidos y de un catálogo antiguo a un proyecto en C++ con efectos de audio, voces, una interfaz y releases multiplataforma.

Lo que más me marcó no fue siquiera la cantidad de código escrita en pocos días. Sino el número de veces que tuvimos que volver a las pruebas: un hash, un manifiesto, una llamada nativa, un WAV, una medición, una prueba en Windows. Sin eso, nos habríamos podido confundir fácilmente entre "produce sonido" y "hemos recuperado el funcionamiento original".

Y queda aún mucho por hacer: mejorar la fidelidad acústica, reducir la latencia, consolidar las pruebas y seguir entendiendo los detalles del motor histórico. Pero para una primera versión utilizable, ya es un buen paso.

---

*Fuentes técnicas: [repositorio Flamingo](https://github.com/fox3000foxy/Flamingo), [release v1.0.1](https://github.com/fox3000foxy/Flamingo/releases/tag/v1.0.1), [manifiesto histórico del módulo](https://github.com/xhyrom/discord-datamining/blob/a93b84477393985cdee4e32d15998b2b278cd238/data/client/channels/stable/host/modules/discord_voice_filters/info.json). Los modelos y recursos históricos siguen sujetos a los derechos de sus titulares.*
