---
title: "Voracle: Sesi yerel olarak dönüştürmek, laboratuvardan Android ve Chromium'a"
description: "Flamingo'daki ses araştırmalarını MeanVC2, Vocos, Android ve Chromium ile yerel ses dönüşümüne nasıl taşıdım."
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
author_sig: "jyNJFVsu57sgNX1k26etysUXd7Dk6bRJAy8EIoyr8g81zmJVrgNak8ZAA0Ne0wmjbcYIw/3kC85JWM+DUNbaxA=="
---

Bir ses filtresi dışarıdan bakınca basit görünebilir: bir ses seçersiniz, konuşursunuz ve ses değişir. Ancak WAV üreten bir model ile kulağa hoş gelen canlı bir dönüşüm arasında eşleştirilmesi gereken pek çok şey vardır: örnekleme hızları, işleme pencereleri, modelin yinelenen durumları, buffer'lar, ses aygıtları ve platform kısıtları.

[Voracle](https://github.com/fox3000foxy/Voracle), bu ses dönüşümünü Android'de ve Chromium'da yerel olarak keşfetmek için geliştirdiğim proje. [Flamingo hakkındaki yazımda](/blog/comment-j-ai-reconstruit-les-filtres-vocaux-discord) anlattığım araştırmalardan yararlanıyor; ancak iki projeyi birbirinden ayırmak önemli. Flamingo, Discord'la ilişkili ses filtrelerini bulup entegre etmeye çalışıyordu. Burada herkese açık depoda anlatılan sürümde MeanVC2 motoru ve Vocos vokoderi kullanan Voracle ise yerel bir ses dönüştürme uygulaması.

Bu fark önemli. Bir projede edinilen fikirleri, test yöntemlerini veya deneyimi yeniden kullanmak, modellerin, seslerin ve işlem hatlarının aynı olduğu anlamına gelmiyor. Voracle'ı, sahip olduğunu iddia etmediği bir aslına uygunluğu ona atfetmeden, yaptığı işler ve deneysel olarak kalan yönleri üzerinden anlatmak istiyorum.

## Amaç: İşlemeyi aygıtta tutmak

![Voracle yerel ses hattı: mikrofon blokları ön işleme, MeanVC2, Vocos ve çıkış tamponundan geçer.](assets/editorial/voracle-architecture.svg)

*Android ve Chromium genel aşamaları paylaşır ancak platforma özgü ses yolları kullanır.*


Voracle'ın temel vaadi, ses çıkarımının yerel olarak gerçekleşmesi. Mikrofon, aygıta yüklenmiş motoru besliyor; dönüştürülen örnekler izleme için veya platformun desteklediği ses giriş noktasına gönderiliyor.

Böylece dönüşüm için her ses bloğunu uzak bir sunucuya göndermek gerekmiyor. Bu, gecikme, Android'de çevrimdışı denemeler ve ses aktarımını sınırlamak açısından ilgi çekici. Ancak hiç indirme olmadığı anlamına gelmiyor: Chromium eklentisinde modeller ilk kullanımda indiriliyor ve tarayıcının doğrulanan önbelleğinde saklanıyor.

Genel çalışma modeli şöyle:

```text
Microphone
   |
   v
capture audio et blocs continus
   |
   v
prétraitement et extraction de caractéristiques
   |
   v
conversion MeanVC2 avec profil de voix
   |
   v
vocodeur Vocos et reconstruction
   |
   v
buffer de sortie -> monitoring ou périphérique virtuel compatible
```

Akış istemciye göre değişebilir. Yerel Android motoru, Chromium eklentisi ve deneysel Web stüdyosu aynı filtreleri, yeniden örnekleme araçlarını veya buffer stratejilerini kullanmak zorunda değil. Mimariyi paylaşmaları, davranışlarının bit düzeyinde aynı olduğu anlamına gelmiyor.

## Flamingo ile başlayan çalışmalar

[Flamingo hakkındaki yazımda](/blog/comment-j-ai-reconstruit-les-filtres-vocaux-discord), ses filtrelerini anlama, çıktıları karşılaştırma ve bir araştırma deneyimini kullanılabilir entegrasyona dönüştürme zorluklarını anlatıyorum. En önemli derslerden biri, kulağa makul gelen bir ses sonucunun sistemin gerçek zamanlı çalıştığını veya referansı tam olarak yeniden ürettiğini kanıtlamadığıydı.

Bir WAV makul duyulabilir ama bloklar arasında kayma olduğunu gizleyebilir. Bir kıyaslama ortalama sürenin iyi olduğunu gösterirken oynatma sırasında kesilmeler ortaya çıkabilir. Kulakla fark edilen benzerlik ilgi çekici olabilir, ancak özgün uygulamanın yeniden oluşturulduğunu kanıtlamaz.

Voracle bu yöntemsel dikkati sürdürüyor, ancak Discord'un özgün sinir ağı işlem hattını yeniden kurmaya çalışmıyor. Ses profilleri ve MeanVC2/Vocos modelleri ayrı bir arka uç oluşturuyor. Projenin amacı, her sesin tarihî bir filtreyle birebir aynı olduğunu iddia etmek değil, platformlarının sınırları içinde kullanılabilir bir ses dönüşümü sunmak.

## Neden Android ve Chromium?

Herkesin karmaşık bir Python sunucusu kurmasını gerektirmeden ses deneyimini erişilebilir kılan projeleri özellikle seviyorum. Android ve Chromium, bunu gerçekleştirmek için birbirinden çok farklı iki ortam sunuyor.

Android'de C++ motoru uygulamaya entegre edilmiş. README'de, 20 ms'lik bloklarla 48 kHz mono yakalama, CPU üzerinde çıkarım ve etkinlik durumu değiştiğinde ses akışını sürdürmek için ön plan hizmeti tarif ediliyor. Uygulama sonucu yerel olarak dinlemeye imkân tanıyor. Ayrıca sürüme bağlı olarak ses düzeyi, dönüşüm parametreleri ve gürültü azaltma gibi işlemeyi ve oynatmayı etkileyen ayarlar sunuyor.

Chromium'da eklenti, ses girişini açıkça seçmeye izin veren sitelerde tarayıcı düzeyinde sanal mikrofon görevi görebiliyor. Bu, tüm sistemi kapsayan bir aygıt değil. Eklentiyi sabit bir konuma çıkarmak, geliştirici modunu açarak yüklemek, mikrofon erişimi vermek ve ardından ilgili sitede Voracle'ı seçmek gerekiyor. Uyumluluk ayrıca siteye ve ses girişlerini listeleme biçimine bağlı.

Bu ayrıntılar model diyagramı kadar heyecan verici görünmeyebilir, ancak birinin projeyi gerçekten kullanıp kullanamayacağını belirliyor. « Tarayıcıda çalışıyor » demek « bilgisayardaki tüm uygulamalarda çalışıyor » demek değil.

## Ses blokları ve süreklilik

Canlı ses sürekli gelir, ancak modeller ayrık pencereler üzerinde çalışır. Bir pencere oluşturacak kadar örnek biriktirmek, çağrılar arasında durumları korumak ve her blokta yeniden başlıyormuş hissi vermeyen bir çıkış oluşturmak gerekir.

Voracle'ın ses kodunda tarayıcı yolu, örnekleri yakalayıp oynatmak için AudioWorklet kullanıyor. Dönüştürme işi bir worker'a aktarılıyor; giriş ve çıkış hızlarındaki farkları karşılamak için dairesel bir buffer kullanılıyor. Worklet, alt akışları, kaybolan örnekleri ve sırada bekleyen ses miktarını izliyor.

Ön buffer bir ödünleşim. Çok kısa olursa biraz yavaş bir çıkarım veri yetersizliğine ve duyulabilir bir boşluğa yol açabilir. Daha uzun tutulursa oynatma kararlılaşır, ancak gecikme artar. Hızda yapılacak çok küçük bir ayar buffer'ı hedef değerine yaklaştırabilir; fakat yeterince hızlı çıkarımın veya blok sınırlarını doğru koruyan işlemenin yerini tutmaz.

Motor, birden fazla çağrı boyunca devam eden bilgileri de tutuyor: model önbellekleri, yakın geçmişteki ses bağlamı, pencere örtüşmesi ve vokoder durumu. Bunları çok sık sıfırlamak sürekliliği bozabilir. Tutarsız biçimde korumak ise iki oturumun veya yapılandırmanın birbirine karışmasına yol açabilir. Ses, model ya da parametre değiştirmek, arayüzde yalnızca bir etiketi güncellemek değil, işlem hattında bir geçiş olarak ele alınmalı. Bunun nedenlerinden biri de bu.

## RTF: Yararlı ama tek başına yeterli değil

Ses performansını ölçmek için özellikle RTF, yani *Real-Time Factor* değerini kullanıyorum. Hesaplama süresini işlenen sesin süresine bölerek bulunuyor. 0,5 RTF, ölçüm koşullarında bir saniyelik sesin yaklaşık yarım saniye hesaplama gerektirdiği anlamına geliyor. Gerçek zamanı yakalayabilmek için genellikle RTF'nin 1'in altında olması gerekir; ancak bu, dinlemenin kesintisiz olacağını garanti etmez.

İlk örneğe kadar geçen gecikmeyi, işlem sürelerinin dağılımını, ön buffer'ı, çalışma zamanındaki duraklamaları ve telefonda aynı anda çalışan görevleri de hesaba katmak gerekir. Ortalama RTF'si 0,8 olan bir motor, bir bloğu işlemek için ayrılan süreyi aşan ani yavaşlamalar yaşayabilir. Tam bir dosyada alınan iyi bir sonuç, ekran kapandığında veya sistem mikrofon kullanımını düzenlediğinde uygulamanın nasıl davranacağını da göstermez.

Yerel sunucu, ses bloklarının işleme süresini ve RTF değerini ölçerek bu olayları gözlemlemeye yardımcı oluyor. Bu sayılar modele, adım sayısına, aygıta ve yapılandırmaya bağlı. Bu nedenle onları « her telefonda gerçek zamanlı dönüşüm » için evrensel bir vaat olarak sunmuyorum.

Süreklilik aynı zamanda algısal bir özelliktir. Sözcüklerin başlangıçlarını, sessizlikleri, perde değişimlerini ve bloklar arasındaki geçişleri dinlemek gerekir. Flamingo'da anlattığım deneyler sırasında ciddiye almayı öğrendiğim nüanslardan biri de tam olarak bu.

## WASM deneyi: Bir seçenek, ama eşdeğerliği garanti değil

Depoda WebAssembly stüdyosuyla ilgili çalışmalar da var. Bu seçenek heyecan verici; çünkü klasik bir yerel kurulum gerektirmeden ONNX grafikleri tarayıcıda çalıştırıyor. Stüdyo özel bir worker yüklüyor, model adımlarını çalıştırıyor ve sonucu bir izleme arayüzüne bağlıyor.

Ancak depo belgeleri bu varyantın deneysel olduğunu açıkça belirtiyor. Giriş filtreleri ve çıkış yeniden örneklemesi yerel motordakilerle aynı değil; ses açısından eşdeğerlikleri doğrulanmış da değil. WASM probe'u, çeşitli grafikleri sentetik girdilerle ayrı ayrı çalıştırıp çıktıların sonlu sayılar olduğunu kontrol edebiliyor. Bu, söz konusu testte grafiklerin kullanılabilir sayılar ürettiğini doğrular. Tek başına tam bir dönüşümü, akustik benzerliği veya yerel C++ motoruyla aynı canlı mikrofon deneyimini doğrulamaz.

Şu ayrımı hatırlatmayı önemli buluyorum: « model WASM'de çalışıyor » bir aşama; « tüm işlem hattı yerel sürüm gibi çalışıyor » ise başka bir aşama. Daha geniş bir sonuca varmadan önce akış durumlarını, yeniden örneklemeyi, vokoderin yeniden yapılandırmasını, buffer'ları ve kontrollü ses test örneklerini birbirine bağlamak gerekir.

## Android'de sanal mikrofonun sınırları

Android'de daha da görünür başka bir kısıt var: mikrofon erişimini ve uygulamalar arasındaki önceliği sistem kontrol ediyor. Uygulama sesi yakalayıp yerel olarak oynatabiliyor; ancak başka bir uygulamaya sanal mikrofon sağlamak her aygıtta aynı biçimde sunulan genel bir özellik değil.

Depoda, bazı Samsung aygıtları için Shizuku ve akışı etkinleştirip başlatmaya yönelik açık bir eylem kullanan deneysel bir sanal ses yolu tarif ediliyor. Bu koşullarda bile Android, eşzamanlı yakalamayı engelleyecek şekilde oturumlar arasında öncelik belirleyebilir. README, görünüşte uyumlu olan her aygıtta bu yolun çalışacağının garanti olmadığını belirtiyor.

Bu nedenle bu özellik, evrensel bir sistem ses çıkışı gibi sunulmamalı. Yerel izleme ayrı bir işlev. Sanal mikrofon yolu deneysel ve aygıta ve onun yakalama politikasına bağlı; bu kısıtları ortadan kaldırmıyor. İzleme denemelerinde akustik geri beslemeyi önlemek için kulaklık kullanılması öneriliyor.

## Modeller, önbellek ve dağıtım

Modeller deneyimin önemli bir bölümünü oluşturuyor. Chromium eklentisi ilk kullanımda GitHub'dan yaklaşık 176 Mio model indiriyor. Dosyalar daha sonra yerel önbellekten yeniden kullanılıyor ve özet değerleri doğrulanıyor. Bu yöntem, kullanıcıların her modeli elle indirmesini istemekten daha kullanışlı; ancak başlangıçta büyük bir indirme gerektiriyor.

Yayımlanan Android sürümünde modeller APK'ya dâhil; bu sayede kurulumdan sonra çevrimdışı çalışabiliyor. Bu kolaylık paketin boyutunu artırıyor. Kaynaktan derleme yaparken motorun beklediği modelleri ve gömmeleri önceden hazırlamak gerekiyor. Grafiklerin, seslerin, gömmelerin ve üçüncü taraf kütüphanelerin lisansları farklı olabilir; dosyaları yeniden dağıtmadan önce lisans bildirimlerini kontrol etmek gerekir.

Herkese açık depo, yerel motorun, Android uygulamasının, Chromium eklentisinin, kataloğun ve Web deneylerinin kodunu sunuyor. Ayrıca sürüm yayımlarken dikkat edilmesi gerekenleri ve uyumluluk sınırlarını da açıklıyor. Yazılımın erişilebilir olmasının, her model ağırlığını yeniden dağıtma hakkı verdiğiyle karıştırılmaması gerektiğini düşünüyorum.

## Yayımlananlar ve keşfedilmeyi bekleyenler

Voracle herkese açık ve Android ile Chromium için somut kurulum adımları sunuyor. Depo ve sürümlerine [GitHub](https://github.com/fox3000foxy/Voracle) üzerinden ulaşabilirsiniz. Ancak bu, çalışma ağacındaki tüm fikirlerin doğrulanmış özelliklere dönüştüğü anlamına gelmiyor.

Yayımlanan Chromium istemcisi, daha önce belirtilen seçme ve uyumluluk kısıtlarıyla tarayıcı düzeyinde sanal mikrofon kullanabiliyor. Android uygulaması, hedeflenen aygıtlarda yerel dönüşüm ve izleme sağlıyor; ilk APK üretimde kullanılacak, Play Store imzalı bir paket değil, hata ayıklama imzalı bir yapı. Samsung için sanal yönlendirme ise koşullara bağlı bir deney.

Bağımsız WASM stüdyosu da deneysel olarak belirtilmiş. Grafikleri tek tek çalıştıran probe'lar, işlem hattının tamamının doğrulandığı anlamına gelmiyor. Yerel ve WASM varyantları otomatik olarak aynı kaliteye, gecikmeye veya buffer davranışına sahip değil.

Bu ayrımı açıkça yapmayı tercih ediyorum. Sunulanlarla geliştirilmekte olanları ayıran bir README, herkese test etmek, katkıda bulunmak veya başka bir çözüm seçmek için daha iyi bir temel sağlar. Mutlak bir vaatten daha az gösterişli olabilir, ama çok daha kullanışlıdır.

## Gelişmeye açık, yerel bir deneyim

Voracle'da sevdiğim şey, modern bir ses zincirini gündelik ortamlarda çalıştırmanın zorluğu. Bileşenleri inceleyebilir, yerel motoru test edebilir, Android uygulamasını karşılaştırabilir ve tarayıcı denemelerine bakabilirsiniz. Dönüştürme kararları uzak bir API'nin arkasında gizli değil: herkese açık kodda görülebiliyor ve temel çıkarım yerel olarak gerçekleşiyor.

Proje ödünleşimleri ortadan kaldırmıyor. Modeller yer kaplıyor, telefonların kaynakları sınırlı, tarayıcının yakalama kuralları var ve mikrofonun kontrolü Android'de kalıyor. Barındırma planlarının ve indirmelerin de sınırları bulunuyor; « açık kaynak » demek « sınırsız altyapı » ya da « tüm modeller hiçbir koşula bağlı olmadan özgürce kullanılabilir » demek değil.

Benim için vizyon hâlâ motive edici: ses dönüşümünü daha erişilebilir kılmak, mümkün olduğunca yerel işlemeyi korumak ve gerçekte neyin işe yaradığını belgelemek. Flamingo'da edindiğim deneyim değerli bir öğrenme zemini sağladı; ancak Voracle artık kendi motorları, arayüzleri ve kısıtları olan ayrı bir proje.

Kaynak kodu, belgeler ve sürümler [fox3000foxy/Voracle](https://github.com/fox3000foxy/Voracle) deposunda. Ses araştırmalarımın başlangıcını anlamak için [Flamingo hakkındaki yazıya](/blog/comment-j-ai-reconstruit-les-filtres-vocaux-discord) da göz atabilirsiniz.
