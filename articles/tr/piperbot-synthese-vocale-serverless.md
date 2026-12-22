---
title: "PiperBot: Sunucusuz metin-konuşma senteziyle Discord botuna ses vermek"
description: "Bir makinede kalıcı ONNX önbelleğinden WebAssembly ile Piper API'sine, oradan da Cloudflare Workers üzerinde Discord endpoint'ine uzanan yol."
date: 2026-12-09
tags:
  - discord
  - tts
  - serverless
  - wasm
  - cloudflare
  - vercel
authors:
  - fox3000foxy
author_pubkey: "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEoFS9I15CAZojXYc6NMqggEYGct9o9b3JnWdXWOtlzgs2lclmqw8adtWgXUeeBMRHvm5LoajQ+OcImaAyA8jwYA=="
author_sig: "0JngzoZRy4dZGeDD8TKblxbMdkJFp2jiW/0bN4pBsZkdQCz6Slrr9vaQAdQKlTUxSGhnZbDY3ohxa0ZpHIMLqg=="
---

Metni bir ses dosyasına dönüştüren bir Discord botu kulağa oldukça sıradan gelebilir. Oysa `/infer run` gibi bir komutun ardında birçok gizli sorun var: sesleri bulmak, modelleri indirmek, metni fonemlere dönüştürmek, ONNX'i çalıştırmak, WAV oluşturmak ve sürekli meşgul bir makineye ihtiyaç duymadan dosyayı Discord'a göndermek.

[PiperBot](https://github.com/fox3000foxy/piperbot) ile keşfettiğim yol buydu. Proje, bellekte tutulan bir ONNX oturumuyla yerel Piper motorunu kullanan bir TypeScript botu olarak başladı. Ardından bir HTTP API eklendi; sonrasında motorun ve Discord botunun farklı ortamlara dağıtıldığı sunucusuz bir varyant geliştirildi.

Zaman çizelgesi oldukça açıklayıcı. 15 Ekim'de, her sentez işleminde tüm motoru yeniden başlatmaktan kaçınmanın yollarını arıyordum. Ertesi gün HTTP API ortaya çıktı. 14 Kasım'da ise tamamen farklı bir yolu denedim: WebAssembly'de eSpeak fonemleştirmesi, Vercel'de ONNX WASM çıkarımı ve Cloudflare Worker'da doğrulanan Discord etkileşimleri.

![PiperBot yolları: kuyruklu yerel Piper çıkarımı veya Worker ve WASM API üzerinden Discord etkileşimleri.](assets/editorial/piperbot-architecture.svg)

*Yolların çalışma zamanı, dağıtım ve önbellek ödünleşimleri farklıdır.*

## İlk adım: Her cümle için Piper'ı yeniden başlatmamak

Botun ilk sürümü, `discord.js` kullanan kalıcı bir TypeScript süreciydi. `/infer run`, `/models`, `/dataset list` ve `/help` gibi komutlar sunuyordu. Kullanıcı bir model seçip metin giriyor ve sentez için `length_scale`, `noise_scale`, `noise_w`, çok sesli modellerde konuşmacı seçimi, cümleler arasındaki sessizlik veya ses düzeyi gibi çeşitli parametreleri ayarlayabiliyordu.

Temel mesele motorun yaşam süresiydi. Piper'ı çağırmanın basit bir yolu, her metin için yeni bir süreç başlatmak. Bu çalışır, ancak başlangıç, modelin yüklenmesi ve çalışma zamanının başlatılması gibi maliyetli işlemleri tekrarlar. Yerel `pipertts` entegrasyonu ise açık bir ONNX oturumunu koruyor. Proje günlüğünde, sıcak durumda yaklaşık 260 ms süren çıkarımın, karşılaştırma için kullanılan CLI başlatma stratejisinde yaklaşık 2,5 saniye sürdüğü kaydedilmişti. Bu sonuç yalnızca o bağlam ve yapılandırma için geçerlidir; Piper için genel bir kıyaslama değildir.

Modeller, ses kataloğundan bulunuyor ve gerektiğinde Hugging Face üzerinden indiriliyor. Dosyalar RAM'de, mümkünse `/dev/shm` içinde tutuluyor. Bir önbellek, kullanılan sesi beş dakika boyunca etkin olmadığı sürece saklıyor; ardından tahliye işlemi ilgili dosyaları kaldırıyor. Böylece her modelin bellekte sınırsız süre tutulması önlenirken tekrarlanan istekler hızlanıyor.

```text
Commande Discord
      |
      v
Queue FIFO --> voix résolue --> modèle en cache RAM
                                |
                                v
                         session ONNX
                                |
                                v
                              WAV
```

Aynı anda yalnızca bir sentez işlemi yapan FIFO kuyruğunu seçtim. Bu, paralelleştirme tekniği değil, bilinçli bir sınırlama. Yükün daha öngörülebilir olmasını sağlıyor ve aynı süreçte birden fazla ağır çıkarımın birbiriyle yarışmasını önlüyor. Bunun karşılığında istekler sıralarını bekliyor. Bot, kuyrukta 60 saniyelik bir bekleme süresi öngörüyor: bir istek çalışmaya başlamadan bu süreyi aşarsa sonsuza dek bekletilmek yerine iptal ediliyor.

## Discord'u motordan ayıran küçük bir API

16 Ekim'de depoya yerel bir HTTP API eklendi. Bu API, `/health`, `/models`, `/speakers` ve `/synthesize` gibi endpoint'ler sunuyor. Böylece iki sorumluluk birbirinden ayrılıyor: Discord arayüzü etkileşimleri yönetip sonuçları gösteriyor, çıkarım hizmeti ise ses üretiyor.

Bu ayrıştırma, sunucusuz mimariden söz etmeden önce de yararlı. API, bottan bağımsız olarak test edilebiliyor ve Discord dışındaki istemcilere de yanıt verebiliyor. Sentez isteğinde handler modeli buluyor, metni doğruluyor ve seçenekleri yüklenmiş sese iletiyor. Yanıt doğrudan bir WAV dosyası oluyor; bir başlıkta da çıkarım süresi bildiriliyor.

Kuyruk sıralı çalışmaya devam ediyor. Gizlemek istemediğim bir uygulama ayrıntısı bu: hizmetin işleyebileceğinden fazla iş gelirse gecikme artar. Kuyruğun yalnızca istekleri biriktirmesi yetmez; bir doygunluk stratejisi ve işletim bütçesi de olmalı.

Bu aşamada bot ve API, başlatılıp çalışır durumda tutulması gereken bir süreçte yaşıyordu. Kişisel bir proje için bu makul olabilir. Yine de işlemenin istek üzerine tetiklenen işlevlere taşınıp taşınamayacağını da sınamak istedim.

## Vercel seçeneği: Piper'ı başlatmak yerine bileşenleri derlemek

[piper-vercel](https://github.com/fox3000foxy/piper-vercel) deposu farklı bir mimariyi araştırıyor. Vercel işlevi yerel modülü yüklemek yerine, WebAssembly ile derlenmiş bir eSpeak fonemleştiricisi kullanıyor; ardından Piper modelini çalıştırmak için WASM arka ucuyla `onnxruntime-web` devreye giriyor.

Akış şöyle:

```text
Texte
  -> eSpeak / piper-phonemize en WASM
  -> phonèmes IPA
  -> identifiants du modèle
  -> ONNX Runtime Web en WASM
  -> échantillons PCM
  -> WAV
```

« WASM kullanılabilir » ile « paket, sunucusuz bir işlevde olduğu gibi çalışır » arasındaki farkı kapatmak için uğraşmak gerekti. Fonemleştirme paketi, hedeflenen çalışma zamanına uygun olmayan yerel bir `.node` köprüsü de içeriyor. Bu nedenle kod, bu köprüyü yüklemeden WASM arayüzünü kullanıyor, eSpeak verilerini açıkça başlatıyor ve bu ortamda yazılabilir olan `/tmp` dizinine veri ağacını kopyalıyor.

Geçmiş, adım adım ilerlemeyi gösteriyor: önce Piper'ın WASM üzerinde çıkarımı, ardından yalnızca WASM fonemleştiricisine geçiş, tam eSpeak verilerinin eklenmesi ve son olarak birden fazla ses ile modelin desteklenmesi. WASM dosyaları ve fonemleştirme verileri işlev paketine dâhil ediliyor. Modeller ise katalogdan bulunuyor ve gerektiğinde Hugging Face'ten indiriliyor.

Kod, bellekteki ONNX oturumlarını en fazla iki sesi tutan bir LRU önbelleğiyle yönetiyor. Bellek sınırsız değil; soğuk bir işlevin sentezden önce modeli indirmesi ve başlatması gerekebilir. Yaşam süresi değişken bir ortamda bellek önbelleği, fırsatçı bir iyileştirmedir: sıcak istekleri hızlandırır ama her çağrıda varlığını sürdüreceği varsayılmamalıdır.

PCM'den WAV'a dönüşüm de API içinde yapılıyor. RIFF başlığı, 16 bit mono biçim ve model yapılandırmasından alınan örnekleme hızı kullanılıyor. Bu uygulamada ses yanıtı aşamalı olarak oluşturulmuyor: çıkarım önce sonucu üretiyor, ardından handler dosyanın tamamını döndürüyor.

## Discord etkileşimlerini almak için bir Worker

Üçüncü parça, Hono kullanan bir Cloudflare Worker olan [piper-interactions-worker](https://github.com/fox3000foxy/piper-interactions-worker). Kalıcı bir Gateway bağlantısı yerine entegrasyon, Discord'un Interactions Endpoint URL'sini kullanıyor. Discord, HTTP olaylarını Worker'a gönderiyor.

Burada temel adım Ed25519 doğrulaması. Worker ham gövdeyi ve imza başlıklarını okuyor, ardından etkileşimi ayrıştırıp işlemeden önce imzayı Discord'un açık anahtarıyla doğruluyor. Bu adım, beklenen imzalı mekanizma üzerinden gelmeyen isteklerin reddedilmesini sağlıyor. Uygulama belirteci veya çıkarım API'sine erişim gibi diğer yapılandırma sırlarını koruma gereğini ortadan kaldırmıyor.

Bir komut geldiğinde Worker önce gecikmeli bir alındı yanıtı veriyor, sonra işin devamını `waitUntil` ile başlatıyor. API'den model tanımını alıyor, metni ve parametreleri sentez endpoint'ine gönderiyor, WAV baytlarını alıyor ve webhook'u üzerinden Discord yanıtını değiştiriyor. Bu mimaride modeli Worker çalıştırmıyor; Vercel'de barındırılan bir sentez API'sini koordine ediyor.

```text
Discord
  | POST signé
  v
Cloudflare Worker
  | vérification Ed25519
  | accusé de réception rapide
  +-----------------------> API Vercel
                              | WASM phonemizer
                              | ONNX Runtime Web
                              v
                         audio WAV
  <--------------------- Worker modifie le message
```

`/models` ve `/dataset` yanıtları düğmelerle sayfalara ayrılabiliyor. Sayfalama durumu kalıcı bir uygulama oturumunda saklanmak yerine, düğmenin `custom_id` alanına kodlanıyor. Yine de geçmiş bilgisi tamamen yok değil: sonuç, görünmez karakterlerle kodlanmış bir iz içeriyor. « Stats » düğmesi bunu çözerek model, konuşmacı, bazı parametreler ve toplam süre gibi bilgileri gösterebiliyor.

Bu eğlenceli bir fikir, ancak doğru anlatılması gerekiyor. Kalıcı bir veritabanı ya da gizlilik tekniği değil. Bilgi, etkileşimin içeriğinde taşınıyor ve Discord mesajıyla ilişkili kalıyor. Bu yöntem, Worker tarafında sunum durumunu tutmak için bir oturum tablosu saklama ihtiyacını ortadan kaldırıyor.

## Başka bir sunucusuz deneyimle bağlantısı

Bu mimari bana başka bir yazıda anlattığım [Konosuba RPG](/blog/konosuba-rpg) projesini hatırlatıyor. Her iki durumda da Discord, imzalı HTTP etkileşimlerini bir endpoint'e gönderebiliyor ve uygulama sürekli Gateway bağlantısı tutan bir sürece bağlı kalmıyor. İki proje de her tıklama için kalıcı uygulama durumu olmadan etkileşim kurmanın yollarını gösteriyor.

İhtiyaçların farklılaştığı noktada benzerlik sona eriyor. Konosuba RPG savaş durumunu yeniden hesaplayıp bir görsel oluşturuyor; PiperBot ise başka bir hizmetten ses çıkarımı istiyor ve bir dosya gönderiyor. Konosuba RPG'nin PiperBot'u veya bu TTS hattını kullandığını iddia etmiyorum. Bu, iki proje arasında teknik bağımlılık değil, HTTP etkileşimleri üzerine kurulu bir mimari benzetme.

## Sunucusuz mimarinin ödünleşimleri

Sunucusuz mimari altyapının biçimini değiştirir, fiziksel kısıtları değil. Soğuk bir işlevin ortamını yüklemesi, muhtemelen bir modeli alması ve WASM motorunu başlatması gerekir. Sıcak bir işlev bellek önbelleğini yeniden kullanabilir, ancak bu davranış garantili depolama değildir. Büyük bir model indirme süresini, bellek gereksinimini ve yapıtların boyutunu da artırabilir.

Eşzamanlılığı da düşünmek gerekir. İlk yerel sürüm, sentezleri FIFO kuyruğunda açıkça sıraya koyuyordu. Sunucusuz API'de ses önbelleği ve çıkarım işlevi yeniden kullanılabilecek bir ortamda yaşıyor; ancak bu durum küresel bir sıralı çalışma veya örnekler arasında paylaşılan bellek vaadine dönüştürülmemeli. Platformlar birbirinden bağımsız birden fazla örnek oluşturabilir; her planın kotaları ve sınırları da geçerlidir.

Bu düzeneği ücretsiz ve sınırsız bir altyapı olarak tanıtmak istemiyorum. Ücretsiz planlar denemeyi erişilebilir kılıyor; ancak bütçeleri, koşulları ve zamanla değişebilecek sınırları var. İndirilen modeller ağ kaynağı, çalıştırmalar işlem gücü tüketiyor; Discord'un da yanıt süreleri ve ek dosya boyutları konusunda kendi kısıtları bulunuyor.

Veri korumasını da göz önünde bulundurmak gerekiyor. Sunucusuz akışta sentezlenecek metin, motora gönderen Vercel API'sinden geçiyor. Dağıtımı, günlükleri ve sağlayıcıların koşullarını incelemeden hassas veriler göndermemek gerekir. İşlevin geçici olması, içeriğin hiçbir zaman günlüğe kaydedilmediğini tek başına garanti etmez.

## Bu projede sevdiğim şey

PiperBot, topluluk tarafından oluşturulan sesleri keşfetme ve doğrudan Discord'da deneme gibi anlaşılır bir fikir çevresinde çok farklı kararları bir araya getiriyor. Kalıcı yerel süreç, modelleri yüklü tutmanın yararını gösteriyor. HTTP API, arayüz ile motorun nasıl ayrılabileceğini ortaya koyuyor. Vercel prototipi, yerel bir köprünün WebAssembly bileşenleriyle değiştirilebildiğini, ancak bunun farklı bir entegrasyon yolu gerektirdiğini gösteriyor. Worker ise botun sürekli bağlantı tutmadan etkileşimleri işleyebileceğini kanıtlıyor.

Bunlar birbirinin yerine kullanılabilen üç sürüm değil. Yerel sürüm, kalıcı bir çalışma zamanı bağımlılığı olan TypeScript botu. Yerel API yeni bir entegrasyon noktası ekliyor. Vercel/Cloudflare sürümü ise işlemi birden fazla hizmete dağıtıyor. Her seçenek ödünleşimleri başka yere taşıyor: bellek, soğuk başlatma, model indirme, bakım ve verilerin görünürlüğü.

« Sunucusuz » sloganı satmak yerine bu ödünleşimleri göstermeyi tercih ediyorum. Sürekli çalışan bir uygulama sunucusu gerektirmeyen mimari kullanışlı olabilir; ancak işlevlerin yine de işlem gücüne, modellerin bir kaynağa ve bütün sistemin bakımını yapacak birine ihtiyacı vardır.

Projenin farklı parçalarını şu depolardan takip edebilirsiniz: [PiperBot](https://github.com/fox3000foxy/piperbot), [Vercel sentez API'si](https://github.com/fox3000foxy/piper-vercel) ve [Cloudflare Discord endpoint'i](https://github.com/fox3000foxy/piper-interactions-worker). 15 ve 16 Ekim ile 14 Kasım tarihli geçmiş, mimarinin tek seferde ortaya çıkmadığını açıkça gösteriyor. Beni asıl ilgilendiren de bu deney süreci.
