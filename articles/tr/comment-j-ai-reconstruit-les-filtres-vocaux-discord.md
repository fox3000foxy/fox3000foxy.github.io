---
title: "Discord'un ses filtrelerini diriltmeye çalıştım"
description: "Son anda kurtulan eski bir katalog, 512 MB'lık ONNX modelleri, içi çözülmesi gereken yerel bir modül, saatlerce ses testi ve sonunda Flamingo: Discord'un kaybolan ses filtrelerini yeniden hayata döndüren bir Vencord eklentisi."
date: 2026-12-09
tags: ["discord", "flamingo", "reverse-engineering", "cpp", "onnx", "vencord", "audio"]
author_pubkey: "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEoFS9I15CAZojXYc6NMqggEYGct9o9b3JnWdXWOtlzgs2lclmqw8adtWgXUeeBMRHvm5LoajQ+OcImaAyA8jwYA=="
author_sig: "m3hMndJcpYharposRn/IG/GzwqaxsosTSSpCAHBLmtk+h9yvJm0OpBB9c31breUWxTCOCUraRRZiAzX+wFNBEg=="
---

Birkaç gün önce, bir süredir aklımda olan bir fikrin peşine düştüm: **Discord'un eski ses filtrelerini geri bulmak**. Sadece onlara benzeyen bir arayüz yapmak değildi niyetim. Nasıl çalıştıklarını anlamak ve mümkünse yeniden çalıştırmak istiyordum.

![Discord'un ses filtrelerinin tarihsel arayüzü, Discord dokümantasyonundan referans görsel](assets/flamingo/discord-historical-interface.png)

*Tarihsel Discord arayüzü, görsel referans olarak saklandı. Bu, mevcut Flamingo eklentisinin bir ekran görüntüsü değil. Kaynak: [Discord Support](https://support.discord.com/hc/en-us/articles/30152512891543-How-to-Use-Voice-Filters-on-Discord).*

Durumu özetlemek gerekirse, Discord sesi canlı olarak dönüştüren filtreler denemişti. Bazıları klasik ses efektleri, bazıları ise sinir ağı modelleri kullanıyordu. O deney çoktan kaldırılmıştı ama ben o sesleri, önizlemeleri ve özellikle o dönemde dolaşıma giren dosyaları hatırlıyordum.

![Flamingo filtreleri: Vencord mikrofon bloklarını DSP veya ayrı MeanVC2 için yerel motora iletir.](assets/editorial/flamingo-architecture.svg)

*MeanVC2 yolu Discord’un tarihsel sinir ağı hattının geri yüklemesi değildir.*


En zor işin modelleri bulmak olacağını sanıyordum. Aslında o daha sadece başlangıçtı.

## Neredeyse gözden kaçırdığımız katalog

Başlangıçta var olduklarını bildiğimiz ONNX dosyalarını arıyorduk ama doğru URL'ler de kullanılabilir bir envanter de elimizde yoktu. Sonra Mart 2025 tarihli bir kataloğun bilgilerini içeren eski bir mesaja rastladık. Aramayı gerçekten açan şey buydu.

Elimizde sesler ile modeller arasındaki eşleşmeler ve Discord'un dağıttığı dosyalara referanslar vardı. Ve sürpriz: **bazı URL'ler hâlâ çalışıyordu**.

Dört modeli kurtarabildik:

| Model | Yaklaşık boyut | İşlev |
| --- | ---: | --- |
| `asr_large` | 383 MB | Konuşmadan öznitelik çıkarmak |
| `pitch_small_3` | 11,6 MB | Sesin perdesini tahmin etmek |
| `energy_small_1` | 5,3 MB | Enerji bilgisi çıkarmak |
| `vocoder_large_2` | 112,4 MB | Ses sinyalini yeniden kurmak |

Toplamda biraz üzeri **512 MB**. Yapbozun büyük kısmını toparlamıştık ama parçaları doğru şekilde birleştirme yöntemi hâlâ yoktu.

Ben ayrıca referansları SHA-256 parmak izleriyle birlikte saklamak istedim. Bazı dosyalar Wayback Machine üzerinden doğrulanabildi, hepsi değil. Amaç bulduklarımızı belgelemekti, arşivlemenin eksiksiz olduğunu iddia etmek değil.

## Asıl motoru geri bulmak

Modeller tek başına yetmiyordu. Hangi sırayla çağrılmaları gerektiğini, sesi nasıl hazırlayacağımızı, bloklar arası durumları nasıl yöneteceğimizi ve Discord'un bir filtreyi nasıl seçtiğini bilmemiz gerekiyordu.

`discord-datamining` kayıtlarındaki eski manifestoları geriye doğru tarayınca, Discord'un bir Windows istemcisi için dağıttığı `discord_voice_filters` modülüne ulaştık. İçinde: yerel bir `.node` dosyası, ONNX Runtime, DirectML ve istemciyle bağ kuran JavaScript vardı.

İşte Ghidra da burada devreye girdi. Modülün fonksiyonlarını, sabitlerini ve işleme yollarını anlamak için ayrıştırmaya ve derleyiciden çıkmaya başladık. Tabii ki bu orijinal kaynak kodu değil: bir dekompilatörün ürettiği sözde-C kodu, ikili dosyanın bir yorumu olmayı aşıyor değil. Ama çok somut başlangıç noktaları veriyor.

Özellikle ses vektörlerini, DSP efekt kurucularını, geliştirme filtrelerine yapılan referansları ve vocoder'ın yinelenen durumlarını geri çıkardık. İkili dosyada saklı bazı isimler bilinen katalogda bile yoktu. Bu, halka açık olarak dağıtıldıkları anlamına gelmez; sadece bu modül sürümünde var olduklarını gösterir.

## Sonunda bir şeyler duyduğumuz an

ONNX Runtime ile ilk test motorunu kurduk, sonra referans kayıtlardan WAV dosyaları ürettik. **Skye**, duyulabilir ilk sonuçlardan biriydi.

Ama üretilmiş bir WAV dosyası, başarılı bir yeniden inşa demek değildi. Süresi doğru ve sesi tanınabilir olabilirken orijinal filtreden çok farklı olabiliyordu. Bu yüzden kayıtları, spektrumları, dalga formlarını karşılaştırmaya ve en önemlisi sonuçları dinlemeye başladık.

Oldukça absürt anlar da yaşadık. **Villain**'in bir sürümü ses üretiyordu ama çıktı aradığımıza benzemiyordu. **Ghost**, basit bir reverb olmaktan çok daha karmaşıktı. **Space Bunny** bazı ölçümlerde yakın görünüyordu ama bu, algısal eşdeğerliği kanıtlamaya yetmiyordu. Ve bazı karşılaştırmalar, kayıtlar zaman içinde hizalı bile olmadığı için yanıltıcıydı.

Bu bana bir şeyi bir daha hatırlattı: ses işlemede **benchmark, dinlemeyi yerine koymaz**. Bir korelasyon ya da ortalama spektrum umut verici olabilir ama sonuç kulağa yanlış geliyorsa, yanlış geliyordur.

## Sekiz DSP efekti, yedi sinir ağı sesi

İşi sonunda **15 filtre** çevresinde yapılandırdık: sekiz DSP efekti ve yedi sinir ağı sesi. DSP tarafında amaç, işlemeyi C++ ile yeniden kurmak ve tekrarlanabilir testler yazmaktı. Seslerde ise ayrıca modellerin maliyetini, yüklemeyi, gecikmeyi ve ses sürekliliğini yönetmek gerekiyordu.

Belirlenbilirlik (determinizm) üzerine çok konuştuk. Yeniden inşa edilmiş bir fonksiyonu bir referansla karşılaştırmak için birebir aynı çıktıları almak çok işe yarayabilir. Ama bazı davranışları nihai motorda yapay olarak sabitlemek ses kalitesini de düşürebiliyordu. Bu yüzden testlerin gereksinimlerini gerçek dinleme gereksinimlerinden ayırdık.

Performans için de aynı şey geçerli. **1'in altındaki bir RTF**, bir saniyelik sesi bir saniyeden az hesapla işlediğimiz anlamına gelir ama canlı deneyimin iyi olacağını garanti etmez. Takılmalar, başlangıç, tamponlar ve bloklar arası geçişler en az o kadar önemli. Thread'lerle, modellerin ön yüklenmesiyle ve birkaç backend ile denemeler yaptık.

## Peki bunu gerçek bir Discord eklentisi yapsak?

Bir noktada, demo WAV dosyaları artık yetmiyordu. Discord içinden bir filtre seçmek, önizlemesini duymak ve gerçekten mikrofonda kullanmak istiyordum.

Bu yüzden **Vencord** entegrasyonuna geçtik. PCM yakalama, ses yoluna enjeksiyon, WebRTC etkileşimleri, mikrofon menü arayüzü ve örnekleri işlemekle görevli bir yerel sunucu üzerinde çalışmayı gerektirdi.

İlk büyük eşik, DSP efektlerini çalıştırmaktı. Sinir ağı sesleri içinse sonunda Discord'un orijinal sinir ağı hattına bağımlı olmak yerine ayrı bir **MeanVC2** backend'ini seçtik. Bu önemli bir ayrım: proje filtrelerin deneyimini geri getiriyor ama bugünkü sinir ağı motoru, tarihsel motorun birebir kopyası değil.

Kurulumu da otomatikleştirdik: platforma uygun runtime'ı indirmek, SHA-256 doğrulaması yapmak, gerekli kaynakları kurmak ve zaten var olan dosyaları yeniden kullanmak. Amaç, insanlardan ilk denemeden önce tüm modelleri ve ikili dosyaları elle uğraşarak hazırlamalarını istemekten kaçınmaktı.

## Son dakika hatası, tabii ki

Yayınlamaya az kala sinir ağı sesleri Windows'ta çalışıyordu ama bazı DSP efektleri yerel sunucunun **3 koduyla** kapanmasına yol açıyordu. Sorun Space Bunny'nin kendisinde değildi.

Sunucu, sadece bir DSP efekti istediğimizde bile **Skye'ı başlangıçta yüklüyordu**. Ama Discord'un eski sinir ağı modelleri artık kurucu tarafından indirilmiyordu, çünkü sesler artık MeanVC2 kullanıyordu. Sonuç: sunucu tek bir efekti bile işleyemeden duruyordu.

Düzeltme sonunda oldukça basitti: tarihsel sinir ağı motorunu bu sunucuda artık başlatmamak ve istenen DSP'yi kullanıldığı anda yüklemek. Bulunduğunda açık görünen ama önce başarısız olan filtreye bakarken çok zaman kaybedebileceğiniz türden bir hata bu.

## 5 Aralık Cumartesi: orijinal modüle konuşlatmak

Cumartesi, zamanın büyük kısmını gayet temel bir soruya cevap aramakla geçirdik: **Discord'u yanımıza almadan gerçek Discord modülünden nasıl ses çıktısı alırız?** Kâğıt üstünde `.node` dosyasını yükleyip açığa çıkarılan fonksiyonları çağırmak yeterliydi. Pratikte modül, tam bir Electron ortamı ve belirli yerel bağımlılıklar bekliyordu.

Wine altında birkaç yol denedik, N-API çağrılarını inceledik, kataloğun nasıl başlatıldığını aradık ve bazı çalıştırmaların neden **-3** koduyla durduğunu anladık. Kullanılabilir bir ortama ulaşmak için imza değişiklikleri ve bir CPU modundan geçmek gerekti. Amaç, bu değiştirilmiş ikili dosyayı dağıtmak değildi; ilerideki motorumuzla karşılaştıracağımız bir **oracle**, yani bir referans kurmaktı.

Skye seçildikten sonra gelen ilk sustuk olmayan PCM sinyali gerçek bir kilometre taşıydı. Ama çıktı henüz güvenilir değildi. Bazı testler, 10 ms'lik bir ses penceresi için 10 ms'yi aşan hesap süresi harcıyordu. Yani gecikme birikiyordu. Ve işlem asenkron yürütüldüğünde, sadece JavaScript tarafındaki çağrı süresini ölçmek pek bir şey anlatmıyordu.

Sonunda orijinal sekiz DSP efektinin tamamını tek bir referans dosyası olan **Record 17** üzerinde kaydettik; modülü 48 kHz'de 480 örneklik bloklarla besleyerek. Bu, blok başına 10 ms ses demek. Yakalamayı güvenilir kılmak için harnes bloklar arasında bilinçli olarak 25 ms boşluk bıraktı. Çıktılar dinlenebiliyordu ama bu, onları gerçek zamanlı çalıştırabileceğimizi kanıtlamaya hiç mi hiç yetmiyordu.

Bu nüans proje boyunca hep karşımıza çıktı: doğru bir ses dosyası, Discord aramasına hazır bir motorumuz olduğu anlamına gelmiyor.

## İlk yeniden inşalar: çok WAV, bayağı yanlış iz

Başta, kulağa tanıdık gelen tek bir efekti yeniden kurmaya çalışıyorduk. DR01D diye de anılan **Robot**, inandırıcı bir sonuç alınana kadar birkaç sürümden geçti. Beşinci sürüm dinlemede kabul edildi. Yine de sözde-rastgele üretecin ve bazı rezonatörlerin henüz yerel modüldekiler olmadığını biliyorduk.

**Deep Fried** onu izledi. Burada durum neredeyse tam tersiydi: sonuç çabuk çalışıyor gibiydi ama çıkış seviyesi çok yüksekti. Referans WAV üzerinde yaklaşık 0,627 RMS ve 0,99'a yakın bir tepe ölçüyorduk. Saturasyondan önce rahat bir pay tutmak istiyorsak ideal değil. Onu çalışan bir prototip olarak tuttuk ve bir kalite geçişi gerekeceğini not ettik.

**Cave**, C++ ile bağımsız bir reverb olarak başladı; Schroeder tarzı bir yapı, gecikme hatları ve allpass dağıtıcılarla. Bir mağaradaki sesin beklenen izlenimini veriyordu ama Discord motorunun kesin katsayıları ve topolojisi kanıtlanmamıştı. Bu iki iddiayı gerçekten ayırmak gerekiyor: "Cave'e benziyor" ile "Cave'i taşıdık".

**Megaphone** daha direkt oldu. Limiter'lı bir sürümü karşılaştırabildik ve dinlemede doğrulama aldık. Bu aşamada prototiplerimizde dört DSP çalışır sayılıyordu: Robot, Deep Fried, Cave ve Megaphone.

Sonra Ghost geldi.

## Ghost, ya da iyi bir kötü fikirle nasıl vakit kaybedilir

Başta Ghost'a modüle gecikmeler, biraz difüzyon ve reverb ile yaklaşabileceğimizi düşünüyordum. İlk sürüm: sonuç referansla alakasızdı. Sonra FFT, magnitude belleği ve rastgele fazlarla daha spektral bir ikinci sürüm denedik. Yine olmamıştı.

Bu yüzden Ghidra'ya geri döndük. Gerçek işleme yolu, spektral bellek bankaları, iç durumlar ve başta hayal ettiğimiz reverb'den belirgin biçimde daha karmaşık bir mantık kullanıyordu. Aynı anda, "yerel" dediğimiz yakalamanın gerçekten doğru filtreyi doğru oturuma uygulayı uygulamadığını sorgulamaya başladık. Harnes'in ilk denetimi hayır gösteriyordu. Sonra Ghost'a karşı yalnız yürütülen bir baseline testi, seçimin çıktıyı gerçekten değiştirdiğini ortaya koydu. Düzeltmemiz gereken şey yorumumuzdu, deneyi silmek değildi.

Bu, o günlerin hayli temsilî bir örneği. İlerliyorduk, bir hipotez kuruyorduk, bir test onu doğruluyor gibi görüyordu, sonra daha iyi kontrol edilmiş bir test sonucu yeniden gözden geçirmemizi gerektiriyordu. En sonunda Ghost'u erteleyip diğer filtreleri bitirmemizi, sonra ona dönmeyi istedim.

## Space Bunny ve Tunetron: iki spektrum, iki hikâye

**Space Bunny** ve **Tunetron** başka bir sorun çıkardı: resmi önizlemeler bizim testlerimizle aynı sesi ve aynı cümleyi kullanmadığına göre, çıktımızın orijinale gerçekten yakın olduğunu nasıl anlarız? Ortalama spektrumlarını doğrudan karşılaştırmak cazip olurdu ama bu kırılgan bir sonuç verirdi.

Bu yüzden **aynı Record 17** üzerinde, bir baseline ve ayrı oturumlarla yerel çıktılar kaydettik. Fark çarpıcıydı. Tunetron için 500 ile 1.000 Hz bandında C++ çıktısı enerjinin yaklaşık %9,89'unu içerirken yerel yakalama %40,05 içeriyordu. Space Bunny için RMS zarf korelasyonu bu karşılaştırmada 0,9647'ye ulaştı ki bu çok daha umut vericiydi. Ama o iyi değer bile seslerin birebir aynı geldiğini söylemeye yetmiyordu.

Perde varyasyonları ve reverb işlemleri gibi iç davranışları da geri çözmeye çalıştık. İlk uygulamalarda Discord'a kesin atfedemeyeceğimiz varsayımlar vardı. Bunlar deneme olarak saklandı, yapay olarak son sürüme çevrilmedi.

## Yöntem değişikliği: "benziyor"dan biteksayana

En büyük değişikliklerden biri, uçtan uca iki büyük ses motorunu karşılaştırmak yerine izole edilmiş yerel fonksiyonlar üzerinde çalışmaktı. Belirlenebilir harnesler kurduk, tohumları ve saati sabitledik, iç durumları yakaladık ve `float32` dizilerini **bit bit** karşılaştırdık.

Ses filtreleri için aşırı görünebilir ama tam yerini bulmak için çok pratikti. Bir FFT, 12.288 değerden 12.288'ini birebir üretiyorsa, sorunu o FFT'de aramaya gerek olmadığını biliriz. Diverjans bir çarpma ya da zarf düzeltmesinden sonra başlıyorsa, nereye bakacağımızı da biliriz.

Dergi (journal) böylece kontrollü derlemler üzerinde birkaç sertifikasyon kaydeder: Tunetron, Deep Fried, Cave, sonra Ghost ve Villain'den parçalar. Ghost için önce bir modülasyon aşamasında **113.664 değerden 110.927'sinin birebir** olduğunu aldık. Kalan farklar **IEEE 754 işaretli sıfırlardı**. İşlem sırasını birebir koruyunca 113.664'ün 113.664'üne geçtik.

Teknik olarak büyüleyici ama bir soruyu da doğuruyor: sesi değiştirmeyen bir sıfırla çarpımı korumak zorunda mıyız? Referans motor için evet, çünkü testler için işe yarıyor. Optimize edilmiş bir sürüm için şart değil; davranış ve kalitenin gerilemediğini doğruladığımız sürece. Bu yüzden **biteksayt referans** ile **optimize edilmiş motor**u ayırdık.

Birebir doğrulamalar her zaman belirli koşullara bağlıydı: 48 kHz, 480 örneklik bloklar, sabit tohum ve saat, bazen yakalanmış başlatma tabloları. Bu, tüm örnekleme hızlarının ve tüm yapılandırmaların Discord ile birebir olduğu kanıtı değildir.

## Villain: çıktının ardında gizli bir perde dedektörü

Villain, önceki yöntemin neyi mümkün kıldığının iyi bir örneği. İlk sürümler referansı tamamen ıskalıyordu. Ekolayzer denemelerini sürdürmek yerine perde dedektörünü, IIR filtrelerini, tepe aramasını, kontrolörü ve pitch shifter'ı izole ettik.

İşlem sırasının, kayan nokta hesabının inceliklerine kadar önemli olduğunu keşfettik. Matematiksel olarak eşdeğer bir ifade, derleyici ya da dekompilatör çarpımları başka biçimde grupladığı için farklı bitler üretebiliyordu. Bu noktaları düzelttikten sonra FFT, magnitude, zarf ve kontrolör aşamalarının karşılaştırmaları eşleşmeye başladı.

Dergi sonunda **30.720 örnekten 30.720'sinin birebir**, sonra bağımsız kontrolörlü uzun bir derlem için **245.760'ın 245.760'ı** olduğunu raporluyor. Bu testlerde sağlam bir kanıt; ama tüm olası girdileri sertifikalandırdığımızı iddia etmek için değil.

## Sinir ağı sesleri: dört model, bayağı çok durum ve gerçek bir gecikme sorunu

Sinir ağı sesleri için orijinal hat bambaşka bir yapdaydı. Modellerin hepsi aynı pencerelerde ya da aynı frekanslarda çalışmıyor. Öznitelik çıkarmak, perdeyi ve enerjiyi tahmin etmek, vocoder girişlerini kurmak ve durumlarını çağrılar boyunca canlı tutmak gerekiyordu.

Dergi özellikle vocoder için **54 yinelenen durum** ve senkronize edilmesi gereken öznitelik pencerelerini not eder. Bloklar arası bir kayma hatası, geçişleri bozan ya da tınıyı değiştiren ama yine de dinlenebilir bir ses dosyası üretebiliyordu.

Yedi sesin tamamı embedding'leriyle birlikte incelendi. İlk çıktıların araştırma değeri vardı ama genel bir sadakat doğrulaması yoktu. Kullanıma yönelik sürümler için sonra **MeanVC2** tabanlı başka bir backend ile deneyler yaptık. Yayınlanan eklentinin sinir ağı sesleri için sonunda seçilen de bu oldu.

Performans tarafında farklı yapılandırmalar denedik: önceden yüklenmiş ONNX, thread sayısı, WebAssembly, WebGPU ve yerel sunucu. Bazı denemeler gerçek zamanın altında, bazıları üzerinde bir verime sahipti. Deneylerimizde WebGPU bir Windows yapılandırmasında 0,6 RTF civarına inebilirken WASM bazen 2 RTF'yi aşıyordu. Bu sayılar makinelere, modellere ve ölçüm protokolüne bağlı; evrensel benchmark'lar değildir.

![Ses araştırmaları sırasında yapılan deneysel spektrogram karşılaştırması](assets/flamingo/spectrogram-experiment.png)

*Araştırma deneylerinden gelen spektral karşılaştırma. Analiz yöntemini gösterir, tüm filtrelerin sadakatinin kanıtını değil.*

En can sıkıcı olanı, iyi bir ortalama RTF'nin kaydın başındaki kesilmeleri engelleyememesiydi. Örnek kaybetmeyen ama ilk saniyeleri takılarak ilerleyen dosyalarımız oldu; ayrıca önceki önizlemeden daha tekdüze gelen hızlı sürümlerimiz. Bu bizi sadece modelleri hızlandırmaya çalışmak yerine tamponlara, crossfade'lere, kalıcı durumlara ve ön yüklemeye bakmaya itti.

## 6 ve 7 Aralık Pazartesi: laboratuvarı Vencord eklentisine çevirmek

Buradan itibaren gerçekten arayüzü ve entegrasyonu inşa etmeye başladık. Git deposu oldukça yoğun bir değişim dizisi anlatıyor: mikrofonun bağlam menüsü, filtre ızgarası, ses kartları, portreler, degradeler, ikonlar, ön dinleme, seçim göstergeleri ve Discord ayarlarının güncellenmesi.

Tarihsel arayüzün ruhunu yakalamak istedim, sadece on beş düğme sıralamak değil. Bu yüzden ızgarayı, seslere atanmış renkleri, kartlardan hafifçe taşan portrelerin yerleşimini ve seçim durumlarını yeniden çalıştık. Detaylar önemliydi: yıldız, yalnızca bir filtre seçiliyken mikrofonda görünmeliydi; sağdaki menü anında yenilenmeliydi; hesap ayarlarının mikrofonun bağlam menüsünde yapacak hiçbir işi yoktu.

Asıl mesele yine sesti. Vencord arayüzü değiştirebilir ama **dönüştürülmüş PCM'i bir Discord aramasına enjekte etmek** çok daha zor. Ses bağlantılarını, ham kayıt callback'lerini, WebRTC giriş noktalarını ve medya filtreleme mekanizmalarını inceledik. Bazı denemeler örnekleri almayı başardı ama doğru yola geri enjekte edemedi. Başkaları kamerayı ya da ekran paylaşımını bozuyordu.

Bu yüzden ses motorları arasında birkaç tur gidiş-dönüş yaptık; tek bir basit kısıtla: bir ses filtresi, Discord aramasının geri kalanını bozmamalı. Eklentinin son sürümü, test edilen yapılandırmada varsayılan olarak WebRTC kullanıyor.

## 7 Aralık Pazartesi: motoru elle her şeyi yapmadan kurulabilir kılmak

Başlangıçta motoru çalıştırmak, doğru yolları, modelleri, DSP tablolarını ve bağımlılıkları bilmeyi gerektiriyordu. Stella üzerinde deney yapmak için kabul edilebilirdi; depoyu Windows'ta klonlayan biri için hiç de değil.

Bu yüzden GitHub Actions'a çoklu platform derlemeleri, sürümlenmiş arşivler ve bir `SHA256SUMS` dosyası ekledik. Eklenti, runtime'ını sisteme göre indiriyor ve dosyaları doğruluyor. DSP'lerin gerektirdiği tabloları da çekiyor. Sonra MeanVC2 kaynaklarını ve bağımlılıklarını kurma işini de entegre ettik.

Bu, Flamingo'yu tek tıkla kurulabilir yapmıyor hâlâ: Vencord'u *userplugin* ile derlemek gerekiyor. Ama en azından eklenti yerleştikten sonra her ONNX modelini elle doğru klasöre taşımak gerekmiyor.

## 8 Aralık Salı: son kilometreler hep en uzunkur

Salı günü ağırlıkla, ayrı ayrı çalışan şeyleri sağlamlaştırdık. Menü güzel olabilir ve motor güzel WAV'lar üretebilirdi; ikisinin gerçek bir aramada birlikte çalışması ayrı bir meseleydi.

Monitoring sürekliliği, mikrofon seçimi, ses bloklarının işlenmesi, filtre durumlarının korunması ve hata yönetimi üzerinde çalıştık. MeanVC2 backend'i eklenti başlangıcına ve ses aramalarına bağlandı. Ayrıca ayrı bir masaüstü uygulaması da denedik ama o, eksiksiz bir sanal mikrofon olmadan önizleme aşamasında kaldı.

Bir başka sorun kaynağı, yerel runtime ile sinir ağı motoru arasındaki farktı. DSP filtreleri çalışırken sesler, bir Python ortamı ya da eksik bir model yüzünden başarısız olabiliyordu; tersi de geçerliydi. Sonunda bir filtre değişikliğinin gereksiz sıfırlamalara yol açmaması için süreçleri ayırdık.

Hata mesajlarını gerçek bir özellik olarak ele almaya da burada başladık. "Neural backend not connected yet" mesajı, sorunun bir indirme mi, bir ONNX oturumu mu yoksa sürecin kendisi mi kaynaklı olduğunu anlamak için yetmiyordu. Kullanılabilir tanılama lazımdı, hiçbir işe yaramayan bir düğme değil.

## 9 Aralık Çarşamba: sürüm ve son çöküş

Çarşamba sabahı, nihayet Windows'ta çalışan bir entegrasyonumuz vardı. Sinir ağı sesleri geçiyordu, arayüz tepki veriyordu, kaynaklar otomatik kuruluyordu. Ama DSP'leri kontrol etme sırası geldiğinde Space Bunny, yerel sunucunun 3 koduyla kapanmasına yol açıyordu.

Başlangıç akışını inceleyince gizli bağımlılığı bulduk: DSP sunucusu hâlâ Discord'un eski modelleriyle Skye'ı başlatıyordu, oysa eklenti artık sesler için MeanVC2 kullanıyordu. Bu gereksiz başlatmayı kaldırdık, DSP efektlerini koruduk ve ikili dosyaları yeniden ürettik.

**v1.0.1** sürümü sonra, Windows, Linux ve macOS arşivleriyle, MeanVC2 kaynaklarıyla ve kontrol toplamlarıyla yayınlandı. Eklenti Windows'ta yeniden test edildi, sonra halka duyuruldu.

Sonuç olarak, o beş gün tek hamlede on beş filtre ve bir arayüz yazmaktan ibaret değildi. Arşiv kurtarma, reverse engineering, ölçüm, dinleme, çöpe giden prototipler, alt seviye düzeltmeler, Wine altında testler, Discord entegrasyonu ve paketleme arasında gidip geldik. Ve hâlâ açık uçlar var. Bu projeyi anlatmaya değer kılan da tam olarak bu.


## Flamingo v1.0.1

**9 Aralık 2026**'da, yerel motor ve belgelenmiş Vencord eklentisiyle [Flamingo v1.0.1](https://github.com/fox3000foxy/Flamingo/releases/tag/v1.0.1)'i yayınladık. Depo açık: [fox3000foxy/Flamingo](https://github.com/fox3000foxy/Flamingo).

Bu, Discord'un resmi bir eklentisi değil; her filtrenin 2025'tekiyle bit bit özdeş olduğu garantisi de değil. Vencord eklentisi şu anda Vencord ile derlenecek bir *userplugin* olarak kuruluyor, tek tıkla kurulabilen bağımsız bir eklenti olarak değil. Ve sinir ağı modelleri MeanVC2 backend'imizi kullanıyor.

Ama sonuç orada: kaybolan filtrelerin anılarından ve eski bir katalogdan, ses efektleri, sesler, bir arayüz ve çoklu platform sürümleri olan bir C++ projesine geçtik.

Beni en çok etkileyen şey, birkaç günde yazılan kod miktarı bile değildi. Kanıtlara kaç kez dönmek zorunda kaldığımızdı: bir hash, bir manifesto, bir yerel çağrı, bir WAV, bir ölçüm, bir Windows testi. Bunlar olmasaydı "ses üretiyor" ile "orijinal işleyişi geri bulduk" ifadelerini kolayca birbirine karıştırabilirdik.

Ve hâlâ yapılacak çok iş var: akustik sadakati iyileştirmek, gecikmeyi azaltmak, testleri sağlamlaştırmak ve tarihsel motorun detaylarını anlamayı sürdürmek. Ama kullanılabilir bir ilk sürüm için şimdiden epey bir adım.

---

*Teknik kaynaklar: [Flamingo deposu](https://github.com/fox3000foxy/Flamingo), [v1.0.1 sürümü](https://github.com/fox3000foxy/Flamingo/releases/tag/v1.0.1), [modülün tarihsel manifestosu](https://github.com/xhyrom/discord-datamining/blob/a93b84477393985cdee4e32d15998b2b278cd238/data/client/channels/stable/host/modules/discord_voice_filters/info.json). Tarihsel modeller ve kaynaklar, hak sahiplerinin haklarına tabidir.*
