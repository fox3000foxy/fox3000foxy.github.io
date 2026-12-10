---
title: "LeanMCP: giving AI agentic capabilities without handing it the keys to the system"
description: "Why I started with a Python MCP server, then rewrote it in C++20: architecture, sessions, bounded workers, and security limits."
date: 2026-12-09
tags:
  - linux
  - mcp
  - cpp
  - open-source
  - security
authors:
  - fox3000foxy
author_pubkey: "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEoFS9I15CAZojXYc6NMqggEYGct9o9b3JnWdXWOtlzgs2lclmqw8adtWgXUeeBMRHvm5LoajQ+OcImaAyA8jwYA=="
author_sig: "QpjaNpe986RzIy1Cb1oa4Vj1EXCjttSU52aeSYRbodygVyqnRsZtOAxj0D7RKmJkd2HQgH5nyvthuOUjIGWsLA=="
---

An AI that can explain a Linux command is useful. An AI that can inspect a machine's state and run a few well-defined operations is a different kind of tool. My initial goal was almost paradoxical: give an AI agentic capabilities without installing a collection of specialized tools in the client. The [Model Context Protocol](https://modelcontextprotocol.io/) makes it possible to move those capabilities into an explicit server. That's the idea behind [LeanMCP](https://github.com/fox3000foxy/LeanMCP): connect an MCP-compatible assistant to Linux diagnostics without starting by giving it an unrestricted shell.

I asked myself a fairly simple question: can you make an AI more useful on a real machine without turning the server into a backdoor? The answer is not "just use MCP." The protocol provides an interface for discovering and calling tools. Permissions, authentication, execution limits, and tool selection still have to be designed.

The project is still experimental. I prefer to say that upfront, because there is a considerable difference between an interesting demo and a service ready to expose to the internet.

## What tools should you provide?

![LeanMCP architecture: authenticated MCP requests select explicit diagnostic actions, run with fixed commands and bounded workers.](assets/editorial/leanmcp-architecture.svg)

*Worker limits help bound resources but do not create a sandbox.*


The word "agentic" can make it sound as if an AI suddenly gets general access to a computer. That doesn't have to be the case. An MCP server can advertise an explicit list of functions, each with defined parameters and scope. The client can then ask one of them to run.

For LeanMCP, the starting point is diagnosing a Linux machine. It can expose information such as disk space, memory, the kernel, processes, certain services, and even the state of virtual machines when the corresponding commands are available. The built-in command list maps a known action name to a specific program and arguments. That is very different from passing an arbitrary string to `/bin/sh`.

```text
Assistant
   |
   | authenticated MCP request
   v
LeanMCP
   |
   +--> explicitly listed diagnostic tool
   |
   +--> structured response
```

The server therefore doesn't have to guess what "check the machine" means. It exposes named operations whose implementations can be reviewed. That's a useful boundary: the assistant chooses from the available capabilities, but the server remains responsible for deciding what it accepts and how it runs it.

## The first prototype was in Python

The story began with a Python version built on FastMCP and Uvicorn. It let me quickly put together HTTP transport, MCP handling, and practical diagnostic tools. The reference repository remained a separate prototype, with no useful public Git history, so the details of this first stage come from its code and README, not a commit timeline.

This version used Streamable HTTP, a `/mcp` URL, and a token passed as a query parameter. The server compared the token and could expose several tools: listing commands, running a predefined action, inspecting temporary files, and offering cleanup with a preview. An arbitrary shell tool was available as an explicitly enabled option, with a clear warning about its privileges.

The prototype also revealed an operational challenge: the Python process and its dependency environment had a notable memory cost for a service that mostly needed to wait for requests. In one historical observation, the RSS of Python and `uv` together approached 97 MiB. That figure describes this installation and observation, not a general rule about Python or a controlled comparison between implementations. But it was enough to make me want to try a smaller native version.

The goal wasn't to prove that C++ is always better. I mainly wanted to understand what the server actually needed, limit runtime dependencies, and see whether a more direct implementation would better fit the role of a small Linux service.

## The C++20 rewrite

The public [LeanMCP](https://github.com/fox3000foxy/LeanMCP) repository contains a C++20 implementation that uses json-c and OpenSSL, among other things. The server opens a local socket, handles HTTP requests, verifies the token, and speaks JSON-RPC/MCP. The code is short compared with a full Python web stack, but "short" does not automatically mean "safe" or "complete."

The native binary observed in the working tree is about 136 KiB. That's the size of one specific executable, built with one specific configuration. It is not the total installation size, nor the size of shared libraries, configuration files, system commands it invokes, or development tools. The 9.3 MiB figure mentioned for native RSS comes from a historical measurement and should not be confused with the size of this binary. The two values answer different questions.

![LeanMCP historical RSS observations: Python plus uv approached 97 MiB and native C++ was observed at 9.3 MiB.](assets/editorial/leanmcp-rss-observations.svg)

*These readings were not controlled or collected as a like-for-like benchmark.*


Likewise, the Python and C++ memory observations are not a reproducible "all else being equal" benchmark. Versions, included processes, loaded libraries, sessions, and the timing of the measurement can all change RSS. I consider them clues that motivated a prototype, not a promise of gains for any deployment.

Another important difference is that the native server launches executables by explicit path and arguments for predefined actions. Some controls are bounded: the number of simultaneous connections is limited, sessions have an idle timeout, and the session table has a maximum capacity. These limits make behavior more predictable in the event of errors or excessive load. They are not a complete defense against an attacker.

## MCP sessions are not a minor detail

An MCP Streamable HTTP server is more than receiving JSON and returning JSON. Initialization negotiates a protocol version and may create a session that the client has to reuse. The server then has to handle headers, session IDs, notifications, tool calls, and responses in the right order.

The public commits tell the story of some of the problems I encountered. After the initial skeleton, I had to fix handling of multiple `Accept` headers, correctly process Unicode in JSON, and then limit session growth through expiration and LRU eviction. Another fix addressed blocked pipes and worker exhaustion when a child process kept file descriptors open.

These are details that are easy to underestimate when all you see is a demo where `tools/list` works. A real client may reuse a session, send concurrent requests, disconnect during processing, or send a header in an unexpected form. An implementation needs to handle these situations cleanly, or clearly document what it does not yet support.

The current version remains an experimental preview. The public README still lists protocol limitations and tests to complete, particularly around cancellations, HTTP robustness, and some cleanup scenarios. Testing with an official client or ChatGPT does not mean every MCP client, protocol version, and configuration is compatible.

## A bounded worker is not a sandbox

When a service launches processes, you need to control at least three things: what can be launched, how long it can run, and how many resources it can consume. The action list is a first barrier. Timeouts and output caps reduce some blocking risks. A limited worker pool prevents every connection from spawning an unlimited number of threads.

But an application-level cap does not isolate a process. A tool run by LeanMCP inherits the permissions of the account running the server. If that account can read a file, write to a directory, or access a local socket, a tool may be able to do the same. Running a program without root privileges is good privilege-reduction practice, but it does not create a sandbox.

And most importantly, the shell option is fundamentally different from predefined actions. If enabled, the received command runs with the service account's permissions. MCP annotations that indicate an operation is destructive or accesses the outside world do not block anything on their own. They inform the client; they do not replace an authorization policy on the server side.

For that reason, I would not present LeanMCP as a safe way to expose a shell to an AI. The README recommends a trusted private transport and states that the server is not a sandbox. Parameters passed in a URL may also show up in proxy logs. A token in a query string is still a secret that can leak through intermediary systems.

## The cleanup tool calls for special care

Inspecting and deleting temporary files illustrates why an interface should slow down dangerous actions. In the Python reference version, the cleanup tool first requested a preview. The user could then confirm a deletion, and candidates were subject to several checks: regular file, owned by the service account, age, link count, and inode and device verification.

Even with these precautions, the README notes that checking open files with `lsof` is best effort. It does not prove that no other process is using the target, and a race can remain between checking and deletion. This should not be summarized as "cleanup is risk-free." A preview helps avoid mistakes; it does not make deletion atomic or harmless.

You also need to look at the operation's actual scope: inspection can enumerate entries at the top level, but directory sizes are not recursive. When a tool manipulates a filesystem, a precise description of these limitations is just as important as its name.

## Why write this as open source?

I find it exciting to build an interface between a model and a real machine, but the result is only useful if its limits are visible. The MCP protocol makes integration easier. The code and tools can be inspected. Users can understand which capabilities are available and decide whether they have the right level of isolation to enable them.

It's also a question of technical accessibility. A small Linux server that can be compiled locally and does not depend on a large hosted service can be easier to study, modify, and adapt. Open source does not eliminate maintenance costs, risks, or hardware constraints. At least it lets people check what is happening instead of asking them to trust a black box.

I'm not trying to make it sound as though infrastructure costs nothing. A machine still has to be powered, maintained, and protected. A free offering or an existing computer may be enough for a personal lab, but that does not make it an unlimited resource to offer everyone.

## Next steps: from proof of concept to something more robust

The native rewrite was a useful exercise, but there is still a gap between "the server responds" and "you can trust it with a machine." Obvious areas to work on include protocol tests with multiple clients, behavior under load, cleanup timeouts, network errors, and an access policy that does not rely on a secret URL alone.

I also want to keep distinguishing what the protocol guarantees from what the implementation guarantees. MCP describes how to advertise and call tools. It does not magically make commands safe, decide who is allowed to run them, or turn Linux into a sandbox.

For me, that's exactly what makes the experiment interesting. An AI does not need full access to become more useful. A handful of carefully selected, documented, and limited capabilities can be enough to make diagnostics more interactive. And when the scope needs to expand, security needs to evolve with it.

LeanMCP remains an experimental project, to be used with a clear understanding of its limitations and in an appropriate environment. The public repository makes it possible to follow the code and its evolution: [fox3000foxy/LeanMCP](https://github.com/fox3000foxy/LeanMCP).
