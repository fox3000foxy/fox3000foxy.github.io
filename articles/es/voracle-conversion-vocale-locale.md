---
title: "Voracle: convertir la voz localmente, del laboratorio a Android y Chromium"
description: "Cómo prolongué las investigaciones de audio de Flamingo hacia la conversión de voz local con MeanVC2, Vocos, Android y Chromium."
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
author_sig: "CMPeronDZy+QwoblP+g2EFcrTkJVOQURqr7HEAj2yhNXdRYeued3nbMdUiweg00bd4whm5cSmJFew8cSRFP2VA=="
---

Un filtro de voz puede parecer sencillo desde fuera: se elige una voz, se habla y el sonido cambia. Pero entre un modelo que genera un WAV y una conversión agradable en tiempo real hay que coordinar muchas cosas: las frecuencias de muestreo, las ventanas de procesamiento, los estados recurrentes del modelo, los búferes, los dispositivos de audio y los límites de la plataforma.

[Voracle](https://github.com/fox3000foxy/Voracle) es mi proyecto para explorar esta conversión de voz localmente, en Android y Chromium. Se apoya en el trabajo de investigación que conté en [mi artículo sobre Flamingo](/blog/comment-j-ai-reconstruit-les-filtres-vocaux-discord), pero es importante distinguir ambos proyectos. Flamingo buscaba identificar e integrar filtros de voz vinculados a Discord. Voracle es una aplicación de conversión local con un motor MeanVC2 y un vocoder Vocos en la versión descrita por su repositorio público.

Esta diferencia importa. Reutilizar ideas, métodos de prueba o experiencia adquirida en un proyecto no significa que los modelos, las voces y los flujos sean idénticos. Precisamente quiero presentar Voracle a partir de lo que hace y de lo que sigue siendo experimental, sin atribuirle una fidelidad que no reivindica.

## El objetivo: mantener el procesamiento en el dispositivo

![Canalización local de Voracle: los bloques del micrófono pasan por preprocesamiento, conversión MeanVC2, reconstrucción Vocos y búfer.](assets/editorial/voracle-architecture.svg)

*Android y Chromium comparten las etapas generales, pero tienen rutas de audio propias.*


La promesa central de Voracle es que la inferencia de audio se ejecuta localmente. El micrófono alimenta el motor instalado en el dispositivo; las muestras transformadas se envían después al monitorizado o al punto de entrada de audio previsto por la plataforma.

Esto evita enviar cada bloque de voz a un servidor remoto para convertirlo. Es interesante por la latencia, para experimentar sin conexión en Android y para limitar la transferencia de audio. No significa que nunca haya descargas: en la extensión de Chromium, los modelos se descargan la primera vez que se usan y se conservan en la caché verificada del navegador.

El esquema general es el siguiente:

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

El flujo puede variar según el cliente. El motor nativo de Android, la extensión de Chromium y el estudio web experimental no tienen por qué compartir los mismos filtros, remuestreadores o estrategias de búfer. Una arquitectura común no implica que el comportamiento sea idéntico bit a bit.

## El trabajo que empezó con Flamingo

En [el artículo dedicado a Flamingo](/blog/comment-j-ai-reconstruit-les-filtres-vocaux-discord), describo las dificultades que encontré al intentar comprender filtros de audio, comparar resultados y convertir una investigación en una integración utilizable. Una de las lecciones más importantes fue que un resultado sonoro no basta para demostrar que el sistema funciona en tiempo real o reproduce exactamente una referencia.

Un WAV puede sonar plausible y ocultar un desfase entre bloques. Una prueba de rendimiento puede mostrar un buen tiempo medio y, aun así, presentar cortes durante la reproducción. Una semejanza percibida al oído puede resultar interesante sin demostrar que se haya recreado la implementación original.

Voracle mantiene esa cautela metodológica, pero no continúa la restauración del flujo neuronal original de Discord. Los perfiles de voz y los modelos MeanVC2/Vocos conforman un backend distinto. La función del proyecto es ofrecer una conversión de voz utilizable dentro de los límites de sus plataformas, no afirmar que cada voz corresponda exactamente a un filtro histórico.

## ¿Por qué Android y Chromium?

Me interesan especialmente los proyectos que hacen accesible una experiencia de audio sin obligar a todo el mundo a instalar un complejo servidor Python. Android y Chromium ofrecen dos entornos muy distintos para conseguirlo.

En Android, el motor C++ está integrado en la aplicación. El README describe una captura mono a 48 kHz en bloques de 20 ms, con inferencia en CPU y un servicio en primer plano que mantiene el flujo de audio cuando cambia el estado de la actividad. La aplicación puede monitorizar el resultado localmente. También ofrece ajustes que afectan al procesamiento y la reproducción, como el volumen, los parámetros de conversión y la reducción de ruido, según la versión.

En Chromium, la extensión puede actuar como un micrófono virtual dentro del navegador para los sitios que permiten seleccionar explícitamente su entrada de audio. No es un dispositivo global del sistema. Hay que extraerla en una ubicación estable, activar el modo de desarrollador para cargarla, conceder acceso al micrófono y elegir Voracle en el sitio correspondiente. La compatibilidad también depende del sitio y de cómo enumera las entradas de audio.

Estos detalles quizá parezcan menos emocionantes que un diagrama de un modelo, pero determinan si alguien puede usar realmente el proyecto. «Funciona en el navegador» no significa «funciona en todas las aplicaciones del ordenador».

## Los bloques de audio y la continuidad

El sonido en directo llega de forma continua, pero los modelos trabajan con ventanas discretas. Hay que acumular suficientes muestras para formar una ventana, conservar los estados entre llamadas y reconstruir una salida que no dé la impresión de reiniciarse con cada bloque.

En el código de audio de Voracle, la ruta del navegador utiliza un AudioWorklet para capturar y reproducir muestras. El trabajo de conversión se delega a un worker, mientras un búfer circular absorbe las diferencias de ritmo entre la entrada y la salida. El worklet registra, entre otras cosas, los subdesbordamientos, las muestras perdidas y la cantidad de audio pendiente.

El búfer previo es un compromiso. Si es demasiado corto, una inferencia algo lenta puede causar falta de datos y un hueco audible. Si es más largo, la reproducción resulta más estable, pero aumenta la latencia. Un ajuste muy ligero de velocidad puede ayudar al búfer a volver a su objetivo, pero no sustituye una inferencia suficientemente rápida ni un procesamiento que preserve correctamente los límites entre bloques.

El motor también conserva información entre varias llamadas: cachés del modelo, contexto de audio reciente, solapamiento de ventanas y estado del vocoder. Reiniciarlos con demasiada frecuencia puede romper la continuidad. Por el contrario, conservarlos de manera incoherente puede mezclar dos sesiones o dos configuraciones. Por eso, cambiar de voz, modelo o parámetros debe tratarse como una transición del flujo y no como un simple cambio de etiqueta en la interfaz.

## RTF: útil, pero no suficiente

Para medir el rendimiento de audio utilizo, entre otras métricas, el RTF, o *Real-Time Factor*. Se calcula dividiendo el tiempo de cómputo por la duración del sonido procesado. Un RTF de 0,5 significa que un segundo de audio requirió aproximadamente medio segundo de cálculo en las condiciones de la medición. Por lo general, hace falta un RTF inferior a 1 para seguir el tiempo real, pero eso no garantiza una escucha fluida.

Hay que tener en cuenta la latencia hasta la primera muestra, la distribución de los tiempos de procesamiento, el búfer previo, las pausas del runtime y las tareas simultáneas del teléfono. Un motor con un RTF medio de 0,8 todavía puede sufrir picos que superen el tiempo disponible para procesar un bloque. Una buena puntuación con un archivo completo tampoco indica cómo se comporta la aplicación cuando se apaga la pantalla o el sistema gestiona el acceso al micrófono.

El servidor nativo expone mediciones del tiempo de procesamiento y del RTF para los bloques de audio, lo que ayuda a observar estos fenómenos. Las cifras dependen del modelo, el número de pasos, el dispositivo y la configuración. Por eso no las presento como una promesa universal de «conversión en tiempo real en cualquier teléfono».

La continuidad también es una propiedad perceptiva. Hay que escuchar los ataques de las palabras, los silencios, los cambios de tono y las transiciones entre bloques. Es exactamente el tipo de matiz que aprendí a tomarme en serio durante los experimentos descritos en Flamingo.

## El experimento WASM: una vía, no una equivalencia garantizada

El repositorio también incluye trabajos en torno a un estudio WebAssembly. Esta vía es apasionante porque ejecuta grafos ONNX en el navegador sin requerir una instalación nativa convencional. El estudio carga un worker dedicado, ejecuta las etapas del modelo y conecta el resultado a una interfaz de monitorización.

Pero la documentación del repositorio lo deja claro: esta variante es experimental. Los filtros de entrada y el remuestreo de salida no son los mismos que los del motor nativo, y no se ha verificado la paridad de audio con este último. La prueba WASM puede ejecutar por separado varios grafos con entradas sintéticas y comprobar que las salidas sean finitas. Esto confirma que, en esta prueba, los grafos producen números aprovechables. Por sí solo, no valida una conversión completa, la fidelidad acústica ni una experiencia de micrófono en directo idéntica a la del motor C++.

Me gusta recordar esta distinción: «el modelo se ejecuta en WASM» es una etapa; «todo el flujo funciona como el nativo» es otra. Hay que conectar los estados de streaming, el remuestreo, la reconstrucción del vocoder, los búferes y muestras de audio controladas antes de poder llegar a una conclusión más amplia.

## La limitación del micrófono virtual en Android

Android introduce otra restricción aún más visible: el sistema controla el acceso al micrófono y la gestión de conflictos entre aplicaciones. La aplicación puede capturar sonido y reproducirlo localmente, pero inyectar un micrófono virtual en otra aplicación no es una capacidad genérica disponible del mismo modo en todos los dispositivos.

El repositorio describe una ruta virtual experimental para ciertos dispositivos Samsung, con Shizuku y una acción explícita para armar e iniciar el flujo. Incluso en ese contexto, Android puede gestionar las sesiones de captura de forma que impida capturar audio simultáneamente. El README advierte que esta ruta no está garantizada en todos los dispositivos que, a primera vista, parecen compatibles.

Por tanto, esta función no se debe presentar como una salida de audio universal del sistema. La monitorización local es una función distinta. La ruta del micrófono virtual es experimental, depende del dispositivo y de sus políticas de captura, y no elimina esas restricciones. Se recomienda usar auriculares durante las pruebas de monitorización para evitar la realimentación acústica.

## Modelos, caché y distribución

Los modelos son una parte importante de la experiencia. En la extensión de Chromium, el primer uso descarga aproximadamente 176 MiB de modelos desde GitHub. Después, los archivos se reutilizan desde una caché local y se verifican sus huellas. Es más cómodo que pedir a los usuarios que recuperen cada modelo manualmente, pero implica una descarga inicial considerable.

La versión publicada para Android incluye los modelos en el APK y, por tanto, puede funcionar sin conexión una vez instalada. Esta comodidad aumenta el tamaño del paquete. Para compilar desde el código fuente, hay que preparar los modelos y los embeddings que espera el motor. Los grafos, las voces, los embeddings y las bibliotecas de terceros pueden tener licencias distintas: hay que revisar los avisos antes de redistribuir archivos.

El repositorio público contiene el código del motor nativo, la aplicación Android, la extensión de Chromium, el catálogo y los experimentos web. También describe las precauciones para las versiones publicadas y los límites de compatibilidad. Me parece importante no confundir la accesibilidad del software con un derecho automático a redistribuir todos los pesos de los modelos.

## Qué está publicado y qué queda por explorar

Voracle está disponible públicamente e incluye instrucciones concretas de instalación para Android y Chromium. El repositorio y sus versiones se pueden consultar en [GitHub](https://github.com/fox3000foxy/Voracle). Eso no convierte todas las vías presentes en el árbol de trabajo en funciones validadas.

El cliente de Chromium publicado puede usar un micrófono virtual dentro del navegador, con los límites de selección y compatibilidad ya mencionados. La aplicación Android ofrece conversión y monitorización locales en los dispositivos objetivo; su APK inicial está firmado en modo debug, no es un paquete de Play Store firmado para producción. La ruta virtual de Samsung sigue siendo un experimento condicionado.

El estudio WASM autónomo también se define como experimental. Las pruebas que ejecutan grafos por separado no constituyen una validación completa del flujo. Las variantes nativas y WASM no ofrecen automáticamente la misma calidad, latencia ni comportamiento de búfer.

Prefiero dejar clara esta separación. Un README que distingue lo publicado de lo que sigue en curso ofrece a todo el mundo una base mejor para probar, contribuir o elegir otra solución. Es menos espectacular que una promesa absoluta, pero mucho más útil.

## Un experimento local que sigue abierto

Lo que me gusta de Voracle es el reto de integrar una cadena de audio moderna en entornos cotidianos. Se pueden estudiar los componentes, probar el motor nativo, comparar la aplicación de Android e inspeccionar los experimentos del navegador. Las decisiones no están ocultas tras una API remota de conversión: aparecen en el código público y la inferencia principal se ejecuta localmente.

El proyecto no elimina los compromisos. Los modelos ocupan espacio, los teléfonos tienen recursos limitados, el navegador impone sus reglas de captura y Android conserva el control del micrófono. Las ofertas de alojamiento y las descargas también tienen límites; «código abierto» no significa «infraestructura ilimitada» ni «todos los modelos están libres de condiciones».

Para mí, la visión sigue siendo motivadora: hacer más accesible la conversión de voz, mantener el procesamiento local en la medida de lo posible y documentar lo que realmente funciona. La experiencia adquirida con Flamingo proporcionó un valioso terreno de aprendizaje, pero Voracle es ahora un proyecto distinto, con sus propios motores, interfaces y limitaciones.

El código fuente, la documentación y las versiones están en [fox3000foxy/Voracle](https://github.com/fox3000foxy/Voracle). Para conocer el punto de partida de mi investigación sobre audio, consulta también [el artículo sobre Flamingo](/blog/comment-j-ai-reconstruit-les-filtres-vocaux-discord).
