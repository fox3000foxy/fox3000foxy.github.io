---
title: "Tentei ressuscitar os filtros de voz do Discord"
description: "Um catálogo antigo recuperado por pouco, 512 MB de modelos ONNX, um módulo nativo para dissecar, horas de testes de áudio e, no fim, o Flamingo, um plugin do Vencord que traz de volta os filtros de voz desaparecidos do Discord."
date: 2026-12-09
tags: ["discord", "flamingo", "reverse-engineering", "cpp", "onnx", "vencord", "audio"]
author_pubkey: "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEoFS9I15CAZojXYc6NMqggEYGct9o9b3JnWdXWOtlzgs2lclmqw8adtWgXUeeBMRHvm5LoajQ+OcImaAyA8jwYA=="
author_sig: "M4lHC0DsFvJE+iAiPufO2+JTC86JeWlJ5BjRJ6a9/WE6pqEJMvo6akGX7XUECqnaogqmAJ2I/2Bi5p0keLFsvQ=="
---

Há alguns dias, voltei a uma ideia que andava na minha cabeça fazia tempo: **encontrar os antigos filtros de voz do Discord**. Não era só recriar uma interface parecida. Eu queria entender como eles funcionavam e, se possível, fazê-los rodar de novo.

![Interface histórica dos filtros de voz do Discord, ilustração de referência tirada da documentação do Discord](assets/flamingo/discord-historical-interface.png)

*Interface histórica do Discord, mantida como referência visual. Não é uma captura do plugin Flamingo atual. Fonte: [Discord Support](https://support.discord.com/hc/en-us/articles/30152512891543-How-to-Use-Voice-Filters-on-Discord).*

Para contextualizar, o Discord havia experimentado filtros que transformavam a voz ao vivo. Alguns eram efeitos de áudio clássicos, outros usavam modelos neurais. A experiência tinha sumido, mas eu lembrava das vozes, das prévias e principalmente dos arquivos que circularam na época.

![Filtros Flamingo: Vencord encaminha blocos do microfone para DSP nativo ou para o backend MeanVC2 separado.](assets/editorial/flamingo-architecture.svg)

*O caminho MeanVC2 não restaura o pipeline neural histórico do Discord.*


Eu achava que a parte mais difícil seria encontrar os modelos. Na verdade, isso era só o começo.

## O catálogo que quase deixamos escapar

No início, procurávamos arquivos ONNX cuja existência a gente já conhecia, mas sem ter as URLs certas nem um inventário aproveitável. Aí encontramos uma mensagem antiga com as informações de um catálogo de março de 2025. Foi realmente isso que destravou a pesquisa.

Estavam lá as associações entre as vozes e os modelos, com referências aos arquivos distribuídos pelo Discord. E a surpresa: **algumas URLs ainda funcionavam**.

Conseguimos recuperar quatro modelos:

| Modelo | Tamanho aproximado | Utilidade |
| --- | ---: | --- |
| `asr_large` | 383 MB | Extrair características da fala |
| `pitch_small_3` | 11,6 MB | Estimar a altura da voz |
| `energy_small_1` | 5,3 MB | Extrair informações de energia |
| `vocoder_large_2` | 112,4 MB | Reconstruir o sinal de áudio |

Um pouco mais de **512 MB** no total. Tinha recuperado boa parte das peças do quebra-cabeça, mas não a forma de montá-las corretamente.

Também quis preservar as referências e os respectivos hashes SHA-256. Alguns arquivos puderam ser verificados pela Wayback Machine, outros não. O objetivo era documentar o que havíamos recuperado, não afirmar que o arquivamento estava completo.

## Encontrar o motor original

Os modelos sozinhos não bastavam. Era preciso saber em que ordem chamá-los, como preparar o áudio, como gerenciar os estados entre dois blocos e como o Discord escolhia um filtro.

Subindo os antigos manifestos do `discord-datamining`, encontramos a distribuição do módulo `discord_voice_filters` para um cliente Windows do Discord. Dentro dele: um arquivo nativo `.node`, ONNX Runtime, DirectML e um JavaScript para fazer a ponte com o cliente.

Foi aí que o Ghidra entrou na história. Começamos a desmontar e descompilar o módulo para entender as funções, as constantes e os caminhos de processamento. Obviamente não é o código-fonte original: o pseudo-C gerado por um descompilador continua sendo uma interpretação do binário. Mas dá pontos de partida bem concretos.

Encontramos, entre outras coisas, os vetores de vozes, construtores de efeitos DSP, referências a filtros de desenvolvimento e os estados recorrentes do vocoder. Alguns nomes escondidos no binário nem apareciam no catálogo conhecido. Isso não significa que tenham sido distribuídos publicamente, apenas que existiam nessa versão do módulo.

## O momento em que finalmente ouvimos alguma coisa

Montamos um primeiro motor de teste com ONNX Runtime e usamos gravações de referência para gerar WAVs. **Skye** foi um dos primeiros resultados audíveis.

Só que um arquivo WAV gerado não é uma reconstrução bem-sucedida. Ele pode ter a duração certa e uma voz reconhecível e, ao mesmo tempo, ser bem diferente do filtro original. Começamos então a comparar as capturas, os espectros, as formas de onda e, principalmente, a ouvir os resultados.

Teve momentos bem absurdos. Uma versão do **Villain** produzia som, mas o resultado não era o que buscávamos. **Ghost** era bem mais complexo do que uma simples reverb. **Space Bunny** parecia próximo em certas medições, sem que isso bastasse para provar uma equivalência perceptiva. E algumas comparações estavam viciadas porque as gravações nem estavam alinhadas no tempo.

Isso me lembrou uma coisa: em áudio, **um benchmark não substitui uma escuta**. Uma correlação ou um espectro médio pode ser animador, mas se o resultado soa errado, ele soa errado.

## Oito efeitos DSP e sete vozes neurais

Acabamos estruturando o trabalho em torno dos **15 filtros**: oito efeitos DSP e sete vozes neurais. Para os DSP, o objetivo era reconstruir o processamento em C++, com testes reproduzíveis. Para as vozes, era preciso também lidar com o custo dos modelos, o carregamento, a latência e a continuidade do áudio.

A questão do determinismo rendeu bastante discussão. Para comparar uma função reconstruída com uma referência, obter exatamente as mesmas saídas pode ser muito útil. Mas congelar artificialmente certos comportamentos no motor final podia degradar o resultado. Separamos, então, as necessidades dos testes das da escuta real.

O mesmo vale para o desempenho. Um **RTF abaixo de 1** significa que processamos um segundo de áudio em menos de um segundo de cálculo, mas isso não garante uma boa experiência ao vivo. As engasgadas, a inicialização, os buffers e as transições entre blocos contam tanto quanto. Fizemos experimentos com threads, pré-carregamento dos modelos e vários backends.

## E se a gente fizesse disso um plugin de verdade pro Discord?

A certo ponto, ter WAVs de demonstração já não bastava. Eu queria selecionar um filtro dentro do Discord, ouvir a prévia dele e usá-lo de verdade no microfone.

Passamos então a uma integração com o **Vencord**. Isso envolveu trabalhar na captura PCM, na injeção no caminho do áudio, nas interações com WebRTC, na interface do menu do microfone e num servidor nativo responsável por processar as amostras.

A primeira grande rampa foi fazer os efeitos DSP funcionarem. Para as vozes neurais, acabamos escolhendo um backend **MeanVC2** separado, em vez de depender do pipeline neural original do Discord. É uma distinção importante: o projeto restaura a experiência dos filtros, mas o motor neural atual não é uma reprodução exata do motor histórico.

Também automatizamos a instalação: download do runtime adequado à plataforma, verificação dos SHA-256, instalação dos recursos necessários e reuso dos arquivos que já estivessem presentes. A ideia era evitar pedir para as pessoas montarem manualmente todos os modelos e binários antes da primeira tentativa.

## O bug de última hora, claro

Pouco antes da publicação, as vozes neurais funcionavam no Windows, mas certos efeitos DSP faziam o servidor nativo fechar com um **código 3**. O problema não estava no Space Bunny em si.

O servidor tentava carregar o **Skye na inicialização**, mesmo quando a gente queria apenas um efeito DSP. Só que os antigos modelos neurais do Discord já não eram mais baixados pelo instalador, já que as vozes usavam o MeanVC2 agora. Resultado: o servidor encerrava antes mesmo de conseguir processar qualquer efeito.

A correção foi bem simples no fim: deixar de inicializar o motor neural histórico nesse servidor e carregar o DSP pedido no momento em que ele é usado. É o tipo de bug que parece óbvio depois de achado, mas que pode fazer a gente perder muito tempo quando se olha primeiro para o filtro que falhou.

## Sábado, 5 de dezembro: fazer o módulo original falar

No sábado, passamos boa parte do tempo tentando responder a uma pergunta bem básica: **como obter uma saída de áudio do módulo real do Discord sem ter o Discord por perto?** No papel, bastava carregar o `.node` e chamar as funções expostas. Na prática, o módulo esperava todo um ambiente Electron e dependências nativas específicas.

Tentamos vários caminhos no Wine, exploramos as chamadas de N-API, procuramos como inicializar o catálogo e entendemos por que algumas execuções terminavam com um código `-3`. Foi preciso passar por modificações de assinatura e um modo CPU para conseguir um ambiente utilizável. O objetivo não era distribuir esse binário modificado, e sim construir um **oráculo**, ou seja, uma referência com a qual comparar o nosso futuro motor.

O primeiro sinal PCM não silencioso depois da seleção do Skye foi um marco de verdade. Só que a saída ainda não era confiável. Alguns testes passavam dos 10 ms de cálculo para uma janela de áudio de 10 ms. Ou seja, a gente acumulava atraso. E quando o processamento acontece de forma assíncrona, medir apenas o tempo da chamada do lado do JavaScript não diz muita coisa.

Acabamos gravando os oito efeitos DSP originais sobre um mesmo arquivo de referência, o **Record 17**, alimentando o módulo com blocos de 480 amostras a 48 kHz. Isso equivale a 10 ms de áudio por bloco. Para deixar a captura mais confiável, o harness deixava propositalmente 25 ms entre os blocos. As saídas eram audíveis, mas isso não provava absolutamente nada sobre rodar em tempo real.

Essa nuance apareceu o projeto inteiro: um arquivo de áudio correto não significa que temos um motor pronto para uma chamada do Discord.

## As primeiras reconstruções: muitos WAV, boas pistas falsas

No começo, tentávamos sobretudo reconstruir um efeito reconhecível a ouvido. O **Robot**, que chamávamos também de DR01D, passou por várias versões até conseguir um resultado convincente. A quinta versão foi aceita na escuta. E a gente sabia que o gerador pseudoaleatório e alguns ressonadores ainda não eram os do módulo nativo.

O **Deep Fried** veio em seguida. Aí foi quase o contrário: o resultado parecia funcionar rápido, mas o nível de saída estava muito alto. No WAV de referência, medimos um RMS em torno de 0,627 e um pico perto de 0,99. Nada ideal se a gente quer manter uma margem confortável antes da saturação. Mantivemos ele como protótipo funcional, anotando que uma passada de qualidade seria necessária.

O **Cave** começou como uma reverb independente em C++, com uma estrutura tipo Schroeder, linhas de atraso e difusores allpass. Dava a impressão esperada de uma voz numa caverna, mas os coeficientes e a topologia exata do motor do Discord não estavam demonstrados. É preciso separar muito bem essas duas afirmações: "parece o Cave" e "portamos o Cave".

O **Megaphone** foi mais direto. Conseguimos comparar uma versão com limitador e obter uma validação na escuta. Nesse ponto, quatro DSP eram considerados funcionais nos nossos protótipos: Robot, Deep Fried, Cave e Megaphone.

Aí chegou a vez do Ghost.

## Ghost, ou como perder tempo com uma boa ideia errada

De início, eu achava que dava para chegar perto do Ghost com atrasos modulados, um pouco de difusão e uma reverb. Primeira versão: o resultado não tinha nada a ver com a referência. Tentamos então uma segunda versão mais espectral, com FFT, memória de magnitudes e fases aleatórias. Nada de novo.

Voltamos ao Ghidra, então. O caminho real de processamento usava bancos de memória espectral, estados internos e uma lógica bem mais complicada do que a reverb imaginada no começo. Em paralelo, ficou a dúvida se a nossa captura dita "nativa" aplicava de fato o filtro certo à sessão certa. A primeira auditoria do harness sugeria que não. Um teste isolado de baseline contra o Ghost mostrou depois que a seleção mudava sim a saída. Era preciso corrigir a nossa interpretação, não apagar o experimento.

É um exemplo bem representativo desses dias. A gente avançava, formulava uma hipótese, um teste parecia confirmá-la e, em seguida, um teste mais bem controlado obrigava a rever a conclusão. Acabei pedindo para deixar o Ghost de lado e terminar os outros filtros antes de voltar a ele.

## Space Bunny e Tunetron: quando dois espectros contam duas histórias

**Space Bunny** e **Tunetron** colocaram outro problema: como saber se o nosso resultado está realmente próximo do original quando as prévias oficiais não usam a mesma voz nem a mesma frase que os nossos testes? Comparar diretamente os espectros médios deles seria tentador, mas daria uma conclusão frágil.

Gravamos então saídas nativas sobre **o mesmo Record 17**, com uma baseline e sessões separadas. A diferença era gritante. Para o Tunetron, na faixa de 500 a 1 000 Hz, o resultado em C++ continha cerca de 9,89 % da energia contra 40,05 % na captura nativa. Para o Space Bunny, a correlação das envoltórias RMS chegava a 0,9647 nessa comparação, o que era bem mais animador. Mas mesmo esse bom número não bastava para dizer que as vozes soavam idênticas.

Também tentamos reencontrar comportamentos internos, como as variações de altura e os processamentos de reverb. As primeiras implementações tinham hipóteses que não podíamos atribuir com certeza ao Discord. Elas foram mantidas como experimentos, e não transformadas artificialmente em versões definitivas.

## Mudar de método: do "parece" ao bit exato

Uma das maiores mudanças foi trabalhar sobre funções nativas isoladas, em vez de comparar dois motores de áudio grandes de ponta a ponta. Construímos harnesses determinísticos, fixamos as seeds e o relógio, capturamos os estados internos e comparamos arrays de `float32` **bit a bit**.

Parece exagero para filtros de voz, mas era muito prático para achar um erro preciso. Quando uma FFT produz 12 288 valores idênticos em 12 288, a gente sabe que não precisa procurar o problema nessa FFT. Quando a divergência começa depois de uma multiplicação ou de uma correção de envoltória, sabe onde olhar.

O diário documenta várias certificações assim, sobre corpora controlados: Tunetron, Deep Fried, Cave e depois trechos do Ghost e do Villain. Para o Ghost, primeiro obtivemos **110 927 valores idênticos em 113 664** numa etapa de modulação. As diferenças restantes eram **zeros com sinal no padrão IEEE 754**. Mantendo a ordem exata das operações, chegamos a 113 664 em 113 664.

É fascinante do ponto de vista técnico, mas levanta uma pergunta: será que a gente precisa mesmo conservar uma multiplicação por zero se ela não muda o som? Para o motor de referência, sim, porque é útil para os testes. Para uma versão otimizada, não necessariamente, desde que se verifique que o comportamento e a qualidade não regridem. Separamos, então, **referência bit a bit** e **motor otimizado**.

As validações exatas estavam sempre ligadas a condições precisas: 48 kHz, blocos de 480 amostras, seed e relógio fixados, às vezes tabelas de inicialização capturadas. Não é uma prova de que todas as taxas de amostragem e todas as configurações são idênticas às do Discord.

## Villain: um detector de altura escondido atrás do resultado

O Villain é um bom exemplo do trabalho que o método anterior permitiu. As primeiras versões estavam muito longe da referência. Em vez de continuar remendando equalizações, isolamos o detector de altura, os filtros IIR dele, a busca de picos, o controlador e o pitch shifter.

Descobrimos que a ordem das operações importava até nos detalhes de cálculo em ponto flutuante. Uma expressão matematicamente equivalente podia dar bits diferentes porque o compilador ou o descompilador tinha agrupado as multiplicações de outra forma. Depois de corrigir esses pontos, as comparações das etapas de FFT, magnitude, envoltória e controlador começaram a bater.

O diário acaba registrando **30 720 amostras idênticas em 30 720** e, depois, **245 760 em 245 760** para um corpus longo com controlador autônomo. É uma prova sólida nesses testes, sem pretender, porém, que tenhamos certificado todas as entradas possíveis.

## As vozes neurais: quatro modelos, muitos estados e uma verdadeira questão de latência

Para as vozes neurais, o pipeline original era de outra natureza. Os modelos não trabalham todos nas mesmas janelas nem nas mesmas frequências. Era preciso extrair características, estimar altura e energia, construir as entradas do vocoder e manter os estados dele de uma chamada para outra.

O diário registra, entre outras coisas, **54 estados recorrentes** para o vocoder e janelas de características a sincronizar. Um erro de deslocamento entre os blocos podia gerar um arquivo de áudio audível e, ao mesmo tempo, estragar as transições ou alterar o timbre.

As sete vozes foram exploradas com os seus embeddings. Os primeiros resultados tinham valor de pesquisa, mas nenhuma validação geral de fidelidade. Para as versões voltadas ao uso, experimentamos depois outro backend, baseado no **MeanVC2**. Foi ele que acabou sendo escolhido para as vozes neurais do plugin publicado.

No lado do desempenho, testamos configurações variadas: ONNX pré-carregado, número de threads, WebAssembly, WebGPU e servidor nativo. Alguns experimentos tinham um rendimento abaixo do tempo real, outros não. Nos nossos experimentos, o WebGPU chegou a descer para perto de 0,6 RTF numa configuração Windows, enquanto o WASM às vezes passava de 2 RTF. Esses números dependem das máquinas, dos modelos e do protocolo de medição; não são benchmarks universais.

![Comparação experimental de espectrogramas feita durante as pesquisas de áudio](assets/flamingo/spectrogram-experiment.png)

*Comparação espectral vinda dos experimentos de pesquisa. Ela ilustra o método de análise, não uma prova de fidelidade de todos os filtros.*

O mais frustrante é que um bom RTF médio não impede cortes no começo de uma gravação. Tivemos arquivos que não perdiam amostras, mas cujos primeiros segundos engasgavam, e versões rápidas cujo resultado soava mais monótono do que a prévia anterior. Isso nos empurrou a olhar para os buffers, os crossfades, os estados persistentes e o pré-carregamento, em vez de simplesmente tentar rodar os modelos mais rápido.

## Domingo 6 e segunda-feira 7: transformar um laboratório em plugin do Vencord

A partir daí, a gente realmente começou a construir a interface e a integração. O repositório Git conta uma sequência bem densa de mudanças: menu de contexto do microfone, grade de filtros, cartões de vozes, retratos, gradientes, ícones, pré-escuta, indicadores de seleção e atualização das configurações do Discord.

Eu queria recuperar o espírito da interface histórica, não só exibir quinze botões. Retrabalhamos então a grade, as cores associadas às vozes, a disposição dos retratos que saem um pouco para fora dos cartões e os estados de seleção. Os detalhes faziam diferença: a estrela no microfone só devia aparecer quando um filtro estava selecionado, o menu da direita devia se atualizar na hora, e as configurações de cálculo não tinham nada a ver no menu de contexto do microfone.

O grande problema continuava sendo o som. O Vencord pode mudar a interface, mas **injetar PCM transformado numa chamada do Discord** é bem mais complicado. Exploramos as conexões de voz, os callbacks de gravação bruta, os pontos de entrada do WebRTC e os mecanismos de filtragem de mídia. Algumas tentativas conseguiam capturar amostras, mas não reinjetá-las no caminho certo. Outras atrapalhavam a câmera ou o compartilhamento de tela.

Fizemos, então, várias idas e vindas entre os motores de áudio, com uma restrição simples: um filtro de voz não pode estragar o resto de uma chamada do Discord. A versão final do plugin usa WebRTC por padrão na configuração testada.

## Segunda-feira 7: tornar o motor instalável sem fazer tudo na mão

No começo, rodar o motor supunha conhecer os caminhos certos, os modelos, as tabelas DSP e as dependências. Era aceitável para experimentar no Stella, bem menos para alguém que clona o repositório no Windows.

Adicionamos, então, builds multiplataforma no GitHub Actions, arquivos com versionamento e um arquivo `SHA256SUMS`. O plugin baixa o runtime de acordo com o sistema e verifica os arquivos. Ele também busca as tabelas necessárias aos DSP. Mais tarde, integramos a instalação dos recursos do MeanVC2 e das dependências deles.

Isso ainda não deixa o Flamingo instalável com um clique: continua sendo preciso compilar o Vencord com o *userplugin*. Mas pelo menos, uma vez com o plugin presente, já não é necessário colocar manualmente cada modelo ONNX na pasta certa.

## Terça-feira 8: os últimos quilômetros são sempre os mais longos

Na terça, consolidamos sobretudo o que funcionava separadamente. O menu podia estar bonito e o motor produzir bons WAVs sem que os dois funcionassem juntos numa chamada de verdade.

Trabalhamos na continuidade do monitoramento, na seleção do microfone, no processamento dos blocos de áudio, na preservação do estado dos filtros e no tratamento de erros. O backend MeanVC2 foi conectado à inicialização do plugin e às chamadas de áudio. Também experimentamos um aplicativo de desktop separado, mas ele ficou no estágio de prévia, sem microfone virtual completo.

Outra fonte de problemas era a diferença entre o runtime nativo e o motor neural. Os filtros DSP podiam funcionar enquanto as vozes falhavam por causa de um ambiente Python ou de um modelo faltando, e vice-versa. Acabamos separando os processos para evitar que uma troca de filtro provocasse reinicializações desnecessárias.

Foi também aí que começamos a tratar as mensagens de erro como uma funcionalidade de verdade. "Neural backend not connected yet" não bastava para entender se o problema vinha de um download, de uma sessão ONNX ou do próprio processo. Era preciso diagnósticos aproveitáveis, e não simplesmente um botão que não faz nada.

## Quarta-feira 9: a release e, depois, o último crash

Na quarta de manhã, finalmente tínhamos uma integração que funcionava no Windows. As vozes neurais passavam, a interface respondia, os recursos se instalavam automaticamente. Mas, na hora de verificar os DSP, o Space Bunny fazia o servidor nativo fechar com um código 3.

Inspecionando a inicialização, encontramos a dependência escondida: o servidor DSP ainda inicializava o Skye com os antigos modelos do Discord, enquanto o plugin já usava o MeanVC2 para as vozes. Removemos essa inicialização desnecessária, mantivemos os efeitos DSP e regeneramos os binários.

A release **v1.0.1** foi então publicada com os seus arquivos para Windows, Linux e macOS, os recursos do MeanVC2 e as somas de verificação. O plugin foi retestado no Windows e, depois, anunciado publicamente.

No fim, os cinco dias não consistiram em escrever quinze filtros e uma interface de uma vez só. A gente alternou recuperação de arquivos, engenharia reversa, medições, escuta, protótipos jogados fora, correções de baixo nível, testes no Wine, integração com o Discord e empacotamento. E ainda há caminhos abertos. É justamente isso que torna esse projeto interessante de contar.


## Flamingo v1.0.1

Em **9 de dezembro de 2026**, publicamos o [Flamingo v1.0.1](https://github.com/fox3000foxy/Flamingo/releases/tag/v1.0.1), com o motor nativo e o plugin do Vencord documentados. O repositório é público: [fox3000foxy/Flamingo](https://github.com/fox3000foxy/Flamingo).

Não é um plugin oficial do Discord, nem uma garantia de que cada filtro é idêntico bit a bit ao de 2025. O plugin do Vencord se instala atualmente como *userplugin* a compilar com o Vencord, e não como uma extensão autônoma de um clique. E os modelos neurais usam o nosso backend MeanVC2.

Mas o resultado está aí: saímos de lembranças de filtros desaparecidos e de um catálogo velho para um projeto C++ com efeitos de áudio, vozes, interface e releases multiplataforma.

O que mais me marcou não foi nem a quantidade de código escrita em poucos dias. Foi o número de vezes em que tivemos que voltar às provas: um hash, um manifesto, uma chamada nativa, um WAV, uma medição, um teste no Windows. Sem isso, teríamos confundido facilmente "produz som" com "recuperamos o funcionamento original".

E ainda há muita coisa a fazer: melhorar a fidelidade acústica, reduzir a latência, consolidar os testes e continuar entendendo os detalhes do motor histórico. Mas, para uma primeira versão utilizável, já é uma etapa e tanto.

---

*Fontes técnicas: [repositório Flamingo](https://github.com/fox3000foxy/Flamingo), [release v1.0.1](https://github.com/fox3000foxy/Flamingo/releases/tag/v1.0.1), [manifesto histórico do módulo](https://github.com/xhyrom/discord-datamining/blob/a93b84477393985cdee4e32d15998b2b278cd238/data/client/channels/stable/host/modules/discord_voice_filters/info.json). Os modelos e recursos históricos permanecem sujeitos aos direitos dos seus titulares.*
