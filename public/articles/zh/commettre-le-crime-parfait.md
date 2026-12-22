---
title: "如何犯下完美罪行（拜托，请给你的提交签名）"
description: "一次 GitHub 仓库破坏、一个被冒用的身份，以及岌岌可危的十年职业生涯：为什么必须签名提交。"
date: 2026-12-22
tags: ["git", "github", "security", "cryptography", "devops"]
authors:
  - fox3000foxy
author_pubkey: "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEoFS9I15CAZojXYc6NMqggEYGct9o9b3JnWdXWOtlzgs2lclmqw8adtWgXUeeBMRHvm5LoajQ+OcImaAyA8jwYA=="
author_sig: "asgQgJwt6kgVUxLButP6MpjoTps+xCGwiuu7AInO/y4RsYgsnN4sonpgP+YONdO+W+eqQYkrX36QJdG1d3MyGA=="
---

设想一下，你已经在同一家公司工作了十年。公司的源代码全部托管在 GitHub 上：私有仓库、精心配置的权限、CI、自动化测试，还有负责部署生产环境的 GitHub Actions。看起来相当完善。默认分支叫 `main` 还是 `master`？无所谓，那根本不是重点。

星期五下午五点。你关掉 IDE，收拾东西回家。终于能好好过个周末了。

晚上九点四十三分，手机响了。是老板。

“生产环境全挂了！客户什么都打不开！你到底干了什么？！”

你打开 GitHub。主仓库竟然**空了**。源代码没了，测试没了，文档也没了。只剩下一个用于部署生产环境的 workflow。

你点开最后一次提交。

**你的头像。你的名字。你的邮箱地址。**

等等，什么鬼？！你一直待在家里，公司的电脑早就关机了，根本没有 push 任何东西。你刷新页面。没有变化。

花了十年建设的系统被毁，而你突然成了头号嫌疑人。

## 一个来路不明的 workflow

你翻看 GitHub Actions 的运行记录，发现故障发生前有个定时 workflow 刚刚执行过。定义它的 YAML 文件已经被删除，但只要还没超过保留期限，运行记录和日志仍然可能查得到。

日志里出现了破坏性的 Git 操作：创建新的历史、替换主分支、仅保留部署文件。紧接着，两行配置让你头皮发麻：`git config user.name` 和 `git config user.email`。

里面填的竟然是**你的**名字和邮箱。

你还发现有命令从外部地址下载脚本。你暂时不知道脚本的全部行为，但已经明白：有人利用自动化执行了破坏操作，还故意让提交看起来像是你干的。

老板追问是谁添加了这个 workflow。你继续调查，却发现部分审计记录已经不可用，分支历史也被重写了。你知道了作案方式，却不知道凶手是谁。

## 把时间拨回四年前

我们把那位前同事叫作**菲利普**吧。他平时人不错，只是偶尔早上迟到，偶尔在咖啡机旁待得太久。疫情期间，公司开始削减开支。在这个虚构故事里，管理层借这些小毛病当理由，想以更低的成本解雇他。

菲利普得到一个月的通知期，在此期间仍拥有敏感系统的访问权限。他感到遭到背叛，也害怕在公共卫生危机中失去收入。

他没有在公司群里大发雷霆，也没有公开威胁谁。他悄悄把一个会在未来触发的破坏机制留在了仓库的自动化系统里，随后离职。

四年过去了。团队换了一茬又一茬，依赖项不断升级，那些旧 workflow 却没有经过认真审查。直到某个星期五晚上，沉睡的破坏机制终于启动。提交记录上显示的不是菲利普。

**而是你。**

故事是虚构的。但 Git 身份归属机制的缺陷是真实的。

## Git 根本不知道你是谁

Git 提交包含 `author`（作者）和 `committer`（提交者）两个字段。这些字段只是**自行填写的声明**，并不是经过验证的身份。只要能创建提交，就能往里面填入任意名字和邮箱。

GitHub 可能根据邮箱把提交关联到某个账号，并显示那个账号的头像。但这只能说明存在关联，不能证明账号本人写了代码，也不能证明是谁认证了 push 操作。

真正执行 push 时使用的凭据可能是用户账号、PAT、GitHub App、部署密钥，或者 workflow 的 `GITHUB_TOKEN`。审计日志有时能帮助追踪凭据，却未必能确定背后的具体自然人。

“可我明明开启了双重身份验证啊！”没错，这能保护 GitHub 账号登录，却无法验证 Git 提交中的 `author` 和 `committer` 字符串是真是假。

## 证据会过期，怀疑不会

公司联系 GitHub。某些日志可能还在，另一些可能已经超过保留期限。删除账号或根据 GDPR 提出删除数据请求，**并不意味着所有证据都会自动消失**；法律权利主张等情形存在例外。但是，四年后能否获得足以确认责任人的记录，同样没有保证。

你的访问权限被撤销。同事开始躲着你。律师介入。你不得不向从没用过 Git 的人解释：一个头像不是法证意义上的身份验证。

**刑事定罪不应仅依赖这样的提交归属信息。** 无罪推定和真正的证据至关重要。但在调查结束之前，你的名誉、律师费，以及十年积累的信任，可能已经遭受重创。

## 本可以降低风险：给提交签名

Git 支持 GPG、SSH 和 X.509（S/MIME）签名。签名会通过私钥把提交内容和元数据与一份密码学证明绑定。GitHub 可以验证签名，并在满足条件时显示 `Verified`。

别人能复制你的名字和邮箱，却无法在没有私钥的情况下伪造**属于你的有效签名**。

例如，创建一把专门用于签名的 SSH 密钥：

```bash
ssh-keygen -t ed25519 -f ~/.ssh/git_signing
```

将 `~/.ssh/git_signing.pub` 上传到 GitHub 的 **SSH and GPG keys**，选择 **Signing Key**，然后配置 Git：

```bash
git config --global gpg.format ssh
git config --global user.signingkey ~/.ssh/git_signing.pub
git config --global commit.gpgsign true
git config --global tag.gpgSign true
```

也可以使用 GPG，生成密钥、将公钥上传 GitHub，再配置：

```bash
gpg --full-generate-key
gpg --list-secret-keys --keyid-format=long
git config --global gpg.format openpgp
git config --global user.signingkey YOUR_KEY_ID
git config --global commit.gpgsign true
```

务必保护私钥；一旦泄露，就应及时撤销信任。

## 在 push 之前拦截未签名提交

Git 的 `pre-push` hook 可以检查即将发送的提交，并拒绝没有可信签名的提交。基本验证命令是：

```bash
git verify-commit COMMIT_HASH
```

本地验证 SSH 签名时，还需要配置允许签名者文件：

```bash
git config --global gpg.ssh.allowedSignersFile ~/.config/git/allowed_signers
```

但本地 hook 可以被绕过。所以真正强制执行的规则必须放在**服务端**。在 GitHub 的分支保护或 rulesets 中启用 **Require signed commits**，再配合强制 pull request、`CODEOWNERS` 审核、禁止 force push、限制 `GITHUB_TOKEN` 权限、导出审计日志，以及经过恢复测试的备份。还要检查管理员和应用程序是否拥有绕过规则的例外权限。

## Verified 不等于无罪证明

签名能证明某把密钥签署了某个对象，却不能证明键盘前坐的是谁，更不能保证代码安全。密钥可能被盗，自动化系统也可能被攻破。

如果有签名，故事里的冒名顶替会变得更困难。**但签名本身无法阻止整个破坏行为。** 还需要审核 workflow、限制权限。

## 这个故事想说什么

对企业来说，不要把屏幕上显示的身份当成已经证实的身份。保护分支、自动化、审计记录和备份。防范事故，也要做好恢复准备。

对开发者来说，给自己的工作签名，妥善保管密钥。不要让 GitHub 头像变成指向自己的“罪证”。

Git 哈希能保证对象的完整性，**却不能证明作者是谁**。

名字不是证据。邮箱不是证据。头像更不是证据。

**所以，拜托，请给你的提交签名。**
