---
title: "Cómo usé GitHub para alojar mi biblioteca musical"
description: "Feeds RSS, archivos estáticos, manifiesto y sharding: así es una arquitectura de distribución musical sin servidor de aplicaciones."
date: 2026-12-09
tags:
  - github
  - rss
  - music
  - infrastructure
  - automation
authors:
  - fox3000foxy
author_pubkey: "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEoFS9I15CAZojXYc6NMqggEYGct9o9b3JnWdXWOtlzgs2lclmqw8adtWgXUeeBMRHvm5LoajQ+OcImaAyA8jwYA=="
author_sig: "a1VWG0oAv1Al4rD5hrOUfdYKC8DGHg8j4DBrTwS8BA1azUWoGo/6+9sWjWoguZzUYBNknyVo8WXNwb70GzKeyA=="
---

Me encanta programar mientras escucho música. También me encanta buscar soluciones a problemas que probablemente podría resolver de una forma mucho más sencilla.

Esta vez quería experimentar con una biblioteca musical accesible desde un reproductor compatible con RSS, sin tener que mantener un servidor de aplicaciones solo para servir archivos de audio.

Lo que me parece genial es que un reproductor de música, un catálogo y un servidor de archivos no tienen por qué formar parte de un único producto. Se pueden separar y comunicar mediante formatos abiertos.

Imagina una colección de grabaciones que tienes derecho a distribuir, accesible desde distintos reproductores, sin una cuenta en una plataforma musical propietaria ni una suscripción a un software de gestión de bibliotecas. El catálogo es portable, los archivos siguen usando un formato estándar y puedes cambiar de reproductor.

¿Por qué RSS? Porque un reproductor de podcasts ya sabe obtener un catálogo, mostrar sus metadatos y descargar los archivos asociados. No necesitaba reinventar todo eso.

## Un catálogo que no es más que un archivo XML

![Fragmentación RSS musical: un manifiesto genera feeds de catálogo que hacen referencia a fragmentos de audio estáticos.](assets/editorial/music-rss-sharding.svg)

*El catálogo se genera antes de la reproducción; feeds y audio son archivos estáticos.*


Un feed RSS de podcast contiene entradas con un título, metadatos y un elemento `enclosure` que apunta a un archivo de audio. El reproductor obtiene el XML y luego solicita el archivo en la dirección indicada.

Por tanto, el catálogo y el almacenamiento pueden estar completamente separados. El servidor que ofrece el feed ni siquiera necesita tener los archivos de audio.

En mi proyecto, un script de Python genera el RSS a partir de un manifiesto JSON, `tracks.json`. El manifiesto representa la biblioteca y contiene la información necesaria para generar el feed. El formato de audio utilizado es M4A, anunciado con el tipo MIME `audio/mp4`.

## No empecé usando shards

El 10 de noviembre, la primera versión se basaba en un repositorio de código fuente y un feed RSS. Después experimenté con Cloudflare R2 para separar el almacenamiento de audio del catálogo. El manifiesto JSON apareció durante esa etapa, sobre todo para evitar reconstruir a ciegas todo el estado con cada actualización.

Luego me puse a trabajar en VLC. Probé una lista de reproducción XSPF, un feed específico con el nombre del artista en el título y distintas formas de presentar los metadatos. El comportamiento del reproductor no siempre era el esperado: algunas columnas dependían del análisis del archivo de audio y no de la información del feed.

Al final, eliminé las variantes y conservé únicamente el RSS. Unas horas después de los primeros commits, la arquitectura de almacenamiento también había cambiado.

## ¿Por qué dividir el almacenamiento?

Un sitio estático con unos pocos archivos de audio no tiene mucho misterio. Pero una biblioteca que crece plantea otras cuestiones: el tamaño del despliegue, el tiempo que se tarda en obtener los archivos y el coste de volver a publicar todo el catálogo por un cambio diminuto.

Experimenté con una arquitectura basada en shards. Un shard no es más que una partición independiente de la biblioteca. El código actual usa grupos de 100 pistas, con un tamaño estimado de unos 250 MB por grupo. Es solo una estimación, ya que el tamaño de los archivos varía.

El número de cada pista determina a qué partición pertenece. Las pistas ya publicadas no se redistribuyen cada vez que se añade una nueva. Esto es importante: si un reproductor ha guardado una URL, no debería cambiar solo porque aparezca un tema nuevo.

## Un manifiesto en lugar de multitud de catálogos

El manifiesto central sigue siendo la fuente de verdad. El feed principal contiene referencias a las distintas particiones; cada partición también puede tener su propio fragmento RSS.

No hace falta una base de datos en funcionamiento permanente para responder a una solicitud de lectura. El catálogo se genera de antemano y, después, el cliente lee archivos estáticos.

Esta separación me gusta mucho: el trabajo complejo se realiza durante la compilación, no en cada visita.

## Automatizar las actualizaciones

GitHub Actions permite comparar dos versiones del manifiesto e identificar las particiones que han cambiado. Un cambio de tamaño, una nueva entrada o una eliminación pueden activar una reconstrucción específica.

Los workflows también usan sparse checkout para obtener únicamente los archivos necesarios para una compilación. El resultado se ensambla como un artefacto estático, sin tener que copiar todos los archivos binarios al historial de cada repositorio de publicación.

Sobre todo, esta arquitectura me enseñó a distinguir entre el almacenamiento de origen, el catálogo y los artefactos distribuidos. Son tres responsabilidades distintas, aunque al principio puedan parecer lo mismo.

## Los detalles que llevan más tiempo del previsto

El primer despliegue de una partición reveló un problema bastante común: los nombres de archivo. Los espacios, Unicode y los corchetes no tienen el mismo significado para Git que para las expresiones glob.

El historial muestra varios intentos de recuperar los archivos, incluidos `git archive` y `git cat-file`. Algunos eran demasiado lentos con un clon parcial. Finalmente, el código volvió a usar sparse checkout, esta vez con un tratamiento explícito de los caracteres especiales.

Al revisar los historiales de los diez repositorios de publicación, encuentro tres primeros prototipos que recibieron casi al mismo tiempo las mismas correcciones. Los otros siete aparecieron después de esa etapa. El primer repositorio de publicación tiene diez commits; los dos siguientes, nueve cada uno; y los siete últimos, solo dos cada uno.

Esto refleja bastante bien cómo evolucionó el proyecto: probar una arquitectura en unas pocas particiones, corregir los problemas de compilación y luego reutilizar el mismo modelo para las demás. La plantilla común evita mantener diez implementaciones distintas.

En los días siguientes, seguí corrigiendo la sincronización: un manifiesto que todavía no correspondía al commit desplegado, duplicados tras cambiar la numeración y actualizaciones que debían activarse comparando el estado deseado con el estado realmente publicado.

El 29 de noviembre también rehice las portadas: pasé de miniaturas de 120 píxeles a imágenes de 1080 píxeles. El commit de migración indica que los datos de audio se mantuvieron idénticos bit a bit.

Al 3 de diciembre, el repositorio de origen tenía 80 commits. Si se suman los 9 commits del catálogo público y los 42 commits de los diez repositorios de publicación, el total asciende a 131 commits repartidos entre doce repositorios. No es un sistema que diseñara a la perfección desde el primer intento, sino el resultado de una serie de pequeños ajustes que acabaron dando forma a una arquitectura coherente.

## Qué haría para una biblioteca a largo plazo

GitHub Pages tiene límites de tamaño, tráfico y uso. Repartir archivos entre varios sitios no da derecho a superar las cuotas ni a eludir las condiciones del servicio. Para una biblioteca grande o un servicio de streaming permanente, es preferible usar almacenamiento de objetos o un alojamiento propio adecuado.

También es esencial distinguir entre poseer un archivo musical y tener derecho a redistribuirlo. Que un repositorio de código fuente sea privado no convierte en privado un archivo publicado en un sitio público. Una arquitectura así debe reservarse para grabaciones personales, obras con una licencia compatible o archivos cuyos derechos de distribución se hayan obtenido.

## La gratuidad como decisión de diseño

Lo que me interesa de este experimento es reducir la cantidad de componentes que hay que mantener y financiar. Un feed RSS no necesita un servidor de cómputo permanente. Para reproducir un archivo de audio estático tampoco hace falta una API personalizada.

Para una colección pequeña y autorizada, pueden bastar los planes gratuitos adecuados. Una biblioteca más grande puede trasladarse a un alojamiento propio o a un almacenamiento de objetos. El principio sigue siendo el mismo, aunque cambien los costes de almacenamiento y ancho de banda.

También es una forma de independencia: el catálogo no queda encerrado en una aplicación concreta. Se puede cambiar de reproductor o de proveedor de alojamiento sin tener que reinventar todo el sistema.

## Lo que me llevo

Lo más interesante de este experimento no es GitHub en sí. Es comprobar que tecnologías bastante antiguas, como RSS, siguen siendo útiles cuando se combinan con herramientas modernas de automatización.

Un manifiesto, un generador de XML y archivos estáticos bastan para construir buena parte de un sistema de distribución. No hace falta crear una API para cada problema.

Y ese es exactamente el tipo de conocimiento que me gusta compartir gratis: las ideas y las decisiones de arquitectura, para que otras personas puedan reutilizarlas en sus propios proyectos.
