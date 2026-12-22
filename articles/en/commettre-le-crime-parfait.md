---
title: "How to Commit the Perfect Crime (Please Sign Your Commits)"
description: "A GitHub sabotage, a stolen identity, and a career on the line: a story about signed commits and dangerous workflows."
date: 2026-12-22
tags: ["git", "github", "security", "cryptography", "devops"]
authors:
  - fox3000foxy
author_pubkey: "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEoFS9I15CAZojXYc6NMqggEYGct9o9b3JnWdXWOtlzgs2lclmqw8adtWgXUeeBMRHvm5LoajQ+OcImaAyA8jwYA=="
author_sig: "MZr7RytzmiH2r7VqlFQV4+6J6TPkHkyU4ZlT+L/vLmPHuQaDW9kPqyjmgjbNBJ5Pksxv3YJS91waqXQ5Ys3xCA=="
---

Picture this. You've worked at the same company for ten years. All its source code lives on GitHub: private repositories, carefully assigned permissions, CI tests, deployment workflows. The whole nine yards. The default branch is called `main` (or `master`, whatever; that's really not the point).

Friday, 5 p.m. You close your editor, go home, and look forward to a weekend when nobody mentions production.

At 9:43 p.m., your phone rings.

It's your boss.

"Production is down. Customers can't access a thing. What the hell did you do?"

You open GitHub. The main repository is **empty**. No source code. No tests. No documentation. Just a single workflow for deploying to production.

You click the last commit.

**Your avatar. Your name. Your email address.**

Wait. WHAT?

You were at home. Your work laptop was off. You haven't pushed anything. You refresh the page, because surely this is a glitch. Same result.

Ten years building this infrastructure, and you've somehow become the prime suspect in its destruction.

## A workflow that shouldn't exist

You search GitHub Actions. A scheduled workflow ran moments before the alarms. Its YAML file is gone, but the run still shows up in the workflow history. As long as the logs haven't expired, you can read them.

You see destructive Git operations: a new history, the main branch replaced, only the production deployment workflow left behind. Then two lines catch your eye: `git config user.name` and `git config user.email`.

They're set to **your** identity.

There's also a command fetching a remote script. You don't know exactly what it did. But you know enough: someone made an automation perform a destructive operation, then dressed its commit up as yours.

Your boss asks who created the workflow. You dig. Audit events are missing or outside their retention window. The branch history has been rewritten. You know *how*. You don't know *who*.

## Four years earlier

Let's call him **Philip**. A friendly enough developer, occasionally late in the morning, occasionally too comfortable at the coffee machine. During the pandemic the company is cutting costs. In our fictional story, management uses those minor faults as a pretext to make his exit cheaper.

Philip gets a month's notice. During that month, he still has access to sensitive systems. He's furious. Facing unemployment during a public-health crisis, he feels betrayed.

He doesn't post an angry goodbye message. He leaves something quiet inside the repository's automation, waiting for the right moment. Then he's gone. New staff arrive; old staff leave; dependencies change. Four years slip by.

One Friday evening, the dormant sabotage fires. The resulting commit doesn't show Philip's name.

It shows **yours**.

The story is fictional. The underlying Git behavior isn't.

## Git doesn't know who you are

Every Git commit has an `author` and a `committer`. Those fields are *claims*, not proof of identity. Anyone who can create a commit can put a name and email address in them.

GitHub may link that email to an account and display its avatar. That's a visual association, not proof that the account holder wrote the code or authenticated the push.

The actor who *pushed* is a separate question: a human account, a personal access token, a GitHub App, a deploy key, or a workflow's `GITHUB_TOKEN`. Audit evidence may help identify the credential, but it doesn't necessarily identify the human behind the operation.

And no, two-factor authentication doesn't make Git's author metadata trustworthy. It protects your GitHub login. It doesn't validate two strings inside a commit.

## Vanishing evidence, lasting suspicion

The company calls GitHub. Perhaps useful logs remain; perhaps the relevant retention period has passed. Deleting an account or requesting erasure under GDPR does **not** automatically erase every record: legal-claims exceptions exist. But neither can you assume the company will recover conclusive evidence four years later.

The backups are incomplete. Customers want answers. Lawyers get involved. Your name is still on the commit.

Your access is revoked. Coworkers stop talking to you. You spend your evenings explaining to people who've never used Git that an avatar and an email address aren't a forensic identity check.

**A criminal conviction should never rest on that attribution alone.** The presumption of innocence and actual evidence matter. But your reputation, legal expenses, and a decade of trust can be damaged long before anyone reaches a verdict.

## The part we could have prevented: sign your commits

Git supports GPG, SSH, and X.509 (S/MIME) commit signatures. Signing produces a cryptographic signature tied to the commit's contents and metadata. GitHub can validate it and display `Verified` when its requirements are met.

Someone can copy your name and email. Without your private key, they can't produce **your** valid signature. That's the difference between "this commit says it's mine" and "a recognized key signed this exact object."

Here's one way to create a dedicated SSH signing key:

```bash
ssh-keygen -t ed25519 -f ~/.ssh/git_signing
```

Add `~/.ssh/git_signing.pub` to GitHub under **SSH and GPG keys** as a **Signing Key**, then configure Git:

```bash
git config --global gpg.format ssh
git config --global user.signingkey ~/.ssh/git_signing.pub
git config --global commit.gpgsign true
git config --global tag.gpgSign true
```

Prefer GPG? Generate a key, find its ID, configure Git, and upload the public key to GitHub:

```bash
gpg --full-generate-key
gpg --list-secret-keys --keyid-format=long
git config --global gpg.format openpgp
git config --global user.signingkey YOUR_KEY_ID
git config --global commit.gpgsign true
```

Keep private keys private, and revoke them if compromised.

## Stop unsigned commits before the push

A Git `pre-push` hook can inspect outgoing commits and reject unsigned or untrusted ones before anything leaves your machine. The basic verification command is:

```bash
git verify-commit COMMIT_HASH
```

For local SSH verification, set up an allowed signers file:

```bash
git config --global gpg.ssh.allowedSignersFile ~/.config/git/allowed_signers
```

But here's the catch: **local hooks are bypassable**. They're great guardrails, not a security boundary.

Enforce the rule on GitHub too. Branch protections and rulesets can enable **Require signed commits**. Add required pull requests, `CODEOWNERS` reviews, no force pushes, minimal `GITHUB_TOKEN` permissions, environment protections, exported audit logs, and tested off-repository backups. Examine administrator and app bypasses instead of assuming every rule applies to everyone.

## Verified doesn't mean innocent

A signature proves that a particular key signed a particular object. It doesn't prove who was at the keyboard or that the change was safe. Keys get stolen. Automations get compromised. People sign malicious changes with their own keys.

Signing could have made the impersonation in our story harder. **It would not, by itself, have prevented the sabotage.** That required tighter workflow permissions and regular audits.

## The moral of the story

Companies: stop confusing a displayed identity with a proven one. Secure your branches, secrets, workflows and evidence. Plan recovery, not just prevention.

Developers: sign your work. Protect your keys. Don't let a GitHub avatar turn into evidence against you.

A Git hash guarantees object integrity. **It does not prove authorship.**

A name isn't proof. An email address isn't proof. An avatar isn't proof.

**So please, for the love of everything, sign your commits.**

## Further reading

- [Git: Signing Your Work](https://git-scm.com/book/en/v2/Git-Tools-Signing-Your-Work)
- [GitHub: About commit signature verification](https://docs.github.com/en/authentication/managing-commit-signature-verification/about-commit-signature-verification)
- [GitHub: Available rules for rulesets](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets)
- [GitHub: Security hardening for GitHub Actions](https://docs.github.com/en/actions/security-for-github-actions/security-guides/security-hardening-for-github-actions)
- [Git: githooks](https://git-scm.com/docs/githooks)
- [GDPR: Article 17](https://eur-lex.europa.eu/eli/reg/2016/679/oj?locale=en)
