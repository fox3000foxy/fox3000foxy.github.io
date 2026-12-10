---
title: "How I Used GitHub to Host My Music Library"
description: "RSS feeds, static files, manifests, and sharding: a look at a music distribution architecture without an application server."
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
author_sig: "AUq8ePops43uXe9sMfL2NvIBz5O9DTcvJLf8vfC/8LyWOQpYmQ9eJzkC058LwcT6OdhSMSRXWgidURXwRBhnPQ=="
---

I love coding while listening to music. I also love finding solutions to problems that I could probably solve much more simply.

This time, I wanted to experiment with a music library accessible from an RSS-compatible player, without having to maintain an application server just to serve audio files.

What I find great is that a music player, a catalog, and a file server don't have to be a single product. They can be decoupled and connected using open formats.

Imagine a collection of recordings you're allowed to distribute, accessible from different players, with no account on a proprietary music platform and no subscription to library management software. The catalog is portable, the files stay in a standard format, and you can replace the player.

Why RSS? Because a podcast player already knows how to retrieve a catalog, display metadata, and download the associated files. I didn't need to reinvent all of that.

## A catalog that's just an XML file

![Music RSS sharding: a manifest generates catalog feeds that reference static audio shards fetched by a podcast player.](assets/editorial/music-rss-sharding.svg)

*Catalog generation happens ahead of playback; the feeds and audio are static files.*


A podcast RSS feed contains entries with a title, metadata, and an `enclosure` element that points to an audio file. The player retrieves the XML, then requests the file at the specified address.

So the catalog and the storage can be completely separate. The server providing the feed doesn't even need to host the audio files.

In my project, a Python script generates the RSS from a JSON manifest, `tracks.json`. The manifest represents the library and provides the information needed to generate the feed. The audio format is M4A, served with the `audio/mp4` MIME type.

## I didn't start out with shards

On November 10, the first version consisted of a source repository and an RSS feed. I then experimented with Cloudflare R2 to separate audio storage from the catalog. The JSON manifest appeared during this phase, partly to avoid blindly rebuilding the entire state with every update.

Then I found myself working on VLC. I tried an XSPF playlist, a dedicated feed with the artist's name in the title, and different ways of presenting metadata. The player didn't always behave as I expected: some columns depended on analyzing the audio file rather than on the information in the feed.

I eventually removed the variations and kept RSS alone. A few hours after the first commits, the storage architecture had changed too.

## Why split up the storage?

A static site containing a few audio files isn't complicated. A growing library raises other questions: deployment size, how long it takes to retrieve files, and the cost of republishing the entire catalog for a tiny change.

I experimented with a sharded architecture. A shard is simply a partition of the library, independent of the others. The current code uses groups of 100 tracks, estimated at about 250 MB per group. That's still an estimate, since file sizes vary.

A track's number determines its partition. Tracks that have already been published aren't redistributed every time a new one is added. That's important: a player that has cached a URL shouldn't see it change just because a new track has appeared.

## One manifest instead of a multitude of catalogs

The central manifest remains the source of truth. The main feed contains references to the different partitions, and each partition can also have its own RSS fragment.

There's no need for a database running all the time to handle a playback request. The catalog is generated ahead of time, and the client then reads static files.

That's a separation I really like: the complex work happens at build time, not on every visit.

## Automating updates

GitHub Actions can compare two versions of the manifest and identify which partitions have changed. A size change, a new entry, or a deletion can trigger a targeted rebuild.

The workflows also use sparse checkout to retrieve only the files needed for a build. The result is assembled as a static artifact, without having to copy all the binary files into the history of each publishing repository.

More than anything, this architecture taught me to distinguish between source storage, the catalog, and distributed artifacts. They're three different responsibilities, even if they may seem identical at first.

## The details that take longer than expected

The first deployment of a partition revealed a fairly mundane problem: filenames. Spaces, Unicode, and square brackets don't all have the same meaning to Git and glob patterns.

The history shows several attempts to retrieve files, including `git archive` and `git cat-file`. Some were too slow on a partial clone. The code eventually returned to sparse checkout, with explicit handling for special characters.

Looking through the histories of the ten publishing repositories, I found three initial prototypes that received almost the same fixes at nearly the same time. The other seven only appeared after that phase. The first publishing repository has ten commits, the next two have nine each, and the final seven have only two each.

That says a lot about how the project evolved: test an architecture on a few partitions, fix build issues, then reuse the same model for the others. The shared template avoids maintaining ten different implementations.

Over the following days, I kept fixing synchronization issues: a manifest that didn't yet match the deployed commit, duplicates after renumbering, and updates that needed to be triggered by comparing the desired state with what had actually been published.

On November 29, I also updated the cover art, replacing 120-pixel thumbnails with 1080-pixel images. The migration commit notes that the audio data remained bit-for-bit identical.

The source repository had 80 commits as of December 3. Add the public catalog's 9 commits and the 42 commits across the ten publishing repositories, and that's 131 commits across twelve repositories. This isn't a system I designed perfectly on the first try; it took a series of small fixes to arrive at a coherent architecture.

## What I'd do for a long-term library

GitHub Pages has limits on size, traffic, and usage. Spreading files across multiple sites doesn't give you permission to exceed quotas or bypass the service terms. For a large library or a permanent streaming service, suitable object storage or self-hosting is a better choice.

There's also an essential distinction between owning a music file and having the right to redistribute it. A private source repository doesn't make a file published on a public site private. This kind of architecture should be reserved for personal recordings, works under a compatible license, or files you have permission to distribute.

## Free access as a design choice

What interests me about this experiment is reducing the number of components that need to be maintained and funded. An RSS feed doesn't require a permanent compute server. A static audio file doesn't need a custom API to be played.

For a small, authorized collection, suitable free plans may be enough. For a larger library, the same architecture can be moved to self-hosting or object storage. The principle stays the same, even if storage and bandwidth costs change.

It's also a form of independence: the catalog isn't locked into a particular application. You can switch players or hosts without reinventing the whole system.

## What I take away

The most interesting part of this experiment isn't GitHub itself. It's seeing how useful older technologies like RSS can still be when combined with modern automation tools.

A manifest, an XML generator, and static files are enough to build much of a distribution system. There's no need to create an API for every problem.

And that's exactly the kind of knowledge I love sharing for free: the ideas and architecture choices, so others can reuse them in their own projects.
