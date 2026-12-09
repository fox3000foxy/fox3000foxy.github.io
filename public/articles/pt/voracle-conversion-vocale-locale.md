---
title: "Voracle: converter a própria voz localmente, do laboratório ao Android e ao Chromium"
description: "Como dei continuidade às pesquisas de áudio do Flamingo rumo à conversão de voz local com MeanVC2, Vocos, Android e Chromium."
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
author_sig: "LahOXHrz7jUr5GiBlcT5Qo+NrR+KmzEEf8t+potZWmgSM3YlV2ULi7dm7lUmF22P0tmNc9dGVqmVFGgxxpW67w=="
---

Um filtro de voz pode parecer simples para quem olha de fora: escolhe-se uma voz, fala-se e o som muda. Mas, entre um modelo que produz um WAV e uma conversão agradável em tempo real, há muitas coisas que precisam estar alinhadas: frequências de amostragem, janelas de processamento, estados recorrentes do modelo, buffers, dispositivos de áudio e limites da plataforma.

O [Voracle](https://github.com/fox3000foxy/Voracle) é meu projeto para explorar essa conversão de voz localmente, no Android e no Chromium. Ele se apoia no trabalho de pesquisa que contei no [meu artigo sobre o Flamingo](/blog/comment-j-ai-reconstruit-les-filtres-vocaux-discord), mas é importante distinguir os dois projetos. O Flamingo buscava recuperar e integrar filtros de voz associados ao Discord. O Voracle é um aplicativo de conversão local, com um mecanismo MeanVC2 e um vocoder Vocos na versão descrita em seu repositório público.

Essa diferença importa. Reutilizar ideias, métodos de teste ou a experiência adquirida em um projeto não significa que os modelos, as vozes e os pipelines sejam idênticos. Quero apresentar o Voracle pelo que ele faz e pelo que ainda é experimental, sem atribuir a ele uma fidelidade que não promete.

## O objetivo: manter o processamento no dispositivo

![Pipeline local do Voracle: blocos do microfone passam por pré-processamento, MeanVC2, Vocos e buffer de saída.](assets/editorial/voracle-architecture.svg)

*Android e Chromium compartilham as etapas gerais, mas usam caminhos de áudio próprios.*


A proposta central do Voracle é realizar a inferência de áudio localmente. O microfone alimenta o mecanismo instalado no dispositivo; as amostras transformadas seguem para o monitoramento ou para o ponto de entrada de áudio previsto pela plataforma.

Isso evita enviar cada bloco de voz a um servidor remoto para fazer a conversão. É interessante pela latência, pela experimentação offline no Android e por reduzir a transferência de áudio. Isso não significa que nunca há downloads: na extensão para Chromium, os modelos são baixados no primeiro uso e mantidos no cache verificado do navegador.

O modelo geral se parece com isto:

```text
Microfone
   |
   v
captura de áudio e blocos contínuos
   |
   v
pré-processamento e extração de características
   |
   v
conversão MeanVC2 com perfil de voz
   |
   v
vocoder Vocos e reconstrução
   |
   v
buffer de saída -> monitoramento ou dispositivo virtual compatível
```

A cadeia pode variar conforme o cliente. O mecanismo nativo do Android, a extensão do Chromium e o estúdio Web experimental não necessariamente usam os mesmos filtros, resamplers ou estratégias de buffer. Uma arquitetura comum não implica comportamentos idênticos bit a bit.

## O trabalho que começou com o Flamingo

No [artigo sobre o Flamingo](/blog/comment-j-ai-reconstruit-les-filtres-vocaux-discord), descrevo as dificuldades de entender filtros de áudio, comparar resultados e transformar uma experiência de pesquisa em uma integração utilizável. Uma das lições mais importantes foi que um resultado sonoro não basta para provar que o sistema funciona em tempo real ou reproduz exatamente uma referência.

Um WAV pode parecer plausível e esconder um descompasso entre blocos. Um benchmark pode apresentar um bom tempo médio e ainda assim revelar cortes durante a reprodução. Uma semelhança percebida pelo ouvido pode ser interessante, sem provar que a implementação original foi recriada.

O Voracle retoma essa cautela metodológica, mas não dá continuidade à restauração do pipeline neuronal original do Discord. Os perfis de voz e os modelos MeanVC2/Vocos formam um backend distinto. O papel do projeto é oferecer uma conversão de voz utilizável dentro dos limites de suas plataformas, não afirmar que cada voz corresponde exatamente a um filtro histórico.

## Por que Android e Chromium?

Gosto especialmente de projetos que tornam uma experiência de áudio acessível sem obrigar cada pessoa a instalar um servidor Python complexo. Android e Chromium oferecem dois ambientes bem diferentes para isso.

No Android, o mecanismo C++ é integrado ao aplicativo. O README descreve uma captura mono a 48 kHz em blocos de 20 ms, com inferência na CPU e um serviço em primeiro plano para manter o fluxo de áudio quando a atividade muda de estado. O aplicativo permite monitorar o resultado localmente. Também oferece configurações que afetam o processamento e a reprodução, como volume, parâmetros de conversão e redução de ruído, dependendo da versão.

No Chromium, a extensão pode atuar como um microfone virtual no navegador, para sites que permitem selecionar explicitamente a entrada de áudio. Não é um dispositivo global do sistema. É preciso extraí-la para um local estável, ativar o modo de desenvolvedor para carregar a extensão, conceder acesso ao microfone e, em seguida, escolher o Voracle no site desejado. A compatibilidade também depende do site e da forma como ele enumera as entradas de áudio.

Esses detalhes podem parecer menos empolgantes que um diagrama de modelo, mas são eles que determinam se alguém consegue realmente usar o projeto. «Funciona no navegador» não quer dizer «funciona em todos os aplicativos do computador».

## Os blocos de áudio e a continuidade

O som ao vivo chega continuamente, mas os modelos trabalham com janelas discretas. É necessário acumular amostras suficientes para formar uma janela, preservar os estados entre chamadas e reconstruir uma saída que não pareça reiniciar a cada bloco.

No código de áudio do Voracle, o caminho do navegador usa um AudioWorklet para capturar e reproduzir amostras. O processamento da conversão é transferido para um worker, enquanto um buffer circular absorve diferenças de ritmo entre a entrada e a saída. O worklet acompanha, entre outras coisas, underruns, amostras perdidas e a quantidade de áudio aguardando no buffer.

O pré-buffer é uma concessão. Se for curto demais, uma inferência um pouco lenta pode causar falta de dados e uma falha audível. Se for mais longo, a reprodução fica mais estável, mas a latência aumenta. Um ajuste muito leve de velocidade pode ajudar o buffer a voltar ao nível desejado, mas não substitui uma inferência suficientemente rápida nem um processamento que preserve corretamente os limites entre blocos.

O mecanismo também mantém informações que atravessam várias chamadas: caches do modelo, contexto de áudio recente, sobreposição de janelas e estado do vocoder. Reiniciá-los com frequência pode interromper a continuidade. Por outro lado, mantê-los de forma inconsistente pode misturar duas sessões ou duas configurações. Essa é uma das razões pelas quais trocar de voz, modelo ou parâmetros deve ser tratado como uma transição do pipeline, não apenas como a mudança de um rótulo na interface.

## RTF: útil, mas não suficiente

Para medir o desempenho de áudio, uso, entre outras métricas, o RTF, ou *Real-Time Factor*. O cálculo consiste em dividir o tempo de processamento pela duração do áudio processado. Um RTF de 0,5 significa que um segundo de áudio exigiu cerca de meio segundo de processamento nas condições da medição. Em geral, é necessário que o RTF seja menor que 1 para acompanhar o tempo real, mas isso não garante uma reprodução fluida.

É preciso levar em conta a latência até a primeira amostra, a distribuição dos tempos de processamento, o pré-buffer, as pausas do runtime e as tarefas concorrentes no telefone. Um mecanismo com RTF médio de 0,8 ainda pode ter picos que ultrapassam o tempo disponível para processar um bloco. Um bom resultado em um arquivo completo também não mostra como o aplicativo se comporta quando a tela apaga ou quando o sistema faz a gestão do microfone.

O servidor nativo expõe medições do tempo de processamento e do RTF para os blocos de áudio, o que ajuda a observar esses fenômenos. Os números dependem do modelo, do número de etapas, do dispositivo e da configuração. Por isso, não os apresento como uma promessa universal de «conversão em tempo real em qualquer telefone».

A continuidade também é uma propriedade perceptiva. É preciso ouvir os ataques das palavras, os silêncios, as mudanças de altura e as transições entre blocos. Esse é exatamente o tipo de nuance que aprendi a levar a sério durante as experiências descritas no Flamingo.

## A experiência WASM: um caminho, não uma equivalência garantida

O repositório também contém trabalhos em torno de um estúdio WebAssembly. Esse caminho é empolgante porque executa grafos ONNX no navegador sem exigir uma instalação nativa tradicional. O estúdio carrega um worker dedicado, executa as etapas do modelo e conecta o resultado a uma interface de monitoramento.

Mas a documentação do repositório deixa claro: essa variante é experimental. Os filtros de entrada e o resampling da saída não são iguais aos do mecanismo nativo, e a paridade de áudio com ele não foi verificada. O probe WASM pode executar vários grafos separadamente com entradas sintéticas e verificar se as saídas são finitas. Isso confirma que, nesse teste, os grafos produzem números utilizáveis. Por si só, não valida uma conversão completa, a fidelidade acústica nem uma experiência de microfone ao vivo idêntica à do mecanismo C++.

Gosto de lembrar essa distinção: «o modelo é executado em WASM» é uma etapa; «todo o pipeline funciona como o nativo» é outra. Antes de chegar a uma conclusão mais abrangente, é preciso conectar os estados de streaming, o resampling, a reconstrução pelo vocoder, os buffers e fixtures de áudio controladas.

## O limite do microfone virtual no Android

O Android traz outra restrição, ainda mais visível: o sistema controla o acesso ao microfone e a arbitragem entre aplicativos. O aplicativo pode capturar o som e reproduzi-lo localmente, mas injetar um microfone virtual em outro aplicativo não é uma capacidade genérica disponível da mesma forma em todos os dispositivos.

O repositório descreve uma rota virtual experimental para alguns dispositivos Samsung, com Shizuku e uma ação explícita para preparar e iniciar o fluxo. Mesmo nesse contexto, o Android pode arbitrar as sessões de captura de forma a impedir uma captura simultânea. O README alerta que esse caminho não é garantido em todos os dispositivos aparentemente compatíveis.

Portanto, esse recurso não deve ser apresentado como uma saída de áudio universal do sistema. O monitoramento local é uma função separada. A rota de microfone virtual é experimental, depende do dispositivo e de sua política de captura, e não elimina essas restrições. Recomenda-se usar fones de ouvido durante os testes de monitoramento para evitar o retorno acústico.

## Modelos, cache e distribuição

Os modelos representam uma parte importante da experiência. Na extensão do Chromium, o primeiro uso baixa cerca de 176 MiB de modelos do GitHub. Depois, os arquivos são reutilizados a partir de um cache local e suas impressões digitais são verificadas. É mais prático do que pedir aos usuários que baixem cada modelo manualmente, mas exige um download inicial considerável.

A versão Android publicada inclui os modelos no APK e, por isso, pode funcionar offline depois de instalada. Essa comodidade aumenta o tamanho do pacote. Para compilar a partir do código-fonte, é preciso preparar os modelos e embeddings esperados pelo mecanismo. Grafos, vozes, embeddings e bibliotecas de terceiros podem ter licenças diferentes: é preciso conferir os avisos antes de redistribuir arquivos.

O repositório público disponibiliza o código do mecanismo nativo, do aplicativo Android, da extensão do Chromium, do catálogo e das experiências Web. Também descreve os cuidados com os lançamentos e os limites de compatibilidade. Acho importante não confundir a acessibilidade do software com um direito automático de redistribuir todos os pesos dos modelos.

## O que foi publicado e o que ainda está em exploração

O Voracle está disponível publicamente e apresenta instruções concretas de instalação para Android e Chromium. O repositório e seus lançamentos podem ser consultados no [GitHub](https://github.com/fox3000foxy/Voracle). Isso não transforma todos os caminhos presentes na árvore de trabalho em funcionalidades validadas.

O cliente Chromium publicado pode usar um microfone virtual no navegador, com os limites de seleção e compatibilidade já mencionados. O aplicativo Android oferece conversão e monitoramento locais nos dispositivos pretendidos; seu APK inicial é assinado para depuração, não é um pacote da Play Store assinado para produção. O roteamento virtual para Samsung continua sendo um experimento condicional.

O estúdio WASM independente também está marcado como experimental. Os probes que executam grafos individualmente não são validações completas do pipeline. As variantes nativa e WASM não têm automaticamente a mesma qualidade, latência ou comportamento de buffer.

Prefiro fazer essa distinção com clareza. Um README que separa o que já foi entregue do que ainda está em andamento oferece uma base melhor para qualquer pessoa testar, contribuir ou escolher outra solução. É menos espetacular que uma promessa absoluta, mas muito mais útil.

## Uma experiência local que continua em aberto

O que gosto no Voracle é o desafio de fazer uma cadeia de áudio moderna funcionar em ambientes cotidianos. É possível estudar os componentes, testar o mecanismo nativo, comparar o aplicativo Android e inspecionar as experiências do navegador. As decisões não ficam escondidas atrás de uma API remota de conversão: estão no código público, e a inferência principal acontece localmente.

O projeto não elimina as concessões. Os modelos ocupam espaço, os telefones têm recursos limitados, o navegador impõe suas regras de captura e o Android continua controlando o microfone. Os planos de hospedagem e os downloads também têm limites; «código aberto» não significa «infraestrutura ilimitada» nem «todos os modelos estão livres de quaisquer condições».

Para mim, a visão continua motivadora: tornar a conversão de voz mais acessível, preservar o processamento local tanto quanto possível e documentar o que realmente funciona. A experiência com o Flamingo proporcionou um terreno valioso para aprender, mas o Voracle agora é um projeto distinto, com seus próprios mecanismos, interfaces e limitações.

O código-fonte, a documentação e os lançamentos estão em [fox3000foxy/Voracle](https://github.com/fox3000foxy/Voracle). Para entender o ponto de partida da minha pesquisa de áudio, veja também [o artigo sobre o Flamingo](/blog/comment-j-ai-reconstruit-les-filtres-vocaux-discord).
