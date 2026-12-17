---
title: "我试着把人类的混乱写成方程式"
description: "数学公式、随机性与不完美如何结合在一起，让一个虚拟物体看起来拥有个性。"
date: 2026-12-17
tags: ["balade", "mathematics", "psychology", "javascript", "research"]
author_pubkey: "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEoFS9I15CAZojXYc6NMqggEYGct9o9b3JnWdXWOtlzgs2lclmqw8adtWgXUeeBMRHvm5LoajQ+OcImaAyA8jwYA=="
author_sig: "jb5XP2fIdxoo0p416aMjQ2XeUsT3KGCz78kWFrFtoUw6/qRtU9VajMNd2oz6E/3cWb6C38pSNzjfDjQcRQlDkQ=="
---

把鼠标从屏幕一端移动到另一端。现在试着精确复现同样的动作。

你大概能到达同样的目的地，但无法完美复现第一次动作的加速、犹豫和微小修正。可你并不会觉得自己在解决一个特别复杂的数学问题。

这正是我试图用 Balade 复现的东西。

![Balade，Ghost 主题](assets/balade/balade_ghost_promo_1140x560.png)

Balade 是一个浏览器扩展，它让网页上出现小小的自主光标。它们四处游荡、检查元素、彼此追赶、相互推挤，甚至看起来会无聊。

这有什么用吗？其实没什么用。但在这些小箭头背后，藏着一个我觉得很有意思的问题：在开始从几个像素中看出个性之前，用数学能走多远？

## 完美的问题

要把一个物体从点 A 移动到点 B，最显而易见的做法就是对坐标进行插值。数学上很干净。视觉上却机械得可怕。

我们还可以加入加速和减速。但还差点什么：电脑不会错过目标，不会改主意，也没有绕路的理由。

我和 ChatGPT 与 Claude 一起探索了不同的数学路径，不仅复现动作本身，还复现伴随它的不完美。我的一部分研究也涉及 CursorSwarm，我先记录了它的机制，然后在不复用其代码的情况下实现了我自己的版本。

很快，我就意识到，有些答案早就存在于网页浏览器之前很久了。

## 1954 年，有人已经有部分答案了

Paul Fitts 研究人类运动的速度与精度之间的关系。当目标更远或更小时，到达它需要更长时间。

在 Balade 里，我使用这条定律的一种对数形式：

**T = (0,08 + 0,085 × log₂(1 + D/W)) / v**

D 代表距离，W 代表目标的宽度（最小 4 像素），v 代表光标自身的速度。在应用这个速度之前的持续时间被限制在 0,12 到 0,75 秒之间。

对于 24 像素的目标和单位速度，移动 100 像素大约需要 0,28 秒，移动 800 像素则需要 0,51 秒。远了八倍，时间却不到两倍。

我们开始在不复现控制它的大脑的情况下，复现人类运动系统的一种约束。

## 动作的形状

知道一个动作持续多久，并不告诉我们应如何完成它。

1985 年，Tamar Flash 和 Neville Hogan 发表了一个基于最小化 jerk（加速度的导数）的人类手臂协调模型。对于带静止端点条件的归一化位移，我们得到这个函数：

**s(t) = 10t³ - 15t⁴ + 6t⁵**

```javascript
function minimumJerk(t) {
    return t * t * t * (10 + t * (-15 + 6 * t));
}
```

几次乘法就足以产生平滑加速、再平滑减速的进程。

在 Balade 里，轨迹由圆弧相切连接而成。我们会得到曲线、S 形、钩子或波纹。弧长参数化让路径的形状和时间进程可以彼此分离。

几何决定路径。Fitts 决定持续时间。最小 jerk 决定进程。而每个光标都可以按自己独特的运动签名扭曲这个进程。

![Balade 的动画演示](assets/balade/promo-ghost.gif)

但即便有了这一切，我的光标仍可能显得人工。它们太完美了。

## 教机器犯错

当你试图点中一个小按钮时，你有时会冲过头再返回来。于是我加入了这种不完美：光标可能会错过目的地，短暂停顿，然后做一次更精确的修正。

如果每个光标都恰好错过目标一次，幅度恰好相同，那我们只是把机械的完美换成了机械的不完美罢了。

必须引入不确定性。

## 熵，或者为什么随机本身还不够

1948 年，Claude Shannon 在信息论中引入了不确定性的一种度量：

**H(X) = -∑ pᵢ log₂(pᵢ)**

想象四条可能的轨迹。如果光标总是走同一条，这个选择的熵就是零。如果四条等概率，它的熵就是两比特。

最大化这个熵会让我们的光标更像人类吗？不会。一个每一帧位置都完全随机的光标，看起来会像图形故障。

我寻找的是介于两者之间的东西：一种逻辑可以理解、但不必能预测每个细节的行为。

目的地仍然可以理解，但到达方式会变化。个体参数、几何约束和内部状态结构化了这种可变性。

我在这里测量的并不是人类运动的真实熵，也没有证明数学意义上的确定性混沌。信息熵是我用来思考这些行为不确定性的一种框架。

## 生命，那种对无序的奇特抵抗

在 [Le Jeu de la Vie 2.0](https://youtu.be/cKkFzGMfWA8?t=470) 中，EGO 介绍了异种机器人（xenobot），一种由 Xenopus laevis 胚胎细胞设计的生物结构。Kriegman、Blackiston、Levin 和 Bongard 的工作将算法设计与生物制造结合起来。

在大约 8 分 50 秒处，EGO 还谈到了注入信使 RNA 来引导细胞分化。但最让我感兴趣的段落出现在 [大约 22 分 20 秒处](https://youtu.be/cKkFzGMfWA8?t=1340)，他在那里谈到了熵。

一个细胞维持其组织、修复其结构，并消耗能量来保持其功能。生命通过与环境交换物质和能量，在局部维持秩序，同时并不违反热力学第二定律。

我显然不是在把我的 JavaScript 物体和生物体做比较。

但这个思考让我感兴趣还有另一个原因：在 Balade 中，我试图在持续引入不确定性的同时，维持行为的一致性。

热力学熵和信息熵不可互换。尽管如此，它们在这里都让我们思考一个共同的问题：组织如何在波动中持续存在？

## 给一个变量赋予个性

![Classic 主题的光标们](assets/balade/theme-classic.png)

在 Balade 中，有些光标更快，有些光标更犹豫。有些会追随同类，有些则更喜欢独处。

它们拥有运动签名、气质、社会角色、情绪和习惯。从技术上讲，始终还是参数、概率和小型状态机。

一个不耐烦的光标并不感到任何不耐烦。一个孤独的光标并不感到任何孤独。

然而，如果一个光标始终比其他光标更精力充沛，我们开始能从它移动的方式认出它。完全随机的个性不会是个性，而只是一系列没有连续性的行为。

集体互动也受 Craig Reynolds 关于自主行为的工作启发。局域规则可以在没有指挥者控制每一次移动的情况下产生集体构型。阻尼弹簧尤其能模拟某些推挤。

## 模拟无聊

如何让一个光标理解它已经充分检查了一个元素？

Balade 使用“饱足感”这个概念。一个元素被访问得越多，就越不有趣。这种饱足感在一个十分钟的尺度上逐渐衰减。一个从未被探索过的元素，就会变得相对更有吸引力。

光标可能看起来对某个按钮失去兴趣，转而去探索别的东西，然后晚些时候再回来。

它并不知道自己在无聊。我不需要复现无聊本身，只需要复现它某些可观察的表现。

一阶马尔可夫链还能在本地学习点击序列，并预测某些目的地。光标们的幽灵点击和幽灵按键依然只是视觉模拟：它们不会改动页面的字段。

![Balade，Field Notebook 主题](assets/balade/theme-field-notebook.png)

## 几个三角形和一个圆

1944 年，Fritz Heider 和 Marianne Simmel 向参与者展示了一段由简单几何形状组成的动画。

没有面孔，没有对话。只有运动。

然而，参与者却自发地编出故事，把意图归于这些形状，并把它们的互动解释为社会关系。

三角形的几何里没有任何东西能感受到愤怒。是观察者从运动中构建了这种解读。

80 多年之后，当我们谈论虚拟角色、甚至简单的鼠标光标时，我发现这个实验尤其有意义。

## 为什么我们会对像素产生依恋？

这正是 EGO 另一支视频的标题：[Pourquoi est-ce qu'on s'attache à des pixels ?](https://youtu.be/lQsNrwK9Esk)。

我们可以依恋一个虚构角色、一个虚拟生物，或者一个被我们起过名字、其实知道它没有任何意识的物体。

知道某样东西的人造性质，并不妨碍我们给它赋予人类的特征。这尤其就是所谓的拟人主义。

在 Balade 里，光标甚至没有脸。它不需要微笑就显得高兴，也不需要说话就显得不耐烦。

它移动着。而我们的大脑完成了其余部分。

我们所感知到的个性的一部分，并不在源代码里直接存在。它存在于我们对它执行的解读之中。

![Balade，Clay Pebbles 主题](assets/balade/theme-clay-pebbles.png)

## 那人工智能在这其中扮演什么角色？

为了开发一个完全不用神经网络的系统，我却用了两个人工智能，这其中相当讽刺。

ChatGPT 和 Claude 陪我探索了数学模型、表述假设和进行实验。

但一旦 Balade 在你的浏览器里运行，就没有任何 LLM 来决定光标的下一个动作。没有远程推理，没有生成模型。只有经典数学、状态、互动和随机。

人工智能参与了系统的设计，却没有参与它的运行。

## 就连混沌也必须高效

显然，这一切都必须在浏览器里运行，而不能把每个网页都变成 CPU 基准测试。

在一个包含 200000 个手势（每个手势 24 步）的基准上，评估了几种替代方案：

| 优化 | 基准测试结果 |
| --- | --- |
| 朝向的迭代旋转 | 约快 4 倍 |
| 预计算的进程曲线 | 消除了每帧的幂运算 |
| 无 atan2 的三倍角 | 约快 3 倍 |
| 距离平方 | 约快 2 倍 |
| 正弦表 | 约慢 3 倍，弃用 |

一个数学上诱人的优化，未必是计算机的优化。必须测量。这些结果针对的是被测试的运算，不是整个扩展的加速。

## 科学论文

我希望用不同于 GitHub README 的方式记录这次实验。于是我写了一篇题为 **Balade : Comment de petites flèches ont appris à sembler vivantes** 的论文。

它详细介绍了这些数学模型、其常数、实现的行为、性能实验，以及开发过程中遇到的错误。这是一项独立工作，未经同行评审。

- [阅读法语版论文（PDF）](https://github.com/fox3000foxy/balade-extension/releases/latest/download/balade.fr.pdf)
- [Read the paper in English (PDF)](https://github.com/fox3000foxy/balade-extension/releases/latest/download/balade.en.pdf)
- [LaTeX 源文件](https://github.com/fox3000foxy/balade-extension/tree/main/paper)
- [Balade 网站与演示](https://fox3000foxy.github.io/balade-extension/)
- [模型的交互式讲解](https://fox3000foxy.github.io/balade-extension/how-it-works.html)

## 最终，我真正复现了什么？

我没有复现人类大脑。我没有创造意识。我也没有证明我的轨迹与真实用户的轨迹在统计上不可区分。

我只是试图复现足够多的人类运动与行为特征，使一个虚拟物体看起来像是被某种东西驱动着。

代码什么都感觉不到。变量不会思考。光标对自身的存在没有任何意识。

但如果其中之一在你的屏幕上游荡数小时之后消失了，你会注意到它的缺席吗？

如果会，你具体会想念什么？

几个像素？

还是你赋予它们的个性？

## 来源与参考文献

- Fitts (1954), [The Information Capacity of the Human Motor System in Controlling the Amplitude of Movement](https://doi.org/10.1037/h0055392).
- Shannon (1948), [A Mathematical Theory of Communication](https://doi.org/10.1002/j.1538-7305.1948.tb01338.x).
- Flash 与 Hogan (1985), [The Coordination of Arm Movements: An Experimentally Confirmed Mathematical Model](https://doi.org/10.1523/JNEUROSCI.05-07-01688.1985).
- Heider et Simmel (1944), [An Experimental Study of Apparent Behavior](https://doi.org/10.2307/1416950).
- Reynolds (1987), [Flocks, Herds and Schools](https://doi.org/10.1145/37401.37406).
- Reynolds (1999), [Steering Behaviors For Autonomous Characters](https://www.red3d.com/cwr/steer/).
- Nass et Moon (2000), [Machines and Mindlessness](https://doi.org/10.1111/0022-4537.00153).
- Epley, Waytz et Cacioppo (2007), [On Seeing Human](https://doi.org/10.1037/0033-295X.114.4.864).
- Kriegman, Blackiston, Levin et Bongard (2020), [A scalable pipeline for designing reconfigurable organisms](https://doi.org/10.1073/pnas.1910837117).
- EGO, [Le Jeu de la Vie 2.0](https://youtu.be/cKkFzGMfWA8) et [Pourquoi est-ce qu'on s'attache à des pixels ?](https://youtu.be/lQsNrwK9Esk).
- Fox3000foxy, [Balade : Comment de petites flèches ont appris à sembler vivantes](https://github.com/fox3000foxy/balade-extension/releases/latest/download/balade.fr.pdf).
- [关于 CursorSwarm 的研究笔记](https://github.com/fox3000foxy/balade-extension/blob/main/docs/research.fr.md).
- [Balade 源代码](https://github.com/fox3000foxy/balade-extension).
