---
title: "PiperBot: fazendo um bot do Discord falar com síntese de voz serverless"
description: "Do cache ONNX persistente em uma máquina a uma API Piper em WebAssembly e, depois, a um endpoint do Discord no Cloudflare Workers."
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
author_sig: "PMl29Xayrca8hf6kdd0c0U+byBwZdwblk549sLV7eTD0/UYOVDoOogKUQmY5nExxXIbPES9fHq05Y21zXm2h8g=="
---

Um bot do Discord que transforma texto em um arquivo de áudio parece algo banal. Ainda assim, há vários problemas escondidos por trás de um comando como `/infer run`: descobrir vozes, baixar modelos, fonemizar o texto, executar o ONNX, montar um WAV e enviar o arquivo ao Discord sem deixar uma máquina ocupada o tempo todo.

Esse foi o caminho que explorei com o [PiperBot](https://github.com/fox3000foxy/piperbot). O projeto começou como um bot TypeScript que usa um mecanismo Piper nativo com uma sessão ONNX mantida na memória. Depois ganhou uma API HTTP e, em seguida, uma variante serverless, na qual o mecanismo e o bot do Discord são distribuídos em dois ambientes diferentes.

A cronologia é bastante reveladora. Em 15 de outubro, eu já tentava evitar reiniciar todo o mecanismo a cada síntese. No dia seguinte, surgiu a API HTTP. Em 14 de novembro, testei um caminho completamente diferente: fonemização eSpeak em WebAssembly, inferência ONNX WASM na Vercel e interações do Discord verificadas em um Cloudflare Worker.

![Caminhos do PiperBot: inferência Piper nativa em fila ou interações Discord por Worker e API WASM.](assets/editorial/piperbot-architecture.svg)

*Os caminhos têm compromissos diferentes de execução, implantação e cache.*

## Primeira etapa: não reiniciar o Piper para cada frase

A primeira versão do bot é um processo TypeScript persistente com `discord.js`. Ela oferece comandos como `/infer run`, `/models`, `/dataset list` e `/help`. A pessoa escolhe um modelo, digita um texto e pode ajustar vários parâmetros de síntese: `length_scale`, `noise_scale`, `noise_w`, o speaker para modelos com várias vozes, o silêncio entre frases ou o volume.

O ponto central era o ciclo de vida do mecanismo. Uma maneira simples de chamar o Piper é iniciar um novo processo para cada texto. Funciona, mas repete operações custosas: inicialização, carregamento do modelo e configuração do runtime. A integração nativa `pipertts`, por outro lado, mantém uma sessão ONNX aberta. O registro do projeto anotou uma inferência aquecida em torno de 260 ms, em comparação com cerca de 2,5 segundos usando como referência a estratégia de iniciar o CLI. Esse resultado corresponde àquele contexto e àquela configuração. Não é um benchmark geral do Piper.

Os modelos são resolvidos a partir do catálogo de vozes e baixados sob demanda do Hugging Face. Os arquivos ficam na RAM, em `/dev/shm` quando essa área está disponível. Um cache mantém a voz utilizada por cinco minutos de inatividade; depois disso, a remoção libera os arquivos correspondentes. Assim, não é preciso manter todos os modelos na memória sem limite, mas as solicitações repetidas continuam rápidas.

```text
Comando do Discord
       |
       v
Fila FIFO --> voz resolvida --> modelo no cache RAM
                                |
                                v
                         sessão ONNX
                                |
                                v
                              WAV
```

Escolhi uma fila FIFO que processa apenas uma síntese por vez. É um limite intencional, não uma técnica de paralelização. Ele torna a carga mais previsível e evita que várias inferências pesadas concorram dentro do mesmo processo. Em contrapartida, as solicitações precisam esperar a vez. O bot prevê um tempo máximo de espera de 60 segundos na fila: se uma solicitação não começar dentro dessa janela, ela é cancelada em vez de ficar bloqueada indefinidamente.

## Uma pequena API para separar o Discord do mecanismo

Em 16 de outubro, o repositório ganhou uma API HTTP local. Ela oferece, entre outros endpoints, `/health`, `/models`, `/speakers` e `/synthesize`. Isso separa duas responsabilidades: uma interface do Discord gerencia as interações e apresenta os resultados; um serviço de inferência gera o áudio.

Esse desacoplamento é útil mesmo antes de falar em serverless. A API pode ser testada sem o bot. Também pode responder a outros clientes além do Discord. Para sintetizar, o handler resolve o modelo, valida o texto e passa as opções para a voz carregada. A resposta é um WAV, e um cabeçalho informa o tempo de inferência.

A fila continua sequencial. Não é um detalhe de implementação que eu queira esconder: se o serviço receber mais trabalho do que consegue processar, a latência aumenta. Uma fila precisa de uma estratégia para lidar com sobrecarga e de um orçamento operacional, não apenas acumular solicitações.

Nesse estágio, o bot e a API rodam em um processo que precisa ser iniciado e mantido. Para um projeto pessoal, isso pode ser razoável. Mas eu também queria verificar se era possível transferir o processamento para funções acionadas sob demanda.

## O caminho da Vercel: compilar os componentes em vez de iniciar o Piper

O repositório [piper-vercel](https://github.com/fox3000foxy/piper-vercel) explora outra arquitetura. Em vez de carregar o módulo nativo, a função da Vercel usa um fonemizador eSpeak compilado para WebAssembly e, em seguida, `onnxruntime-web` com o backend WASM para executar o modelo Piper.

O fluxo passa a ser:

```text
Texto
  -> eSpeak / piper-phonemize em WASM
  -> fonemas IPA
  -> identificadores do modelo
  -> ONNX Runtime Web em WASM
  -> amostras PCM
  -> WAV
```

A diferença entre «o WASM está disponível» e «o pacote funciona como está em uma função serverless» exigiu algum trabalho. O pacote de fonemização também inclui uma ponte nativa `.node`, que não corresponde ao runtime pretendido. Por isso, o código usa a interface WASM sem carregar essa ponte, inicializa explicitamente os dados do eSpeak e copia sua árvore de diretórios para `/tmp`, que permite gravação nesse ambiente.

O histórico mostra as etapas sucessivas: primeira inferência do Piper em WASM, uso apenas do fonemizador WASM, inclusão dos dados completos do eSpeak e, depois, suporte a várias vozes e modelos. Os arquivos WASM e os dados de fonemização fazem parte do bundle da função. Já os modelos são resolvidos pelo catálogo e baixados do Hugging Face quando necessário.

O código mantém sessões ONNX na memória, com um cache LRU limitado a duas vozes. Portanto, a memória não é ilimitada, e uma função fria pode precisar baixar e inicializar um modelo antes de sintetizar. Em um ambiente com tempo de vida variável, um cache na memória é uma otimização oportunista: acelera as solicitações atendidas por uma instância aquecida, mas não se deve presumir que sobreviverá a cada invocação.

A conversão de PCM para WAV também é feita pela API. Ela inclui um cabeçalho RIFF, formato mono de 16 bits e a frequência de amostragem definida na configuração do modelo. Nesta implementação, o áudio não é gerado progressivamente: a inferência produz o resultado e, depois, o handler devolve o arquivo completo.

## Um Worker para receber as interações do Discord

A terceira parte é o [piper-interactions-worker](https://github.com/fox3000foxy/piper-interactions-worker), um Cloudflare Worker com Hono. Em vez de uma conexão Gateway persistente, a integração usa a URL de endpoint de interações do Discord. O Discord envia eventos HTTP ao Worker.

O ponto essencial é a verificação Ed25519. O Worker lê o corpo bruto e os cabeçalhos de assinatura, depois verifica a assinatura usando a chave pública do Discord antes de analisar e processar a interação. Essa etapa permite rejeitar solicitações que não chegam pelo mecanismo assinado esperado. Ela não elimina a necessidade de proteger outros segredos de configuração, como o token do aplicativo ou o acesso à API de inferência.

Para um comando, o Worker responde rapidamente com uma confirmação adiada e, em seguida, inicia o restante do trabalho com `waitUntil`. Ele obtém a definição do modelo pela API, envia o texto e os parâmetros ao endpoint de síntese, recebe os bytes do WAV e atualiza a resposta do Discord por meio do webhook. Nesta arquitetura, o Worker não executa o modelo: ele coordena uma API de síntese hospedada na Vercel.

```text
Discord
  | POST assinado
  v
Cloudflare Worker
  | verificação Ed25519
  | confirmação rápida
  +-----------------------> API da Vercel
                              | fonemizador WASM
                              | ONNX Runtime Web
                              v
                         áudio WAV
  <--------------------- Worker atualiza a mensagem
```

As respostas de `/models` e `/dataset` podem ser paginadas com botões. O estado da paginação é codificado no `custom_id` do botão, em vez de ser armazenado em uma sessão persistente da aplicação. Ainda assim, não se pode dizer que o histórico desaparece por completo: o resultado contém um registro codificado com caracteres invisíveis, que o botão «Stats» pode decodificar para mostrar informações como modelo, speaker, alguns parâmetros e duração total.

É uma ideia interessante, mas precisa ser descrita com precisão. Isso não é um banco de dados durável nem uma técnica de privacidade. A informação está no conteúdo da interação e continua associada à mensagem do Discord. O mecanismo evita manter uma tabela de sessões no Worker para esse estado de apresentação.

## A ligação com outra experiência serverless

Essa arquitetura me lembra o [Konosuba RPG](/blog/konosuba-rpg), que descrevi em outro artigo. Nos dois casos, o Discord pode enviar interações HTTP assinadas a um endpoint, e a aplicação evita depender de um processo que mantenha uma conexão Gateway aberta o tempo todo. Os dois projetos mostram como criar interações sem estado persistente da aplicação para cada clique.

A comparação termina onde as necessidades são diferentes. O Konosuba RPG recalcula um estado de combate e renderiza uma imagem; o PiperBot solicita uma inferência de áudio a outro serviço e devolve um arquivo. Não estou afirmando que o Konosuba RPG usa o PiperBot ou esse pipeline de TTS. É uma analogia de arquitetura em torno de interações HTTP, não uma dependência técnica entre os projetos.

## As concessões do serverless

O serverless muda o formato da infraestrutura, não as limitações físicas. Uma função fria precisa carregar seu ambiente, talvez buscar um modelo e inicializar um mecanismo WASM. Uma função aquecida pode reutilizar um cache na memória, mas esse comportamento não equivale a armazenamento garantido. Um modelo grande também pode aumentar o tempo de download, a memória necessária e o tamanho dos artefatos.

Também é preciso pensar na concorrência. A primeira versão nativa serializava explicitamente as sínteses em uma fila FIFO. Na API serverless, o cache de vozes e a função de inferência vivem em um ambiente que pode ser reutilizado, mas isso não deve virar uma promessa de serialização global nem de memória compartilhada entre instâncias. As plataformas podem criar várias instâncias independentes, e valem as cotas e os limites de cada plano.

Por isso, não quero apresentar essa montagem como uma infraestrutura gratuita e ilimitada. Os planos gratuitos tornam a experimentação mais acessível, mas têm orçamentos, condições e limites que podem mudar. Os modelos baixados consomem rede, as execuções consomem processamento e o Discord impõe suas próprias restrições de resposta e tamanho de anexos.

Também há questões de proteção de dados. No fluxo serverless, o texto a ser sintetizado passa pela API da Vercel, que o encaminha ao mecanismo. Não se deve enviar dados sensíveis sem analisar a implantação, os logs e as condições dos fornecedores. O fato de uma função ser efêmera não garante, por si só, que o conteúdo nunca tenha sido registrado.

## O que gosto neste projeto

O PiperBot reúne decisões bem diferentes em torno de uma ideia acessível: permitir que as pessoas explorem vozes da comunidade e as experimentem diretamente no Discord. O processo nativo persistente mostra a vantagem de manter os modelos carregados. A API HTTP mostra como desacoplar a interface do mecanismo. O protótipo na Vercel mostra que é possível substituir uma ponte nativa por componentes WebAssembly, ao custo de outro caminho de integração. O Worker mostra que um bot pode processar interações sem manter uma conexão permanente.

Não são três versões intercambiáveis. A versão nativa é um bot TypeScript com uma dependência de execução persistente. A API local acrescenta um ponto de integração. A versão Vercel/Cloudflare distribui o processamento entre vários serviços. Cada opção desloca as concessões: memória, inicialização a frio, download de modelos, manutenção e visibilidade dos dados.

Prefiro mostrar essas concessões em vez de vender o slogan «serverless». Uma arquitetura sem um servidor de aplicação permanente pode ser prática, mas as funções ainda precisam de processamento, os modelos precisam vir de algum lugar e alguém precisa manter tudo.

Para acompanhar as diferentes partes do projeto, aqui estão os repositórios: [PiperBot](https://github.com/fox3000foxy/piperbot), [API de síntese na Vercel](https://github.com/fox3000foxy/piper-vercel) e [endpoint do Discord no Cloudflare](https://github.com/fox3000foxy/piper-interactions-worker). Os históricos de 15 e 16 de outubro e, depois, de 14 de novembro mostram bem que a arquitetura não surgiu de uma só vez. É justamente esse percurso de experimentação que me interessa.
