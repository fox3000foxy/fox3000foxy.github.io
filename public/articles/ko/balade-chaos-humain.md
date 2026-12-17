---
title: "인간의 혼돈을 방정식으로 표현해 보려고 했다"
description: "수학 공식 몇 개와 우연, 불완전함이 어떻게 결합되면 가상 객체가 인격을 가진 것처럼 보일 수 있을까."
date: 2026-12-17
tags: ["balade", "mathematics", "psychology", "javascript", "research"]
author_pubkey: "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEoFS9I15CAZojXYc6NMqggEYGct9o9b3JnWdXWOtlzgs2lclmqw8adtWgXUeeBMRHvm5LoajQ+OcImaAyA8jwYA=="
author_sig: "4bDChMFOs5pDOnuDeGPxye1bAoGF99pCnUx2Nr/kcr4y6b3cjWLYSwDcbLBJvjNUdzdlJdGXDwbVh+Cd79K/iw=="
---

화면 한쪽 끝에서 다른 쪽 끝까지 마우스를 움직여 봐. 이제 똑같은 움직임을 정확히 재현해 보려고 해 봐.

아마 같은 목적지에는 도달하겠지만, 첫 동작의 가속과 망설임, 작은 수정까지는 완벽하게 재현하지 못할 거야. 그런데도 특별히 복잡한 수학 문제를 푸는 느낌은 들지 않지.

바로 그걸 Balade로 재현해 보려고 했어.

![Balade, Ghost 테마](assets/balade/balade_ghost_promo_1140x560.png)

Balade는 웹페이지에 작은 자율 커서가 등장하게 하는 브라우저 확장 프로그램이야. 이 커서들은 돌아다니고, 요소들을 살피고, 서로를 따라다니고, 부딪히기도 하고, 심지어 지루해 보이는 척까지 할 수 있어.

뭐라도 쓸모가 있냐고? 별로 없어. 하지만 이 작은 화살표들 뒤에는 내가 매혹적이라고 생각하는 질문이 숨어 있어. 몇 픽셀 뒤에 인격이 보이기 시작하기 전에, 수학으로 어디까지 갈 수 있을까?

## 완벽함의 문제

객체를 점 A에서 점 B로 이동시키는 가장 확실한 방법은 좌표를 보간하는 거야. 수학적으로는 깔끔해. 하지만 시각적으로는 끔찍하게 기계적이야.

가속과 감속을 추가할 수는 있어. 하지만 뭔가 여전히 부족해. 컴퓨터는 목표를 놓치지도, 마음을 바꾸지도, 돌아갈 이유도 없으니까.

ChatGPT와 Claude와 함께, 움직임만이 아니라 그에 수반되는 불완전함도 재현하기 위해 다양한 수학적 접근법을 탐구했어. CursorSwarm에 대한 조사도 그 일부였어. 나는 그 메커니즘을 문서화한 뒤, 코드를 재사용하지 않고 내 구현을 만들었어.

그리고 꽤 빨리, 그런 답의 일부가 웹 브라우저보다 훨씬 전부터 존재했다는 걸 깨달았어.

## 1954년, 이미 답의 일부를 가지고 있었던 사람

Paul Fitts는 인간 움직임의 속도와 정확성 사이의 관계를 연구해. 목표가 멀거나 작을수록 도달하는 데 더 오랜 시간이 걸려.

Balade에서는 이 법칙의 로그 형태를 사용해:

**T = (0,08 + 0,085 × log₂(1 + D/W)) / v**

D는 거리, W는 목표의 너비(최소 4픽셀), v는 커서 고유의 속도야. 이 속도를 적용하기 전의 지속 시간은 0,12초에서 0,75초 사이로 제한돼.

24픽셀 목표와 단위 속도의 경우, 100픽셀 이동하는 데 약 0,28초가 들고, 800픽셀은 0,51초가 걸려. 8배 더 먼데도, 시간은 2배도 안 돼.

그걸 제어하는 뇌 자체를 재현하지 않고도 인간 운동 시스템의 제약을 재현하기 시작하는 셈이야.

## 움직임의 형태

움직임이 얼마나 오래 지속되는지 아는 것과 그것을 어떻게 수행할지는 별개야.

1985년, Tamar Flash와 Neville Hogan은 가속도의 도함수인 저크를 최소화하는 것을 기반으로 한 인간 팔 협조 모델을 발표해. 양쪽 끝에 정지 조건을 둔 정규화된 이동에서는 이 함수를 얻어:

**s(t) = 10t³ - 15t⁴ + 6t⁵**

```javascript
function minimumJerk(t) {
    return t * t * t * (10 + t * (-15 + 6 * t));
}
```

몇 번의 곱셈만으로 부드럽게 가속하고 감속하는 진행을 만들 수 있어.

Balade에서는 궤적이 접선 방향으로 연결된 원호들로 만들어져. 곡선, S자, 갈고리, 물결 등이 얻어져. 호 길이 매개변수화를 이용하면 경로의 형태와 시간적 진행을 분리할 수 있어.

기하학이 경로를 결정해. Fitts가 지속 시간을 결정해. minimum jerk가 진행을 결정해. 그리고 각 커서는 자기 고유의 운동 서명으로 이 진행을 왜곡할 수 있어.

![Balade의 애니메이션 데모](assets/balade/promo-ghost.gif)

하지만 이 모든 걸 해도 내 커서들은 여전히 인위적으로 보일 수 있었어. 너무 잘했거든.

## 기계에게 실수하는 법을 가르치기

작은 버튼을 맞추려고 하면, 가끔 지나쳐 버렸다가 다시 돌아오곤 해. 그래서 나도 이 불완전함을 도입했어. 커서가 목적지를 놓치고, 잠시 멈춘 뒤 더 정밀한 수정을 수행할 수 있어.

만약 모든 커서가 목표를 정확히 한 번씩, 정확히 같은 크기로 놓친다면, 기계적 완벽함을 기계적 불완전함으로 바꾼 것뿐이야.

불확실성을 도입할 필요가 있었어.

## 엔트로피, 또는 우연만으로는 왜 충분하지 않은가

1948년, Claude Shannon은 정보 이론에서 불확실성의 척도를 도입했어:

**H(X) = -∑ pᵢ log₂(pᵢ)**

가능한 궤적 네 가지를 상상해 봐. 커서가 항상 같은 궤적을 밟는다면, 그 선택의 엔트로피는 0이야. 네 가지가 모두 같은 확률이라면, 엔트로피는 2비트야.

이 엔트로피를 최대화하면 커서가 더 인간다워질까? 아니야. 위치가 매 프레임 완전히 무작위인 커서는 그래픽 버그처럼 보일 거야.

내가 찾는 건 그 사이에 있어. 모든 세부 사항을 예측할 수는 없지만 그 논리는 이해할 수 있는 행동 말이야.

목적지는 이해할 수 있지만, 거기에 도달하는 방식은 달라져. 개별 매개변수, 기하학적 제약, 내부 상태가 이 변동성을 구조화해.

여기서 나는 인간 움직임의 실제 엔트로피를 측정하는 것도 아니고, 수학적 의미의 결정론적 혼돈을 증명하는 것도 아니야. 정보 엔트로피는 이런 행동들의 불확실성에 대해 생각하기 위한 틀로 쓰고 있어.

## 생명, 무질서에 대한 이 낯선 저항

[Le Jeu de la Vie 2.0](https://youtu.be/cKkFzGMfWA8?t=470)에서 EGO는 Xenopus laevis의 배아 세포로 설계된 생물학적 구조인 제노봇을 소개해. Kriegman, Blackiston, Levin, Bongard의 연구는 알고리즘 설계와 생물학적 제작을 결합해.

8분 50초쯤, EGO는 세포 분화를 유도하기 위한 메신저 RNA 주입도 다루고 있어. 하지만 내가 가장 흥미롭게 생각하는 대목은 그가 엔트로피에 대해 이야기하는 [22분 20초쯤](https://youtu.be/cKkFzGMfWA8?t=1340) 부분이야.

세포는 조직을 유지하고, 구조를 수리하고, 기능을 보존하기 위해 에너지를 써. 생명체는 환경과 물질과 에너지를 교환하면서 국소적으로 질서를 유지하고, 열역학 제2법칙에 위배되지 않아.

물론 내 JavaScript 객체들을 생물체와 비교하는 건 아니야.

하지만 이 생각이 흥미로운 건 다른 이유 때문이야. Balade에서는 끊임없이 불확실성을 도입하면서도 행동의 일관성을 유지하려고 하기 때문이야.

열역학적 엔트로피와 정보 엔트로피는 상호 교환 가능하지 않아. 그럼에도 여기서 둘 다 공통의 질문을 생각하게 해. 조직은 변동 속에서 어떻게 지속될 수 있을까?

## 변수에 인격 부여하기

![Classic 테마의 커서들](assets/balade/theme-classic.png)

Balade에서는 어떤 커서는 더 빠르고, 어떤 커서는 더 망설여. 어떤 커서는 동료들을 따라다니고, 어떤 커서는 혼자 있기를 선호해.

커서들은 운동 서명, 기질, 사회적 역할, 기분, 습관을 가지고 있어. 기술적으로는 여전히 매개변수, 확률, 작은 상태 머신에 불과해.

성급한 커서는 어떤 성급함도 느끼지 않아. 외로운 커서는 어떤 외로움도 느끼지 않아.

그런데도, 어떤 커서가 다른 커서들보다 체계적으로 더 활기차게 움직인다면, 그 움직임 방식만으로 알아보게 돼. 완전히 무작위적인 인격은 인격이 아니라 연속성 없는 행동들의 연속일 뿐일 거야.

집단적 상호작용도 자율 행동에 대한 Craig Reynolds의 연구에서 영감을 받아. 국소적 규칙만으로 지휘자 없이 집단적 구성을 만들 수 있어. 감쇠 스프링을 이용하면 어떤 부딪힘까지 시뮬레이션할 수 있어.

## 지루함을 시뮬레이션하기

커서가 요소를 충분히 살폈음을 어떻게 이해하게 만들 수 있을까?

Balade는 포만감이라는 개념을 사용해. 요소를 더 많이 방문할수록, 그 요소는 덜 흥미로워져. 이 포만감은 10분 스케일에서 점진적으로 감소해. 한 번도 탐험되지 않은 요소는 상대적으로 더 매력적이 돼.

커서가 버튼에 흥미를 잃고, 다른 무언가를 탐험하러 갔다가 나중에 돌아오는 것처럼 보일 수 있어.

커서는 지루함을 의식하지 않아. 나는 지루함 자체를 재현할 필요는 없고, 관찰 가능한 그 현상 일부만 재현하면 돼.

1차 마르코프 체인을 이용하면 클릭 수열을 국소적으로 학습하고 특정 목적지를 예측할 수도 있어. 커서들의 유령 클릭과 유령 입력은 시각적 시뮬레이션으로 남아 있어. 페이지 필드를 변경하지 않아.

![Balade, Field Notebook 테마](assets/balade/theme-field-notebook.png)

## 삼각형 몇 개와 원 하나

1944년, Fritz Heider와 Marianne Simmel은 참가자들에게 단순한 기하학적 도형으로 이루어진 애니메이션을 보여줬어.

얼굴도 없고, 대화도 없어. 오직 움직임뿐이야.

그런데도 참가자들은 자발적으로 이야기를 만들어 내고, 도형들에 의도를 부여하고, 그 상호작용을 사회적 관계로 해석해.

삼각형의 기하학에는 분노를 느낄 수 있는 건 아무것도 없어. 관찰자가 그 움직임으로부터 이 해석을 구성하는 거야.

80년 넘게 지난 지금도, 나는 가상 캐릭터나 단순한 마우스 커서에 대해 이야기할 때 이 실험이 특히 관련 있다고 생각해.

## 왜 우리는 픽셀에 애착을 느낄까?

그게 바로 EGO의 다른 비디오 제목이야: [Pourquoi est-ce qu'on s'attache à des pixels ?](https://youtu.be/lQsNrwK9Esk).

가공의 인물이나 가상 생물, 이름을 붙인 물건에 애착을 느낄 수 있어. 그것이 어떤 의식도 가지고 있지 않다는 걸 알면서도 말이야.

무언가의 인위적인 성질을 아는 것이 우리가 그것에 인간적 특성을 부여하는 걸 막지는 못해. 특히 이런 걸 의인주의라고 불러.

Balade에서는 커서에 얼굴조차 없어. 행복해 보이기 위해 미소 지을 필요도 없고, 성급해 보이기 위해 말할 필요도 없어.

커서는 움직여. 그리고 우리 뇌가 나머지의 일부를 해.

우리가 지각하는 인격의 일부는 소스 코드 안에 직접 들어 있지 않아. 그 실행에 대한 우리의 해석 안에 있어.

![Balade, Clay Pebbles 테마](assets/balade/theme-clay-pebbles.png)

## 그래서 이 모든 것에서 인공지능은 어디에 있을까?

신경망을 전혀 사용하지 않는 시스템을 개발하기 위해 두 개의 인공지능을 사용했다는 건 꽤 아이러니해.

ChatGPT와 Claude는 수학 모델 탐구, 가설 수립, 실험 전반에 함께해 줬어.

하지만 Balade가 네 브라우저에서 실행되면, 어떤 LLM도 커서의 다음 행동을 결정하지 않아. 원격 추론도 없고, 생성 모델도 없어. 고전 수학, 상태, 상호작용, 우연만 있을 뿐이야.

인공지능은 시스템 설계에는 참여했지만, 그 작동에는 참여하지 않았어.

## 혼돈조차 성능이 좋아야 한다

당연히 이 모든 게 모든 웹페이지를 CPU 벤치마크로 만들지 않고 브라우저에서 돌아가야 했어.

24단계 제스처 200,000개 벤치에서 여러 치환이 평가됐어:

| 최적화 | 벤치마크 결과 |
| --- | --- |
| 방향의 반복 회전 | 약 4배 빠름 |
| 미리 계산된 진행 곡선 | 프레임별 거듭제곱 제거 |
| atan2 없는 삼중각 | 약 3배 빠름 |
| 제곱 거리 | 약 2배 빠름 |
| 사인 표 | 약 3배 느림, 기각됨 |

수학적으로 매력적인 최적화가 반드시 컴퓨터 최적화는 아니야. 측정해야 해. 이 결과들은 테스트된 연산에 관한 거지, 확장 프로그램 전체의 가속화가 아니야.

## 학술 논문

나는 이 실험을 GitHub README만으로 문서화하는 게 아니라 다르게 기록하고 싶었어. 그래서 **Balade : Comment de petites flèches ont appris à sembler vivantes**라는 제목의 논문을 작성했어.

이 논문은 수학 모델, 그 상수들, 구현된 행동들, 성능 실험, 개발 중 겪은 오류들을 자세히 설명해. 독립 작업이며, 동료 평가를 거치지 않았어.

- [프랑스어 논문 읽기 (PDF)](https://github.com/fox3000foxy/balade-extension/releases/latest/download/balade.fr.pdf)
- [Read the paper in English (PDF)](https://github.com/fox3000foxy/balade-extension/releases/latest/download/balade.en.pdf)
- [LaTeX 소스](https://github.com/fox3000foxy/balade-extension/tree/main/paper)
- [Balade 사이트와 데모](https://fox3000foxy.github.io/balade-extension/)
- [모델에 대한 대화형 설명](https://fox3000foxy.github.io/balade-extension/how-it-works.html)

## 결국, 내가 실제로 재현한 건 무엇일까?

나는 인간의 뇌를 재현하지 않았어. 의식을 만들지 않았어. 내 궤적이 실제 사용자의 궤적과 통계적으로 구분할 수 없음을 증명한 것도 아니야.

나는 단지 가상 객체가 무언가에 이끌려 움직이는 것처럼 보일 수 있을 만큼, 인간 움직임과 행동의 특징을 충분히 재현하려고 했을 뿐이야.

코드는 아무것도 느끼지 않아. 변수는 생각하지 않아. 커서들은 자기 존재를 의식하지 않아.

하지만 그중 하나가 네 화면을 몇 시간 돌아다닌 뒤 사라진다면, 그 부재를 알아챌까?

알아챈다면, 정확히 무엇이 그리울까?

픽셀 몇 개?

아니면 네가 그것들에게 부여했던 인격일까?

## 출처 및 참고문헌

- Fitts (1954), [The Information Capacity of the Human Motor System in Controlling the Amplitude of Movement](https://doi.org/10.1037/h0055392).
- Shannon (1948), [A Mathematical Theory of Communication](https://doi.org/10.1002/j.1538-7305.1948.tb01338.x).
- Flash와 Hogan (1985), [The Coordination of Arm Movements: An Experimentally Confirmed Mathematical Model](https://doi.org/10.1523/JNEUROSCI.05-07-01688.1985).
- Heider et Simmel (1944), [An Experimental Study of Apparent Behavior](https://doi.org/10.2307/1416950).
- Reynolds (1987), [Flocks, Herds and Schools](https://doi.org/10.1145/37401.37406).
- Reynolds (1999), [Steering Behaviors For Autonomous Characters](https://www.red3d.com/cwr/steer/).
- Nass et Moon (2000), [Machines and Mindlessness](https://doi.org/10.1111/0022-4537.00153).
- Epley, Waytz et Cacioppo (2007), [On Seeing Human](https://doi.org/10.1037/0033-295X.114.4.864).
- Kriegman, Blackiston, Levin et Bongard (2020), [A scalable pipeline for designing reconfigurable organisms](https://doi.org/10.1073/pnas.1910837117).
- EGO, [Le Jeu de la Vie 2.0](https://youtu.be/cKkFzGMfWA8) et [Pourquoi est-ce qu'on s'attache à des pixels ?](https://youtu.be/lQsNrwK9Esk).
- Fox3000foxy, [Balade : Comment de petites flèches ont appris à sembler vivantes](https://github.com/fox3000foxy/balade-extension/releases/latest/download/balade.fr.pdf).
- [CursorSwarm 연구 노트](https://github.com/fox3000foxy/balade-extension/blob/main/docs/research.fr.md).
- [Balade 소스 코드](https://github.com/fox3000foxy/balade-extension).
