---
title: "AuroFlow: ¿y si GitHub Actions pudiera alojar una máquina virtual Windows?"
description: "Un experimento de virtualización con QEMU/KVM, Windows, GitHub Actions y almacenamiento persistente en Hugging Face."
date: 2026-12-09
tags:
  - github
  - virtualization
  - open-source
  - infrastructure
authors:
  - fox3000foxy
author_pubkey: "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEoFS9I15CAZojXYc6NMqggEYGct9o9b3JnWdXWOtlzgs2lclmqw8adtWgXUeeBMRHvm5LoajQ+OcImaAyA8jwYA=="
author_sig: "zhMFkjHT+8WuRHU7dqpfIMWF/S5R4lSHubTZiNOjVBPtyAT0oN9kvCLsWu2ZUPABp/9lGnjyp0Z+2ujFFLD3dQ=="
---

Probablemente conozcas GitHub Actions por compilar proyectos, ejecutar pruebas o desplegar sitios web. Pero, en el fondo, ¿qué es un runner de GitHub Actions? Es una máquina en la que se puede ejecutar código durante un tiempo limitado.

¿Y si el programa que ejecutamos fuera, sencillamente, un hipervisor?

Imagina poder experimentar con un sistema Windows real sin comprar otro equipo, sin alquilar un servidor durante todo el año y sin tener que mantener un hipervisor en casa. Y, sobre todo, poder estudiar el código que lo hace posible.

Lo que me fascina es que las piezas ya existían: GitHub Actions para la ejecución, QEMU para la virtualización, RDP para la interacción y QCOW2 para la persistencia. Por separado, ninguna es revolucionaria. Juntas permiten replantearse lo que puede hacer un entorno de integración continua en un experimento autorizado.

Es el tipo de pregunta que me encanta hacerme. No necesariamente porque la solución sea más práctica que un VPS, sino porque me gusta entender hasta dónde se puede llevar una tecnología. Así nació [AuroFlow](https://github.com/fox3000foxy/auroflow).

## Al principio, ni siquiera existía AuroFlow

Al repasar el historial de Git, encuentro 85 commits entre el 26 y el 27 de noviembre: 32 para el motor y 53 para la interfaz. El primer commit del motor es del 26 de noviembre a las 10:22 (hora de Francia). El proyecto todavía se llamaba Windows Golden y aún no tenía panel de control.

A las 10:31 aparece el primer workflow autónomo. Unos minutos después, ya estaba trabajando en la persistencia y el apagado ordenado. Luego llegaron las cachés, el túnel RDP y las correcciones para los procesos que no terminaban correctamente.

No todo funcionó a la primera. En particular, probé a guardar en caché los paquetes APT, sustituí una primera implementación defectuosa y, finalmente, eliminé esa optimización. A veces es más interesante quitar código que añadirlo.

A las 14:06 aparece el primer Windows Golden Panel en un repositorio aparte. A la mañana siguiente, el proyecto pasa a llamarse AuroFlow. Después, la interfaz evoluciona hasta convertirse en un panel capaz de descubrir los espacios de trabajo y mostrar los recursos de la máquina virtual.

Algunas huellas de esta evolución en el motor: [primer workflow](https://github.com/fox3000foxy/auroflow-engine/commit/b138c0c), [persistencia con QCOW2](https://github.com/fox3000foxy/auroflow-engine/commit/e53ec3f), [eliminación de la caché APT](https://github.com/fox3000foxy/auroflow-engine/commit/e235c0e).

## Una máquina virtual dentro de un workflow

![Arquitectura de AuroFlow: runner temporal de GitHub Actions inicia una VM Windows, ofrece RDP y guarda cambios QCOW2 para restaurarlos.](assets/editorial/auroflow-architecture.svg)

*El workflow, el acceso remoto y la persistencia forman el ciclo de vida de la VM.*


La idea es iniciar una máquina virtual real con Windows 10 IoT Enterprise LTSC 2021 en un runner Linux, usando QEMU y la aceleración por hardware de KVM. No es una simulación de escritorio en el navegador: Windows se ejecuta de verdad dentro de una máquina virtual.

El motor del proyecto, [auroflow-engine](https://github.com/fox3000foxy/auroflow-engine), prepara el entorno, obtiene la imagen de disco e inicia QEMU. Los controladores VirtIO ya están instalados en la imagen de referencia, que ocupa 4,82 GiB una vez comprimida.

La ventaja de KVM es que no hay que emular por software cada instrucción del procesador. El sistema invitado aprovecha la virtualización por hardware cuando el runner la ofrece. La diferencia es importante si se quiere algo más que una pantalla de inicio de Windows.

## Pero ¿cómo se accede al escritorio?

Está bien que una máquina virtual se ejecute en un runner remoto. Poder interactuar con ella es aún mejor.

Uso RDP para acceder al escritorio de Windows y ngrok para establecer la conexión de red. El panel obtiene el estado de la sesión y permite generar un archivo de conexión RDP. La dirección de conexión se cifra con una clave pública Curve25519; la clave privada permanece en el navegador.

Por supuesto, este cifrado no sustituye la autenticación de Windows. Hay que proteger la cuenta invitada con una contraseña robusta y limitar el acceso de red. Un túnel no es una garantía de seguridad.

## El problema de las máquinas efímeras

El runner desaparece cuando termina el workflow. Por eso, si modifico un archivo en Windows, instalo un programa o cambio una configuración, no puedo confiar en el disco del runner para conservar esos cambios.

Podría haber guardado una imagen completa cada vez que se apagara la máquina. Pero no me convencía transferir varios gigabytes por unos pocos archivos modificados.

QCOW2 permite crear un disco diferencial que hace referencia a una imagen base inmutable. Las escrituras de Windows se guardan en esa capa, en lugar de modificar la imagen original. Al apagar correctamente la máquina, el motor comprime la nueva capa con Zstandard y la guarda en un dataset privado de Hugging Face, junto con los estados de UEFI y TPM.

En el siguiente arranque, restaura la cadena de capas antes de iniciar Windows. También existe una operación de consolidación: en una prueba documentada, tres capas que sumaban 1090,3 MiB se redujeron a 998,1 MiB, un 8,5 % menos, y se verificaron tanto la restauración como el arranque.

## ¿De verdad merece la pena la caché?

Los primeros benchmarks del motor registran 52,79 segundos para preparar la imagen sin caché. Con caché, la preparación en sí tarda solo 3,46 segundos. Parece increíble, hasta que se suman los aproximadamente 39 segundos que lleva restaurar la caché.

En total, se pasa de 52,79 a unos 42,46 segundos, una reducción cercana al 20 %. Estas cifras no miden el arranque completo de Windows. Me gusta hacer esta distinción, porque un benchmark que ignora el coste del trabajo trasladado a otra parte puede dar una impresión bastante engañosa.

![Mediciones históricas de preparación de AuroFlow: 52,79 s sin caché frente a 42,46 s incluyendo su restauración.](assets/editorial/auroflow-benchmark.svg)

*El total con caché incluye unos 39 s de restauración y 3,46 s de preparación; no es el arranque completo de Windows.*

La primera copia de seguridad diferencial documentada tarda unos 17 segundos. El workflow reserva un margen para esta operación: con una duración máxima configurada en 300 minutos, solicita un apagado ACPI tras 287 minutos. Si el apagado ordenado falla, prefiere no publicar un disco que podría ser incoherente.

La caché APT, por su parte, acabó desapareciendo: se eliminaron 42 líneas y se añadieron dos. Optimizar no siempre significa acumular mecanismos de caché.

Las mediciones originales están documentadas en el [README del motor](https://github.com/fox3000foxy/auroflow-engine#caching-and-performance).

## Un panel de control sin servidor de aplicaciones

No quería añadir un servidor permanente solo para iniciar un workflow. Por eso, el panel Astro se comunica directamente con las API de GitHub y Hugging Face. Un pequeño Cloudflare Worker actúa como intermediario para el Device Flow de GitHub, cuyos endpoints OAuth no permiten solicitudes CORS desde el navegador.

La corrección del intermediario CORS, el primer día, requirió cambios en siete archivos y la incorporación de pruebas. Al día siguiente, se integró el cifrado de las sesiones en ambos lados, el motor y la interfaz, antes de hacer obligatorio el uso de sesiones cifradas.

El estado que se muestra no depende únicamente del estado del workflow: también tiene en cuenta la etapa que se está ejecutando. Una máquina virtual que está descargando su disco aún no está lista, aunque GitHub indique que el job está en curso.

Así, el panel distingue entre el inicio, la disponibilidad, el apagado y la copia de seguridad. También comprueba que los datos de conexión correspondan al workflow activo.

## Los límites del experimento

AuroFlow sigue siendo un experimento de virtualización en un entorno de CI. Se aplican las cuotas, las duraciones máximas, la disponibilidad de KVM y las condiciones de uso de los servicios. GitHub Actions no es un servicio VPS gratuito e ilimitado. Este tipo de experimentos debe reservarse para usos autorizados, respetar las licencias de Windows y utilizar una infraestructura adecuada para mantener un escritorio remoto de forma permanente.

Una interrupción brusca también puede impedir que se guarde la última capa. La persistencia no garantiza que nunca se pierdan datos.

## Lo que de verdad me gusta de esta idea

A menudo se asocia el acceso a una infraestructura informática con una suscripción. Sin embargo, para aprender, probar un hipervisor o entender la persistencia de un sistema, no hace falta necesariamente poseer toda esa infraestructura.

AuroFlow ilustra esta idea: aprovechar recursos ya disponibles para construir un entorno experimental con software de código abierto que cualquiera puede estudiar. Los planes gratuitos pueden hacer accesibles estos experimentos sin gastos adicionales, siempre que se respeten sus límites y condiciones. El software, por su parte, no tiene por qué convertirse en una suscripción.

No es una nueva invención de la virtualización. Es otra forma de combinar las herramientas, y eso es precisamente lo que me parece genial.

## ¿Por qué compartir todo esto?

Podría haberme guardado este proyecto. Pero lo que me gusta del código abierto es que cualquiera pueda leer el motor, entender las decisiones técnicas y, quizá, encontrar una solución mejor que la mía.

Lo que me interesa aquí no es vender una máquina virtual. Es mostrar que un workflow también puede convertirse en un laboratorio de virtualización y compartir lo que he aprendido al construir este sistema.

- [AuroFlow, el panel de control](https://github.com/fox3000foxy/auroflow)
- [AuroFlow Engine](https://github.com/fox3000foxy/auroflow-engine)
