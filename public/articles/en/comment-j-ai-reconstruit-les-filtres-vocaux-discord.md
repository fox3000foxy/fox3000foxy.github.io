---
title: "I Tried to Bring Discord's Voice Filters Back to Life"
description: "An almost-lost catalog, 512 MB of ONNX models, native reverse engineering, days of audio experiments, and finally Flamingo, a Vencord plugin bringing back Discord's discontinued voice filters."
date: 2026-12-09
tags: ["discord", "flamingo", "reverse-engineering", "cpp", "onnx", "vencord", "audio"]
---

A few days ago, I went back to an idea I'd had for a while: **recovering Discord's old voice filters**. Not just recreating something that looks like the original interface. I wanted to understand how the filters worked and, if possible, get them running again.

![Historical Discord Voice Filters interface](assets/flamingo/discord-historical-interface.png)

*Historical Discord interface, preserved for reference. This is not a screenshot of the current Flamingo plugin. Source: [Discord Support](https://support.discord.com/hc/en-us/articles/30152512891543-How-to-Use-Voice-Filters-on-Discord).*

Discord had experimented with real-time voice effects. Some were conventional DSP effects; others used neural models. The experiment disappeared, but I remembered the voices, the previews, and especially the files that had circulated back then.

I thought recovering the models would be the hard part. Turns out that was only the beginning.

## The catalog we almost missed

We started by looking for ONNX files we knew existed, without having usable URLs or a proper inventory. Then an old message surfaced with information from a March 2025 catalog. That was the breakthrough.

It linked voices to models and referenced the files Discord used to distribute. And, surprisingly, **some of those URLs still worked**.

We recovered four models:

| Model | Approximate size | Purpose |
| --- | ---: | --- |
| `asr_large` | 383 MB | Extract speech features |
| `pitch_small_3` | 11.6 MB | Estimate voice pitch |
| `energy_small_1` | 5.3 MB | Extract energy features |
| `vocoder_large_2` | 112.4 MB | Reconstruct audio |

That's **over 512 MB** of models. We had recovered major pieces of the puzzle, but not the instructions for assembling them.

I also wanted to preserve references and SHA-256 hashes. Some files could be verified through the Wayback Machine, but not all of them. The point was to document what we actually found, not pretend the archive was complete.

## Finding the original engine

Models alone weren't enough. We needed to know the execution order, audio preprocessing, how states carried over between blocks, and how Discord selected a filter.

By following old `discord-datamining` manifests, we found the `discord_voice_filters` distribution for a Windows Discord client. Inside were a native `.node` module, ONNX Runtime, DirectML, and JavaScript bridging everything to Discord.

That's where Ghidra came in. We started disassembling and decompiling the module to understand functions, constants, and processing paths. Generated pseudocode is not the original C++ source, of course, but it gives you something concrete to investigate.

We found voice vectors, DSP effect constructors, references to development filters, and recurrent vocoder states. Some names in the binary weren't even in the recovered catalog. That doesn't mean those effects were ever released publicly, only that the code existed in that module.

## Saturday, December 5: getting the original module to produce sound

A big part of Saturday came down to one question: **how do you get audio out of the original Discord module without running Discord itself?** On paper, you load the `.node` file and call its functions. In practice, it expected a particular Electron environment and native dependencies.

We tried different approaches under Wine, investigated N-API calls, and worked out why some attempts exited with code `-3`. We had to deal with signature checks and CPU-only execution before we had a useful test environment. We weren't trying to distribute a modified Discord binary. We wanted an **oracle**, a reference output to compare against our own implementation.

The first non-silent PCM output after selecting Skye was a milestone. But the output still wasn't stable. Some processing windows took more than 10 ms to compute 10 ms of audio. That's a backlog waiting to happen. And because the work was asynchronous, timing the JavaScript call itself told us very little.

Eventually we captured the eight original DSP effects using the same reference recording, **Record 17**, feeding the module blocks of 480 samples at 48 kHz. Each block represented 10 ms of audio. Our test harness deliberately waited 25 ms between blocks to make capturing reliable. The results were listenable, but they proved nothing about real-time performance.

That distinction kept coming back: a good WAV file doesn't automatically mean you have a working Discord voice engine.

## Early reconstructions: lots of WAV files, lots of wrong turns

Initially, we were aiming for effects that sounded recognizable. **Robot**, also called DR01D, went through several versions before the fifth sounded convincing enough. We still knew its random generator and some resonators weren't exact matches for the original.

**Deep Fried** followed. It sounded functional, but the output level was aggressive. On our reference WAV, the RMS was around 0.627 and the peak nearly 0.99. We accepted it as a functional prototype and flagged its gain and clipping behavior for later review.

**Cave** began as an independent C++ reverb using a Schroeder-style structure, feedback delays, and allpass diffusion. It sounded like a cave. But that wasn't proof we'd reconstructed Discord's actual coefficients or topology. Those are two different claims.

**Megaphone** was more straightforward. We compared a limiter-based version and accepted the listening result. At that stage, four DSP prototypes were functional to our ears: Robot, Deep Fried, Cave, and Megaphone.

Then came Ghost.

## Ghost: a plausible idea that was completely wrong

I initially thought Ghost could be approximated with modulated delays, diffusion, and reverb. The first version sounded nothing like the reference. So we tried a spectral approach, with an FFT, magnitude history, and randomized phases. Still wrong.

Back to Ghidra. The original effect involved spectral memory banks, internal states, and a much more involved algorithm. Meanwhile, we questioned whether our supposedly native reference capture even applied the filter to the correct session. An early harness audit suggested it didn't. A controlled baseline-versus-Ghost test later showed that selection did change the output. We had to revise our interpretation instead of ignoring the contradiction.

That was a pretty accurate picture of these days. We'd make progress, form a hypothesis, see a test that seemed to confirm it, then discover a better-controlled test that changed the conclusion. Eventually I decided to leave Ghost for last and work through the other filters.

## Space Bunny and Tunetron: spectra aren't the whole story

**Space Bunny** and **Tunetron** presented another problem. How do you judge whether a reconstruction sounds like the original when the official previews use different voices and sentences from your test input? Comparing their average spectra would have been tempting, but misleading.

So we recorded native outputs using **the same Record 17**, with separate baseline and filter sessions. The results were revealing. In the 500 to 1,000 Hz band, our C++ Tunetron output contained about 9.89% of the energy, compared with 40.05% in the native capture. Space Bunny was closer in its overall envelope, with an RMS-envelope correlation of 0.9647 in that comparison. Encouraging, yes. Proof of identical sound, no.

We kept those early versions as experiments, not as evidence that we'd fully ported the effects.

## A different method: from “sounds similar” to bit-exact

One of the biggest turning points was to stop comparing two entire audio engines and start isolating individual native functions. We built deterministic harnesses, fixed random seeds and clock values, captured internal states, and compared arrays of `float32` values **bit for bit**.

It might sound excessive for voice filters, but it made debugging much more precise. If an FFT matches on 12,288 out of 12,288 values, you don't need to keep investigating the FFT. If the divergence begins after a particular multiplication or envelope correction, you know where to look.

The journal records exact matches on controlled corpora for Tunetron, Deep Fried, Cave, and later stages of Ghost and Villain. Ghost's modulation initially matched **110,927 of 113,664** values. The remaining differences were **signed IEEE 754 zeros**. Preserving the original order of operations brought that to 113,664 out of 113,664.

That raises an interesting question: should an optimized audio engine preserve a multiplication by zero just to keep the exact bit pattern? In the reference implementation, yes, because exact comparison is useful. In the optimized version, not necessarily, provided we check that sound and behavior don't regress. We kept **bit-exact reference code** separate from the **optimized engine**.

Those certifications also had specific conditions: 48 kHz, 480-sample blocks, fixed seeds and clocks, and sometimes captured initialization tables. They don't prove every possible sample rate or configuration matches Discord.

## Villain: the pitch detector behind the effect

Villain shows why this method helped. Our first versions were nowhere near the reference. Instead of endlessly adjusting EQ, we isolated the pitch detector, IIR filters, peak search, controller, and pitch shifter.

Even the grouping of floating-point operations mattered. Two mathematically equivalent expressions could produce different bits. Once those details were corrected, comparisons of the FFT, magnitude, envelope, and controller stages began matching.

The journal eventually reports **30,720 out of 30,720 matching samples**, then **245,760 out of 245,760** on a longer corpus with an autonomous controller. Strong evidence for those test cases, not a blanket claim about every possible input.

## Seven neural voices, four models, and a latency problem

The neural pipeline was a different beast. Its models use different windows and feature rates. We had to extract speech features, estimate pitch and energy, assemble vocoder inputs, and preserve states between calls.

The research notes mention **54 recurrent vocoder states** and feature windows that needed careful alignment. A small offset could still produce audible audio while damaging transitions or changing the timbre.

We experimented with the seven voice embeddings. Early outputs were useful research results, but not a general certification of fidelity. For the actual plugin, we later explored a different backend based on **MeanVC2**. That's what we ultimately used for the released neural voices.

Performance was another challenge. We tried preloading ONNX models, changing thread counts, and comparing WebAssembly, WebGPU, and native server paths. In some experiments, WebGPU reached around 0.6 RTF on a Windows machine, while WASM sometimes exceeded 2 RTF. Those numbers depend on the machine, model, and test procedure; they aren't universal benchmarks.

![Spectrogram comparison from our audio experiments](assets/flamingo/spectrogram-experiment.png)

*An experimental spectral comparison from the research. It illustrates the analysis method, not proof that every filter matches the original.*

The frustrating part was that a good average RTF didn't prevent glitches in the first few seconds. We had files with no missing samples that still stuttered at the start, and faster versions that sounded flatter than earlier previews. We had to look at buffers, crossfades, persistent states, and preload behavior, not just inference speed.

## Sunday and Monday: turning a lab experiment into a Vencord plugin

At that point, WAV demos weren't enough. I wanted to pick a filter inside Discord, hear a preview, and actually use it on my microphone.

The Git history shows a dense sequence of interface changes: microphone context menu, filter grid, voice cards, portraits, gradients, icons, previews, selection indicators, and live updates to Discord's settings.

I wanted to preserve the feel of the historical interface rather than display fifteen generic buttons. We adjusted card layouts, voice colors, portraits extending above their banners, and selection behavior. Small details mattered: the microphone sparkle should appear only when a filter was active, the adjacent menu should update immediately, and compute settings didn't belong in the microphone context menu.

But audio routing was the real challenge. Vencord can modify the UI, while **injecting transformed PCM into Discord's actual voice path** is much harder. We investigated voice connections, raw recording callbacks, WebRTC entry points, and media-filter hooks. Some attempts could capture samples but couldn't inject them back into the right path. Others interfered with camera or screen sharing.

We kept moving between audio paths with one simple constraint: a voice filter shouldn't break the rest of a Discord call. The released plugin uses WebRTC by default in the tested configuration.

## Making installation less painful

Early on, using the engine meant knowing exactly where to put models, DSP tables, binaries, and dependencies. Fine for experimenting on Stella, not great for someone cloning the project on Windows.

So we added multi-platform GitHub Actions builds, versioned archives, and `SHA256SUMS`. The plugin downloads the correct runtime for the operating system and verifies it. It also fetches the required DSP tables. Later we integrated MeanVC2 asset and dependency installation.

That doesn't make Flamingo a one-click install yet: users still have to build Vencord with the source userplugin. But once it's enabled, they no longer have to place every ONNX model by hand.

## Tuesday, December 8: the last mile

Tuesday was mostly about connecting pieces that worked independently. A polished menu and a backend that generates nice WAV files don't automatically work together during a real call.

We worked on persistent monitoring, microphone selection, audio block handling, filter state, and error reporting. MeanVC2 was connected to plugin startup and processing calls. We also experimented with a separate desktop companion, but that remained a preview without complete virtual microphone routing.

The native DSP runtime and neural backend could fail for completely different reasons. We separated their processes to avoid restarting everything on each filter switch, and made error messages more useful. “Neural backend not connected yet” wasn't enough to tell whether a model download, an ONNX session, or a process had failed.

## Wednesday, December 9: release day and one last crash

By Wednesday morning, the Windows integration was finally working. Neural voices ran, the interface responded, and assets installed automatically. But when we tested DSP effects, Space Bunny caused the native server to exit with code 3.

The cause wasn't Space Bunny. The DSP server was still initializing Skye using Discord's old neural models, even though the plugin now used MeanVC2 for neural voices. Those original models weren't installed anymore. We removed the unnecessary initialization, kept DSP sessions separate, and rebuilt the binaries.

**Flamingo v1.0.1** was then published with Windows, Linux, and macOS archives, MeanVC2 assets, and checksums. We tested the plugin again on Windows and announced the release.

## What we actually shipped

Flamingo is an independent, unofficial project. It isn't affiliated with Discord, and I don't claim that every filter is bit-for-bit identical to the 2025 implementation. The Vencord plugin currently installs as a source userplugin, not a standalone one-click extension. The neural voices use our MeanVC2 backend rather than the historical Discord neural engine.

Still, we went from memories of discontinued filters and an old catalog to a public C++ project with audio effects, neural voices, a working interface, and multi-platform releases.

The most interesting part wasn't how much code we wrote in a few days. It was how often we had to go back to evidence: a hash, a manifest, a native call, a WAV, a measurement, a Windows test. Without that, it would have been very easy to confuse “it makes sound” with “we've reconstructed the original behavior.”

There's still work ahead on acoustic fidelity, latency, tests, and the original engine's finer details. But we finally have something people can use.

**Repository:** [fox3000foxy/Flamingo](https://github.com/fox3000foxy/Flamingo)  
**Release:** [v1.0.1](https://github.com/fox3000foxy/Flamingo/releases/tag/v1.0.1)  
**Historical module manifest:** [discord-datamining](https://github.com/xhyrom/discord-datamining/blob/a93b84477393985cdee4e32d15998b2b278cd238/data/client/channels/stable/host/modules/discord_voice_filters/info.json)

*Historical models and artwork remain subject to their respective owners' rights.*
