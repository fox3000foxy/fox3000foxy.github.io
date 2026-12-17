---
title: "Tentei colocar o caos humano em equações"
description: "Como algumas fórmulas matemáticas, o acaso e pequenas imperfeições podem dar a impressão de que um objeto virtual tem uma personalidade."
date: 2026-12-17
tags: ["balade", "mathematics", "psychology", "javascript", "research"]
author_pubkey: "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEoFS9I15CAZojXYc6NMqggEYGct9o9b3JnWdXWOtlzgs2lclmqw8adtWgXUeeBMRHvm5LoajQ+OcImaAyA8jwYA=="
author_sig: "yvAaKwNRhT09f32AUoOdlyqvZXdUlDcND8iaFP/37WzQwwz3dS9U53fwcZqouUw+MfwmWcOWcE4bC5LkQAKF8Q=="
---

Mexa o mouse de uma ponta à outra da tela. Agora tente reproduzir exatamente o mesmo movimento.

Você provavelmente vai chegar ao mesmo destino, mas não vai reproduzir perfeitamente as acelerações, as hesitações e as pequenas correções do seu primeiro gesto. E, no entanto, você não tem a impressão de estar resolvendo um problema matemático particularmente complexo.

É exatamente isso que tentei reproduzir com o Balade.

![Balade, tema Ghost](assets/balade/balade_ghost_promo_1140x560.png)

O Balade é uma extensão de navegador que faz aparecerem pequenos cursores autônomos nas páginas web. Eles passeiam, inspecionam elementos, se seguem, esbarram uns nos outros e podem até parecer entediados.

Isso serve para alguma coisa? Não muito. Mas por trás dessas pequenas setas se esconde uma pergunta que eu acho fascinante: até onde conseguimos ir com matemática antes de começar a perceber uma personalidade por trás de alguns pixels?

## O problema da perfeição

Para deslocar um objeto de um ponto A para um ponto B, a solução mais evidente é interpolar suas coordenadas. Matematicamente, é limpo. Visualmente, é terrivelmente mecânico.

Podemos adicionar uma aceleração e uma desaceleração. Mas ainda falta alguma coisa: o computador não erra o alvo, não muda de ideia e não tem nenhum motivo para fazer um desvio.

Com o ChatGPT e o Claude, explorei diferentes caminhos matemáticos para reproduzir não apenas o movimento, mas também as imperfeições que o acompanham. Parte da minha pesquisa também se concentrou no CursorSwarm, cujos mecanismos documentei antes de fazer minha própria implementação sem reutilizar seu código.

E bem rapidamente percebi que algumas respostas já existiam muito antes dos navegadores web.

## Em 1954, alguém já tinha parte da resposta

Paul Fitts estuda a relação entre velocidade e precisão dos movimentos humanos. Atingir um alvo leva mais tempo quando ele está longe ou é pequeno.

No Balade, uso uma formulação logarítmica dessa lei:

**T = (0,08 + 0,085 × log₂(1 + D/W)) / v**

D representa a distância, W a largura do alvo (no mínimo 4 pixels) e v a velocidade própria do cursor. A duração antes da aplicação dessa velocidade é limitada entre 0,12 e 0,75 segundo.

Para um alvo de 24 pixels e uma velocidade unitária, percorrer 100 pixels leva cerca de 0,28 segundo, contra 0,51 segundo para 800 pixels. Oito vezes mais longe, mas menos de duas vezes mais tempo.

Começamos a reproduzir uma limitação do sistema motor humano sem reproduzir o cérebro que o controla.

## A forma de um movimento

Saber quanto tempo um movimento dura não nos diz como executá-lo.

Em 1985, Tamar Flash e Neville Hogan publicam um modelo de coordenação do braço humano baseado na minimização do jerk, a derivada da aceleração. Para um deslocamento normalizado com condições de repouso nas extremidades, obtemos esta função:

**s(t) = 10t³ - 15t⁴ + 6t⁵**

```javascript
function minimumJerk(t) {
    return t * t * t * (10 + t * (-15 + 6 * t));
}
```

Algumas multiplicações bastam para produzir uma progressão que acelera e depois desacelera suavemente.

No Balade, a trajetória é construída a partir de arcos de círculo ligados tangencialmente. Obtemos curvas, S, ganchos ou ondulações. Uma parametrização por comprimento de arco permite dissociar a forma do caminho da progressão temporal.

A geometria determina o caminho. Fitts determina a duração. O jerk mínimo determina a progressão. E cada cursor pode deformar essa progressão segundo sua própria assinatura motora.

![Demonstração animada do Balade](assets/balade/promo-ghost.gif)

Mas mesmo com tudo isso, meus cursores ainda podiam parecer artificiais. Eles eram bons demais.

## Ensinar uma máquina a errar

Quando você tenta alcançar um botão pequeno, às vezes você o ultrapassa antes de voltar a ele. Então introduzi esta imperfeição: um cursor pode errar seu destino, parar brevemente e depois fazer uma correção mais precisa.

Se cada cursor errasse exatamente uma vez o alvo, com exatamente a mesma amplitude, teríamos apenas substituído uma perfeição mecânica por uma imperfeição mecânica.

Era preciso introduzir incerteza.

## A entropia, ou por que o acaso não basta

Em 1948, Claude Shannon introduz uma medida de incerteza em sua teoria da informação:

**H(X) = -∑ pᵢ log₂(pᵢ)**

Imagine quatro trajetórias possíveis. Se o cursor sempre seguir a mesma, a entropia dessa escolha é nula. Se as quatro forem equiprováveis, ela vale dois bits.

Maximizar essa entropia tornaria nosso cursor mais humano? Não. Um cursor cuja posição fosse totalmente aleatória a cada quadro pareceria um bug gráfico.

O que eu procuro está entre os dois: um comportamento cuja lógica conseguimos compreender sem necessariamente conseguir prever cada detalhe.

O destino continua compreensível, mas a maneira de alcançá-lo varia. Os parâmetros individuais, as restrições geométricas e os estados internos estruturam essa variabilidade.

Não estou medindo aqui a entropia real dos movimentos humanos, nem estou demonstrando um caos determinístico no sentido matemático. A entropia informacional me serve como estrutura para refletir sobre a incerteza desses comportamentos.

## A vida, essa estranha resistência à desordem

Em [O Jogo da Vida 2.0](https://youtu.be/cKkFzGMfWA8?t=470), EGO apresenta os xenobots, estruturas biológicas concebidas a partir de células embrionárias de Xenopus laevis. Os trabalhos de Kriegman, Blackiston, Levin e Bongard associam concepção algorítmica e fabricação biológica.

Por volta de 8 minutos e 50 segundos, EGO aborda, entre outras coisas, a injeção de RNAs mensageiros para orientar a diferenciação celular. Mas a passagem que mais me interessa chega [por volta de 22 minutos e 20 segundos](https://youtu.be/cKkFzGMfWA8?t=1340), quando ele fala de entropia.

Uma célula mantém sua organização, repara suas estruturas e gasta energia para preservar seu funcionamento. A vida mantém localmente uma ordem trocando matéria e energia com seu ambiente, sem contradizer o segundo princípio da termodinâmica.

Evidentemente, não estou comparando meus objetos JavaScript a organismos biológicos.

Mas essa reflexão me interessa por outro motivo: no Balade, procuro manter uma coerência comportamental apesar da introdução permanente de incerteza.

A entropia termodinâmica e a entropia informacional não são intercambiáveis. Elas nos levam, no entanto, aqui a refletir sobre uma questão comum: como uma organização pode persistir no meio de flutuações?

## Dar uma personalidade a uma variável

![Os cursores do tema Classic](assets/balade/theme-classic.png)

No Balade, alguns cursores são mais rápidos, outros mais hesitantes. Alguns seguem seus semelhantes, enquanto outros preferem ficar sozinhos.

Eles possuem assinaturas motoras, temperamentos, papéis sociais, humores e hábitos. Tecnicamente, estamos sempre falando de parâmetros, probabilidades e pequenas máquinas de estados.

Um cursor impaciente não sente nenhuma impaciência. Um cursor solitário não sente nenhuma solidão.

No entanto, se um cursor é sistematicamente mais enérgico que os outros, começamos a reconhecê-lo pelo seu jeito de se mover. Uma personalidade totalmente aleatória não seria uma personalidade, mas uma sucessão de comportamentos sem continuidade.

As interações coletivas também se inspiram nos trabalhos de Craig Reynolds sobre comportamentos autônomos. Regras locais podem produzir configurações coletivas sem que um maestro controle cada deslocamento. Uma mola amortecida permite, entre outras coisas, simular certos esbarrões.

## Simular o tédio

Como fazer um cursor compreender que ele já inspecionou um elemento o suficiente?

O Balade usa uma noção de saciedade. Quanto mais um elemento é visitado, menos interessante ele se torna. Essa saciedade decresce progressivamente, numa escala de dez minutos. Um elemento nunca explorado se torna relativamente mais atrativo.

O cursor pode parecer perder o interesse por um botão, partir para explorar outra coisa e depois voltar mais tarde.

Ele não tem consciência de estar entediado. Não preciso reproduzir o tédio em si, apenas algumas de suas manifestações observáveis.

Cadeias de Markov de ordem um também permitem aprender localmente sequências de cliques e antecipar certos destinos. Os cliques e digitações fantasma dos cursores continuam sendo simulações visuais: eles não modificam os campos da página.

![Balade, tema Field Notebook](assets/balade/theme-field-notebook.png)

## Alguns triângulos e um círculo

Em 1944, Fritz Heider e Marianne Simmel apresentam a participantes uma animação composta de formas geométricas simples.

Nenhum rosto, nenhum diálogo. Apenas movimentos.

E, no entanto, os participantes descrevem espontaneamente histórias, atribuem intenções às formas e interpretam suas interações como relações sociais.

Não há nada na geometria de um triângulo que possa sentir raiva. É o observador que constrói essa interpretação a partir do movimento.

Mais de 80 anos depois, acho essa experiência particularmente relevante quando falamos de personagens virtuais ou até mesmo de simples cursores de mouse.

## Por que nos apegamos a pixels?

Esse é justamente o título de outro vídeo do EGO: [Por que nos apegamos a pixels?](https://youtu.be/lQsNrwK9Esk).

Podemos nos apegar a um personagem fictício, a uma criatura virtual ou a um objeto ao qual demos um nome, mesmo sabendo que ele não possui nenhuma consciência.

O fato de conhecer a natureza artificial de algo não nos impede de lhe atribuir características humanas. É isso que chamamos, em particular, de antropomorfismo.

No Balade, um cursor nem sequer tem rosto. Ele não precisa sorrir para parecer alegre, nem falar para parecer impaciente.

Ele se move. E nosso cérebro faz parte do resto.

Parte da personalidade que percebemos não se encontra diretamente no código-fonte. Ela se encontra na interpretação que fazemos de sua execução.

![Balade, tema Clay Pebbles](assets/balade/theme-clay-pebbles.png)

## E a inteligência artificial em tudo isso?

Há algo de bastante irônico no fato de eu ter usado duas inteligências artificiais para desenvolver um sistema que não usa nenhuma rede neural.

ChatGPT e Claude me acompanharam na exploração de modelos matemáticos, na formulação de hipóteses e nas experimentações.

Mas, uma vez que o Balade está rodando no seu navegador, nenhum LLM decide a próxima ação de um cursor. Sem inferência remota, sem modelo generativo. Apenas matemática clássica, estados, interações e acaso.

A inteligência artificial participou da concepção do sistema, não do seu funcionamento.

## Até o caos precisa ser eficiente

Evidentemente, era preciso que tudo isso rodasse num navegador sem transformar cada página web num benchmark de CPU.

Numa bancada de 200.000 gestos de 24 etapas cada um, várias substituições foram avaliadas:

| Otimização | Resultado no benchmark |
| --- | --- |
| Rotação iterativa da direção | Cerca de 4 vezes mais rápida |
| Curvas de progressão pré-calculadas | Eliminação das potências por quadro |
| Ângulo triplo sem atan2 | Cerca de 3 vezes mais rápido |
| Distâncias ao quadrado | Cerca de 2 vezes mais rápido |
| Tabela de senos | Cerca de 3 vezes mais lenta, rejeitada |

Uma otimização matematicamente sedutora nem sempre é uma otimização computacional. É preciso medir. Esses resultados dizem respeito às operações testadas, não a uma aceleração global da extensão.

## O artigo científico

Quis documentar essa experimentação de outra forma que não através de um README do GitHub. Então redigi um artigo intitulado **Balade: como pequenas setas aprenderam a parecer vivas**.

Ele detalha os modelos matemáticos, suas constantes, os comportamentos implementados, as experimentações de desempenho e os erros encontrados durante o desenvolvimento. Trata-se de um trabalho independente, não avaliado por pares.

- [Leia o artigo em francês (PDF)](https://github.com/fox3000foxy/balade-extension/releases/latest/download/balade.fr.pdf)
- [Leia o artigo em inglês (PDF)](https://github.com/fox3000foxy/balade-extension/releases/latest/download/balade.en.pdf)
- [Fontes LaTeX](https://github.com/fox3000foxy/balade-extension/tree/main/paper)
- [Site do Balade e demonstrações](https://fox3000foxy.github.io/balade-extension/)
- [Explicações interativas dos modelos](https://fox3000foxy.github.io/balade-extension/how-it-works.html)

## Afinal, o que eu realmente reproduzi?

Não reproduzi um cérebro humano. Não criei consciência. Também não demonstrei que minhas trajetórias eram estatisticamente indistinguíveis das de um usuário de verdade.

Simplesmente tentei reproduzir características suficientes do movimento e do comportamento humano para que um objeto virtual pudesse parecer animado por alguma coisa.

O código não sente nada. As variáveis não pensam. Os cursores não têm nenhuma consciência da própria existência.

Mas se um deles desaparecesse depois de passar várias horas passeando pela sua tela, você perceberia a ausência dele?

E, se sim, do que exatamente você sentiria falta?

Alguns pixels?

Ou a personalidade que você lhes tinha dado?

## Fontes e referências

- Fitts (1954), [The Information Capacity of the Human Motor System in Controlling the Amplitude of Movement](https://doi.org/10.1037/h0055392).
- Shannon (1948), [A Mathematical Theory of Communication](https://doi.org/10.1002/j.1538-7305.1948.tb01338.x).
- Flash e Hogan (1985), [The Coordination of Arm Movements: An Experimentally Confirmed Mathematical Model](https://doi.org/10.1523/JNEUROSCI.05-07-01688.1985).
- Heider e Simmel (1944), [An Experimental Study of Apparent Behavior](https://doi.org/10.2307/1416950).
- Reynolds (1987), [Flocks, Herds and Schools](https://doi.org/10.1145/37401.37406).
- Reynolds (1999), [Steering Behaviors For Autonomous Characters](https://www.red3d.com/cwr/steer/).
- Nass e Moon (2000), [Machines and Mindlessness](https://doi.org/10.1111/0022-4537.00153).
- Epley, Waytz e Cacioppo (2007), [On Seeing Human](https://doi.org/10.1037/0033-295X.114.4.864).
- Kriegman, Blackiston, Levin e Bongard (2020), [A scalable pipeline for designing reconfigurable organisms](https://doi.org/10.1073/pnas.1910837117).
- EGO, [O Jogo da Vida 2.0](https://youtu.be/cKkFzGMfWA8) e [Por que nos apegamos a pixels?](https://youtu.be/lQsNrwK9Esk).
- Fox3000foxy, [Balade: Como pequenas setas aprenderam a parecer vivas](https://github.com/fox3000foxy/balade-extension/releases/latest/download/balade.fr.pdf).
- [Notas de pesquisa sobre o CursorSwarm](https://github.com/fox3000foxy/balade-extension/blob/main/docs/research.fr.md).
- [Código-fonte do Balade](https://github.com/fox3000foxy/balade-extension).
