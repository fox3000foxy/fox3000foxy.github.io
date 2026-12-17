---
title: "Voracle: local voice conversion, from the lab to Android and Chromium"
description: "How I extended Flamingo's audio research into local voice conversion with MeanVC2, Vocos, Android, and Chromium."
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
author_sig: "rBQlAZw4Yt+sQHOV6ZMwkp24qP+/FxsD0bD9ESY4rL6LvqcXgP6eLSp0fCEONVOI8V4O8+5XMqStoerju3c+6Q=="
---

A voice filter can seem simple from the outside: choose a voice, speak, and the sound changes. But between a model that produces a WAV and a pleasant live conversion, a lot of things have to line up: sample rates, processing windows, recurrent model states, buffers, audio devices, and platform limitations.

[Voracle](https://github.com/fox3000foxy/Voracle) is my project for exploring local voice conversion on Android and in Chromium. It builds on the research work I described in [my article about Flamingo](/blog/comment-j-ai-reconstruit-les-filtres-vocaux-discord), but the two projects need to be clearly distinguished. Flamingo focused on finding and integrating voice filters related to Discord. Voracle is a local conversion application, using a MeanVC2 engine and a Vocos vocoder in the version described by its public repository.

That distinction matters. Reusing ideas, testing methods, or experience gained on one project does not mean the models, voices, and pipelines are identical. I want to describe Voracle based on what it does and what remains experimental, without claiming a level of fidelity it does not promise.

## The goal: keep processing on the device

![Voracle local voice pipeline: microphone blocks pass through preprocessing, MeanVC2 conversion, Vocos reconstruction, and output buffering.](assets/editorial/voracle-architecture.svg)

*Android and Chromium share the broad stages but use platform-specific audio paths.*


Voracle's central promise is that audio inference happens locally. The microphone feeds the engine installed on the device; transformed samples are sent back to monitoring or to the platform's intended audio input.

This avoids sending every block of voice to a remote server for conversion. That's useful for latency, offline experimentation on Android, and limiting audio transfers. It does not mean there are no downloads: in the Chromium extension, models are downloaded on first use and kept in the browser's verified cache.

The overall mental model looks like this:

```text
Microphone
   |
   v
audio capture and continuous blocks
   |
   v
preprocessing and feature extraction
   |
   v
MeanVC2 conversion with voice profile
   |
   v
Vocos vocoder and reconstruction
   |
   v
output buffer -> monitoring or compatible virtual device
```

The chain can vary by client. The native Android engine, Chromium extension, and experimental Web studio do not necessarily share the same filters, resamplers, or buffering strategies. A shared architecture does not imply bit-for-bit identical behavior.

## Work that began with Flamingo

In [the article about Flamingo](/blog/comment-j-ai-reconstruit-les-filtres-vocaux-discord), I describe the challenges of understanding audio filters, comparing outputs, and turning a research experiment into a usable integration. One of the most important lessons was that a good-sounding result is not enough to prove that a system works in real time or exactly reproduces a reference.

A WAV can sound plausible while hiding a discontinuity between blocks. A benchmark can show a good average time and still produce playback glitches. An audible resemblance can be interesting without proving that the original implementation has been recreated.

Voracle takes the same methodological care, but it does not continue the restoration of Discord's original neural pipeline. The voice profiles and MeanVC2/Vocos models form a separate backend. The project's role is to provide usable voice conversion within the limits of its platforms, not to claim that each voice exactly matches a historical filter.

## Why Android and Chromium?

I'm especially drawn to projects that make an audio experience accessible without requiring everyone to install a complex Python server. Android and Chromium offer two very different environments for doing that.

On Android, the C++ engine is integrated into the application. The README describes mono capture at 48 kHz in 20 ms blocks, CPU inference, and a foreground service to keep the audio stream running when the activity changes state. The app can monitor the result locally. It also offers settings that affect processing and playback, such as volume, conversion parameters, and noise reduction, depending on the version.

In Chromium, the extension can act as a virtual microphone at the browser level, for sites that let users explicitly select their audio input. It is not a system-wide device. You need to extract it to a stable location, enable developer mode to load the extension, grant microphone access, and then select Voracle on the site in question. Compatibility also depends on the site and how it enumerates audio inputs.

These details may seem less exciting than a model diagram, but they determine whether someone can actually use the project. "Works in the browser" does not mean "works in every application on the computer."

## Audio blocks and continuity

Live audio arrives continuously, but models work on discrete windows. You need to accumulate enough samples to form a window, preserve state between calls, and reconstruct an output that does not sound as if it starts over with every block.

In Voracle's audio code, the browser path uses an AudioWorklet to capture and play back samples. Conversion work is offloaded to a worker, while a circular buffer absorbs timing differences between input and output. The worklet tracks underruns, dropped samples, and the amount of audio queued.

Prebuffering is a tradeoff. If it is too short, a slightly slow inference can cause a data underrun and an audible gap. If it is longer, playback is more stable but latency increases. A very slight speed adjustment can help the buffer return toward its target, but it cannot replace fast enough inference or processing that correctly preserves block boundaries.

The engine also retains information across calls: model caches, recent audio context, window overlap, and vocoder state. Resetting them too often can break continuity. Keeping them inconsistently, on the other hand, can mix two sessions or configurations. That's one reason changing voices, models, or settings needs to be treated as a pipeline transition, not just a label change in the interface.

## RTF: useful, but not enough

To measure audio performance, I use RTF, or *Real-Time Factor*. The idea is to divide computation time by the duration of the processed audio. An RTF of 0.5 means that one second of audio took about half a second to compute under the measured conditions. An RTF below 1 is generally needed to keep up with real time, but it does not guarantee smooth listening.

You also need to account for latency before the first sample, the distribution of processing times, prebuffering, runtime pauses, and competing tasks on the phone. An engine with an average RTF of 0.8 can still have spikes that exceed the time available to process a block. A good score on a complete file also says nothing about how the app behaves when the screen turns off or the system arbitrates microphone access.

The native server exposes processing-time and RTF measurements for audio blocks, which helps observe these effects. The numbers depend on the model, number of steps, device, and configuration. I therefore don't present them as a universal promise of "real-time conversion on any phone."

Continuity is also perceptual. You need to listen to word attacks, silences, pitch changes, and transitions between blocks. That's exactly the kind of nuance I learned to take seriously during the experiments described in Flamingo.

## The WASM experiment: a path, not a guaranteed equivalent

The repository also contains work on a WebAssembly studio. This approach is exciting because it runs ONNX graphs in the browser without requiring a traditional native installation. The studio loads a dedicated worker, runs the model stages, and connects the result to a monitoring interface.

But the repository documentation is explicit: this variant is experimental. Its input filters and output resampling are not the same as those of the native engine, and audio parity with the latter has not been verified. The WASM probe can run several graphs individually with synthetic inputs and check that their outputs are finite. This confirms that the graphs produce usable numbers in that test. On its own, it does not validate a complete conversion, acoustic fidelity, or a live microphone experience identical to the C++ engine.

This is a distinction I like to emphasize: "the model runs in WASM" is one step; "the whole pipeline works like the native version" is another. You need to connect streaming state, resampling, vocoder reconstruction, buffers, and controlled audio fixtures before drawing a broader conclusion.

## The Android virtual microphone limitation

Android adds another constraint that is even more visible: the system controls microphone access and arbitration between applications. The app can capture sound and play it locally, but injecting a virtual microphone into another app is not a generic capability provided in the same way on every device.

The repository describes an experimental virtual route for some Samsung devices, using Shizuku and an explicit action to arm and start the stream. Even in that context, Android may arbitrate capture sessions in a way that prevents concurrent capture. The README warns that this path is not guaranteed on every device that appears compatible.

This feature should therefore not be presented as a universal system audio output. Local monitoring is a separate feature. The virtual microphone route is experimental, depends on the device and its capture policy, and does not remove those restrictions. A headset is still recommended while testing monitoring to avoid acoustic feedback.

## Models, caching, and distribution

Models are a significant part of the experience. In the Chromium extension, first use downloads about 176 MiB of models from GitHub. The files are then reused from a local cache and their hashes are verified. This is more convenient than asking users to fetch each model manually, but it does involve a substantial initial download.

The released Android version includes the models in the APK and can therefore work offline once installed. This convenience increases the package size. For builds from source, you need to prepare the models and embeddings expected by the engine. Graphs, voices, embeddings, and third-party libraries may have different licenses, so check the notices before redistributing files.

The public repository exposes the native engine, Android app, Chromium extension, catalog, and Web experiments. It also describes release precautions and compatibility limitations. I think it's important not to confuse software accessibility with an automatic right to redistribute every model weight.

## What is released and what remains to be explored

Voracle is publicly available and provides concrete installation paths for Android and Chromium. The repository and its releases are available on [GitHub](https://github.com/fox3000foxy/Voracle). That does not turn every path in the working tree into a validated feature.

The released Chromium client can use a virtual microphone at the browser level, subject to the selection and compatibility limits already mentioned. The Android app provides local conversion and monitoring on the targeted devices; its initial APK is debug-signed, not a production-ready Play Store package. Samsung virtual routing remains a conditional experiment.

The standalone WASM studio is also marked experimental. Probes that run individual graphs do not constitute full pipeline validation. The native and WASM variants do not automatically have the same quality, latency, or buffering behavior.

I prefer to make this distinction clear. A README that separates what is released from what is in progress gives everyone a better basis for testing, contributing, or choosing another solution. It is less spectacular than an absolute promise, but much more useful.

## A local experiment that remains open

What I like about Voracle is the challenge of fitting a modern audio pipeline into everyday environments. You can study the components, test the native engine, compare the Android app, and inspect the browser experiments. The decisions are not hidden behind a remote conversion API: they are in the public code, and the primary inference happens locally.

The project does not eliminate tradeoffs. Models take up space, phones have limited resources, browsers impose capture rules, and Android retains control of the microphone. Hosting plans and downloads have their limits too; "open source" does not mean "unlimited infrastructure" or "every model is free of restrictions."

To me, the vision remains compelling: make voice conversion more accessible, preserve local processing as much as possible, and document what actually works. The experience gained with Flamingo provided valuable lessons, but Voracle is now a separate project with its own engines, interfaces, and constraints.

The source code, documentation, and releases are in [fox3000foxy/Voracle](https://github.com/fox3000foxy/Voracle). To understand where my audio research began, see [the article about Flamingo](/blog/comment-j-ai-reconstruit-les-filtres-vocaux-discord).
