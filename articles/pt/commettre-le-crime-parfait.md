---
title: "Cometer o crime perfeito (por favor, assinem os commits)"
description: "Sabotagem no GitHub, uma identidade falsificada e dez anos de carreira em risco: por que assinar commits importa."
date: 2026-12-22
tags: ["git", "github", "security", "cryptography", "devops"]
authors:
  - fox3000foxy
author_pubkey: "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEoFS9I15CAZojXYc6NMqggEYGct9o9b3JnWdXWOtlzgs2lclmqw8adtWgXUeeBMRHvm5LoajQ+OcImaAyA8jwYA=="
author_sig: "lUZwuF7A28cnIdmy9jbCY12mjLbpnOBipsqQ7YzB/VvmiRm1k6h/6g3Vr0Vi1rBBnbRqyt30mD3tbZiOS10uRQ=="
---

Imagine que trabalha há dez anos na mesma empresa. Todo o código está no GitHub: repositórios privados, permissões bem definidas, testes, CI e workflows de deploy. Parece tudo seguro. Se o branch principal se chama `main` ou `master`? Isso é o menos importante.

Sexta-feira, 17h. Fecha o computador e vai para casa. Finalmente, fim de semana.

Às 21h43, o telemóvel toca. É o seu chefe.

«A produção caiu. Os clientes não conseguem aceder. Que raio fizeste?»

Abre o GitHub. O repositório principal está **vazio**. Código, testes, documentação: desapareceu tudo. Só resta o workflow de deploy para produção.

Clica no último commit. **A sua fotografia. O seu nome. O seu e-mail.**

Como assim?! Estava em casa. O computador de trabalho estava desligado. Não fez push nenhum. Atualiza a página. O nome continua lá.

## Um workflow suspeito

No histórico do GitHub Actions aparece uma execução agendada pouco antes da falha. O ficheiro YAML do workflow foi apagado, mas a execução continua visível enquanto o histórico for conservado; os logs também podem permanecer acessíveis.

Eles mostram operações Git destrutivas: um histórico novo, o branch principal substituído e apenas o workflow de deploy preservado. Depois, `git config user.name` e `git config user.email` com **os seus** dados. Há ainda um script obtido de um endereço remoto.

Descobriu o mecanismo, mas não sabe quem o introduziu. Faltam registos de auditoria. O histórico foi reescrito. O chefe exige um culpado.

## Quatro anos antes

Chamemos-lhe **Filipe**. Um colega simpático, embora por vezes chegasse tarde ou passasse demasiado tempo a tomar café. Durante a pandemia, a empresa corta custos. Nesta história fictícia, a direção aproveita essas falhas menores para tornar o despedimento mais barato.

Filipe recebe um mês de pré-aviso, mantendo acessos sensíveis. Sente-se traído e teme ficar sem rendimento no meio da crise sanitária. Não faz ameaças em público: deixa uma sabotagem adormecida na automação e vai-se embora.

Quatro anos passam. Mudam as equipas, os processos, as dependências. Ninguém volta a examinar aquela automação em profundidade. Até que, numa sexta-feira à noite, ela é executada. O commit não apresenta o nome de Filipe.

**Apresenta o seu.**

A história é inventada. A fragilidade técnica não é.

## O Git não sabe quem é você

Um commit tem os campos `author` e `committer`. São **declarações**, não provas de identidade. Quem cria um commit pode inserir um nome e um e-mail à escolha. O GitHub pode associar esse e-mail a uma conta e mostrar o avatar correspondente. Isso não prova quem escreveu o código nem quem autenticou o push.

O push pode usar uma conta, um PAT, uma GitHub App, uma chave de deploy ou o `GITHUB_TOKEN` de um workflow. Os logs podem ajudar a investigar, mas não identificam necessariamente a pessoa física.

A autenticação de dois fatores protege a conta GitHub. Não autentica os metadados `author` e `committer`.

## Quando as provas não chegam

A empresa contacta o GitHub. Alguns registos ainda podem existir; outros podem ter ultrapassado os prazos de conservação. Apagar uma conta ou pedir o apagamento ao abrigo do RGPD **não elimina automaticamente todas as provas**: existem exceções para ações judiciais. Ainda assim, quatro anos depois talvez já não seja possível chegar a uma conclusão segura.

Os seus acessos são revogados. Os colegas desconfiam. Os advogados aparecem. Tem de explicar que uma fotografia de perfil não é uma prova pericial.

**Uma condenação criminal não deve assentar apenas nessa atribuição.** A presunção de inocência e as provas importam. Mas a reputação, as despesas legais e dez anos de confiança podem ser destruídos antes de qualquer decisão.

## O que poderia ajudar: assinar os commits

O Git suporta assinaturas GPG, SSH e X.509 (S/MIME). Uma assinatura liga criptograficamente o conteúdo e os metadados do commit a uma chave privada. O GitHub pode verificá-la e mostrar `Verified` quando cumpre os requisitos.

Qualquer pessoa pode copiar o seu nome. Sem a sua chave privada, não consegue criar **a sua assinatura válida**.

Para criar uma chave SSH dedicada:

```bash
ssh-keygen -t ed25519 -f ~/.ssh/git_signing
```

Adicione `~/.ssh/git_signing.pub` ao GitHub, em **SSH and GPG keys**, como **Signing Key**. Configure:

```bash
git config --global gpg.format ssh
git config --global user.signingkey ~/.ssh/git_signing.pub
git config --global commit.gpgsign true
git config --global tag.gpgSign true
```

Também pode usar GPG, publicar a chave pública no GitHub e configurar:

```bash
gpg --full-generate-key
gpg --list-secret-keys --keyid-format=long
git config --global gpg.format openpgp
git config --global user.signingkey ID_DA_SUA_CHAVE
git config --global commit.gpgsign true
```

Proteja as chaves privadas e revogue-as em caso de comprometimento.

## Bloquear commits antes do push

Um hook local `pre-push` pode verificar os commits a enviar e bloquear os que não tenham assinatura válida:

```bash
git verify-commit COMMIT_HASH
```

Para verificar assinaturas SSH localmente, configure uma lista de signatários autorizados:

```bash
git config --global gpg.ssh.allowedSignersFile ~/.config/git/allowed_signers
```

Mas um hook local pode ser contornado. A regra tem de ser aplicada **no servidor**: ative **Require signed commits** nas proteções de branch ou rulesets do GitHub. Exija pull requests e revisões `CODEOWNERS`, proíba force pushes, reduza as permissões de `GITHUB_TOKEN`, exporte logs de auditoria e teste backups. Verifique exceções para administradores e aplicações.

## Verified não é um veredito

A assinatura prova que uma chave assinou um objeto. Não prova quem estava ao teclado nem que a alteração era legítima. Chaves podem ser roubadas; automações podem ser comprometidas.

Assinar teria dificultado a falsificação de identidade. **Não teria impedido, por si só, a sabotagem.** Também eram necessários controlos sobre workflows e permissões.

## A lição

Empresas: não confundam uma identidade apresentada com uma identidade demonstrada. Protejam branches, automações, logs e backups.

Programadores: assinem o vosso trabalho, protejam as chaves e não deixem que um avatar se torne uma acusação.

Um hash Git garante a integridade de um objeto, **não a identidade de quem o criou**.

Um nome não é prova. Um e-mail não é prova. Um avatar não é prova.

**Por favor, assinem os vossos commits.**
