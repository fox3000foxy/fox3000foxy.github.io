---
title: "LeanMCP: dotar a una IA de capacidades agénticas sin darle las llaves del sistema"
description: "Por qué empecé con un servidor MCP en Python y luego lo reescribí en C++20: arquitectura, sesiones, workers limitados y límites de seguridad."
date: 2026-12-09
tags:
  - linux
  - mcp
  - cpp
  - open-source
  - security
authors:
  - fox3000foxy
author_pubkey: "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEoFS9I15CAZojXYc6NMqggEYGct9o9b3JnWdXWOtlzgs2lclmqw8adtWgXUeeBMRHvm5LoajQ+OcImaAyA8jwYA=="
author_sig: "UgDfWKNUtqjy9cUd+jGaVMtyDIllt0vZ10uqXlQmRb4v4pPdtdfuBDOriQkfoEZlfwq1tI8BrWTVkSHv1+Bxuw=="
---

Una IA que sabe explicar un comando de Linux resulta práctica. Una IA que puede consultar el estado de una máquina y ejecutar algunas operaciones bien definidas pertenece a otra categoría de herramientas. Mi objetivo inicial era casi paradójico: dotar a una IA de capacidades agénticas sin instalar una colección de herramientas específicas en el cliente. El [Model Context Protocol](https://modelcontextprotocol.io/) permite trasladar esas capacidades a un servidor explícito. Esa es la idea detrás de [LeanMCP](https://github.com/fox3000foxy/LeanMCP): conectar un asistente compatible con MCP con diagnósticos de Linux, sin empezar por darle un shell sin límites.

Me planteé una pregunta bastante sencilla: ¿se puede hacer que una IA sea más útil en una máquina real sin convertir el servidor en una puerta trasera? La respuesta no es «basta con usar MCP». El protocolo proporciona una interfaz para descubrir e invocar herramientas. Los permisos, la autenticación, los límites de ejecución y la selección de herramientas siguen siendo decisiones de diseño.

El proyecto todavía es experimental. Prefiero decirlo desde el principio, porque hay una diferencia considerable entre una demostración interesante y un servicio listo para exponerse en Internet.

## Darle herramientas, pero ¿cuáles?

![Arquitectura de LeanMCP: solicitudes MCP autenticadas eligen acciones de diagnóstico explícitas ejecutadas con comandos fijos y workers limitados.](assets/editorial/leanmcp-architecture.svg)

*Los límites de los workers acotan recursos, pero no crean un sandbox.*


La palabra «agéntico» puede dar la impresión de que una IA obtiene de pronto acceso general al ordenador. No tiene por qué ser así. Un servidor MCP puede anunciar una lista explícita de funciones, cada una con parámetros y un alcance definidos. A continuación, el cliente puede pedir que se ejecute una de ellas.

En LeanMCP, el punto de partida es el diagnóstico de una máquina Linux. Se pueden exponer datos como el espacio en disco, la memoria, el kernel, los procesos, ciertos servicios o incluso el estado de máquinas virtuales cuando están disponibles los comandos correspondientes. La lista integrada de comandos transforma un nombre de acción conocido en un programa y unos argumentos determinados. Este modelo es muy distinto de pasar una cadena arbitraria a `/bin/sh`.

```text
Assistant
   |
   | requête MCP authentifiée
   v
LeanMCP
   |
   +--> outil de diagnostic explicitement listé
   |
   +--> réponse structurée
```

Así pues, el servidor no tiene que adivinar qué significa «revisar la máquina». Expone operaciones con nombre cuya implementación se puede revisar. Es un límite útil: el asistente elige entre las capacidades disponibles, pero el servidor conserva la responsabilidad de decidir qué acepta y cómo lo ejecuta.

## El primer prototipo estaba escrito en Python

La historia comienza con una versión en Python basada en FastMCP y Uvicorn. Me permitió montar rápidamente el transporte HTTP, la gestión de MCP y herramientas de diagnóstico concretas. El repositorio de referencia siguió siendo un prototipo independiente, sin un historial Git público aprovechable; por tanto, los detalles de esa primera etapa proceden de su código y su README, no de una cronología de commits.

Esta versión usaba Streamable HTTP, una URL `/mcp` y un token enviado como parámetro de consulta. El servidor comparaba el token y podía exponer varias herramientas: enumerar comandos, ejecutar una acción predefinida, inspeccionar elementos temporales y proponer una limpieza con vista previa. También existía una herramienta de shell arbitraria como opción habilitada expresamente, con una advertencia clara sobre sus privilegios.

El prototipo también puso de manifiesto una dificultad operativa: el proceso de Python y su entorno de dependencias tenían un coste de memoria notable para un servicio que, sobre todo, debía esperar solicitudes. En una medición histórica, el RSS combinado de Python y `uv` rondaba los 97 MiB. Esa cifra describe esa instalación y esa medición, no una regla general sobre Python ni una comparación controlada entre implementaciones. Pero bastó para que quisiera probar una versión nativa más pequeña.

El objetivo no era demostrar que C++ siempre es mejor. Sobre todo, quería entender qué necesitaba realmente el servidor, limitar las dependencias de ejecución y comprobar si una implementación más directa encajaba mejor con la función de un pequeño servicio Linux.

## La reescritura en C++20

El repositorio público [LeanMCP](https://github.com/fox3000foxy/LeanMCP) contiene una implementación en C++20 que utiliza, entre otras cosas, json-c y OpenSSL. El servidor abre un socket local, procesa solicitudes HTTP, verifica el token y se comunica mediante JSON-RPC/MCP. El código es breve en comparación con una pila web completa en Python, pero «breve» no significa automáticamente «seguro» ni «completo».

El binario nativo observado en el árbol de trabajo ocupa unos 136 KiB. Es el tamaño de un ejecutable concreto, compilado con una configuración concreta. No es el tamaño de la instalación completa ni incluye las bibliotecas compartidas, los archivos de configuración, los comandos del sistema invocados o las herramientas de desarrollo. La cifra de 9,3 MiB mencionada para el RSS nativo procede de una medición histórica y no debe confundirse con el tamaño del binario. Son valores que responden a preguntas distintas.

![Observaciones históricas de RSS de LeanMCP: Python con uv rondaba 97 MiB y C++ nativo registró 9,3 MiB.](assets/editorial/leanmcp-rss-observations.svg)

*No fue una medición controlada ni una comparación en igualdad de condiciones.*

Del mismo modo, las observaciones de memoria de Python y C++ no constituyen una prueba de rendimiento reproducible «en igualdad de condiciones». Las versiones, los procesos incluidos, las bibliotecas cargadas, las sesiones y el momento de la medición pueden cambiar el RSS. Las considero indicios que motivaron un prototipo, no una promesa de mejora para cualquier despliegue.

Otra diferencia importante es que el servidor nativo inicia ejecutables indicando su ruta y argumentos explícitos para las acciones predefinidas. Algunos controles tienen límites: se restringe el número de conexiones simultáneas, las sesiones caducan tras un periodo de inactividad y la tabla de sesiones tiene una capacidad máxima. Estos límites hacen que el comportamiento sea más predecible ante errores o un uso excesivo. No constituyen una defensa completa contra un atacante.

## Las sesiones MCP no son un detalle menor

Un servidor MCP Streamable HTTP no se limita a recibir una solicitud JSON y devolver JSON. Durante la inicialización se negocia una versión del protocolo y puede crearse una sesión que el cliente deberá reutilizar. Después hay que gestionar correctamente los encabezados, los identificadores de sesión, las notificaciones, las llamadas a herramientas y las respuestas.

Los commits públicos cuentan algunos de los problemas que surgieron. Tras el primer esqueleto, tuve que corregir la gestión de varios encabezados `Accept`, procesar correctamente Unicode en JSON y limitar el crecimiento de las sesiones mediante expiración y desalojo LRU. Otro arreglo abordó el bloqueo de las tuberías y la saturación de los workers cuando un proceso hijo mantenía abiertos los descriptores.

Es fácil restar importancia a estos detalles cuando solo se mira una demostración en la que funciona `tools/list`. Un cliente real puede reutilizar una sesión, enviar solicitudes simultáneas, desconectarse durante el procesamiento o transmitir un encabezado con un formato inesperado. Una implementación debe responder adecuadamente a esas situaciones o documentar con claridad qué aspectos aún no admite.

La versión actual sigue siendo una versión preliminar experimental. El README público todavía enumera limitaciones del protocolo y pruebas pendientes, en particular en torno a las cancelaciones, la robustez de HTTP y ciertos escenarios de limpieza. Haber probado un cliente oficial o ChatGPT no significa que todos los clientes MCP, todas las versiones del protocolo y todas las configuraciones sean compatibles.

## Un worker limitado no es una sandbox

Cuando un servicio inicia procesos, hay que controlar al menos tres aspectos: qué se puede ejecutar, cuánto tiempo puede durar y cuántos recursos puede consumir. La lista de acciones constituye una primera barrera. Los plazos y los límites de salida reducen algunos riesgos de bloqueo. Los workers limitados evitan que cada conexión genere un número ilimitado de hilos.

Pero un límite en la aplicación no aísla el proceso. Una herramienta ejecutada por LeanMCP hereda los permisos de la cuenta que ejecuta el servidor. Si esa cuenta puede leer un archivo, escribir en un directorio o acceder a un socket local, una herramienta podría hacer lo mismo. Ejecutar un programa sin privilegios de root es una buena práctica para reducir privilegios, pero no crea una sandbox.

Y, sobre todo, la opción de shell es de otra naturaleza que las acciones predefinidas. Si está habilitada, el comando recibido se ejecuta con los permisos de la cuenta de servicio. Las anotaciones MCP que indican que una operación es destructiva o accede al mundo exterior no bloquean nada por sí solas. Informan al cliente, pero no sustituyen una política de autorización en el servidor.

Por eso no presentaría LeanMCP como una forma segura de exponer un shell a una IA. El README recomienda un transporte privado de confianza y aclara que el servidor no es una sandbox. Además, los parámetros incluidos en una URL pueden aparecer en los registros de los proxies. Un token en una cadena de consulta sigue siendo un secreto que puede filtrarse a través de sistemas intermediarios.

## La herramienta de limpieza exige especial cautela

La inspección y eliminación de archivos temporales ilustran bien por qué una interfaz debe frenar las acciones peligrosas. En la versión de referencia en Python, la herramienta de limpieza pedía primero una vista previa. Después, el usuario podía confirmar la eliminación, y los candidatos debían cumplir varios criterios: ser archivos normales, pertenecer a la cuenta de servicio, tener cierta antigüedad, contar con un número determinado de enlaces y pasar una comprobación del inodo y del dispositivo.

Incluso con estas precauciones, el README recuerda que la inspección de archivos abiertos con `lsof` es una comprobación de mejor esfuerzo. No demuestra que ningún otro proceso esté usando el objetivo y puede seguir existiendo una condición de carrera entre la comprobación y la eliminación. No se debe resumir como «la limpieza no entraña riesgos». La vista previa ayuda a evitar errores, pero no hace que una eliminación sea atómica ni inocua.

También hay que fijarse en el alcance real de la operación: la inspección puede enumerar entradas del primer nivel, pero los tamaños de los directorios no se calculan de forma recursiva. Cuando una herramienta manipula un sistema de archivos, describir con precisión estas limitaciones es tan importante como ponerle un nombre.

## ¿Por qué escribir esto como software de código abierto?

Me parece apasionante construir una interfaz entre un modelo y una máquina real, pero el resultado solo es interesante si sus límites están a la vista. El protocolo MCP facilita la integración. El código y las herramientas se pueden inspeccionar. Los usuarios pueden entender qué capacidades se ofrecen y decidir si disponen del nivel de aislamiento necesario para activarlas.

También es una cuestión de accesibilidad técnica. Un pequeño servidor Linux, que se pueda compilar localmente y no dependa de un gran servicio alojado, puede ser más fácil de estudiar, modificar y adaptar. El código abierto no elimina los costes de mantenimiento, los riesgos ni las limitaciones de hardware. Al menos permite comprobar qué ocurre en lugar de pedir que se confíe en una caja negra.

No pretendo dar a entender que la infraestructura no cuesta nada. Una máquina siempre debe recibir alimentación, mantenimiento y protección. Una oferta gratuita o un ordenador que ya se tenga pueden bastar para un laboratorio personal, pero no constituyen una capacidad ilimitada que se pueda ofrecer a todo el mundo.

## El siguiente paso: de la prueba de concepto a algo más robusto

La reescritura nativa fue un ejercicio útil, pero sigue habiendo una brecha entre «el servidor responde» y «se le puede confiar una máquina». Las líneas de trabajo más claras son probar el protocolo con varios clientes, observar el comportamiento bajo carga, definir plazos para la limpieza, gestionar errores de red y establecer una política de acceso que no dependa de una simple URL secreta.

También quiero seguir distinguiendo lo que garantiza el protocolo de lo que garantiza la implementación. MCP describe cómo anunciar e invocar herramientas. No hace que los comandos sean seguros por arte de magia, no decide quién tiene derecho a ejecutarlos y no convierte Linux en una sandbox.

Para mí, ahí reside precisamente el interés de la experiencia. La IA no necesita acceso total para ser más útil. Un puñado de capacidades bien elegidas, cada una documentada y acotada, puede bastar para que los diagnósticos sean más interactivos. Y cuando haya que ampliar el alcance, la seguridad debe evolucionar con él.

LeanMCP sigue siendo un proyecto experimental que debe usarse con conocimiento de causa y en un entorno adecuado. El repositorio público permite seguir el código y su evolución: [fox3000foxy/LeanMCP](https://github.com/fox3000foxy/LeanMCP).
