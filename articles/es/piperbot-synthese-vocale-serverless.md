---
title: "PiperBot: hacer que un bot de Discord hable con síntesis de voz serverless"
description: "De la caché ONNX persistente en una máquina a una API Piper en WebAssembly y, después, a un endpoint de Discord en Cloudflare Workers."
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
author_sig: "P/xg+Xn9KvIQU5orWy75rn5cXfvcO8VMp2fnl4ZFRS2C2sPAWNY5SitemGbRkAg35t29PaZmWIY/xluxFbaIzA=="
---

Un bot de Discord que transforma texto en un archivo de audio parece algo casi trivial. Sin embargo, detrás de un comando como `/infer run` se esconden varios problemas: descubrir voces, descargar modelos, fonemizar el texto, ejecutar ONNX, crear un WAV y, por último, enviar el archivo a Discord sin dejar una máquina ocupada permanentemente.

Ese es el recorrido que exploré con [PiperBot](https://github.com/fox3000foxy/piperbot). El proyecto empezó como un bot en TypeScript que usa un motor Piper nativo con una sesión ONNX mantenida en memoria. Después incorporó una API HTTP y, más tarde, una variante serverless en la que el motor y el bot de Discord se distribuyen en dos entornos distintos.

La cronología resulta bastante reveladora. El 15 de octubre ya buscaba evitar reiniciar todo el motor en cada síntesis. Al día siguiente apareció la API HTTP. El 14 de noviembre probé una vía completamente distinta: fonemización eSpeak en WebAssembly, inferencia ONNX WASM en Vercel e interacciones de Discord verificadas en un Cloudflare Worker.

![Rutas de PiperBot: inferencia Piper nativa en cola o interacciones de Discord mediante un Worker y una API WASM.](assets/editorial/piperbot-architecture.svg)

*Las rutas tienen distintos compromisos de ejecución, despliegue y caché.*

## Primera etapa: no reiniciar Piper con cada frase

La primera versión del bot es un proceso persistente en TypeScript que usa `discord.js`. Ofrece comandos como `/infer run`, `/models`, `/dataset list` y `/help`. Una persona elige un modelo, introduce texto y puede ajustar varios parámetros de síntesis: `length_scale`, `noise_scale`, `noise_w`, el speaker para modelos con varias voces, el silencio entre frases o el volumen.

La cuestión central era el ciclo de vida del motor. Una forma sencilla de invocar Piper consiste en iniciar un proceso nuevo para cada texto. Funciona, pero repite operaciones costosas: el arranque, la carga del modelo y la inicialización del runtime. En cambio, la integración nativa `pipertts` mantiene abierta una sesión ONNX. El registro del proyecto recogió una inferencia en caliente de unos 260 ms, frente a los aproximadamente 2,5 segundos de la estrategia de iniciar el CLI usada como referencia. Este resultado corresponde a ese contexto y esa configuración; no es una prueba de rendimiento general de Piper.

Los modelos se resuelven desde el catálogo de voces y se descargan bajo demanda desde Hugging Face. Los archivos se guardan en la RAM, en `/dev/shm` cuando está disponible. Una caché conserva la voz utilizada durante cinco minutos de inactividad; después, la expulsión elimina los archivos correspondientes. Así se evita mantener todos los modelos en memoria sin límite y, a la vez, se aceleran las solicitudes repetidas.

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

Elegí una cola FIFO que procesa una sola síntesis a la vez. Es una limitación deliberada, no una técnica de paralelización. Hace que la carga sea más predecible y evita que varias inferencias pesadas compitan dentro del mismo proceso. A cambio, las solicitudes tienen que esperar su turno. El bot establece un tiempo de espera en cola de 60 segundos: si una solicitud supera ese plazo antes de empezar, se cancela en lugar de quedarse bloqueada indefinidamente.

## Una pequeña API para separar Discord del motor

El 16 de octubre, el repositorio incorporó una API HTTP local. Expone, entre otras, las rutas `/health`, `/models`, `/speakers` y `/synthesize`. Esto separa dos responsabilidades: una interfaz de Discord gestiona las interacciones y presenta los resultados; un servicio de inferencia genera el audio.

Este desacoplamiento resulta útil incluso antes de hablar de serverless. La API se puede probar con independencia del bot y también responder a clientes distintos de Discord. Para sintetizar, el handler resuelve el modelo, valida el texto y transmite las opciones a la voz cargada. La respuesta es directamente un WAV, mientras que un encabezado indica el tiempo de inferencia.

La cola sigue siendo secuencial. No es un detalle de implementación que quiera ocultar: si el servicio recibe más trabajo del que puede procesar, aumenta la latencia. Una cola debe tener una estrategia para gestionar la saturación y un presupuesto operativo, no limitarse a acumular solicitudes.

En esta fase, el bot y la API viven en un proceso que hay que iniciar y mantener. Para un proyecto personal puede ser razonable. Pero también quería comprobar si era posible trasladar el procesamiento a funciones que se activan bajo demanda.

## La vía de Vercel: compilar los componentes en lugar de iniciar Piper

El repositorio [piper-vercel](https://github.com/fox3000foxy/piper-vercel) explora otra arquitectura. En lugar de cargar el módulo nativo, la función de Vercel usa un fonemizador eSpeak compilado en WebAssembly y luego `onnxruntime-web` con el backend WASM para ejecutar el modelo Piper.

El flujo queda así:

```text
Texte
  -> eSpeak / piper-phonemize en WASM
  -> phonèmes IPA
  -> identifiants du modèle
  -> ONNX Runtime Web en WASM
  -> échantillons PCM
  -> WAV
```

Ha hecho falta trabajo para pasar de «WASM está disponible» a «el paquete funciona tal cual en una función serverless». El paquete de fonemización también incluye un puente nativo `.node`, que no corresponde al runtime objetivo. Por eso el código usa la interfaz WASM sin cargar ese puente, inicializa explícitamente los datos de eSpeak y copia su árbol de directorios en `/tmp`, que permite escritura en este entorno.

El historial muestra los pasos sucesivos: primera inferencia Piper en WASM, cambio a un fonemizador exclusivamente WASM, incorporación de todos los datos de eSpeak y, después, compatibilidad con varios modelos y voces. Los archivos WASM y los datos de fonemización se incluyen en el bundle de la función. En cambio, los modelos se resuelven desde el catálogo y se descargan de Hugging Face cuando hacen falta.

El código mantiene sesiones ONNX en memoria con una caché LRU limitada a dos voces. Por tanto, la memoria no es ilimitada, y una función que se inicia en frío puede tener que descargar e inicializar un modelo antes de sintetizar. En un entorno cuya vida útil es variable, una caché en memoria es una optimización oportunista: acelera las solicitudes en caliente, pero no se debe suponer que sobrevivirá a cada invocación.

La API también convierte PCM a WAV. Incluye un encabezado RIFF, formato mono de 16 bits y una frecuencia de muestreo proporcionada por la configuración del modelo. Esta implementación no genera el audio progresivamente: la inferencia produce el resultado y, después, el handler devuelve el archivo completo.

## Un Worker para recibir las interacciones de Discord

La tercera pieza es [piper-interactions-worker](https://github.com/fox3000foxy/piper-interactions-worker), un Worker de Cloudflare con Hono. En vez de mantener una conexión Gateway persistente, la integración usa la URL del endpoint de interacciones de Discord. Discord envía los eventos HTTP al Worker.

El elemento clave es la verificación Ed25519. El Worker lee el cuerpo sin procesar y los encabezados de firma, y después verifica la firma con la clave pública de Discord antes de analizar y procesar la interacción. Este paso permite rechazar las solicitudes que no procedan del mecanismo firmado esperado. No evita tener que proteger otros secretos de configuración, como el token de la aplicación o el acceso a la API de inferencia.

Para un comando, el Worker responde rápidamente con un acuse de recibo diferido y luego inicia el resto del trabajo con `waitUntil`. Obtiene la definición del modelo a través de la API, envía el texto y los parámetros al endpoint de síntesis, recupera los bytes del WAV y modifica la respuesta de Discord mediante su webhook. En esta arquitectura, el Worker no ejecuta el modelo: orquesta una API de síntesis alojada en Vercel.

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

Las respuestas de `/models` y `/dataset` se pueden paginar con botones. El estado de paginación se codifica en el `custom_id` del botón, en vez de guardarse en una sesión de aplicación persistente. Eso no significa que no haya ningún rastro del historial: el resultado contiene un rastro codificado con caracteres invisibles que el botón «Stats» puede descodificar para mostrar datos como el modelo, el speaker, algunos parámetros y la duración total.

Es una idea curiosa, pero hay que explicarla con precisión. No es una base de datos duradera ni una técnica de privacidad. La información viaja en el contenido de la interacción y permanece asociada al mensaje de Discord. El mecanismo evita mantener una tabla de sesiones en el Worker para ese estado de presentación.

## La conexión con otro experimento serverless

Esta arquitectura me recuerda a [Konosuba RPG](/blog/konosuba-rpg), que describí en otro artículo. En ambos casos, Discord puede enviar interacciones HTTP firmadas a un endpoint, y la aplicación evita depender de un proceso que mantenga una conexión Gateway permanente. Los dos proyectos ilustran cómo crear interacciones sin estado de aplicación persistente para cada clic.

La comparación termina donde empiezan las diferencias de necesidades. Konosuba RPG vuelve a calcular un estado de combate y genera una imagen; PiperBot solicita una inferencia de audio a otro servicio y devuelve un archivo. No afirmo que Konosuba RPG use PiperBot ni este flujo de TTS. Es una analogía arquitectónica en torno a las interacciones HTTP, no una dependencia técnica entre ambos proyectos.

## Los compromisos de serverless

Serverless cambia la forma de la infraestructura, no las limitaciones físicas. Una función en frío debe cargar su entorno, quizá recuperar un modelo e inicializar un motor WASM. Una función en caliente puede reutilizar una caché en memoria, pero ese comportamiento no equivale a almacenamiento garantizado. Además, un modelo pesado puede aumentar el tiempo de descarga, la memoria necesaria y el tamaño de los artefactos.

También hay que pensar en la concurrencia. La primera versión nativa serializaba explícitamente las síntesis en una FIFO. En la API serverless, la caché de voces y la función de inferencia viven en un entorno que se puede reutilizar, pero eso no debe convertirse en una promesa de serialización global ni de memoria compartida entre instancias. Las plataformas pueden crear varias instancias independientes, y se aplican las cuotas y los límites de cada plan.

Por eso no quiero presentar este montaje como una infraestructura gratuita e ilimitada. Los planes gratuitos facilitan la experimentación, pero tienen presupuestos, condiciones y límites que pueden cambiar. Los modelos descargados consumen red, las ejecuciones consumen capacidad de cálculo y Discord impone sus propias restricciones de respuesta y tamaño de los archivos adjuntos.

También quedan cuestiones de protección de datos. En el flujo serverless, el texto que se va a sintetizar pasa por la API de Vercel, que lo envía al motor. No se deben enviar datos sensibles sin analizar el despliegue, los registros y las condiciones de los proveedores. Que la función sea efímera no garantiza por sí solo que el contenido nunca se haya registrado.

## Lo que me gusta de este proyecto

PiperBot reúne decisiones muy distintas alrededor de una idea accesible: permitir explorar voces creadas por la comunidad y probarlas directamente en Discord. El proceso nativo persistente muestra las ventajas de mantener los modelos cargados. La API HTTP enseña cómo desacoplar la interfaz del motor. El prototipo de Vercel demuestra que se puede sustituir un puente nativo por componentes WebAssembly, a costa de otra ruta de integración. El Worker muestra que un bot puede procesar interacciones sin mantener una conexión permanente.

No son tres versiones intercambiables. La versión nativa es un bot de TypeScript con una dependencia de ejecución persistente. La API local añade un punto de integración. La versión de Vercel y Cloudflare reparte el procesamiento entre varios servicios. Cada opción desplaza los compromisos: memoria, arranque en frío, descarga de modelos, mantenimiento y visibilidad de los datos.

Prefiero mostrar estos compromisos en lugar de vender el eslogan «serverless». Una arquitectura sin un servidor de aplicación permanente puede resultar práctica, pero las funciones siguen necesitando capacidad de cálculo, los modelos tienen que venir de algún sitio y alguien debe mantener el conjunto.

Estos son los repositorios para seguir las distintas piezas del proyecto: [PiperBot](https://github.com/fox3000foxy/piperbot), [API de síntesis de Vercel](https://github.com/fox3000foxy/piper-vercel) y [endpoint de Discord en Cloudflare](https://github.com/fox3000foxy/piper-interactions-worker). Los historiales del 15 y 16 de octubre y, después, del 14 de noviembre muestran claramente que la arquitectura no apareció de golpe. Ese recorrido de experimentación es precisamente lo que me interesa.
