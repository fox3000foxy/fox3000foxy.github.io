---
title: "Müzik arşivimi barındırmak için GitHub'ı nasıl kullandım"
description: "RSS akışları, statik dosyalar, manifest ve parçalama: uygulama sunucusu olmadan müzik dağıtımı mimarisi üzerine."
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
author_sig: "kcJvmFCAA2WO2li6BqOeHjyDR3s0P5Ry+YkhQKsaZk9dNW+u1cs0s/9B0XQLW305+tepEmVM9JeLJ0hY1/ZoBw=="
---

Müzik dinlerken kod yazmayı çok seviyorum. Muhtemelen çok daha basit çözebileceğim sorunlara çözüm bulmayı da seviyorum.

Bu kez yalnızca ses dosyalarını sunmak için bir uygulama sunucusunu ayakta tutmak zorunda kalmadan, RSS uyumlu bir oynatıcıdan erişilebilen bir müzik arşivi denemek istedim.

Bana harika gelen şey, bir müzik oynatıcısının, kataloğun ve dosya sunucusunun tek bir ürün olması gerekmediği. Bunları birbirinden ayırabilir ve aralarında iletişim kurmaları için açık biçimlerden yararlanabiliriz.

Yayınlama hakkına sahip olduğunuz kayıtların, farklı oynatıcılardan erişilebildiğini düşünün. Bunun için özel bir müzik platformunda hesap açmanız ya da bir arşiv yönetim yazılımına abone olmanız gerekmiyor. Katalog taşınabilir, dosyalar standart bir biçimde kalıyor ve oynatıcı değiştirilebiliyor.

Neden RSS? Çünkü bir podcast oynatıcısı kataloğu almayı, üst verileri göstermeyi ve ilişkili dosyaları indirmeyi zaten biliyor. Bunları baştan icat etmem gerekmiyordu.

## Yalnızca bir XML dosyasından ibaret katalog

![Müzik RSS parçalama: manifest, statik ses parçalarına başvuran katalog akışları üretir.](assets/editorial/music-rss-sharding.svg)

*Katalog oynatmadan önce oluşturulur; akışlar ve ses dosyaları statiktir.*


Bir podcast RSS akışı, başlık ve üst veriler içeren girdilerin yanı sıra bir ses dosyasına işaret eden `enclosure` öğesi barındırır. Oynatıcı XML'i alır ve ardından belirtilen adresten dosyayı ister.

Dolayısıyla katalog ile depolama tamamen birbirinden ayrılabilir. Akışı sunan sunucunun ses dosyalarına sahip olması bile gerekmez.

Projemde bir Python betiği, `tracks.json` adlı JSON manifestinden RSS üretiyor. Manifest, arşivi temsil ediyor ve akış oluşturmak için gereken bilgileri bulmayı sağlıyor. Kullanılan ses biçimi M4A ve MIME türü `audio/mp4` olarak belirtiliyor.

## Parçalarla başlamamıştım

10 Kasım'daki ilk sürüm, bir kaynak deposu ve bir RSS akışından oluşuyordu. Daha sonra ses depolamasını katalogdan ayırmak için Cloudflare R2'yi denedim. Özellikle her güncellemede mevcut durumu körü körüne baştan oluşturmamak amacıyla bu aşamada JSON manifesti ortaya çıktı.

Sonra kendimi VLC üzerinde çalışırken buldum. XSPF çalma listesi, sanatçı adını başlığa ekleyen özel bir akış ve üst verileri sunmanın farklı yollarını denedim. Oynatıcının davranışı her zaman beklediğim gibi değildi: bazı sütunlar akıştaki bilgilere değil, ses dosyasının analizine bağlıydı.

Sonunda alternatifleri kaldırıp yalnızca RSS'i bıraktım. İlk commit'lerden birkaç saat sonra depolama mimarisi de değişmişti.

## Depolamayı neden parçalara ayırmalı?

Birkaç ses dosyası içeren statik bir site çok karmaşık değil. Ancak arşiv büyüdükçe dağıtımın boyutu, dosyaları almanın ne kadar sürdüğü ve küçücük bir değişiklik için tüm kataloğu yeniden yayımlamanın maliyeti gibi başka sorular ortaya çıkıyor.

Parçalara dayalı bir mimari denedim. Bir parça, arşivin diğerlerinden bağımsız bir bölümüdür. Mevcut kod 100 parçalık gruplar kullanıyor ve her grup için yaklaşık 250 MB tahmin ediyor. Dosya boyutları değiştiği için bu yalnızca bir tahmin.

Bir parçanın numarası, onun hangi bölüme ait olduğunu belirliyor. Yayımlanmış parçalar her yeni eklemede başka bölümlere dağıtılmıyor. Bu önemli: URL'sini önbelleğe almış bir oynatıcı, yalnızca yeni bir parça eklendi diye URL'nin değiştiğini görmemeli.

## Çok sayıda katalog yerine bir manifest

Merkezi manifest, tek doğruluk kaynağı olmayı sürdürüyor. Ana akış farklı bölümlere bağlantılar içeriyor; her bölümün kendi RSS parçası da olabiliyor.

Bir dinleme isteğine yanıt vermek için sürekli çalışan bir veritabanına gerek yok. Katalog önceden oluşturuluyor, ardından istemci statik dosyaları okuyor.

Bu ayrımı çok seviyorum: Karmaşık işler her ziyarette değil, derleme sırasında yapılıyor.

## Güncellemeleri otomatikleştirme

GitHub Actions manifestin iki sürümünü karşılaştırıp hangi bölümlerin değiştiğini belirleyebiliyor. Boyut değişikliği, yeni bir kayıt ya da silme işlemi hedefli bir yeniden oluşturmayı tetikleyebiliyor.

Workflow'lar ayrıca bir derleme için yalnızca gereken dosyaları almak amacıyla sparse checkout kullanıyor. Sonuç statik bir yapıt olarak bir araya getiriliyor ve tüm ikili dosyaları her yayımlama deposunun geçmişine yeniden kopyalamak gerekmiyor.

Bu mimari bana her şeyden önce kaynak depolama, katalog ve dağıtılan yapıtların farklı sorumluluklar olduğunu öğretti. Başlangıçta aynı şey gibi görünseler de aslında üç ayrı rol üstleniyorlar.

## Beklenenden uzun süren ayrıntılar

Bir bölümün ilk dağıtımı oldukça sıradan bir sorunu ortaya çıkardı: dosya adları. Boşluklar, Unicode karakterleri ve köşeli ayraçlar Git'te ve glob ifadelerinde aynı anlamı taşımıyor.

Geçmişte `git archive` ve `git cat-file` dâhil olmak üzere dosyaları alma konusunda birkaç deneme görüyorum. Bazıları kısmi bir klonda fazla yavaştı. Sonunda kod, özel karakterleri açıkça işleyen sparse checkout'a geri döndü.

On yayımlama deposunun geçmişine baktığımda, neredeyse aynı düzeltmeleri hemen hemen aynı anda alan üç ilk prototip görüyorum. Diğer yedi depo bu aşamadan sonra ortaya çıkıyor. İlk yayımlama deposunda on commit, sonraki iki depoda dokuzar commit ve son yedi depoda yalnızca ikişer commit var.

Bu, projenin nasıl geliştiğini oldukça iyi gösteriyor: Mimarinin birkaç bölümde denenmesi, derleme sorunlarının düzeltilmesi ve ardından aynı modelin diğer bölümlerde yeniden kullanılması. Ortak şablon, on farklı uygulamanın bakımını yapma gereğini ortadan kaldırıyor.

Sonraki günlerde eşitleme sorunlarını düzeltmeye devam ettim: henüz dağıtılmış commit ile eşleşmeyen bir manifest, yeniden numaralandırma sonrasında oluşan kopyalar ve istenen durumla gerçekten yayımlanan durumun karşılaştırılmasıyla tetiklenmesi gereken güncellemeler.

29 Kasım'da kapak görsellerini de yeniden ele aldım ve 120 piksellik küçük resimlerden 1080 piksellik görsellere geçtim. Geçiş commit'inde ses verilerinin bit düzeyinde aynı kaldığı belirtiliyor.

3 Aralık itibarıyla kaynak depoda 80 commit var. Herkese açık katalogdaki 9 commit ve on yayımlama deposundaki 42 commit ile birlikte, on iki depoda toplam 131 commit ediyor. Yani bu, ilk seferde kusursuz tasarladığım bir sistem değil; tutarlı bir mimariye dönüşen bir dizi küçük düzeltmenin sonucu.

## Kalıcı bir arşiv için nasıl ilerlerdim?

GitHub Pages'in boyut, trafik ve kullanım sınırları var. Dosyaları birden fazla siteye bölmek, kotaları aşma ya da hizmet koşullarını dolanma hakkı vermez. Büyük bir arşiv ya da sürekli çalışan bir yayın hizmeti için nesne depolama veya uygun bir kişisel barındırma çözümü tercih edilmeli.

Bir müzik dosyasına sahip olmakla onu yeniden dağıtma hakkına sahip olmak arasında da önemli bir fark var. Kaynak deponun özel olması, herkese açık bir sitede yayımlanan dosyayı özel hâle getirmez. Bu tür bir mimari yalnızca kişisel kayıtlar, uyumlu lisansla yayımlanan eserler veya dağıtım izni alınmış dosyalar için kullanılmalı.

## Tasarım tercihi olarak ücretsiz kullanım

Bu deneyde ilgimi çeken, bakımını yapmam ve finansmanını sağlamam gereken bileşenlerin sayısını azaltmak. Bir RSS akışı sürekli çalışan bir hesaplama sunucusu gerektirmiyor. Statik bir ses dosyasını çalmak için özel bir API'ye ihtiyaç yok.

İzin verilen küçük bir koleksiyon için uygun ücretsiz planlar yeterli olabilir. Daha büyük bir arşiv için aynı mimari kişisel barındırmaya ya da nesne depolamaya taşınabilir. Depolama ve bant genişliği maliyetleri değişse de temel yaklaşım aynı kalır.

Bu aynı zamanda bir bağımsızlık biçimi: Katalog belirli bir uygulamaya kilitlenmiyor. Tüm sistemi yeniden icat etmeden oynatıcıyı ya da barındırma sağlayıcısını değiştirebilirsiniz.

## Aklımda kalanlar

Bu deneyde en ilginç olan şey GitHub'ın kendisi değil. RSS gibi oldukça eski teknolojilerin, modern otomasyon araçlarıyla birleştirildiğinde hâlâ ne kadar işe yaradığını görmek.

Bir manifest, bir XML oluşturucu ve statik dosyalar, bir dağıtım sisteminin büyük bölümünü kurmak için yeterli. Her sorun için bir API oluşturmak gerekmiyor.

Başkalarının kendi projelerinde yeniden kullanabilmesi için fikirleri ve mimari tercihleri ücretsiz paylaşmayı seviyorum. İşte tam da paylaşmaktan hoşlandığım bilgi türü bu.
