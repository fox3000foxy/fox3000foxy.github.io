---
title: "완전범죄를 저지르는 법 (제발 커밋에 서명하세요)"
description: "GitHub 저장소 파괴, 도용당한 개발자 이름, 위태로워진 10년의 경력. 커밋 서명이 중요한 이유."
date: 2026-12-22
tags: ["git", "github", "security", "cryptography", "devops"]
authors:
  - fox3000foxy
author_pubkey: "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEoFS9I15CAZojXYc6NMqggEYGct9o9b3JnWdXWOtlzgs2lclmqw8adtWgXUeeBMRHvm5LoajQ+OcImaAyA8jwYA=="
author_sig: "xlgHVKmk1kjg12t5L75ed2gcpG/AEX1aRmjyGnFh4zWE4OLkJ1yxi1zIhCtxvaid+nk8iNRAbemVTWKJ2brTyQ=="
---

상상해 보자. 당신은 한 회사에서 10년 동안 일했다. 모든 소스 코드는 GitHub에 있다. 비공개 저장소, 세밀한 접근 권한, 자동 테스트, CI와 배포용 GitHub Actions까지. 겉보기엔 꽤 안전하다. 기본 브랜치 이름이 `main`이든 `master`든 지금 그게 중요한가?

금요일 오후 5시. IDE를 닫고 집으로 간다. 드디어 주말이다.

밤 9시 43분, 전화가 울린다. 사장이다.

“운영 서버가 완전히 죽었어! 고객이 아무것도 못 쓰고 있어! 대체 무슨 짓을 한 거야?”

급히 GitHub을 연다. 메인 저장소가 **텅 비었다**. 코드도, 테스트도, 문서도 없다. 운영 환경에 배포하는 workflow 파일 하나만 남아 있다.

마지막 커밋을 누른다.

**당신의 프로필 사진. 당신의 이름. 당신의 이메일 주소.**

뭐라고?! 당신은 집에 있었다. 회사 노트북은 꺼져 있었다. push를 한 적도 없다. 새로고침해 본다. 그대로다.

10년 동안 만든 시스템을 부순 첫 번째 용의자가, 바로 당신이 되어 버렸다.

## 수상한 workflow 하나

GitHub Actions 실행 기록을 뒤지다가 장애 직전에 실행된 예약 workflow를 발견한다. 원본 YAML은 삭제됐지만 실행 이력과 로그는 보존 기간이 끝나지 않았다면 남아 있을 수 있다.

로그에는 파괴적인 Git 작업이 보인다. 새 이력 생성, 기본 브랜치 교체, 배포 파일만 남기는 처리. 그리고 `git config user.name`과 `git config user.email`이 나온다.

값은 **당신의 이름과 이메일**이다.

외부 서버에서 스크립트를 가져오는 명령도 있다. 정확히 무슨 일을 했는지는 아직 모르지만, 누군가 자동화 작업으로 저장소를 망가뜨리고 그 커밋의 명의만 당신으로 꾸민 것은 알 수 있다.

사장은 누가 workflow를 만들었는지 묻는다. 감사 기록 일부는 이미 사라졌고 브랜치 이력도 다시 쓰였다. 방법은 찾았다. 범인은 찾지 못했다.

## 4년 전으로 돌아가 보자

퇴사한 동료를 **필립**이라고 부르자. 평소엔 좋은 사람이었지만 아침에 지각하기도 하고 커피를 마시느라 시간을 오래 보내기도 했다. 팬데믹 당시 회사는 비용을 줄이고 있었다. 이 가상 시나리오에서 경영진은 그런 사소한 실수를 핑계로 퇴직 비용을 줄이려 했다.

필립은 한 달의 통보 기간을 받았고, 그동안 중요한 시스템에 접근할 수 있었다. 그는 배신감을 느꼈고 감염병 유행 중 수입이 끊길 것을 두려워했다.

그는 공개적으로 분노를 터뜨리지 않았다. 대신 자동화 시스템에 몇 년 뒤 작동할 조용한 파괴 장치를 남겼다. 그리고 회사를 떠났다.

4년이 흘렀다. 팀원이 바뀌고 의존성이 바뀌었지만 오래된 workflow를 제대로 검토하는 사람은 없었다. 그러다 어느 금요일 밤, 잠자던 장치가 작동한다. 커밋에는 필립의 이름이 없다.

**당신의 이름이 있다.**

이 사건은 허구지만, Git의 신원 표시 방식이 가진 문제는 현실이다.

## Git은 당신이 누구인지 모른다

Git 커밋에는 `author`와 `committer`가 들어 있다. 이 값들은 **작성자가 직접 적는 정보**이지 검증된 신원이 아니다. 커밋을 생성하는 사람은 이름과 이메일을 마음대로 설정할 수 있다. GitHub은 그 이메일을 계정과 연결해 프로필 사진을 보여 줄 수 있다. 그러나 이것만으로 누가 코드를 작성했는지, 누가 push를 인증했는지는 증명되지 않는다.

push 인증은 사용자 계정, PAT, GitHub App, deploy key 또는 workflow의 `GITHUB_TOKEN`으로 이뤄질 수 있다. 감사 로그는 사용된 자격 증명을 추적하는 데 도움이 되지만, 실제 사람까지 반드시 특정하지는 못한다.

2단계 인증을 켰다고? 잘한 일이다. 하지만 그것은 GitHub 계정 로그인을 보호할 뿐, 커밋 안의 `author`나 `committer`를 검증하지 않는다.

## 증거가 사라져도 의심은 남는다

회사는 GitHub에 문의한다. 일부 로그가 남아 있을 수도 있고 보존 기간이 끝났을 수도 있다. 계정 삭제나 GDPR에 따른 데이터 삭제 요청이 **모든 증거의 자동 삭제**를 뜻하지는 않는다. 법적 청구를 위한 예외도 존재한다. 그렇다고 4년이 지난 사건의 책임자를 확실히 알아낼 수 있다는 보장도 없다.

당신의 접근 권한이 회수된다. 동료들이 거리를 둔다. 변호사들이 등장한다. Git을 한 번도 써 보지 않은 사람들에게 프로필 사진이 법의학적 신원 증명은 아니라고 설명해야 한다.

**이런 표기만으로 형사 유죄 판결을 내리는 것은 정당하지 않다.** 무죄 추정과 실제 증거가 필요하다. 그래도 평판과 소송 비용, 10년간 쌓은 신뢰는 수사가 끝나기도 전에 무너질 수 있다.

## 막을 수 있었던 부분: 커밋에 서명하기

Git은 GPG, SSH, X.509(S/MIME) 서명을 지원한다. 서명은 커밋의 내용과 메타데이터를 개인 키에 암호학적으로 연결한다. GitHub은 조건을 충족하는 서명을 검증해 `Verified`를 표시할 수 있다.

누구나 당신의 이름과 이메일을 복사할 수 있다. 하지만 개인 키가 없다면 **당신의 유효한 서명**을 만들 수는 없다.

서명 전용 SSH 키를 만들자.

```bash
ssh-keygen -t ed25519 -f ~/.ssh/git_signing
```

`~/.ssh/git_signing.pub`를 GitHub의 **SSH and GPG keys** 메뉴에서 **Signing Key**로 추가한 뒤 설정한다.

```bash
git config --global gpg.format ssh
git config --global user.signingkey ~/.ssh/git_signing.pub
git config --global commit.gpgsign true
git config --global tag.gpgSign true
```

GPG를 써도 된다. 공개 키를 GitHub에 등록하고 다음처럼 설정한다.

```bash
gpg --full-generate-key
gpg --list-secret-keys --keyid-format=long
git config --global gpg.format openpgp
git config --global user.signingkey YOUR_KEY_ID
git config --global commit.gpgsign true
```

개인 키를 안전하게 보관하고 유출됐을 때는 폐기해야 한다.

## push하기 전에 미서명 커밋 차단하기

Git의 `pre-push` 훅으로 전송할 커밋을 검사하고 신뢰할 수 없는 서명을 거부할 수 있다.

```bash
git verify-commit COMMIT_HASH
```

SSH 서명을 로컬에서 검증하려면 허용된 서명자 파일을 설정해야 한다.

```bash
git config --global gpg.ssh.allowedSignersFile ~/.config/git/allowed_signers
```

하지만 로컬 훅은 우회할 수 있다. 진짜 강제 규칙은 **서버 쪽에** 있어야 한다. GitHub 브랜치 보호나 rulesets에서 **Require signed commits**를 켜자. 필수 pull request 리뷰, `CODEOWNERS`, force push 금지, 최소한의 `GITHUB_TOKEN` 권한, 별도 감사 로그 보관, 복원 테스트를 마친 백업도 필요하다. 관리자와 앱의 예외 권한 역시 점검해야 한다.

## Verified는 무죄 판정이 아니다

서명은 어떤 키가 어떤 객체에 서명했음을 증명한다. 누가 키보드를 쳤는지, 코드가 안전한지까지 증명하지는 않는다. 키는 도난당할 수 있고 자동화도 침해될 수 있다.

서명은 이 이야기에서 신원 도용을 어렵게 만들었을 것이다. **그러나 서명만으로 파괴 행위 자체를 막을 수는 없다.** workflow 검토와 권한 제한도 필요하다.

## 이 이야기의 교훈

기업이라면 화면에 보이는 이름과 검증된 신원을 혼동하지 말자. 브랜치, 자동화, 감사 로그, 백업을 보호하자.

개발자라면 자신의 작업에 서명하고 키를 지키자. GitHub 프로필 사진 하나가 자신을 향한 혐의로 둔갑하도록 내버려 두지 말자.

Git 해시는 객체의 무결성을 보장할 뿐, **그 객체를 누가 만들었는지는 보장하지 않는다**.

이름은 증거가 아니다. 이메일은 증거가 아니다. 프로필 사진도 증거가 아니다.

**그러니까 제발, 커밋에 서명하자.**
