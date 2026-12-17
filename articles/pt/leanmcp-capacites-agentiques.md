---
title: "LeanMCP: dando capacidades agênticas a uma IA sem entregar as chaves do sistema"
description: "Por que comecei com um servidor MCP em Python e depois o reescrevi em C++20: arquitetura, sessões, workers limitados e limites de segurança."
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
author_sig: "wWqx32K1gg8VUAGMfWmn99vNrWQdFb/dveR/OW/DboPd/wwJMuOC0/K00wKbGRvcsG3W1Eout2Nsy+P3aj3tdg=="
---

Uma IA que sabe explicar um comando Linux é útil. Uma IA que pode consultar o estado de uma máquina e executar algumas operações bem definidas já é outra categoria de ferramenta. Meu objetivo inicial era quase paradoxal: dar capacidades agênticas a uma IA sem instalar uma coleção de ferramentas específicas no cliente. O [Model Context Protocol](https://modelcontextprotocol.io/) permite transferir essas capacidades para um servidor explícito. Essa é a ideia por trás do [LeanMCP](https://github.com/fox3000foxy/LeanMCP): conectar um assistente compatível com MCP a diagnósticos Linux sem começar dando a ele um shell sem restrições.

Fiz uma pergunta bastante simples: é possível tornar uma IA mais útil em uma máquina real sem transformar o servidor em uma porta dos fundos? A resposta não é «basta usar MCP». O protocolo oferece uma interface para descobrir e chamar ferramentas. As permissões, a autenticação, os limites de execução e a escolha das ferramentas continuam sendo decisões de projeto.

O projeto ainda é experimental. Prefiro deixar isso claro desde o começo, porque há uma diferença enorme entre uma demonstração interessante e um serviço pronto para ser exposto à Internet.

## Dar ferramentas, mas quais?

![Arquitetura LeanMCP: solicitações MCP autenticadas selecionam ações explícitas com comandos fixos e workers limitados.](assets/editorial/leanmcp-architecture.svg)

*Limites de worker contêm recursos, mas não criam um sandbox.*


A palavra «agêntico» pode dar a impressão de que uma IA recebe de repente acesso geral ao computador. Não precisa ser assim. Um servidor MCP pode anunciar uma lista explícita de funções, cada uma com parâmetros e escopo definidos. Em seguida, o cliente pode solicitar que uma delas seja executada.

No LeanMCP, o ponto de partida é o diagnóstico de uma máquina Linux. É possível expor informações como espaço em disco, memória, kernel, processos, alguns serviços ou até o estado de máquinas virtuais, quando os comandos correspondentes estão disponíveis. A lista integrada de comandos transforma um nome de ação conhecido em um programa e argumentos determinados. Esse modelo é bem diferente de passar uma string arbitrária para `/bin/sh`.

```text
Assistente
   |
   | solicitação MCP autenticada
   v
LeanMCP
   |
   +--> ferramenta de diagnóstico listada explicitamente
   |
   +--> resposta estruturada
```

Portanto, o servidor não tenta adivinhar o que significa «verificar a máquina». Ele expõe operações nomeadas, cuja implementação pode ser revisada. Essa é uma fronteira útil: o assistente escolhe entre as capacidades oferecidas, mas o servidor continua responsável por decidir o que aceita e como executa a operação.

## O primeiro protótipo era em Python

A história começa com uma versão em Python baseada em FastMCP e Uvicorn. Ela me permitiu montar rapidamente o transporte HTTP, o gerenciamento do MCP e ferramentas de diagnóstico concretas. O repositório de referência continuou sendo um protótipo separado, sem um histórico Git público que pudesse ser consultado; por isso, os detalhes dessa primeira etapa vêm do código e do README, não de uma cronologia de commits.

Essa versão usava Streamable HTTP, uma URL `/mcp` e um token enviado como parâmetro de consulta. O servidor comparava o token e podia expor várias ferramentas: listar comandos, executar uma ação predefinida, inspecionar itens temporários e sugerir uma limpeza com pré-visualização. Havia também uma ferramenta de shell arbitrário como opção explicitamente habilitada, acompanhada de um alerta claro sobre os privilégios envolvidos.

O protótipo também revelou uma dificuldade operacional: o processo Python e seu ambiente de dependências tinham um custo de memória considerável para um serviço cuja principal função era aguardar solicitações. Em uma observação histórica, o RSS do conjunto Python e `uv` chegava perto de 97 MiB. Esse número descreve aquela instalação e aquela observação, não uma regra geral sobre Python nem uma comparação controlada entre implementações. Ainda assim, foi o bastante para me dar vontade de experimentar uma versão nativa menor.

O objetivo não era provar que C++ é sempre melhor. Eu queria principalmente entender o que o servidor realmente precisava, limitar as dependências de execução e ver se uma implementação mais direta se encaixaria melhor no papel de um pequeno serviço Linux.

## A reescrita em C++20

O repositório público [LeanMCP](https://github.com/fox3000foxy/LeanMCP) contém uma implementação em C++20 que usa, entre outras coisas, json-c e OpenSSL. O servidor abre um socket local, processa solicitações HTTP, verifica o token e se comunica por JSON-RPC/MCP. O código é curto em comparação com uma pilha web completa em Python, mas «curto» não significa automaticamente «seguro» ou «completo».

O binário nativo observado na árvore de trabalho tem cerca de 136 KiB. Esse é o tamanho de um executável específico, compilado com uma configuração específica. Não corresponde ao tamanho total da instalação, nem ao das bibliotecas compartilhadas, dos arquivos de configuração, dos comandos de sistema invocados ou das ferramentas de desenvolvimento. O valor de 9,3 MiB mencionado para o RSS nativo vem de uma medição histórica e não deve ser confundido com o tamanho do binário. São medidas que respondem a perguntas diferentes.

![Observações históricas de RSS do LeanMCP: Python com uv chegou perto de 97 MiB e C++ nativo foi observado em 9,3 MiB.](assets/editorial/leanmcp-rss-observations.svg)

*Não foi uma medição controlada nem uma comparação em condições iguais.*

Da mesma forma, as observações de memória de Python e C++ não são um benchmark reproduzível «em igualdade de condições». As versões, os processos incluídos, as bibliotecas carregadas, as sessões e o momento da medição podem alterar o RSS. Considero esses números indícios que motivaram um protótipo, não uma promessa de ganho para qualquer implantação.

Outra diferença importante é que o servidor nativo inicia executáveis por caminho e argumentos explícitos para as ações predefinidas. Alguns controles são limitados: o número de conexões simultâneas é restrito, as sessões expiram após um período de inatividade e a tabela de sessões tem capacidade máxima. Esses limites tornam o comportamento mais previsível em caso de erro ou sobrecarga. Não são uma defesa completa contra um invasor.

## As sessões MCP não são um detalhe

Um servidor MCP Streamable HTTP não se resume a receber uma solicitação JSON e devolver outro JSON. A inicialização negocia uma versão do protocolo e pode criar uma sessão que o cliente precisará reutilizar. Depois, é preciso tratar cabeçalhos, identificadores de sessão, notificações, chamadas de ferramentas e respostas na ordem correta.

Os commits públicos registram alguns dos problemas encontrados. Depois do primeiro esqueleto, precisei corrigir o tratamento de vários cabeçalhos `Accept`, processar corretamente o Unicode no JSON e limitar o crescimento das sessões com expiração e remoção LRU. Outra correção tratou do bloqueio dos pipes e da saturação dos workers quando um processo filho mantinha descritores abertos.

São detalhes fáceis de subestimar quando se olha apenas para uma demonstração em que `tools/list` funciona. Um cliente real pode reutilizar uma sessão, enviar solicitações simultâneas, desconectar durante o processamento ou transmitir um cabeçalho em um formato inesperado. Uma implementação precisa reagir bem a essas situações ou documentar com clareza o que ainda não oferece suporte.

A versão atual continua sendo uma prévia experimental. O README público ainda lista limitações do protocolo e testes a concluir, especialmente em relação a cancelamentos, robustez HTTP e alguns cenários de limpeza. O fato de um cliente oficial ou o ChatGPT ter sido testado não significa que todos os clientes MCP, todas as versões do protocolo e todas as configurações sejam compatíveis.

## Um worker limitado não é uma sandbox

Quando um serviço inicia processos, é preciso controlar pelo menos três coisas: o que pode ser executado, por quanto tempo e quantos recursos pode consumir. A lista de ações é uma primeira barreira. Os prazos e os limites de saída reduzem alguns riscos de bloqueio. Os workers limitados evitam que cada conexão crie uma quantidade ilimitada de threads.

Mas um limite na aplicação não isola o processo. Uma ferramenta executada pelo LeanMCP herda as permissões da conta que roda o servidor. Se essa conta pode ler um arquivo, gravar em um diretório ou acessar um socket local, uma ferramenta também pode potencialmente fazer isso. Executar um programa sem ser root é uma boa prática de redução de privilégios, mas não cria uma sandbox.

E, acima de tudo, a opção de shell é diferente das ações predefinidas. Se estiver habilitada, o comando recebido será executado com as permissões da conta de serviço. As anotações MCP que indicam que uma operação é destrutiva ou acessa o mundo exterior não bloqueiam nada por si só. Elas informam o cliente, mas não substituem uma política de autorização no servidor.

Por isso, eu não apresentaria o LeanMCP como uma forma segura de expor um shell a uma IA. O README recomenda um transporte privado e confiável e explica que o servidor não é uma sandbox. Parâmetros enviados em uma URL também podem aparecer nos logs de proxies. Um token em uma query string continua sendo um segredo que pode vazar por sistemas intermediários.

## A ferramenta de limpeza exige cuidado especial

A inspeção e a exclusão de arquivos temporários mostram bem por que uma interface deve desacelerar ações perigosas. Na versão Python de referência, a ferramenta de limpeza primeiro mostrava uma prévia. Depois, o usuário podia confirmar a exclusão, e os candidatos precisavam atender a vários critérios: arquivo regular, pertencente à conta de serviço, antigo o suficiente, com um número específico de links e com o inode e o dispositivo verificados.

Mesmo com essas precauções, o README lembra que a inspeção de arquivos abertos com `lsof` é uma verificação best effort. Ela não prova que nenhum outro processo esteja usando o alvo, e ainda pode haver uma condição de corrida entre a verificação e a exclusão. Isso não deve ser resumido como «a limpeza é segura». A prévia ajuda a evitar um erro, mas não torna a exclusão atômica nem inofensiva.

Também é preciso observar o escopo real da operação: a inspeção pode enumerar entradas no primeiro nível, mas os tamanhos dos diretórios não são calculados recursivamente. Quando uma ferramenta manipula um sistema de arquivos, descrever essas limitações com precisão é tão importante quanto escolher seu nome.

## Por que escrever isso como código aberto?

Acho fascinante construir uma interface entre um modelo e uma máquina real, mas o resultado só é interessante se seus limites estiverem visíveis. O protocolo MCP facilita a integração. O código e as ferramentas podem ser inspecionados. Os usuários conseguem entender quais capacidades são oferecidas e decidir se têm o nível de isolamento necessário para habilitá-las.

Também é uma questão de acessibilidade técnica. Um pequeno servidor Linux, que pode ser compilado localmente e não depende de um grande serviço hospedado, pode ser mais fácil de estudar, modificar e adaptar. O código aberto não elimina custos de manutenção, riscos ou limitações de hardware. Pelo menos permite verificar o que está acontecendo, em vez de pedir que as pessoas confiem em uma caixa-preta.

Não quero dar a entender que a infraestrutura não custa nada. Uma máquina ainda precisa de energia, manutenção e proteção. Uma oferta gratuita ou um computador que você já tenha pode bastar para um laboratório pessoal, mas isso não significa que exista capacidade ilimitada para oferecer a todos.

## O próximo passo: da prova de conceito a algo mais robusto

A reescrita nativa foi um exercício útil, mas ainda há uma distância entre «o servidor responde» e «podemos confiar a ele uma máquina». Os próximos passos são claros: testes de protocolo com vários clientes, comportamento sob carga, prazos para a limpeza, erros de rede e uma política de acesso que não dependa de uma simples URL secreta.

Também quero continuar distinguindo o que o protocolo garante daquilo que a implementação garante. O MCP descreve como anunciar e chamar ferramentas. Ele não torna comandos seguros por mágica, não decide quem tem permissão para executá-los e não transforma o Linux em uma sandbox.

Para mim, é justamente aí que a experiência fica interessante. Uma IA não precisa de acesso total para se tornar mais útil. Algumas capacidades bem escolhidas, cada uma documentada e limitada, podem bastar para tornar os diagnósticos mais interativos. E, quando o escopo precisar aumentar, a segurança também deverá evoluir.

O LeanMCP continua sendo um projeto experimental, para ser usado com conhecimento dos riscos e em um ambiente apropriado. O repositório público permite acompanhar o código e sua evolução: [fox3000foxy/LeanMCP](https://github.com/fox3000foxy/LeanMCP).
