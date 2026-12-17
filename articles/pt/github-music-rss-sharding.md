---
title: "Como usei o GitHub para hospedar minha biblioteca de música"
description: "Feeds RSS, arquivos estáticos, manifesto e sharding: uma arquitetura de distribuição musical sem servidor de aplicação."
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
author_sig: "Yk4NYYcntG7SHbRL84ZyjfSiwmllMfstFPcisjQNffoB7bh3cw8n6Bh1ZJz1Ymj+oy+KEv+42owU8SNPNy9afQ=="
---

Adoro programar ouvindo música. E também adoro encontrar soluções para problemas que provavelmente poderia resolver de maneira muito mais simples.

Desta vez, queria experimentar uma biblioteca de música acessível por um player compatível com RSS, sem precisar manter um servidor de aplicação apenas para disponibilizar arquivos de áudio.

O que acho incrível é que um player de música, um catálogo e um servidor de arquivos não precisam fazer parte de um único produto. Podemos separá-los e usar formatos abertos para que se comuniquem.

Imagine uma coleção de gravações que você tem o direito de distribuir, acessível por diferentes players, sem uma conta em uma plataforma de música proprietária e sem uma assinatura de um software de gerenciamento de biblioteca. O catálogo é portátil, os arquivos continuam em um formato padrão e o player pode ser substituído.

Por que RSS? Porque um player de podcasts já sabe buscar um catálogo, exibir metadados e baixar os arquivos associados. Não precisava reinventar tudo isso.

## Um catálogo que é apenas um arquivo XML

![Fragmentação RSS de música: um manifesto gera feeds de catálogo que referenciam fragmentos de áudio estáticos.](assets/editorial/music-rss-sharding.svg)

*O catálogo é gerado antes da reprodução; feeds e áudio são arquivos estáticos.*


Um feed RSS de podcast contém itens com título, metadados e um elemento `enclosure` que aponta para um arquivo de áudio. O player busca o XML e, em seguida, solicita o arquivo no endereço indicado.

Assim, o catálogo e o armazenamento podem ser completamente separados. O servidor que fornece o feed nem sequer precisa ter os arquivos de áudio.

No meu projeto, um script Python gera o RSS a partir de um manifesto JSON, `tracks.json`. O manifesto representa a biblioteca e permite recuperar as informações necessárias para gerar o feed. O formato de áudio usado é M4A, anunciado com o tipo MIME `audio/mp4`.

## Não comecei usando shards

Em 10 de novembro, a primeira versão era baseada em um repositório de código-fonte e um feed RSS. Depois, experimentei o Cloudflare R2 para separar o armazenamento de áudio do catálogo. O manifesto JSON surgiu durante essa fase, principalmente para evitar reconstruir às cegas todo o estado a cada atualização.

Depois, acabei trabalhando com o VLC. Experimentei uma playlist XSPF, um feed específico com o nome do artista no título e diferentes maneiras de apresentar os metadados. O comportamento do player nem sempre correspondia ao que eu esperava: algumas colunas dependiam da análise do arquivo de áudio, e não das informações do feed.

Por fim, removi as variantes e mantive apenas o RSS. Algumas horas depois dos primeiros commits, a arquitetura de armazenamento também já tinha mudado.

## Por que dividir o armazenamento?

Um site estático com alguns arquivos de áudio não é complicado. Uma biblioteca em crescimento traz outras questões: o tamanho da publicação, o tempo necessário para recuperar os arquivos e o custo de republicar todo o catálogo por causa de uma mudança mínima.

Experimentei uma arquitetura com shards. Um shard é simplesmente uma partição da biblioteca, independente das demais. O código atual usa grupos de 100 faixas, com uma estimativa de cerca de 250 MB por grupo. Esse valor continua sendo uma estimativa, já que o tamanho dos arquivos varia.

O número da faixa determina sua partição. As faixas já publicadas não são redistribuídas a cada inclusão. Isso é importante: um player que memorizou uma URL não deveria vê-la mudar só porque uma nova faixa foi adicionada.

## Um manifesto em vez de vários catálogos

O manifesto central continua sendo a fonte da verdade. O feed principal contém referências às diferentes partições; cada partição também pode ter seu próprio fragmento RSS.

Não é necessário ter um banco de dados em execução permanente para responder a uma solicitação de reprodução. O catálogo é gerado previamente, e o cliente depois lê arquivos estáticos.

Gosto muito dessa separação: o trabalho complexo é feito durante a construção, não a cada visita.

## Automatizar as atualizações

O GitHub Actions permite comparar duas versões do manifesto e identificar as partições que mudaram. Uma alteração de tamanho, uma nova entrada ou uma remoção pode disparar uma reconstrução direcionada.

Os workflows também usam sparse checkout para buscar somente os arquivos necessários para uma construção. O resultado é montado como um artefato estático, sem precisar copiar todos os arquivos binários para o histórico de cada repositório de publicação.

Acima de tudo, essa arquitetura me ensinou a distinguir o armazenamento de origem, o catálogo e os artefatos distribuídos. São três responsabilidades diferentes, mesmo que no início pareçam a mesma coisa.

## Detalhes que levam mais tempo do que o esperado

A primeira publicação de uma partição revelou um problema bastante comum: os nomes dos arquivos. Espaços, caracteres Unicode e colchetes não têm todos o mesmo significado para o Git e para as expressões glob.

O histórico mostra várias tentativas de recuperar os arquivos, incluindo git archive e git cat-file. Algumas eram lentas demais em um clone parcial. Por fim, o código voltou a usar sparse checkout, com tratamento explícito dos caracteres especiais.

Ao examinar os históricos dos dez repositórios de publicação, encontro três protótipos iniciais que receberam quase simultaneamente as mesmas correções. Os outros sete só aparecem depois dessa fase. O primeiro repositório de publicação tem dez commits, os dois seguintes têm nove cada, e os sete últimos têm apenas dois cada.

Isso revela bem como o projeto evoluiu: testar uma arquitetura em algumas partições, corrigir os problemas de construção e depois reutilizar o mesmo modelo nas demais. O template comum evita manter dez implementações diferentes.

Nos dias seguintes, continuei corrigindo a sincronização: um manifesto que ainda não correspondia ao commit publicado, duplicatas após a renumeração e atualizações que precisavam ser disparadas comparando o estado desejado com o estado realmente publicado.

Em 29 de novembro, também refiz as capas, passando de miniaturas de 120 pixels para imagens de 1080 pixels. O commit da migração indica que os dados de áudio permaneceram idênticos bit a bit.

Em 3 de dezembro, o repositório de origem tinha 80 commits. Somados aos 9 commits do catálogo público e aos 42 commits dos dez repositórios de publicação, são 131 commits em doze repositórios. Portanto, não foi um sistema que projetei perfeitamente de primeira, mas uma sequência de pequenas correções que acabou resultando em uma arquitetura coerente.

## O que eu faria para uma biblioteca duradoura

O GitHub Pages tem limites de tamanho, tráfego e uso. Distribuir arquivos entre vários sites não dá o direito de ultrapassar as cotas nem de contornar os termos do serviço. Para uma biblioteca grande ou um serviço permanente de streaming, é melhor usar armazenamento de objetos ou uma hospedagem própria adequada.

Também é essencial distinguir entre possuir um arquivo de música e ter o direito de redistribuí-lo. Um repositório de código-fonte privado não torna privado um arquivo publicado em um site público. Uma arquitetura desse tipo deve ser reservada a gravações pessoais, obras com uma licença compatível ou arquivos para os quais você obteve os direitos de distribuição.

## Gratuidade como escolha de projeto

O que me interessa nessa experiência é reduzir o número de componentes que precisamos manter e financiar. Um feed RSS não exige um servidor de computação permanente. Um arquivo de áudio estático não precisa de uma API personalizada para ser reproduzido.

Para uma pequena coleção autorizada, planos gratuitos adequados podem ser suficientes. Para uma biblioteca maior, a mesma arquitetura pode ser transferida para uma hospedagem própria ou um armazenamento de objetos. O princípio continua o mesmo, embora os custos de armazenamento e largura de banda mudem.

Isso também é uma forma de independência: o catálogo não fica preso a um aplicativo específico. Podemos trocar de player ou de provedor de hospedagem sem reinventar todo o sistema.

## O que levo dessa experiência

O mais interessante nessa experiência não é o GitHub em si. É perceber como tecnologias relativamente antigas, como o RSS, continuam úteis quando combinadas com ferramentas modernas de automação.

Um manifesto, um gerador de XML e arquivos estáticos bastam para construir boa parte de um sistema de distribuição. Não é preciso criar uma API para cada problema.

E esse é exatamente o tipo de conhecimento que gosto de compartilhar gratuitamente: as ideias e as escolhas de arquitetura, para que outras pessoas possam reutilizá-las em seus próprios projetos.
