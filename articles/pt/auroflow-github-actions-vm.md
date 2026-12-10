---
title: "AuroFlow: e se o GitHub Actions pudesse hospedar uma máquina virtual Windows?"
description: "Uma experiência de virtualização com QEMU/KVM, Windows, GitHub Actions e armazenamento persistente no Hugging Face."
date: 2026-12-09
tags:
  - github
  - virtualization
  - open-source
  - infrastructure
authors:
  - fox3000foxy
author_pubkey: "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEoFS9I15CAZojXYc6NMqggEYGct9o9b3JnWdXWOtlzgs2lclmqw8adtWgXUeeBMRHvm5LoajQ+OcImaAyA8jwYA=="
author_sig: "N8/qVdvMYTSvphRUHsNT7zgPA5NhjFgalqI9mbo0cuTeZRFYEC22G52frTRdsO+Nm+4eciItSc1YyBFF38+j8Q=="
---

Você provavelmente conhece o GitHub Actions por compilar projetos, executar testes ou publicar um site. Mas, afinal, o que é um runner do GitHub Actions? É uma máquina na qual podemos executar código por um período limitado.

E se o programa executado fosse simplesmente um hipervisor?

Imagine poder experimentar um sistema Windows de verdade sem comprar uma segunda máquina, alugar um servidor por um ano ou manter um hipervisor em casa. E, acima de tudo, poder estudar o código que torna tudo isso possível.

O que me fascina é que as peças já existiam. GitHub Actions para executar tarefas, QEMU para virtualização, RDP para interação e QCOW2 para persistência. Individualmente, nada revolucionário. Juntas, elas permitem repensar o que um ambiente de integração contínua pode fazer no contexto de uma experiência autorizada.

Esse é o tipo de pergunta que adoro fazer. Não necessariamente porque a solução seria mais prática do que um VPS, mas porque gosto de entender até onde podemos levar uma tecnologia. Foi assim que nasceu o [AuroFlow](https://github.com/fox3000foxy/auroflow).

## No começo, nem existia o AuroFlow

Ao percorrer o histórico do Git, encontro 85 commits entre 26 e 27 de novembro: 32 para o mecanismo e 53 para a interface. O primeiro commit do mecanismo é de 26 de novembro, às 10h22 (horário da França). O projeto ainda se chamava Windows Golden, e não havia painel.

Às 10h31, surgiu o primeiro workflow autônomo. Poucos minutos depois, eu já trabalhava na persistência e no desligamento adequado. Em seguida vieram os caches, o túnel RDP e as correções para processos que não terminavam corretamente.

Nem tudo funcionou de primeira. Tentei, em particular, armazenar os pacotes APT em cache, substituí uma primeira implementação defeituosa e, por fim, removi essa otimização. Às vezes, remover código é mais interessante do que acrescentá-lo.

Às 14h06, surgiu o primeiro Windows Golden Panel em um repositório separado. Na manhã seguinte, o projeto passou a se chamar AuroFlow. Depois, a interface evoluiu para um painel capaz de descobrir workspaces e exibir os recursos da VM.

Alguns registros dessa evolução no mecanismo: [primeiro workflow](https://github.com/fox3000foxy/auroflow-engine/commit/b138c0c), [persistência QCOW2](https://github.com/fox3000foxy/auroflow-engine/commit/e53ec3f), [remoção do cache APT](https://github.com/fox3000foxy/auroflow-engine/commit/e235c0e).

## Uma máquina virtual dentro de um workflow

![Arquitetura AuroFlow: runner temporário do GitHub Actions inicia uma VM Windows, oferece RDP e salva alterações QCOW2 para restaurar.](assets/editorial/auroflow-architecture.svg)

*Workflow, acesso remoto e persistência formam o ciclo de vida da VM.*


A ideia é iniciar uma máquina virtual real com Windows 10 IoT Enterprise LTSC 2021 em um runner Linux, usando QEMU e aceleração de hardware KVM. Não é uma simulação de desktop no navegador: o Windows realmente roda dentro de uma máquina virtual.

O mecanismo do projeto, [auroflow-engine](https://github.com/fox3000foxy/auroflow-engine), prepara o ambiente, recupera a imagem de disco e inicia o QEMU. Os drivers VirtIO já estão instalados na imagem de referência. Ela ocupa 4,82 GiB depois de compactada.

A vantagem do KVM é não precisar emular por software cada instrução do processador. O sistema convidado aproveita a virtualização de hardware quando o runner a disponibiliza. Isso faz bastante diferença quando queremos algo além de uma tela de inicialização do Windows.

## Mas como acessar a área de trabalho?

Uma máquina virtual rodando em um runner remoto é ótimo. Poder interagir com ela é ainda melhor.

Uso RDP para acessar a área de trabalho do Windows e ngrok para estabelecer a conexão de rede. O painel recupera o estado da sessão e permite gerar um arquivo de conexão RDP. O endereço de conexão é criptografado com uma chave pública Curve25519; a chave privada permanece no navegador.

Essa criptografia, é claro, não substitui a autenticação do Windows. É preciso proteger a conta convidada com uma senha forte e limitar o acesso à rede. Um túnel não é uma garantia de segurança.

## O problema das máquinas efêmeras

O runner desaparece ao fim do workflow. Portanto, se eu modificar um arquivo no Windows, instalar um programa ou alterar uma configuração, não posso contar com o disco do runner para preservar essas mudanças.

Eu poderia salvar uma imagem completa a cada desligamento. Mas transferir vários gigabytes por causa de alguns arquivos alterados me incomodava um pouco.

O QCOW2 permite criar um disco diferencial que referencia uma imagem-base imutável. As gravações do Windows vão para essa camada, em vez de alterar a imagem original. Durante o desligamento adequado, o mecanismo compacta a nova camada com Zstandard e a salva em um dataset privado do Hugging Face, junto com os estados UEFI e TPM.

Na próxima inicialização, ele restaura a cadeia de camadas antes de iniciar o Windows. Também existe uma operação de consolidação: em um teste documentado, três camadas que totalizavam 1090,3 MiB foram reduzidas a 998,1 MiB, uma redução de 8,5%, com verificação da restauração e da inicialização.

## O cache realmente vale a pena?

Os primeiros benchmarks do mecanismo indicam 52,79 segundos para preparar a imagem sem cache. Com o cache, a preparação em si cai para 3,46 segundos. Parece incrível, até considerarmos os cerca de 39 segundos necessários para restaurar o cache.

No total, o tempo cai de 52,79 para cerca de 42,46 segundos, uma redução próxima de 20%. Essas não são medições da inicialização completa do Windows. Gosto de fazer essa distinção, porque um benchmark que ignora o custo do trabalho transferido para outro lugar pode dar uma impressão bastante enganosa.

![Tempos históricos de preparação do AuroFlow: 52,79 s sem cache e 42,46 s incluindo a restauração.](assets/editorial/auroflow-benchmark.svg)

*O total inclui cerca de 39 s de restauração e 3,46 s de preparação; não é a inicialização completa do Windows.*

O primeiro backup diferencial documentado leva cerca de 17 segundos. O workflow reserva um intervalo para essa operação: com duração máxima configurada em 300 minutos, ele solicita um desligamento ACPI após 287 minutos. Se o desligamento adequado falhar, ele prefere não publicar um disco potencialmente inconsistente.

Já o cache APT acabou desaparecendo: 42 linhas removidas, duas adicionadas. Como se vê, otimizar não significa necessariamente acumular mecanismos de cache.

As medições originais estão documentadas no [README do mecanismo](https://github.com/fox3000foxy/auroflow-engine#caching-and-performance).

## Um painel sem servidor de aplicação

Eu não queria adicionar um servidor permanente apenas para iniciar um workflow. Por isso, o painel Astro se comunica diretamente com as APIs do GitHub e do Hugging Face. Um pequeno Cloudflare Worker funciona como intermediário para o Device Flow do GitHub, cujos endpoints OAuth não permitem requisições CORS feitas pelo navegador.

A correção do intermediário CORS no primeiro dia exigiu mudanças em sete arquivos e a adição de testes. No dia seguinte, a criptografia das sessões foi integrada nos dois lados, mecanismo e interface, antes de tornar obrigatórias as sessões criptografadas.

O estado exibido não depende apenas do status do workflow: ele considera a etapa que está sendo executada de fato. Uma VM que está baixando o disco ainda não está pronta, mesmo que o GitHub indique que o job está em andamento.

Assim, o painel diferencia inicialização, disponibilidade, desligamento e backup. Ele também verifica se as informações de conexão correspondem ao workflow ativo.

## Os limites da experiência

O AuroFlow continua sendo uma experiência de virtualização em um ambiente de CI. Aplicam-se as cotas, as durações máximas, a disponibilidade do KVM e os termos de uso dos serviços. O GitHub Actions não é um serviço de VPS gratuito e ilimitado. Esse tipo de experiência deve ser reservado a usos autorizados, respeitar as licenças do Windows e usar uma infraestrutura adequada para uma área de trabalho remota permanente.

Uma interrupção abrupta também pode impedir o salvamento da última camada. A persistência não é uma garantia contra toda perda de dados.

## O que realmente me agrada nessa ideia

Costumamos associar o acesso à infraestrutura de TI a uma assinatura. No entanto, para aprender, testar um hipervisor ou entender a persistência de um sistema, não precisamos necessariamente possuir toda essa infraestrutura.

O AuroFlow ilustra essa ideia: usar recursos já disponíveis para construir um ambiente experimental com software de código aberto que qualquer pessoa pode estudar. Planos gratuitos podem tornar essas experiências acessíveis sem custos adicionais, desde que o uso respeite seus limites e termos. O software, por sua vez, não precisa se transformar em uma assinatura.

Não é uma nova invenção da virtualização. É outra maneira de combinar as ferramentas, e é justamente isso que acho incrível.

## Por que compartilhar tudo isso?

Eu poderia ter guardado esse projeto para mim. Mas o que gosto no código aberto é que alguém possa ler o mecanismo, entender as escolhas técnicas e, quem sabe, encontrar uma solução melhor do que a minha.

O que me interessa aqui não é vender uma máquina virtual. É mostrar que um workflow também pode se tornar um laboratório de virtualização e compartilhar o que aprendi ao construir esse sistema.

- [AuroFlow, o painel](https://github.com/fox3000foxy/auroflow)
- [AuroFlow Engine](https://github.com/fox3000foxy/auroflow-engine)
