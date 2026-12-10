---
title: "PiperBot: giving a Discord bot a voice with serverless text-to-speech"
description: "From persistent ONNX caching on a machine to a WebAssembly Piper API, then a Discord endpoint on Cloudflare Workers."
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
author_sig: "7DdpwcbNSAQoQ0AiYJSUK9ZofcXuAKyVviL0uvPtt+TsPF87cNOFiN+br+ElOOd1zzgl32kvk3qCHmQMnpdtVg=="
---

A Discord bot that turns text into an audio file sounds almost trivial. Yet several hidden problems sit behind a command like `/infer run`: discovering voices, downloading models, phonemizing text, running ONNX, building a WAV, and then sending the file to Discord without keeping a machine busy all the time.

That's the path I explored with [PiperBot](https://github.com/fox3000foxy/piperbot). The project started as a TypeScript bot using a native Piper engine with an ONNX session kept in memory. It later grew to include an HTTP API, followed by a serverless variant where the engine and Discord bot run in two different environments.

The timeline is telling. On October 15, I was already looking for a way to avoid restarting the entire engine for every synthesis. The HTTP API appeared the next day. On November 14, I tried a completely different approach: eSpeak phonemization in WebAssembly, ONNX WASM inference on Vercel, and Discord interactions verified in a Cloudflare Worker.

![PiperBot persistent and serverless paths: queued native Piper inference, or Discord interactions through a Worker and WASM synthesis API.](assets/editorial/piperbot-architecture.svg)

*The paths have different runtime, deployment, and caching trade-offs.*

## First step: don't restart Piper for every sentence

The first version of the bot is a persistent TypeScript process using `discord.js`. It provides commands such as `/infer run`, `/models`, `/dataset list`, and `/help`. A user chooses a model, enters text, and can adjust several synthesis parameters: `length_scale`, `noise_scale`, `noise_w`, the speaker for multi-voice models, silence between sentences, or volume.

The central issue was the lifetime of the engine. One simple way to call Piper is to start a new process for each text. It works, but repeats expensive operations: startup, model loading, and runtime initialization. By contrast, the native `pipertts` integration keeps an ONNX session open. The project log recorded a warm inference time of around 260 ms, compared with about 2.5 seconds for the CLI launch strategy used as a comparison. That result applies to this context and configuration; it is not a general Piper benchmark.

Models are resolved from the voice catalog and downloaded on demand from Hugging Face. Files are stored in RAM, in `/dev/shm` when available. A cache keeps the voice in use for five minutes of inactivity, after which eviction removes the corresponding files. This avoids keeping every model in memory indefinitely while speeding up repeated requests.

```text
Discord command
       |
       v
 FIFO queue --> resolved voice --> model cached in RAM
                                  |
                                  v
                           ONNX session
                                  |
                                  v
                                WAV
```

I chose a FIFO queue that handles only one synthesis at a time. That's an intentional limit, not a parallelization technique. It makes the load more predictable and prevents several expensive inferences from competing in the same process. In exchange, requests have to wait their turn. The bot allows a 60-second wait in the queue: if a request has not started before that window expires, it is canceled rather than left waiting indefinitely.

## A small API to separate Discord from the engine

On October 16, the repository added a local HTTP API. It exposes endpoints including `/health`, `/models`, `/speakers`, and `/synthesize`. This separates two responsibilities: a Discord interface can handle interactions and present results, while an inference service produces audio.

This decoupling is useful even before serverless enters the picture. The API can be tested independently of the bot. It can also serve clients other than Discord. For synthesis, the handler resolves the model, validates the text, and passes the options to the loaded voice. The response is a WAV directly, while a header reports the inference time.

The queue remains sequential. That's not an implementation detail I want to hide: if the service receives more work than it can process, latency increases. A queue needs a saturation strategy and an operational budget, not just a place to pile up requests.

At this point, the bot and API live in a process that has to be started and maintained. For a personal project, that can be reasonable. But I also wanted to see whether processing could move to functions invoked on demand.

## The Vercel path: compile the building blocks instead of launching Piper

The [piper-vercel](https://github.com/fox3000foxy/piper-vercel) repository explores a different architecture. Instead of loading the native module, the Vercel function uses an eSpeak phonemizer compiled to WebAssembly, then `onnxruntime-web` with the WASM backend to run the Piper model.

The flow becomes:

```text
Text
  -> eSpeak / piper-phonemize in WASM
  -> IPA phonemes
  -> model IDs
  -> ONNX Runtime Web in WASM
  -> PCM samples
  -> WAV
```

The distinction between "WASM is available" and "the package works as-is in a serverless function" took some work to resolve. The phonemization package also contains a native `.node` bridge, which is not suitable for the targeted runtime. The code therefore uses the WASM interface without loading that bridge, explicitly initializes the eSpeak data, and copies its directory tree into `/tmp`, which is writable in this environment.

The history shows the successive stages: initial Piper inference in WASM, switching to a WASM-only phonemizer, adding the full eSpeak data, then supporting multiple voices and models. The WASM files and phonemization data are included in the function bundle. Models, on the other hand, are resolved from the catalog and downloaded from Hugging Face as needed.

The code keeps ONNX sessions in memory with an LRU cache limited to two voices. Memory is therefore not unlimited, and a cold function may have to download and initialize a model before synthesizing. In an environment with variable lifetimes, an in-memory cache is an opportunistic optimization: it speeds up warm requests, but you should not assume it will survive every invocation.

PCM-to-WAV conversion also happens in the API. It creates a RIFF header, uses 16-bit mono audio, and takes the sample rate from the model configuration. This implementation does not stream the audio response: inference produces the result first, then the handler returns the complete file.

## A Worker to receive Discord interactions

The third piece is [piper-interactions-worker](https://github.com/fox3000foxy/piper-interactions-worker), a Cloudflare Worker built with Hono. Instead of a persistent Gateway connection, the integration uses Discord's Interactions Endpoint URL. Discord sends HTTP events to the Worker.

The key step is Ed25519 verification. The Worker reads the raw body and signature headers, then verifies the signature with Discord's public key before parsing and handling the interaction. This makes it possible to reject requests that do not come through the expected signed mechanism. It does not remove the need to protect other configuration secrets, such as the application token or access to the inference API.

For a command, the Worker quickly responds with a deferred acknowledgement, then starts the rest of the work using `waitUntil`. It fetches the model definition from the API, sends the text and parameters to the synthesis endpoint, retrieves the WAV bytes, and edits the Discord response through its webhook. The Worker does not run the model itself in this architecture: it orchestrates a synthesis API hosted on Vercel.

```text
Discord
  | signed POST
  v
Cloudflare Worker
  | Ed25519 verification
  | quick acknowledgement
  +-----------------------> Vercel API
                               | WASM phonemizer
                               | ONNX Runtime Web
                               v
                           WAV audio
  <--------------------- Worker edits the message
```

The `/models` and `/dataset` responses can be paginated with buttons. Pagination state is encoded in the button's `custom_id` rather than stored in a persistent application session. That does not mean there is no history at all: the result contains a trace encoded with invisible characters, which the "Stats" button can decode to show information such as the model, speaker, some parameters, and total duration.

It's a fun idea, but it needs to be described precisely. This is not a durable database or a privacy technique. The information is carried in the interaction content and remains associated with the Discord message. The mechanism avoids keeping a session table in the Worker for this presentation state.

## The connection to another serverless experiment

This architecture reminds me of [Konosuba RPG](/blog/konosuba-rpg), which I described in another article. In both cases, Discord can send signed HTTP interactions to an endpoint, and the application avoids depending on a process that maintains a Gateway connection all the time. Both projects show how to build interactions without durable application state for every click.

The comparison ends where the needs differ. Konosuba RPG recalculates combat state and renders an image; PiperBot requests audio inference from another service and returns a file. I'm not claiming that Konosuba RPG uses PiperBot or this TTS pipeline. It's an architectural analogy around HTTP interactions, not a technical dependency between the two projects.

## The tradeoffs of serverless

Serverless changes the shape of the infrastructure, not the physical constraints. A cold function has to load its environment, potentially retrieve a model, and initialize a WASM engine. A warm function may reuse an in-memory cache, but that behavior is not guaranteed storage. A large model can also increase download time, memory requirements, and artifact size.

Concurrency matters too. The first native version explicitly serialized synthesis jobs in a FIFO. In the serverless API, the voice cache and inference function live in an environment that may be reused, but that should not be turned into a promise of global serialization or shared memory between instances. Platforms can create multiple independent instances, and the quotas and limits of each plan apply.

So I don't want to present this setup as free, unlimited infrastructure. Free tiers make experimentation more accessible, but they have budgets, terms, and limits that can change. Downloaded models use network resources, executions use compute, and Discord has its own response and attachment-size constraints.

There are also data-protection questions to consider. In the serverless flow, the text to be synthesized passes through the Vercel API, which sends it to the engine. You should not submit sensitive data without reviewing the deployment, logs, and provider terms. The fact that a function is ephemeral does not by itself guarantee that the content was never logged.

## What I like about this project

PiperBot brings together very different decisions around an accessible idea: let people browse community voices and try them directly in Discord. The persistent native process shows the value of keeping models loaded. The HTTP API shows how to decouple the interface from the engine. The Vercel prototype shows that a native bridge can be replaced with WebAssembly components, at the cost of a different integration path. The Worker shows that a bot can handle interactions without maintaining a permanent connection.

These are not three interchangeable versions. The native version is a TypeScript bot with a persistent runtime dependency. The local API adds an integration point. The Vercel/Cloudflare version distributes processing across multiple services. Each option shifts the tradeoffs: memory, cold starts, model downloads, maintenance, and data visibility.

I prefer to show these tradeoffs rather than sell a "serverless" slogan. An architecture without a permanent application server can be convenient, but functions still need compute, models have to come from somewhere, and someone has to maintain the whole thing.

Here are the repositories for the different parts of the project: [PiperBot](https://github.com/fox3000foxy/piperbot), [Vercel synthesis API](https://github.com/fox3000foxy/piper-vercel), and [Cloudflare Discord endpoint](https://github.com/fox3000foxy/piper-interactions-worker). The histories from October 15 and 16, then November 14, show that the architecture did not appear all at once. That experimental journey is precisely what interests me.
