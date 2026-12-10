---
title: "PiperBot：让 Discord 机器人通过无服务器语音合成开口说话"
description: "从机器上持久缓存 ONNX，到基于 WebAssembly 的 Piper API，再到运行于 Cloudflare Workers 的 Discord endpoint。"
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
author_sig: "l6Gl+FfEbboDGdLFdS9UtCgG+aueY4Ivq1k76rrzSiG9P6B8TxC3DPjOd1h73RO6/KyFW/wNfQbIb22BNnt0YQ=="
---

让 Discord 机器人把文字转换成音频文件，听起来似乎很普通。但像 `/infer run` 这样的命令背后藏着不少问题：发现语音、下载模型、进行音素转换、运行 ONNX、生成 WAV，然后把文件发到 Discord，同时又不让一台机器一直忙碌。

我通过 [PiperBot](https://github.com/fox3000foxy/piperbot) 探索了这条路径。项目最初是一个 TypeScript 机器人，使用原生 Piper 引擎，并将 ONNX 会话保留在内存中。之后它增加了 HTTP API，再后来又有了一个无服务器版本，将引擎和 Discord 机器人部署在两个不同的环境中。

项目的时间线颇能说明问题。10 月 15 日，我已经在尝试避免每次合成时都重新启动整个引擎。第二天，HTTP API 出现了。到了 11 月 14 日，我开始测试一条完全不同的路线：用 WebAssembly 运行 eSpeak 音素转换，在 Vercel 上使用 ONNX WASM 推理，并在 Cloudflare Worker 中验证 Discord 交互请求。

![PiperBot 路径：排队的原生 Piper 推理，或通过 Worker 与 WASM 合成 API 处理 Discord 交互。](assets/editorial/piperbot-architecture.svg)

*两条路径在运行时、部署和缓存方面各有取舍。*

## 第一步：不要每句话都重新启动 Piper

最初版本是一个使用 `discord.js` 的常驻 TypeScript 进程，提供 `/infer run`、`/models`、`/dataset list` 和 `/help` 等命令。用户可以选择模型、输入文字，还能调整多种合成参数：`length_scale`、`noise_scale`、`noise_w`、多说话人模型的 speaker、句间停顿或音量。

核心问题在于引擎的生命周期。调用 Piper 的一种简单做法是每次输入文字都启动一个新进程。这样确实能用，但每次都会重复执行开销较大的操作：启动进程、加载模型和初始化运行时。原生 `pipertts` 集成则会保留一个已打开的 ONNX 会话。项目日志记录了一次热推理测试，耗时约 260 毫秒，而作为对照的 CLI 启动方式约需 2.5 秒。这个结果只适用于当时的环境和配置，并不是 Piper 的通用基准。

模型会从语音目录中解析，并按需从 Hugging Face 下载。如果 `/dev/shm` 可用，文件会放在该位置的 RAM 中。缓存会保留最近使用的语音，直到空闲五分钟后再清除相应文件。这样既能加快重复请求，也不会无限期地把每个模型都留在内存里。

```text
Commande Discord
      |
      v
Queue FIFO --> voix résolue --> modèle en cache RAM
                                |
                                v
                         session ONNX
                                |
                                v
                              WAV
```

我选择了一个每次只处理一项合成任务的 FIFO 队列。这是有意设置的限制，并不是并行化技巧。它让负载更可预测，也能避免多个高开销推理任务在同一进程中争夺资源。代价是请求必须排队等待。机器人为队列等待设置了 60 秒上限：如果请求在开始处理前等候时间超过这个窗口，就会取消，而不是无限期卡住。

## 用一个小型 API 将 Discord 与引擎分开

10 月 16 日，仓库新增了本地 HTTP API，主要提供 `/health`、`/models`、`/speakers` 和 `/synthesize`。这将两项职责分开：Discord 界面负责处理交互并展示结果，推理服务负责生成音频。

即使暂时不考虑无服务器架构，这种解耦也很有用。API 可以独立于机器人进行测试，也可以服务于 Discord 以外的客户端。合成处理程序会解析模型、检查文本，并将选项传给已加载的语音模型。响应内容直接是 WAV，同时会通过一个请求头报告推理耗时。

队列仍然是顺序处理的。我不想把这一点当成无关紧要的实现细节：如果服务收到的工作量超过处理能力，延迟就会上升。队列需要有过载处理策略和运维预算，而不只是不断累积请求。

在这个阶段，机器人和 API 都运行在需要启动和维护的进程中。对于个人项目来说，这可能完全合理。但我还想验证，能不能把处理迁移到按需触发的函数上。

## Vercel 路线：编译各个组件，而不是启动 Piper

[piper-vercel](https://github.com/fox3000foxy/piper-vercel) 仓库探索了另一种架构。Vercel 函数不再加载原生模块，而是使用编译为 WebAssembly 的 eSpeak 音素转换器，再通过 `onnxruntime-web` 的 WASM 后端运行 Piper 模型。

整个流程变成：

```text
Texte
  -> eSpeak / piper-phonemize en WASM
  -> phonèmes IPA
  -> identifiants du modèle
  -> ONNX Runtime Web en WASM
  -> échantillons PCM
  -> WAV
```

“有 WASM 可用”与“这个软件包可以原样运行在无服务器函数中”并不是一回事，要实现后者还需要额外工作。音素转换软件包还包含一个原生 `.node` 桥接模块，它与目标运行时不兼容。因此，代码改为使用 WASM 接口而不加载这个桥接模块，显式初始化 eSpeak 数据，并将数据目录复制到该环境中可写的 `/tmp`。

提交历史展示了逐步演进的过程：先在 WASM 中完成 Piper 推理，再改为只使用 WASM 音素转换器，随后加入完整的 eSpeak 数据，最后支持多种语音和模型。WASM 文件和音素转换数据会包含在函数包中。模型则通过目录解析，并在需要时从 Hugging Face 下载。

代码会在内存中维护 ONNX 会话，并使用最多缓存两种语音的 LRU 缓存。因此内存并非无限，冷启动的函数也可能需要先下载并初始化模型，才能开始合成。在生命周期不固定的环境中，内存缓存只是一种机会式优化：它能加速热请求，但不能假定每次调用后都会保留。

API 也负责把 PCM 转换成 WAV。文件包含 RIFF 头、单声道 16 位格式，以及模型配置提供的采样率。在这个实现中，音频响应不是逐段生成的：推理先完整生成结果，处理程序随后才返回整个文件。

## 用 Worker 接收 Discord 交互请求

第三部分是 [piper-interactions-worker](https://github.com/fox3000foxy/piper-interactions-worker)，一个基于 Hono 的 Cloudflare Worker。该集成没有使用持续连接的 Gateway，而是配置 Discord 的 Interactions Endpoint URL，由 Discord 将事件通过 HTTP 发送给 Worker。

关键环节是 Ed25519 验签。Worker 会读取原始请求体和签名请求头，然后使用 Discord 公钥验证签名，之后才解析并处理交互请求。这样可以拒绝并非来自预期签名机制的请求。但这不代表其他配置密钥也无需保护，例如应用令牌或推理 API 的访问凭证。

收到命令后，Worker 会先快速返回延迟确认，再通过 `waitUntil` 启动后续工作。它会通过 API 获取模型定义，将文本和参数发送到合成 endpoint，取回 WAV 字节，然后通过 webhook 修改 Discord 的响应。在这种架构中，Worker 并不负责运行模型，而是协调部署在 Vercel 上的合成 API。

```text
Discord
  | POST signé
  v
Cloudflare Worker
  | vérification Ed25519
  | accusé de réception rapide
  +-----------------------> API Vercel
                              | WASM phonemizer
                              | ONNX Runtime Web
                              v
                         audio WAV
  <--------------------- Worker modifie le message
```

`/models` 和 `/dataset` 的响应可以通过按钮分页。分页状态编码在按钮的 `custom_id` 中，而不是保存在持久化的应用会话里。不过这并不意味着完全没有历史信息：结果中包含一段由不可见字符编码的记录，“Stats”按钮可以将其解码，以显示模型、speaker、部分参数和总耗时等信息。

这个想法挺有意思，但必须准确描述。它不是持久化数据库，也不是隐私技术。信息由交互内容携带，并且仍与 Discord 消息相关联。该机制只是避免为了保存这类展示状态，而在 Worker 一侧维护会话表。

## 与另一个无服务器项目的联系

这个架构让我想起了 [Konosuba RPG](/blog/konosuba-rpg)，我曾在另一篇文章中介绍过它。这两个项目都能让 Discord 将经过签名的 HTTP 交互请求发送到 endpoint，应用也都不依赖持续维持 Gateway 连接的进程。两者展示了如何在每次点击时都不保存持久应用状态的情况下构建交互功能。

但两者的需求不同，因此对比也到此为止。Konosuba RPG 会重新计算战斗状态并生成图片；PiperBot 则向另一个服务请求音频推理并返回文件。我并不是说 Konosuba RPG 使用了 PiperBot 或这条 TTS 流程。这只是围绕 HTTP 交互的架构类比，不代表两个项目之间存在技术依赖。

## 无服务器架构的取舍

无服务器改变的是基础设施形态，而不是物理限制。冷启动的函数需要加载运行环境，可能还要获取模型并初始化 WASM 引擎。热函数可以复用内存缓存，但这并非有保障的存储。较大的模型也会增加下载时间、内存需求和构建产物体积。

还需要考虑并发。最初的原生版本明确通过 FIFO 串行处理合成任务。在无服务器 API 中，语音缓存和推理函数可能运行于可复用的环境中，但不能因此承诺全局串行处理，也不能假设多个实例共享内存。平台可能创建多个彼此独立的实例，每种方案的配额和限制也都适用。

因此，我不想把这套方案包装成免费且无限的基础设施。免费套餐让实验更容易上手，但都有预算、条款和可能发生变化的限制。下载模型会消耗网络资源，执行函数会消耗计算资源，Discord 本身也对响应时间和附件大小有限制。

数据保护方面还有问题。在无服务器流程中，待合成文本会经过 Vercel API，再由它发送给引擎。未经部署情况、日志和服务商条款的评估，不应向其提交敏感数据。函数是短暂运行的，并不能单独保证内容从未被记录。

## 我喜欢这个项目的地方

PiperBot 围绕一个容易理解的想法，汇集了许多不同的技术选择：在 Discord 中浏览社区语音并直接试用。常驻原生进程展示了保留已加载模型的好处；HTTP API 展示了界面与引擎如何解耦；Vercel 原型展示了如何用 WebAssembly 组件替代原生桥接层，同时也带来另一套集成路径；Worker 则展示了机器人如何在不维持常驻连接的情况下处理交互请求。

这并不是三个可以互换的版本。原生版本是依赖常驻运行环境的 TypeScript 机器人。本地 API 增加了一个集成入口。Vercel/Cloudflare 版本则把处理分散到多个服务中。每种选择都会重新分配各种取舍，包括内存、冷启动、模型下载、维护工作和数据可见性。

与其宣传“无服务器”口号，我更愿意展示这些取舍。没有常驻应用服务器的架构可能很实用，但函数仍需要计算资源，模型仍要从某个地方获取，也始终需要有人维护整套系统。

要了解项目的各个组成部分，可以查看这些仓库：[PiperBot](https://github.com/fox3000foxy/piperbot)、[Vercel 合成 API](https://github.com/fox3000foxy/piper-vercel) 和 [Cloudflare Discord endpoint](https://github.com/fox3000foxy/piper-interactions-worker)。10 月 15 日和 16 日，以及 11 月 14 日的提交历史清楚地展示了架构并非一蹴而就。真正令我感兴趣的，正是这段不断试验的过程。
