---
title: "AuroFlow: What If GitHub Actions Could Host a Windows Virtual Machine?"
description: "A virtualization experiment using QEMU/KVM, Windows, GitHub Actions, and persistent storage on Hugging Face."
date: 2026-12-09
tags:
  - github
  - virtualization
  - open-source
  - infrastructure
authors:
  - fox3000foxy
author_pubkey: "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEoFS9I15CAZojXYc6NMqggEYGct9o9b3JnWdXWOtlzgs2lclmqw8adtWgXUeeBMRHvm5LoajQ+OcImaAyA8jwYA=="
author_sig: "eqctSjz/VgRnGubdbj8iNgBm1/OA6uVSTNiFb/LEt7xfPI7ka3CWkui3r8w1WGiZtL5Db9Jd73k4sd0VwEvN8w=="
---

You probably know GitHub Actions as a way to build a project, run tests, or deploy a website. But what exactly is a GitHub Actions runner? It's a machine where you can run code for a limited time.

What if the program we ran was simply a hypervisor?

Imagine being able to experiment with a real Windows system without buying a second machine, renting a server by the year, or maintaining a hypervisor at home. And, most importantly, being able to study the code that makes it all possible.

What fascinates me is that all the pieces were already there. GitHub Actions for execution, QEMU for virtualization, RDP for interaction, and QCOW2 for persistence. Individually, none of them is revolutionary. Together, they make it possible to rethink what a continuous integration environment can do for authorized experimentation.

This is the kind of question I love asking myself. Not necessarily because the solution is more practical than a VPS, but because I like finding out how far a technology can be pushed. That's how [AuroFlow](https://github.com/fox3000foxy/auroflow) came about.

## At first, there wasn't even an AuroFlow

Looking back through the Git history, I found 85 commits between November 26 and 27: 32 for the engine and 53 for the interface. The engine's first commit dates back to November 26 at 10:22 a.m. French time. The project was still called Windows Golden, and there was no dashboard.

At 10:31, the first standalone workflow appeared. A few minutes later, I was already working on persistence and graceful shutdown. Then came caching, the RDP tunnel, and fixes for processes that weren't terminating correctly.

Not everything worked on the first try. I tried caching APT packages, replaced an initial broken implementation, and eventually removed the optimization altogether. Sometimes removing code is more interesting than adding it.

At 2:06 p.m., the first Windows Golden Panel appeared in a separate repository. The next morning, the project became AuroFlow. The interface then evolved into a dashboard that could discover workspaces and display VM resources.

Here are a few traces of that evolution in the engine: [first workflow](https://github.com/fox3000foxy/auroflow-engine/commit/b138c0c), [QCOW2 persistence](https://github.com/fox3000foxy/auroflow-engine/commit/e53ec3f), [APT cache removal](https://github.com/fox3000foxy/auroflow-engine/commit/e235c0e).

## A virtual machine inside a workflow

![AuroFlow architecture: temporary GitHub Actions runner launches a Windows VM, provides RDP access, and saves QCOW2 changes and state for restoration.](assets/editorial/auroflow-architecture.svg)

*Workflow execution, remote access, and persistence form one VM lifecycle.*


The idea is to start a real Windows 10 IoT Enterprise LTSC 2021 virtual machine in a Linux runner, using QEMU and KVM hardware acceleration. This isn't a desktop simulation in the browser: Windows is actually running in a virtual machine.

The project's engine, [auroflow-engine](https://github.com/fox3000foxy/auroflow-engine), prepares the environment, retrieves the disk image, and starts QEMU. The VirtIO drivers are already installed in the reference image. Compressed, it weighs 4.82 GiB.

The advantage of KVM is that it avoids emulating every processor instruction in software. The guest system can use hardware virtualization when the runner makes it available. That makes quite a difference when you want something more than a Windows startup screen.

## But how do you access the desktop?

A virtual machine running on a remote runner is great. Being able to interact with it is even better.

I use RDP to access the Windows desktop and ngrok to establish the network connection. The dashboard retrieves the session status and lets you generate an RDP connection file. The connection address is encrypted with a Curve25519 public key; the private key stays in the browser.

This encryption obviously doesn't replace Windows authentication. You need to protect the guest account with a strong password and limit network access. A tunnel is not a security guarantee.

## The problem with ephemeral machines

The runner disappears when the workflow ends. So if I edit a file in Windows, install software, or change a setting, I can't rely on the runner's disk to preserve those changes.

I could have saved a complete image every time the VM shut down. But transferring several gigabytes just to preserve a few changed files seemed a bit excessive.

QCOW2 lets you create a differencing disk that references an immutable base image. Windows writes go to this layer instead of the original image. During a graceful shutdown, the engine compresses the new layer with Zstandard and saves it to a private Hugging Face dataset, along with the UEFI and TPM state.

On the next startup, it restores the chain of layers before launching Windows. There's also a consolidation operation: in a documented test, three layers totaling 1090.3 MiB were reduced to 998.1 MiB, an 8.5% reduction, with restoration and startup verified.

## Is caching really worth it?

The engine's initial benchmarks show 52.79 seconds to prepare the image without a cache. With the cache, preparation itself drops to 3.46 seconds. That sounds incredible, except that restoring the cache takes about 39 seconds too.

Overall, the time goes from 52.79 to about 42.46 seconds, a reduction of nearly 20%. These aren't measurements of the full Windows startup time. I like making that distinction because a benchmark that ignores the cost of work shifted elsewhere can be pretty misleading.

![AuroFlow historical image-preparation timings: 52.79 seconds without cache versus 42.46 seconds including cache restoration.](assets/editorial/auroflow-benchmark.svg)

*The cached total includes about 39 seconds of restore and 3.46 seconds of preparation; not full Windows startup.*


The first documented differential backup takes about 17 seconds. The workflow reserves a window for this operation: with a configured maximum duration of 300 minutes, it requests an ACPI shutdown after 287 minutes. If graceful shutdown fails, it would rather not publish a potentially inconsistent disk.

The APT cache eventually disappeared: 42 lines removed, two added. Optimizing doesn't always mean accumulating caching mechanisms.

The original measurements are documented in the [engine README](https://github.com/fox3000foxy/auroflow-engine#caching-and-performance).

## A dashboard without an application server

I didn't want to add a permanent server just to start a workflow. So the Astro dashboard communicates directly with the GitHub and Hugging Face APIs. A small Cloudflare Worker acts as a relay for GitHub's Device Flow, since its OAuth endpoints don't allow browser CORS requests.

Fixing the CORS relay on the first day required changes to seven files and the addition of tests. The next day, session encryption was integrated on both sides, in the engine and the interface, before encrypted sessions became mandatory.

The displayed state doesn't depend only on the workflow status: it takes the actual step being executed into account. A VM that's downloading its disk isn't ready yet, even if GitHub says the job is in progress.

The dashboard therefore distinguishes between startup, readiness, shutdown, and backup. It also checks that the connection details correspond to the active workflow.

## The limits of the experiment

AuroFlow remains a virtualization experiment in a CI environment. Quotas, maximum durations, KVM availability, and service terms all apply. GitHub Actions is not a free, unlimited VPS service. This kind of experiment should be limited to authorized use, respect Windows licenses, and use suitable infrastructure for a permanent remote desktop.

A sudden interruption can also prevent the latest layer from being saved. Persistence is no guarantee against all data loss.

## What I really like about this idea

Access to IT infrastructure is often associated with a subscription. But to learn, test a hypervisor, or understand system persistence, you don't necessarily need to own all that infrastructure.

AuroFlow illustrates this idea: use resources that are already available to build an experimental environment with open-source software that anyone can study. Suitable free plans can make these experiments accessible at no extra cost, as long as their limits and terms are respected. The software itself doesn't need to become a subscription.

This isn't a new invention in virtualization. It's another way to put the tools together, and that's exactly what I find so exciting.

## Why share all this?

I could have kept this project to myself. But what I love about open source is that someone can read the engine, understand the technical choices, and maybe find a better solution than mine.

What interests me here isn't selling a virtual machine. It's showing that a workflow can also become a virtualization lab, and sharing what I learned while building this system.

- [AuroFlow, the dashboard](https://github.com/fox3000foxy/auroflow)
- [AuroFlow Engine](https://github.com/fox3000foxy/auroflow-engine)
