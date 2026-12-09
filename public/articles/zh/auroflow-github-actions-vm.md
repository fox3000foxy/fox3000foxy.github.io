---
title: "AuroFlow：如果 GitHub Actions 能托管一台 Windows 虚拟机，会怎样？"
description: "一次结合 QEMU/KVM、Windows、GitHub Actions 和 Hugging Face 持久化存储的虚拟化实验。"
date: 2026-12-09
tags:
  - github
  - virtualization
  - open-source
  - infrastructure
authors:
  - fox3000foxy
author_pubkey: "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEoFS9I15CAZojXYc6NMqggEYGct9o9b3JnWdXWOtlzgs2lclmqw8adtWgXUeeBMRHvm5LoajQ+OcImaAyA8jwYA=="
author_sig: "zB9QNlPNNKVdnXHGTxGqIaiG33y+uxqP9qpHia8ByrjKc2wur9oGK9ODiwymNQGXf3uFj0dF5k6aprN6wgjabw=="
---

你可能知道，GitHub Actions 可以用来编译项目、运行测试或部署网站。但归根结底，GitHub Actions 的 runner 是什么？它是一台可以在有限时间内运行代码的机器。

如果我们运行的程序恰好是一个虚拟机监控程序呢？

想象一下，不用买第二台机器、不用租一整年的服务器，也不用在家维护虚拟机监控程序，就能体验真正的 Windows 系统。更重要的是，还能研究实现这一切的代码。

让我着迷的是，这些基础组件早已存在：GitHub Actions 负责执行，QEMU 负责虚拟化，RDP 负责交互，QCOW2 负责持久化。单独来看，没有什么颠覆性的东西。但把它们组合起来，就能重新思考持续集成环境在合规实验场景下能做些什么。

我特别喜欢琢磨这类问题。未必是因为这种方案比 VPS 更实用，而是因为我想弄清一项技术究竟能发挥到什么程度。AuroFlow 就是这样诞生的：[AuroFlow](https://github.com/fox3000foxy/auroflow)。

## 起初甚至还没有 AuroFlow

回看 Git 历史，我发现 11 月 26 日至 27 日之间共有 85 次提交：引擎 32 次，界面 53 次。引擎的首次提交是在 11 月 26 日 10:22（法国时间）。当时项目还叫 Windows Golden，也还没有控制面板。

10:31，第一个独立运行的 workflow 出现了。几分钟后，我已经开始处理持久化和正常关机。接着又加入了缓存和 RDP 隧道，并修复无法正确结束的进程。

事情并非一开始就顺利。我试过缓存 APT 软件包，替换过一个有问题的初版实现，最后又删掉了这项优化。有时，删掉代码比增加代码更有意思。

14:06，第一个 Windows Golden Panel 在独立仓库中亮相。第二天早上，项目改名为 AuroFlow。之后，界面逐步演变成一个可以发现各个 workspace 并显示虚拟机资源的控制面板。

引擎演进过程中的几个记录：[首个 workflow](https://github.com/fox3000foxy/auroflow-engine/commit/b138c0c)、[QCOW2 持久化](https://github.com/fox3000foxy/auroflow-engine/commit/e53ec3f)、[移除 APT 缓存](https://github.com/fox3000foxy/auroflow-engine/commit/e235c0e)。

## 在 workflow 中运行虚拟机

![AuroFlow 架构：临时 runner 启动 Windows 虚拟机并提供 RDP，随后保存 QCOW2 更改和状态以便恢复。](assets/editorial/auroflow-architecture.svg)

*工作流、远程访问和持久化共同构成虚拟机生命周期。*


这个想法是在 Linux runner 中，借助 QEMU 和 KVM 硬件加速启动一台真正的 Windows 10 IoT Enterprise LTSC 2021 虚拟机。这不是在浏览器里模拟桌面，Windows 确实运行在虚拟机中。

项目引擎 [auroflow-engine](https://github.com/fox3000foxy/auroflow-engine) 负责准备环境、获取磁盘镜像并启动 QEMU。参考镜像中已经安装了 VirtIO 驱动。压缩后镜像大小为 4.82 GiB。

KVM 的优势在于，不必用软件逐条模拟处理器指令。当 runner 提供硬件虚拟化能力时，客户机系统就能使用它。若想要的不只是 Windows 启动画面，这个差别相当重要。

## 但要如何访问桌面？

虚拟机能在远程 runner 上运行当然不错，但能与它交互就更好了。

我使用 RDP 访问 Windows 桌面，并通过 ngrok 建立网络连接。控制面板会获取会话状态，并允许生成 RDP 连接文件。连接地址使用 Curve25519 公钥加密，私钥则保留在浏览器中。

当然，这种加密不能替代 Windows 身份验证。应为客户机账户设置强密码，并限制网络访问。隧道并不等于安全保障。

## 临时机器带来的问题

workflow 结束后 runner 就会消失。因此，如果我在 Windows 中修改文件、安装软件或更改设置，就不能指望 runner 的磁盘能保留这些改动。

我本可以在每次关机时保存完整镜像。但只改了几个文件，却要传输数 GiB 数据，总让我觉得不太划算。

QCOW2 可以创建一个引用不可变基础镜像的差分磁盘。Windows 的写入会进入这个差分层，而不是原始镜像。正常关机时，引擎会使用 Zstandard 压缩新层，并连同 UEFI 和 TPM 状态一起保存到 Hugging Face 私有数据集。

下次启动时，它会先恢复整个层级链，再启动 Windows。此外还可以合并这些层：在一项有记录的测试中，三个总计 1090.3 MiB 的层被压缩合并到 998.1 MiB，减少了 8.5%，并验证了恢复和启动过程。

## 缓存真的值得吗？

引擎最初的基准测试显示，不使用缓存时准备镜像需要 52.79 秒。使用缓存后，准备过程本身缩短到 3.46 秒。看起来非常惊人，不过还得加上约 39 秒的缓存恢复时间。

因此总耗时从 52.79 秒降至约 42.46 秒，减少近 20%。这些数据并非 Windows 完整启动时间。我很看重这一区别，因为如果基准测试忽略了被转移到其他地方的工作成本，就可能造成相当误导的印象。

![AuroFlow 镜像准备历史用时：无缓存 52.79 秒；含缓存恢复的总耗时为 42.46 秒。](assets/editorial/auroflow-benchmark.svg)

*缓存总耗时含约 39 秒恢复和 3.46 秒准备，不是 Windows 完整启动时间。*

有记录的首次差分备份耗时约 17 秒。workflow 会为这项操作预留时间：配置的最长运行时长为 300 分钟，因此会在运行 287 分钟后发送 ACPI 关机请求。如果正常关机失败，它宁可不发布可能已经损坏的磁盘。

至于 APT 缓存，最终还是被删掉了：删除 42 行，新增 2 行。优化并不总是意味着不断堆叠缓存机制。

原始测试数据记录在[引擎 README](https://github.com/fox3000foxy/auroflow-engine#caching-and-performance)中。

## 不需要应用服务器的控制面板

我不想仅仅为了启动 workflow 而增加一台常驻服务器。因此，Astro 控制面板直接与 GitHub 和 Hugging Face API 通信。一个小型 Cloudflare Worker 为 GitHub Device Flow 提供中继，因为它的 OAuth 端点不支持浏览器发起的 CORS 请求。

第一天，为修复 CORS 中继，我修改了七个文件并添加了测试。第二天，我在引擎和界面两端都加入了会话加密，之后才将加密会话设为必需。

界面显示的状态不只取决于 workflow 状态，还会考虑实际执行到哪个步骤。虚拟机还在下载磁盘时，即使 GitHub 显示 job 正在运行，它也尚未准备就绪。

因此，控制面板会区分启动、就绪、关机和备份等阶段。它还会确认连接信息确实对应当前活动的 workflow。

## 实验的局限

AuroFlow 仍然是在 CI 环境中进行的虚拟化实验。配额、最长运行时间、KVM 是否可用，以及各项服务的使用条款都仍然适用。GitHub Actions 不是免费且无限制的 VPS 服务。这类实验应仅用于获准的场景，遵守 Windows 许可要求；如果需要长期运行远程桌面，应使用合适的基础设施。

突然中断也可能导致最新一层无法保存。持久化并不能保证杜绝所有数据丢失。

## 这个想法真正吸引我的地方

人们常常认为，访问 IT 基础设施就意味着要订阅服务。但要学习、测试虚拟机监控程序，或了解系统持久化，我们未必需要拥有整套基础设施。

AuroFlow 展示了这种思路：利用已有资源构建实验环境，并使用任何人都可以研究的开源软件。只要遵守免费服务的限制和条款，免费方案就能让这些实验无需额外支出也能开展。而软件本身不必变成订阅服务。

这并不是虚拟化领域的新发明，只是以另一种方式组合现有工具，而这恰恰是我觉得很棒的地方。

## 为什么要分享这一切？

我本可以把这个项目留给自己。但我喜欢开源的一点是，任何人都能阅读引擎代码、理解技术选择，甚至找到比我更好的方案。

我在这里感兴趣的不是出售虚拟机，而是展示 workflow 也能成为虚拟化实验室，并分享我构建这个系统时学到的东西。

- [AuroFlow 控制面板](https://github.com/fox3000foxy/auroflow)
- [AuroFlow Engine](https://github.com/fox3000foxy/auroflow-engine)
