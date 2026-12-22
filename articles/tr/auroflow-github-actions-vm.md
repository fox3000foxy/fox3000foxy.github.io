---
title: "AuroFlow: GitHub Actions bir Windows sanal makinesine ev sahipliği yapabilir mi?"
description: "QEMU/KVM, Windows, GitHub Actions ve Hugging Face üzerinde kalıcı depolama ile yapılan bir sanallaştırma deneyi."
date: 2026-12-09
tags:
  - github
  - virtualization
  - open-source
  - infrastructure
authors:
  - fox3000foxy
author_pubkey: "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEoFS9I15CAZojXYc6NMqggEYGct9o9b3JnWdXWOtlzgs2lclmqw8adtWgXUeeBMRHvm5LoajQ+OcImaAyA8jwYA=="
author_sig: "SheHS/hMDQAaMnV3q8JJ5eTJKfJ88M7f15QsrqFdzkOiOMzSEPP84Q1V/TpObul7dHrfWFVqChpzWp92uZqNzQ=="
---

GitHub Actions'ı muhtemelen bir projeyi derlemek, testleri çalıştırmak ya da bir web sitesini dağıtmak için biliyorsunuz. Peki GitHub Actions runner'ı aslında nedir? Sınırlı bir süre boyunca kod çalıştırabildiğiniz bir makinedir.

Ya çalıştırdığımız program bir hipervizör olsaydı?

İkinci bir makine satın almadan, yıllık sunucu kiralamadan ve evinizde bir hipervizörün bakımını üstlenmeden gerçek bir Windows sistemiyle denemeler yapabildiğinizi düşünün. Üstelik tüm bunları mümkün kılan kodu da inceleyebilirsiniz.

Beni asıl etkileyen, gerekli yapı taşlarının zaten mevcut olmasıydı. Çalıştırma için GitHub Actions, sanallaştırma için QEMU, etkileşim için RDP ve kalıcılık için QCOW2. Tek başlarına hiçbiri devrim niteliğinde değil. Bir araya geldiklerinde ise yetkili bir deney kapsamında sürekli entegrasyon ortamının neler yapabileceğini yeniden düşünmemizi sağlıyorlar.

Kendime böyle sorular sormayı çok seviyorum. Çözüm mutlaka bir VPS'ten daha kullanışlı olduğu için değil, bir teknolojiyi ne kadar ileri taşıyabileceğimizi anlamaktan hoşlandığım için. [AuroFlow](https://github.com/fox3000foxy/auroflow) da böyle doğdu.

## Başlangıçta AuroFlow diye bir şey bile yoktu

Git geçmişine baktığımda 26 ve 27 Kasım arasında 85 commit görüyorum: 32'si motor, 53'ü arayüz için. Motorun ilk commit'i 26 Kasım saat 10.22'de (Fransa saatiyle) atılmış. Projenin adı hâlâ Windows Golden'dı ve ortada bir kontrol paneli yoktu.

Saat 10.31'de ilk bağımsız workflow ortaya çıkıyor. Birkaç dakika sonra kalıcılık ve düzgün kapatma üzerinde çalışmaya başlıyorum. Ardından önbellekler, RDP tüneli ve düzgün sonlanmayan süreçlerle ilgili düzeltmeler geliyor.

Her şey ilk denemede yolunda gitmedi. Örneğin APT paketlerini önbelleğe almayı denedim, hatalı ilk uygulamanın yerine yenisini koydum ve sonunda bu optimizasyonu tamamen kaldırdım. Bazen kod eklemektense kodu kaldırmak daha ilginç olabiliyor.

Saat 14.06'da ayrı bir depoda ilk Windows Golden Panel ortaya çıkıyor. Ertesi sabah projenin adı AuroFlow oluyor. Arayüz daha sonra çalışma alanlarını keşfedebilen ve sanal makinenin kaynaklarını gösterebilen bir kontrol paneline dönüşüyor.

Motorun gelişiminden birkaç iz: [ilk workflow](https://github.com/fox3000foxy/auroflow-engine/commit/b138c0c), [QCOW2 kalıcılığı](https://github.com/fox3000foxy/auroflow-engine/commit/e53ec3f), [APT önbelleğinin kaldırılması](https://github.com/fox3000foxy/auroflow-engine/commit/e235c0e).

## Bir workflow içinde sanal makine

![AuroFlow mimarisi: geçici runner Windows VM başlatır, RDP erişimi sunar ve QCOW2 değişikliklerini geri yüklemek üzere kaydeder.](assets/editorial/auroflow-architecture.svg)

*Workflow, uzaktan erişim ve kalıcılık VM yaşam döngüsünü oluşturur.*


Fikir, QEMU ve KVM donanım hızlandırmasını kullanarak gerçek bir Windows 10 IoT Enterprise LTSC 2021 sanal makinesini Linux runner üzerinde başlatmak. Bu, tarayıcıda çalışan bir masaüstü simülasyonu değil: Windows gerçekten bir sanal makinede çalışıyor.

Projenin motoru olan [auroflow-engine](https://github.com/fox3000foxy/auroflow-engine), ortamı hazırlıyor, disk imajını alıyor ve QEMU'yu başlatıyor. Referans imajında VirtIO sürücüleri önceden kurulu. Sıkıştırılmış hâliyle 4,82 GiB yer kaplıyor.

KVM'nin faydası, işlemcinin her komutunu yazılımda emüle etme gereğini ortadan kaldırması. Runner donanım sanallaştırmasını kullanıma sunuyorsa konuk sistem bundan yararlanıyor. Windows başlangıç ekranından fazlasını görmek istediğinizde bu oldukça önemli bir fark.

## Peki masaüstüne nasıl erişiliyor?

Uzak bir runner üzerinde çalışan sanal makine güzel. Onunla etkileşim kurabilmek daha da güzel.

Windows masaüstüne erişmek için RDP, ağ bağlantısını kurmak için ngrok kullanıyorum. Kontrol paneli oturumun durumunu alıyor ve bir RDP bağlantı dosyası oluşturmayı sağlıyor. Bağlantı adresi Curve25519 açık anahtarıyla şifreleniyor; özel anahtar tarayıcıda kalıyor.

Bu şifreleme elbette Windows kimlik doğrulamasının yerini tutmuyor. Konuk hesabını güçlü bir parolayla korumak ve ağ erişimini kısıtlamak gerekiyor. Tünel kullanmak tek başına güvenlik garantisi değildir.

## Geçici makinelerin sorunu

Workflow bittiğinde runner ortadan kalkıyor. Windows'ta bir dosyayı değiştirir, yazılım kurar ya da bir ayarı değiştirirsem bu değişiklikleri sonraki çalıştırmada bulmak için runner'ın diskine güvenemem.

Her kapatmada tam bir imajı yedekleyebilirdim. Ama yalnızca birkaç dosya değişmişken gigabaytlarca veri aktarmak pek içime sinmedi.

QCOW2, değiştirilemez bir temel imaja başvuran fark diski oluşturmayı sağlıyor. Windows'un yazma işlemleri özgün imaja değil bu katmana gidiyor. Düzgün kapatma sırasında motor yeni katmanı Zstandard ile sıkıştırıyor ve UEFI ile TPM durumlarıyla birlikte özel bir Hugging Face veri kümesine kaydediyor.

Bir sonraki başlatmada Windows açılmadan önce katman zinciri geri yükleniyor. Ayrıca katmanları birleştirme işlemi de var: belgelenmiş bir testte toplam 1090,3 MiB olan üç katman 998,1 MiB'ye düşürüldü. Bu, %8,5'lik bir azalma demek. Geri yükleme ve başlatma da doğrulandı.

## Önbellek gerçekten işe yarıyor mu?

Motorun ilk kıyaslama sonuçlarında, önbellek olmadan imajı hazırlamak 52,79 saniye sürüyor. Önbellekle hazırlık süresi 3,46 saniyeye düşüyor. Kulağa inanılmaz geliyor, ancak önbelleği geri yüklemenin de yaklaşık 39 saniye sürdüğünü hesaba katmak gerekiyor.

Sonuçta süre 52,79 saniyeden yaklaşık 42,46 saniyeye iniyor, yani %20'ye yakın bir azalma var. Bunlar Windows'un tamamen açılma süresini ölçmüyor. Bu ayrımı özellikle önemli buluyorum; başka bir yere taşınan işin maliyetini hesaba katmayan bir kıyaslama oldukça yanıltıcı bir izlenim verebilir.

![AuroFlow imaj hazırlama geçmiş ölçümleri: önbelleksiz 52,79 sn; geri yükleme dahil 42,46 sn.](assets/editorial/auroflow-benchmark.svg)

*Toplam yaklaşık 39 sn geri yükleme ve 3,46 sn hazırlık içerir; Windows’un tam açılış süresi değildir.*

Belgelenen ilk fark yedeği yaklaşık 17 saniye sürüyor. Workflow bu işlem için bir zaman aralığı ayırıyor: yapılandırılmış azami süre 300 dakika olduğunda 287. dakikada ACPI üzerinden kapatma istiyor. Düzgün kapatma başarısız olursa tutarsız olabilecek bir diski yayımlamamayı tercih ediyor.

APT önbelleği ise sonunda kaldırıldı: 42 satır silindi, iki satır eklendi. Görüldüğü gibi optimizasyon yapmak, mutlaka yeni önbellek mekanizmaları biriktirmek anlamına gelmiyor.

İlk ölçümler [motorun README dosyasında](https://github.com/fox3000foxy/auroflow-engine#caching-and-performance) belgelenmiştir.

## Uygulama sunucusu olmadan bir kontrol paneli

Yalnızca workflow başlatmak için sürekli çalışan bir sunucu eklemek istemedim. Bu nedenle Astro kontrol paneli doğrudan GitHub ve Hugging Face API'leriyle iletişim kuruyor. Küçük bir Cloudflare Worker, OAuth uç noktaları tarayıcıdan gelen CORS isteklerine izin vermediği için GitHub Device Flow için aracı görevi görüyor.

İlk gün CORS aracısındaki düzeltme, yedi dosyada değişiklik ve testlerin eklenmesini gerektirdi. Ertesi gün oturum şifrelemesi hem motora hem arayüze entegre edildi ve ardından şifreli oturumlar zorunlu hâle getirildi.

Gösterilen durum yalnızca workflow'un statüsüne bağlı değil, gerçekten yürütülen aşamayı da hesaba katıyor. Diskini indirmekte olan bir sanal makine, GitHub işin sürdüğünü gösterse bile henüz hazır değildir.

Kontrol paneli böylece başlatma, kullanılabilir olma, kapatma ve yedekleme aşamalarını birbirinden ayırıyor. Ayrıca bağlantı bilgilerinin etkin workflow'a ait olduğunu da doğruluyor.

## Deneyin sınırları

AuroFlow, bir CI ortamında yapılan sanallaştırma deneyi olmaya devam ediyor. Kota sınırları, azami süreler, KVM'nin kullanılabilirliği ve hizmet koşulları geçerlidir. GitHub Actions ücretsiz ve sınırsız bir VPS hizmeti değildir. Bu tür deneyleri izin verilen kullanımlarla sınırlamak, Windows lisanslarına uymak ve kalıcı bir uzak masaüstü için uygun bir altyapı kullanmak gerekir.

Ani bir kesinti, son katmanın yedeklenmesini de engelleyebilir. Kalıcılık, her türlü veri kaybına karşı garanti değildir.

## Bu fikrin gerçekten hoşuma giden yanı

Bilişim altyapısına erişimi genellikle bir abonelikle ilişkilendiriyoruz. Oysa öğrenmek, bir hipervizörü denemek ya da bir sistemin kalıcılığını anlamak için bütün altyapıya sahip olmak şart değil.

AuroFlow bu fikri gösteriyor: Mevcut kaynakları kullanarak, herkesin inceleyebileceği açık kaynaklı bir yazılımla deney ortamı kurmak. Kullanımı hizmetlerin sınırları ve koşulları içinde kaldığı sürece ücretsiz planlar bu tür deneyleri ek masraf olmadan erişilebilir kılabilir. Yazılımın kendisinin aboneliğe dönüşmesi gerekmiyor.

Bu, sanallaştırmayı yeniden icat etmek değil. Araçları bir araya getirmenin başka bir yolu ve benim harika bulduğum şey de tam olarak bu.

## Bunları neden paylaşıyorum?

Bu projeyi kendime saklayabilirdim. Ancak açık kaynakta sevdiğim şey, birinin motorun kodunu okuyabilmesi, teknik tercihleri anlayabilmesi ve belki de benimkinden daha iyi bir çözüm bulabilmesi.

Burada ilgimi çeken şey bir sanal makine satmak değil. Bir workflow'un sanallaştırma laboratuvarına da dönüşebileceğini göstermek ve bu sistemi kurarken öğrendiklerimi paylaşmak.

- [AuroFlow, kontrol paneli](https://github.com/fox3000foxy/auroflow)
- [AuroFlow Engine](https://github.com/fox3000foxy/auroflow-engine)
