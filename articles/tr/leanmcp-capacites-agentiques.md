---
title: "LeanMCP: Bir yapay zekâya, sistemin anahtarlarını vermeden ajan yetenekleri kazandırmak"
description: "Neden önce bir Python MCP sunucusuyla başlayıp sonra C++20 ile yeniden yazdım: mimari, oturumlar, sınırlandırılmış worker'lar ve güvenlik sınırları."
date: 2026-12-09
tags:
  - linux
  - mcp
  - cpp
  - open-source
  - security
authors:
  - fox3000foxy
author_pubkey: "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEoFS9I15CAZojXYc6NMqggEYGct9o9b3JnWdXWOtlzgs2lclmqw8adtWgXUeeBMRHvm5LoajQ+OcImaAyA8jwYA=="
author_sig: "hO6psxFWtK5K3VSoIRp3fNQcoTiu9nrUtG7mzd32zu0/9Y7EUZcZ/UvU1rFzA6FAUSgfuUo+dMp6wzkt8oj5DA=="
---

Bir Linux komutunu açıklayabilen yapay zekâ kullanışlıdır. Bir makinenin durumunu inceleyip önceden tanımlanmış birkaç işlemi gerçekleştirebilen yapay zekâ ise bambaşka türde bir araçtır. Başlangıçtaki hedefim neredeyse paradoksaldı: istemciye özel araçlar koleksiyonu yüklemeden bir yapay zekâya ajan yetenekleri kazandırmak. [Model Context Protocol](https://modelcontextprotocol.io/), bu yetenekleri açıkça tanımlanmış bir sunucuya taşımayı mümkün kılıyor. [LeanMCP](https://github.com/fox3000foxy/LeanMCP) fikri de buradan doğdu: MCP uyumlu bir asistanı, işe sınırsız bir shell erişimi vererek başlamadan Linux tanılama araçlarına bağlamak.

Kendime oldukça basit bir soru sordum: Sunucuyu arka kapıya dönüştürmeden yapay zekâyı gerçek bir makinede daha kullanışlı hâle getirebilir miyiz? Yanıt, « MCP kullanmak yeterli » değil. Protokol, araçları keşfetmek ve çağırmak için bir arayüz sağlıyor. İzinlerin, kimlik doğrulamanın, yürütme sınırlarının ve araç seçiminin tasarlanması yine gerekiyor.

Proje hâlâ deneysel. Bunu en başta belirtmeyi tercih ediyorum; çünkü ilgi çekici bir demo ile internete açılmaya hazır bir hizmet arasında büyük fark var.

## Araç verelim, peki hangilerini?

![LeanMCP mimarisi: kimliği doğrulanmış MCP istekleri açık tanılama işlemlerini sabit komutlarla ve sınırlı worker’larla çalıştırır.](assets/editorial/leanmcp-architecture.svg)

*Worker sınırları kaynakları kısıtlar ancak sandbox oluşturmaz.*


« Ajanik » sözcüğü, bir yapay zekânın bilgisayara birdenbire genel erişim kazandığı izlenimini verebilir. Bunun böyle olması şart değil. Bir MCP sunucusu, her birinin tanımlı parametreleri ve kapsamı bulunan açık bir işlev listesi sunabilir. İstemci de bu işlevlerden birinin çalıştırılmasını isteyebilir.

LeanMCP'nin başlangıç noktası bir Linux makinesinin tanılanması. Disk alanı, bellek, çekirdek, süreçler, belirli servisler veya ilgili komutlar mevcut olduğunda sanal makinelerin durumu gibi bilgileri sunabiliyor. Yerleşik komut listesi, bilinen bir eylem adını belirli bir programa ve argümanlara dönüştürüyor. Bu model, rastgele bir metin dizisini `/bin/sh`'e iletmekten çok farklı.

```text
Assistant
   |
   | requête MCP authentifiée
   v
LeanMCP
   |
   +--> outil de diagnostic explicitement listé
   |
   +--> réponse structurée
```

Dolayısıyla sunucu, « makineyi kontrol et » ifadesinin ne anlama geldiğini tahmin etmiyor. Uygulaması incelenebilecek, adlandırılmış işlemler sunuyor. Bu yararlı bir sınır: asistan, sunulan yetenekler arasından seçim yapıyor; ancak neyi kabul edip nasıl çalıştıracağına sunucu karar veriyor.

## İlk prototip Python ile yazılmıştı

Hikâye, FastMCP ve Uvicorn tabanlı bir Python sürümüyle başlıyor. Bu sürüm HTTP aktarımını, MCP yönetimini ve somut tanılama araçlarını hızla bir araya getirmemi sağladı. Referans deposu, kullanılabilir bir herkese açık Git geçmişi olmayan ayrı bir prototip olarak kaldı. Bu nedenle ilk aşamanın ayrıntıları commit zaman çizelgesinden değil, kodundan ve README dosyasından geliyor.

Bu sürüm Streamable HTTP, `/mcp` URL'si ve sorgu parametresiyle iletilen bir belirteç kullanıyordu. Sunucu belirteci karşılaştırabiliyor ve çeşitli araçları kullanıma açabiliyordu: komutları listelemek, önceden tanımlanmış bir eylemi çalıştırmak, geçici öğeleri incelemek ve önizleme eşliğinde temizlik önermek. Açıkça etkinleştirilmesi gereken, rastgele shell komutu çalıştırma aracı da vardı ve bu aracın ayrıcalıkları hakkında net bir uyarı bulunuyordu.

Prototip, işletimle ilgili bir zorluğu da ortaya çıkardı: Python süreci ve bağımlılık ortamı, temel olarak istek beklemesi gereken bir hizmet için kayda değer miktarda bellek kullanıyordu. Tarihî bir gözlemde Python ve `uv` toplam RSS değeri yaklaşık 97 Mio'ya yaklaşıyordu. Bu rakam, o kurulumu ve o gözlemi anlatıyor; Python hakkında genel bir kural ya da uygulamalar arasında kontrollü bir karşılaştırma değil. Yine de daha küçük, yerel bir sürümü denemek istememe yetti.

Amacım C++'ın her zaman daha iyi olduğunu kanıtlamak değildi. Sunucunun gerçekte neye ihtiyacı olduğunu anlamak, çalışma zamanı bağımlılıklarını azaltmak ve daha doğrudan bir uygulamanın küçük bir Linux hizmetinin rolüne daha uygun olup olmayacağını görmek istiyordum.

## C++20 ile yeniden yazım

Herkese açık [LeanMCP](https://github.com/fox3000foxy/LeanMCP) deposunda, diğer bileşenlerin yanı sıra json-c ve OpenSSL kullanan bir C++20 uygulaması bulunuyor. Sunucu yerel bir soket açıyor, HTTP isteklerini işliyor, belirteci doğruluyor ve JSON-RPC/MCP iletişimi kuruyor. Kod, eksiksiz bir Python web yığınına kıyasla kısa; ancak « kısa » olması otomatik olarak « güvenli » ya da « eksiksiz » olduğu anlamına gelmiyor.

Çalışma ağacında incelenen yerel ikili dosya yaklaşık 136 Kio büyüklüğünde. Bu, belirli bir yapılandırmayla derlenmiş belirli bir çalıştırılabilir dosyanın boyutu. Kurulumun tamamının, paylaşılan kütüphanelerin, yapılandırma dosyalarının, çağrılan sistem komutlarının veya geliştirme araçlarının boyutu değil. Yerel sürüm için belirtilen 9,3 Mio RSS değeri tarihî bir ölçümden geliyor ve bu ikili dosyanın boyutuyla karıştırılmamalı. İki değer farklı sorulara yanıt veriyor.

![LeanMCP geçmiş RSS gözlemleri: Python ve uv yaklaşık 97 MiB, yerel C++ 9,3 MiB idi.](assets/editorial/leanmcp-rss-observations.svg)

*Bunlar kontrollü ölçüm veya eşit koşullarda karşılaştırma değildir.*

Aynı şekilde Python ve C++ bellek gözlemleri, « diğer her şey eşitken » tekrarlanabilir bir kıyaslama değil. Sürümler, ölçüme dâhil edilen süreçler, yüklenen kütüphaneler, oturumlar ve ölçüm anı RSS değerini değiştirebilir. Bu ölçümleri herhangi bir dağıtım için kazanım vaadi olarak değil, prototipi yapmama yol açan işaretler olarak görüyorum.

Bir diğer önemli fark, yerel sunucunun önceden tanımlanmış eylemler için programları açık yollar ve argümanlarla başlatması. Bazı kontroller sınırlandırılmış durumda: eşzamanlı bağlantı sayısı kısıtlı, oturumlar belirli bir süre etkin olmadığında sona eriyor ve oturum tablosunun kapasitesi sınırlı. Bu sınırlar hata veya aşırı yük durumlarında davranışı daha öngörülebilir kılıyor. Ancak saldırgana karşı tam koruma sağlamıyor.

## MCP oturumları ayrıntıdan ibaret değil

Streamable HTTP kullanan bir MCP sunucusu yalnızca JSON isteği alıp JSON yanıtı vermekten ibaret değil. Başlatma aşamasında protokol sürümü üzerinde uzlaşılır ve istemcinin yeniden kullanması gereken bir oturum oluşturulabilir. Ardından başlıkları, oturum kimliklerini, bildirimleri, araç çağrılarını ve yanıtları doğru sırayla işlemek gerekir.

Herkese açık commit geçmişi, karşılaşılan bazı sorunları gösteriyor. İlk iskeletin ardından birden fazla `Accept` başlığının işlenmesini düzeltmem, JSON'daki Unicode'u doğru ele almam ve oturumların süresini doldurup LRU ile bellekten çıkararak büyümelerini sınırlamam gerekti. Başka bir düzeltme, bir alt süreç açık dosya tanımlayıcılarını tutmaya devam ettiğinde pipe'ların bloke olmasını ve worker'ların tükenmesini hedefliyordu.

Yalnızca `tools/list` komutunun çalıştığı bir demoya bakarken bu ayrıntıları gözden kaçırmak kolay. Gerçek bir istemci oturumu yeniden kullanabilir, eşzamanlı istekler gönderebilir, işlem sürerken bağlantıyı kesebilir veya beklenmedik biçimde bir başlık iletebilir. Uygulama bu durumlara düzgün tepki vermeli ya da henüz neleri desteklemediğini açıkça belgelemeli.

Mevcut sürüm hâlâ deneysel bir önizleme. Herkese açık README'de, özellikle iptaller, HTTP sağlamlığı ve bazı temizlik senaryoları konusunda tamamlanması gereken protokol sınırlamaları ve testler hâlâ listeleniyor. Resmî bir istemcinin veya ChatGPT'nin test edilmiş olması, tüm MCP istemcilerinin, tüm protokol sürümlerinin ve tüm yapılandırmaların uyumlu olduğu anlamına gelmiyor.

## Sınırlandırılmış bir worker sandbox değildir

Bir hizmet süreç başlattığında en az üç şeyi kontrol altında tutmak gerekir: nelerin başlatılabileceğini, ne kadar süre çalışabileceğini ve ne kadar kaynak tüketebileceğini. Eylem listesi ilk engeldir. Zaman aşımları ve çıktı üst sınırları bazı kilitlenme risklerini azaltır. Worker sayısının sınırlı olması da her bağlantının sınırsız sayıda thread oluşturmasını önler.

Ancak uygulama düzeyindeki bir üst sınır süreci yalıtmaz. LeanMCP'nin çalıştırdığı bir araç, sunucuyu çalıştıran hesabın izinlerini devralır. Bu hesap bir dosyayı okuyabiliyor, bir dizine yazabiliyor veya yerel bir sokete erişebiliyorsa araç da bunları yapabilir. Programı root olmadan çalıştırmak ayrıcalıkları azaltmak açısından iyi bir uygulamadır, ancak sandbox oluşturmaz.

Özellikle shell seçeneği, önceden tanımlanmış eylemlerden farklıdır. Etkinleştirilmişse alınan komut, hizmet hesabının izinleriyle çalıştırılır. Bir işlemin yıkıcı olduğunu veya dış dünyaya eriştiğini belirten MCP açıklamaları kendi başlarına hiçbir şeyi engellemez. İstemciye bilgi verirler; sunucu tarafındaki yetkilendirme politikasının yerini tutmazlar.

Bu nedenle LeanMCP'yi bir yapay zekâya shell erişimi sunmanın güvenli bir yolu olarak tanıtmazdım. README, güvenilen özel bir aktarım kullanılmasını öneriyor ve sunucunun sandbox olmadığını belirtiyor. URL'de iletilen parametreler proxy günlüklerinde de görünebilir. Sorgu dizgesine yerleştirilen bir belirteç, aracı sistemlerden sızabilecek bir sır olmaya devam eder.

## Temizlik aracı özel dikkat gerektiriyor

Geçici dosyaları inceleme ve silme işlemi, bir arayüzün tehlikeli eylemleri neden yavaşlatması gerektiğini iyi gösteriyor. Referans Python sürümünde temizlik aracı önce bir önizleme sunuyordu. Kullanıcı daha sonra silme işlemini onaylayabiliyor, silinecek adaylar da çeşitli ölçütlere tabi tutuluyordu: normal dosya olma, hizmet hesabına ait olma, yeterince eski olma, bağlantı sayısı ve inode ile aygıtın doğrulanması.

Bu önlemlere rağmen README, `lsof` ile açık dosyaları incelemenin en iyi çabaya dayalı bir kontrol olduğunu hatırlatıyor. Başka hiçbir sürecin hedefi kullanmadığını kanıtlamıyor ve kontrol ile silme arasında bir yarış durumu yaşanabilir. Bu durum « temizlik risksizdir » diye özetlenmemeli. Önizleme hata olasılığını azaltır; silme işlemini atomik ya da zararsız hâle getirmez.

İşlemin gerçek kapsamına da bakmak gerekir: inceleme, ilk seviyedeki girdileri listeleyebilir; ancak dizin boyutları özyinelemeli olarak hesaplanmaz. Bir araç dosya sistemi üzerinde işlem yapıyorsa, bu sınırların açıkça tarif edilmesi aracın adı kadar önemlidir.

## Neden bunu açık kaynaklı yazıyorum?

Bir model ile gerçek bir makine arasında arayüz oluşturmayı heyecan verici buluyorum; ancak sınırları görünür değilse ortaya çıkan sonuç anlamlı değil. MCP protokolü entegrasyonu kolaylaştırıyor. Kod ve araçlar incelenebilir. Kullanıcılar hangi yeteneklerin sunulduğunu anlayabilir ve bunları etkinleştirmek için yeterli yalıtıma sahip olup olmadıklarına karar verebilir.

Bu aynı zamanda teknik erişilebilirlik meselesi. Yerel olarak derlenebilen ve büyük bir barındırılan hizmete bağlı olmayan küçük bir Linux sunucusunu incelemek, değiştirmek ve uyarlamak daha kolay olabilir. Açık kaynak, bakım maliyetlerini, riskleri veya donanım kısıtlarını ortadan kaldırmaz. En azından kapalı bir kutuya güvenmek yerine neler olduğunu doğrulamaya imkân tanır.

Altyapının hiçbir maliyeti yokmuş gibi davranmak istemiyorum. Bir makinenin elektriğe, bakıma ve korumaya ihtiyacı var. Ücretsiz bir hizmet veya zaten elinizde olan bir bilgisayar kişisel bir laboratuvar için yeterli olabilir; ancak herkese sunulabilecek sınırsız bir kapasite değildir.

## Sıradaki adım: kavram kanıtından daha sağlam bir yapıya

Yerel sürümü yeniden yazmak yararlı bir deneyim oldu; ancak « sunucu yanıt veriyor » ile « ona bir makine emanet edebiliriz » arasında hâlâ mesafe var. Birden fazla istemciyle protokol testleri, yük altındaki davranış, temizlik zaman aşımları, ağ hataları ve basit bir gizli URL'ye dayanmayan bir erişim politikası, ele alınması gereken bariz konular.

Protokolün garanti ettikleriyle uygulamanın garanti ettiklerini birbirinden ayırmayı da sürdürmek istiyorum. MCP, araçların nasıl duyurulacağını ve çağrılacağını tanımlar. Komutları sihirli biçimde güvenli hâle getirmez, bunları kimin çalıştırmaya yetkili olduğuna karar vermez ve Linux'u bir sandbox'a dönüştürmez.

Bence deneyimi ilginç kılan da tam olarak bu. Yapay zekânın daha kullanışlı olması için tam erişime ihtiyacı yok. İyi seçilmiş, belgelenmiş ve sınırlandırılmış bir avuç yetenek, tanılamayı daha etkileşimli hâle getirmeye yetebilir. Kapsam genişletilecekse güvenlik de onunla birlikte gelişmeli.

LeanMCP, riskleri bilerek ve uygun bir ortamda kullanılması gereken deneysel bir proje olmaya devam ediyor. Herkese açık depodan kodu ve gelişimini takip edebilirsiniz: [fox3000foxy/LeanMCP](https://github.com/fox3000foxy/LeanMCP).
