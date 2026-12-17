---
title: "İnsan kaosunu denklemlere koymayı denedim"
description: "Birkaç matematik formülü, şans ve kusurlar, sanal bir nesnenin bir kişiliği varmış gibi görünmesini nasıl sağlayabilir?"
date: 2026-12-17
tags: ["balade", "mathematics", "psychology", "javascript", "research"]
author_pubkey: "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEoFS9I15CAZojXYc6NMqggEYGct9o9b3JnWdXWOtlzgs2lclmqw8adtWgXUeeBMRHvm5LoajQ+OcImaAyA8jwYA=="
author_sig: "qf0oMpIXj47BLJDwUA4IVkowa0Vnf3klhzAl4kHxAgo7fqLnSA+mibD1o2BOq3qjrbq7VLJ5rMFMvT5qA0oJww=="
---

Fareni ekranın bir ucundan diğer ucuna hareket ettir. Şimdi aynı hareketi aynen tekrar etmeye çalış.

Muhtemelen aynı noktaya varacaksın ama ilk hareketindeki hızlanmaları, tereddütleri ve küçük düzeltmeleri kusursuzca tekrarlayamayacaksın. Üstelik özellikle karmaşık bir matematik problemi çözdüğünü de hissetmiyorsun.

İşte tam da bunu Balade ile yeniden üretmeye çalıştım ben.

![Balade, Ghost teması](assets/balade/balade_ghost_promo_1140x560.png)

Balade, web sayfalarında küçük bağımsız imleçlerin ortaya çıkmasını sağlayan bir tarayıcı uzantısı. Bunlar gezinir, öğeleri inceler, birbirini takip eder, birbirine çarpar ve sıkılmış gibi bile görünebilirler.

Bir işe yarıyor mu? Pek sayılmaz. Ama bu küçük okların ardında büyüleyici bulduğum bir soru gizli: Bir kişilik algılamaya başlamadan önce matematikle ne kadar ileri gidebiliriz?

## Mükemmellik problemi

Bir nesneyi A noktasından B noktasına taşımak için en bariz çözüm onun koordinatlarını enterpole etmektir. Matematiksel olarak temizdir. Görsel olarak korkunç derecede mekaniktir.

Bir hızlanma ve yavaşlama ekleyebiliriz. Ama hâlâ eksik bir şey var: bilgisayar hedefini ıskalamaz, fikrini değiştirmez ve dolambaçlı gitmek için hiçbir sebebi yoktur.

ChatGPT ve Claude ile birlikte sadece hareketi değil, ona eşlik eden kusurları da yeniden üretmek için farklı matematiksel yolları keşfettim. Araştırmamın bir kısmı CursorSwarm'a da odaklandı; onun mekanizmalarını belgeledikten sonra kodunu yeniden kullanmadan kendi uygulamamı geliştirdim.

Ve oldukça hızlı bir şekilde, bazı cevapların web tarayıcılarından çok önce var olduğunu fark ettim.

## 1954'te birisi cevabın bir kısmını çoktan bulmuştu

Paul Fitts, insan hareketlerinin hızı ile hassasiyeti arasındaki ilişkiyi inceliyor. Bir hedefe varmak, hedef uzaksa veya küçükse daha uzun sürer.

Balade'de bu yasanın logaritmik bir formülasyonunu kullanıyorum:

**T = (0,08 + 0,085 × log₂(1 + D/W)) / v**

D mesafeyi, W hedef genişliğini (en az 4 piksel) ve v imlecin kendi hızını temsil eder. Bu hız uygulanmadan önceki süre 0,12 ile 0,75 saniye arasında sınırlanır.

24 piksellik bir hedef ve birim hız için 100 piksel kat etmek yaklaşık 0,28 saniye sürer; 800 piksel için ise 0,51 saniye. Sekiz kat daha uzak, ama iki katından daha az süre.

İnsan motor sisteminin bir kısıtını, onu kontrol eden beyni yeniden üretmeden yeniden üretmeye başlamış oluyoruz.

## Bir hareketin şekli

Bir hareketin ne kadar sürdüğünü bilmek, onu nasıl yapacağımızı söylemez.

1985'te Tamar Flash ve Neville Hogan, insan kolunun koordinasyonuna dair, ivmenin türevi olan jerk'i en aza indirmeye dayanan bir model yayımladılar. Uçlarında dinlenme koşulları olan normalize edilmiş bir yer değiştirme için şu fonksiyonu elde ederiz:

**s(t) = 10t³ - 15t⁴ + 6t⁵**

```javascript
function minimumJerk(t) {
    return t * t * t * (10 + t * (-15 + 6 * t));
}
```

Birkaç çarpma işlemi, yumuşakça hızlanıp yavaşlayan bir ilerleme üretmeye yeter.

Balade'de yörünge, teğetsel olarak bağlanmış çember yaylarından inşa edilir. Eğriler, S'ler, kancalar veya dalgalanmalar elde ederiz. Yay uzunluğuna göre parametreleme, yolun şeklini zamansal ilerlemeden ayırmayı sağlar.

Geometri yolu belirler. Fitts süreyi belirler. Minimum jerk ilerlemeyi belirler. Ve her imleç bu ilerlemeyi kendi motor imzasına göre bozabilir.

![Balade'in animasyonlu gösterimi](assets/balade/promo-ghost.gif)

Ama bütün bunlara rağmen imleçlerim hâlâ yapay görünebiliyordu. Fazla iyiydiler.

## Bir makineye hata yapmayı öğretmek

Küçük bir düğmeye ulaşmaya çalıştığında, onu geçip sonra geri döndüğün olur. Bu yüzden bu kusuru ekledim: bir imleç hedefine varamayabilir, kısaca durup sonra daha hassas bir düzeltme yapabilir.

Her imleç hedefini tam olarak bir kez, tam olarak aynı genlikle ıskalasaydı, mekanik bir mükemmelliği mekanik bir kusurla değiştirmiş olurduk.

Belirsizliği eklememiz gerekiyordu.

## Entropi ya da neden rastgeleliğin yetmediği

1948'de Claude Shannon bilgi teorisinde bir belirsizlik ölçüsü ortaya koydu:

**H(X) = -∑ pᵢ log₂(pᵢ)**

Dört olası yörünge hayal et. İmleç her zaman aynısını kullanırsa bu seçimin entropisi sıfırdır. Dördü de eşit olasılıklıysa iki bite eşittir.

Bu entropiyi maksimize etmek imlecimizi daha insansı yapar mıydı? Hayır. Konumu her karede tamamen rastgele olan bir imleç grafik hatasına benzerdi.

Aradığım şey ikisinin arasında: her detayı tahmin edemesen bile mantığını anlayabildiğin bir davranış.

Hedef anlaşılır kalır ama ona ulaşma biçimi değişir. Bireysel parametreler, geometrik kısıtlar ve iç durumlar bu değişkenliği yapılandırır.

Burada insan hareketlerinin gerçek entropisini ölçmüyorum ve yörüngelerimin matematiksel anlamda deterministik bir kaos olduğunu da kanıtlamıyorum. Bilgi entropisi, bu davranışların belirsizliğini düşünmek için kullandığım bir çerçevedir.

## Yaşayanlar, düzensizliğe karşı bu garip direnç

[Le Jeu de la Vie 2.0](https://youtu.be/cKkFzGMfWA8?t=470) içinde EGO, Xenopus laevis embriyonik hücrelerinden tasarlanmış biyolojik yapılar olan ksenobotları sunar. Kriegman, Blackiston, Levin ve Bongard'ın çalışmaları algoritmik tasarımı biyolojik üretimle birleştirir.

8 dakika 50 civarında EGO, hücre farklılaşmasını yönlendirmek için haberci RNA enjeksiyonunu da ele alır. Ama beni en çok ilgilendiren bölüm, entropiden bahsettiği [22 dakika 20 civarında](https://youtu.be/cKkFzGMfWA8?t=1340) gelir.

Bir hücre örgütlenmesini korur, yapılarını onarır ve işleyişini korumak için enerji harcar. Yaşam, çevresiyle madde ve enerji alışverişi yaparak termodinamiğin ikinci yasasıyla çelişmeden yerel olarak düzeni korur.

Tabii ki JavaScript nesnelerimi biyolojik organizmalarla karşılaştırmıyorum.

Ama bu düşünce başka bir sebepten dolayı ilgimi çekiyor: Balade'de, sürekli belirsizlik eklenmesine rağmen davranışsal tutarlılığı korumaya çalışıyorum.

Termodinamik entropi ile bilgi entropisi birbirinin yerine geçemez. Yine de bizi burada ortak bir soruyu düşünmeye götürürler: bir örgütlenme dalgalanmaların ortasında nasıl kalabilir?

## Bir değişkene kişilik vermek

![Classic temasının imleçleri](assets/balade/theme-classic.png)

Balade'de bazı imleçler daha hızlı, bazıları daha tereddütlüdür. Bazıları akranlarını takip ederken diğerleri yalnız kalmayı tercih eder.

Motor imzaları, mizaçları, sosyal rolleri, ruh halleri ve alışkanlıkları vardır. Teknik olarak hâlâ parametrelerden, olasılıklardan ve küçük durum makinelerinden bahsediyoruz.

Sabırsız bir imleç hiçbir sabırsızlık hissetmez. Yalnız bir imleç hiçbir yalnızlık hissetmez.

Yine de bir imleç diğerlerinden sistematik olarak daha enerjikse, hareket biçiminden onu tanımaya başlarız. Tamamen rastgele bir kişilik bir kişilik olmazdı, sürekliliği olmayan bir davranışlar dizisi olurdu.

Kolektif etkileşimler Craig Reynolds'ın otonom davranışlara dair çalışmalarından da ilham alır. Yerel kurallar, her hareketi kontrol eden bir orkestra şefi olmadan kolektif yapılandırmalar üretebilir. Sönümlü bir yay özellikle bazı itiş kakışları simüle etmeyi sağlar.

## Sıkıntıyı simüle etmek

Bir imlece bir öğeyi yeterince incelediğini nasıl anlarsın?

Balade bir doygunluk kavramı kullanır. Bir öğe ne kadar çok ziyaret edilirse o kadar az ilginç hale gelir. Bu doygunluk on dakikalık bir ölçekte giderek azalır. Hiç keşfedilmemiş bir öğe görece daha çekici hale gelir.

İmleç bir düğmeye ilgisini kaybetmiş gibi görünebilir, başka bir şeyi keşfetmeye gidebilir ve daha sonra geri dönebilir.

Sıkıldığını farkında değildir. Sıkıntının kendisini yeniden üretmem gerekmiyor, sadece gözlemlenebilir bazı belirtilerini üretmem yeterli.

Birinci mertebeden Markov zincirleri de yerel olarak tıklama dizilerini öğrenmeyi ve bazı hedefleri önceden tahmin etmeyi sağlar. İmleçlerin hayalet tıklama ve tuş vuruşları görsel simülasyonlardır: sayfanın alanlarını değiştirmezler.

![Balade, Field Notebook teması](assets/balade/theme-field-notebook.png)

## Birkaç üçgen ve bir daire

1944'te Fritz Heider ve Marianne Simmel, katılımcılara basit geometrik şekillerden oluşan bir animasyon sunar.

Yüz yok, diyalog yok. Sadece hareketler var.

Yine de katılımcılar kendiliğinden hikâyeler anlatır, şekillere niyetler atfeder ve etkileşimlerini sosyal ilişkiler olarak yorumlar.

Bir üçgenin geometrisinde öfke hissedebilecek hiçbir şey yoktur. Hareketten bu yorumu inşa eden gözlemcidir.

80 yıldan fazla bir süre sonra, bu deneyi sanal karakterlerden veya basit fare imleçlerinden bile söz ederken özellikle alakalı buluyorum.

## Neden piksellere bağlanırız?

Bu tam olarak EGO'nun başka bir videosunun başlığı: [Pourquoi est-ce qu'on s'attache à des pixels ?](https://youtu.be/lQsNrwK9Esk).

Bir kurgusal karaktere, sanal bir yaratığa ya da isim verdiğin bir nesneye, hiçbir bilince sahip olmadığını bildiğin halde bağlanabilirsin.

Bir şeyin yapay doğasını bilmek, ona insani özellikler atfetmeni engellemez. Buna özellikle antropomorfizm denir.

Balade'de bir imlecin yüzü bile yoktur. Mutlu görünmek için gülümsemesi gerekmez, sabırsız görünmek için konuşması da gerekmez.

Hareket eder. Ve beynin geri kalanın bir kısmını yapar.

Algıladığımız kişiliğin bir kısmı doğrudan kaynak kodda bulunmaz. Onun çalışmasının yorumlanmasında bulunur.

![Balade, Clay Pebbles teması](assets/balade/theme-clay-pebbles.png)

## Peki bütün bunlarda yapay zekâ nerede?

Hiçbir sinir ağı kullanmayan bir sistem geliştirmek için iki yapay zekâyı kullanmış olmamda epey ironik bir şey var.

ChatGPT ve Claude, matematik modellerin keşfine, hipotezlerin formüle edilmesine ve deneylere bana eşlik etti.

Ama Balade bir kez tarayıcında çalıştığında hiçbir LLM bir imlecin bir sonraki eylemine karar vermez. Uzak çıkarım yok, üretken model yok. Sadece klasik matematik, durumlar, etkileşimler ve rastgelelik var.

Yapay zekâ sistemin tasarımına katıldı, işleyişine değil.

## Kaos bile performanslı olmalı

Tabii ki bütün bunların her web sayfasını bir CPU kıyaslamasına dönüştürmeden bir tarayıcıda çalışması gerekiyordu.

Her biri 24 adımdan oluşan 200 000 hareketlik bir tezgâhta birkaç ikame değerlendirildi:

| Optimizasyon | Kıyaslamadaki sonuç |
| --- | --- |
| Yönün yinelemeli döndürülmesi | Yaklaşık 4 kat daha hızlı |
| Önceden hesaplanmış ilerleme eğrileri | Kare başına kuvvetlerin kaldırılması |
| atan2 olmadan üçlü açı | Yaklaşık 3 kat daha hızlı |
| Kare mesafeler | Yaklaşık 2 kat daha hızlı |
| Sinüs tablosu | Yaklaşık 3 kat daha yavaş, reddedildi |

Matematiksel olarak çekici bir optimizasyon, mutlaka bir bilgisayar optimizasyonu değildir. Ölçmek gerekir. Bu sonuçlar test edilen işlemlerle ilgilidir, uzantının genel bir hızlanmasıyla ilgili değildir.

## Bilimsel makale

Bu deneyimi bir GitHub README'si aracılığıyla belgelemekten başka bir yolla belgelemek istedim. Bu yüzden **Balade : Comment de petites flèches ont appris à sembler vivantes** başlıklı bir makale yazdım.

Matematik modelleri, onların sabitleri, uygulanan davranışları, performans deneylerini ve geliştirme sırasında karşılaşılan hataları detaylandırır. Bu, bağımsız ve hakem değerlendirmesinden geçmemiş bir çalışmadır.

- [Makalenin Fransızcasını oku (PDF)](https://github.com/fox3000foxy/balade-extension/releases/latest/download/balade.fr.pdf)
- [Makalenin İngilizcesini oku (PDF)](https://github.com/fox3000foxy/balade-extension/releases/latest/download/balade.en.pdf)
- [LaTeX kaynakları](https://github.com/fox3000foxy/balade-extension/tree/main/paper)
- [Balade sitesi ve gösterimler](https://fox3000foxy.github.io/balade-extension/)
- [Modellerin etkileşimli açıklamaları](https://fox3000foxy.github.io/balade-extension/how-it-works.html)

## Sonuçta gerçekten neyi yeniden ürettim?

Bir insan beynini yeniden üretmedim. Bilinç yaratmadım. Yörüngelerimin gerçek bir kullanıcınınkilerinden istatistiksel olarak ayırt edilemez olduğunu da kanıtlamadım.

Sadece bir sanal nesnenin bir şey tarafından canlandırılmış gibi görünebilmesi için insan hareketi ve davranışının özelliklerini yeterince yeniden üretmeye çalıştım.

Kod hiçbir şey hissetmez. Değişkenler düşünmez. İmleçlerin kendi varlıklarına dair hiçbir bilinci yoktur.

Ama ekranında birkaç saat gezinmiş olanlardan biri kaybolacak olursa yokluğunu fark eder miydin?

Ve fark edersen tam olarak neyi özlerdin?

Birkaç piksel mi?

Yoksa onlara verdiğin kişiliği mi?

## Kaynaklar ve referanslar

- Fitts (1954), [The Information Capacity of the Human Motor System in Controlling the Amplitude of Movement](https://doi.org/10.1037/h0055392).
- Shannon (1948), [A Mathematical Theory of Communication](https://doi.org/10.1002/j.1538-7305.1948.tb01338.x).
- Flash ve Hogan (1985), [The Coordination of Arm Movements: An Experimentally Confirmed Mathematical Model](https://doi.org/10.1523/JNEUROSCI.05-07-01688.1985).
- Heider et Simmel (1944), [An Experimental Study of Apparent Behavior](https://doi.org/10.2307/1416950).
- Reynolds (1987), [Flocks, Herds and Schools](https://doi.org/10.1145/37401.37406).
- Reynolds (1999), [Steering Behaviors For Autonomous Characters](https://www.red3d.com/cwr/steer/).
- Nass et Moon (2000), [Machines and Mindlessness](https://doi.org/10.1111/0022-4537.00153).
- Epley, Waytz et Cacioppo (2007), [On Seeing Human](https://doi.org/10.1037/0033-295X.114.4.864).
- Kriegman, Blackiston, Levin et Bongard (2020), [A scalable pipeline for designing reconfigurable organisms](https://doi.org/10.1073/pnas.1910837117).
- EGO, [Le Jeu de la Vie 2.0](https://youtu.be/cKkFzGMfWA8) et [Pourquoi est-ce qu'on s'attache à des pixels ?](https://youtu.be/lQsNrwK9Esk).
- Fox3000foxy, [Balade : Comment de petites flèches ont appris à sembler vivantes](https://github.com/fox3000foxy/balade-extension/releases/latest/download/balade.fr.pdf).
- [CursorSwarm üzerine araştırma notları](https://github.com/fox3000foxy/balade-extension/blob/main/docs/research.fr.md).
- [Balade kaynak kodu](https://github.com/fox3000foxy/balade-extension).
