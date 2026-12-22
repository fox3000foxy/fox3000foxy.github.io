---
title: "Cometer el crimen perfecto (por favor, firmad vuestros commits)"
description: "Un sabotaje en GitHub, una identidad falsificada y diez años de carrera en peligro: por qué importa firmar los commits."
date: 2026-12-22
tags: ["git", "github", "security", "cryptography", "devops"]
authors:
  - fox3000foxy
author_pubkey: "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEoFS9I15CAZojXYc6NMqggEYGct9o9b3JnWdXWOtlzgs2lclmqw8adtWgXUeeBMRHvm5LoajQ+OcImaAyA8jwYA=="
author_sig: "3h9LTuXFr5azi/B+4EOsYuHXLQyKPDO7ZSlIlKxdiGv4GiJUyarG48HrHMv/r1ehePwxHlBsVRjKbtdWaC7jGw=="
---

Imagínate que llevas diez años trabajando en la misma empresa. Todo el código está alojado en GitHub: repositorios privados, permisos bien configurados, pruebas automáticas y workflows de despliegue. Una infraestructura seria, ¿no? La rama principal se llama `main` o `master`, qué más da.

Viernes, cinco de la tarde. Cierras el portátil. Por fin, fin de semana.

A las 21:43 suena el teléfono. Es tu jefe.

«Producción se ha caído. Los clientes no pueden entrar. ¿Qué demonios has hecho?»

Abres GitHub. El repositorio principal está **vacío**. Ni código, ni pruebas, ni documentación. Solo queda el workflow que despliega a producción.

Miras el último commit. **Tu foto. Tu nombre. Tu correo electrónico.**

¿Cómo que YO? Estabas en casa. El ordenador del trabajo estaba apagado. No has subido nada. Recargas la página y ahí sigue tu nombre, acusándote en silencio.

## Un workflow demasiado sospechoso

En GitHub Actions aparece una ejecución programada justo antes del desastre. El archivo del workflow ya no está en el repositorio, pero la ejecución sigue en el historial y sus logs aún pueden consultarse si no han caducado.

Ves operaciones destructivas de Git: un historial nuevo, la rama principal sustituida, y únicamente el archivo de despliegue conservado. Luego aparecen `git config user.name` y `git config user.email`, con **tus** datos. También se descarga un script remoto cuyo comportamiento desconoces.

Ya sabes cómo se produjo el ataque. Pero, ¿quién creó aquello? Faltan registros de auditoría, ha pasado demasiado tiempo y el historial fue reescrito. No puedes dar una respuesta convincente.

## Cuatro años antes

Llamémoslo **Felipe**. Era un compañero simpático, aunque llegaba tarde algunas mañanas y se eternizaba en la máquina del café. Durante la pandemia, la empresa recorta gastos. En esta historia ficticia, la dirección aprovecha esos pequeños fallos para abaratar su despido.

Felipe tiene un mes de preaviso y todavía conserva accesos sensibles. Se siente traicionado y teme quedarse sin ingresos en plena crisis sanitaria. No monta una escena: deja un sabotaje durmiente dentro de la automatización y se marcha.

Pasan cuatro años. Cambian los equipos, se actualizan las dependencias, nadie revisa a fondo ese rincón olvidado. Hasta que, un viernes, el mecanismo se activa. En el commit no aparece Felipe.

**Apareces tú.**

La historia es ficticia; el comportamiento de Git que la hace posible, no.

## Git no sabe quién eres

Un commit contiene los campos `author` y `committer`. Son **datos declarados**, no identidades comprobadas. Quien crea un commit puede escribir en ellos un nombre y un correo cualquiera. GitHub puede asociar ese correo a una cuenta y mostrar su avatar. Eso no demuestra quién escribió el código ni quién autenticó el push.

La subida puede proceder de una cuenta, un PAT, una GitHub App, una clave de despliegue o el `GITHUB_TOKEN` de un workflow. Los registros pueden aportar pistas, pero no siempre identifican a la persona real.

¿Tienes activada la autenticación en dos pasos? Perfecto para proteger tu cuenta. Inútil para impedir que alguien escriba tu correo en las propiedades de un commit.

## Cuando faltan las pruebas

La empresa contacta con GitHub. Algunos registros quizá existan; otros habrán superado su plazo de conservación. Borrar una cuenta o solicitar su eliminación bajo el RGPD **no borra automáticamente todas las pruebas**: existen excepciones para reclamaciones judiciales. Aun así, cuatro años después puede resultar imposible reconstruir una atribución concluyente.

Te retiran los accesos. Tus compañeros empiezan a desconfiar. Entran los abogados. Te toca explicar que un avatar no es una prueba pericial.

**Una condena penal no debería basarse solo en esa atribución.** La presunción de inocencia y las pruebas importan. Pero tu reputación, tus ahorros y diez años de confianza pueden sufrir mucho antes de que termine la investigación.

## Lo que habría ayudado: firmar los commits

Git admite firmas GPG, SSH y X.509 (S/MIME). Al firmar un commit, una clave privada genera una firma criptográfica vinculada al contenido y sus metadatos. GitHub puede verificarla y mostrar `Verified` cuando cumple sus condiciones.

Cualquiera puede copiar tu nombre. Sin tu clave privada, no puede crear **tu firma válida**.

Para usar una clave SSH dedicada:

```bash
ssh-keygen -t ed25519 -f ~/.ssh/git_signing
```

Añade `~/.ssh/git_signing.pub` a GitHub, en **SSH and GPG keys**, como **Signing Key**. Después:

```bash
git config --global gpg.format ssh
git config --global user.signingkey ~/.ssh/git_signing.pub
git config --global commit.gpgsign true
git config --global tag.gpgSign true
```

También puedes usar GPG, subir tu clave pública y configurar Git:

```bash
gpg --full-generate-key
gpg --list-secret-keys --keyid-format=long
git config --global gpg.format openpgp
git config --global user.signingkey TU_KEY_ID
git config --global commit.gpgsign true
```

Protege la clave privada y revócala si se compromete.

## Bloquearlos incluso antes del push

Un hook local `pre-push` puede comprobar los commits salientes y rechazar los que carezcan de una firma válida:

```bash
git verify-commit COMMIT_HASH
```

Para comprobar firmas SSH localmente necesitas configurar firmantes autorizados:

```bash
git config --global gpg.ssh.allowedSignersFile ~/.config/git/allowed_signers
```

Pero los hooks locales pueden saltarse. **La protección real debe estar en el servidor**: activa **Require signed commits** mediante reglas de rama o rulesets de GitHub. Exige pull requests, revisiones con `CODEOWNERS`, prohíbe los force pushes, limita los permisos de `GITHUB_TOKEN`, conserva auditorías externas y prueba las copias de seguridad. Revisa también las excepciones de administradores y aplicaciones.

## Verified no significa inocente

Una firma demuestra que una clave firmó un objeto. No prueba quién estaba al teclado ni que el cambio fuera legítimo. Una clave puede ser robada o una automatización comprometida.

La firma habría dificultado la suplantación. **No habría detenido por sí sola el sabotaje**: hacían falta mejores controles de permisos y auditorías de workflows.

## La moraleja

Empresas: no confundáis una identidad mostrada con una identidad demostrada. Proteged las ramas, los workflows, los registros y las copias de seguridad.

Desarrolladores: firmad vuestro trabajo y cuidad vuestras claves. No permitáis que vuestra foto de GitHub se convierta en una acusación.

Un hash de Git garantiza la integridad del objeto, **no la identidad de su autor**.

Un nombre no es una prueba. Un correo no es una prueba. Un avatar no es una prueba.

**Así que, por favor, firmad vuestros commits.**
