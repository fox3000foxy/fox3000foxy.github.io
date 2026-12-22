---
title: "Kusursuz Suç Nasıl İşlenir? (Ne Olur Commit'lerinizi İmzalayın)"
description: "GitHub sabotajı, sahte bir kimlik ve tehlikeye giren on yıllık kariyer: imzalı commit'ler neden önemli?"
date: 2026-12-22
tags: ["git", "github", "security", "cryptography", "devops"]
authors:
  - fox3000foxy
author_pubkey: "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEoFS9I15CAZojXYc6NMqggEYGct9o9b3JnWdXWOtlzgs2lclmqw8adtWgXUeeBMRHvm5LoajQ+OcImaAyA8jwYA=="
author_sig: "yWW9Xjs8HFuJgXfALCTJVJ+oY9/dk2EW1X2o3K2rlLaOwfasvsIWk2NickFVSRHhXqgfMnzGygC8eezecKNIjQ=="
---

Bir düşünün. On yıldır aynı şirkette çalışıyorsunuz. Bütün kaynak kodu GitHub'da: özel depolar, özenle ayarlanmış izinler, CI, testler, production'a dağıtım yapan workflow'lar. Güvenli görünüyor. Ana dalın adı `main` mi `master` mı? Açıkçası kimin umurunda?

Cuma, saat 17.00. Editörü kapatıp eve gidiyorsunuz. Nihayet hafta sonu.

Saat 21.43'te telefon çalıyor. Patronunuz arıyor.

“Production çökmüş! Müşteriler hiçbir yere erişemiyor! Sen ne yaptın böyle?!”

GitHub'ı açıyorsunuz. Ana depo **bomboş**. Kaynak kodu yok, test yok, belge yok. Yalnızca production dağıtımını yapan workflow kalmış.

Son commit'e bakıyorsunuz. **Profil fotoğrafınız. Adınız. E-posta adresiniz.**

Bir dakika, NE?! Evdeydiniz. İş bilgisayarınız kapalıydı. Hiçbir şey push etmediniz. Sayfayı yeniliyorsunuz. Değişen hiçbir şey yok.

On yıldır inşa ettiğiniz sistemi yok etmenin bir numaralı şüphelisi artık sizsiniz.

## Şüpheli bir workflow

GitHub Actions geçmişinde, arızadan hemen önce çalışmış zamanlanmış bir workflow buluyorsunuz. YAML dosyası silinmiş, ama çalıştırma kaydı ve log'ları saklama süreleri dolmadıysa hâlâ görülebiliyor.

Log'larda yıkıcı Git işlemleri var: yeni bir geçmiş oluşturulmuş, ana dal değiştirilmiş, yalnızca deployment workflow'u bırakılmış. Sonra `git config user.name` ve `git config user.email` satırlarını görüyorsunuz. İkisinde de **sizin** bilgileriniz var. Üstelik uzak bir sunucudan script indiren bir komut bulunuyor.

Nasıl yapıldığını anladınız. Peki kim yaptı? Bazı denetim kayıtları artık yok. Dal geçmişi yeniden yazılmış. Patronunuz isim istiyor. Veremiyorsunuz.

## Dört yıl önce

Eski çalışma arkadaşımıza **Filip** diyelim. İyi biriydi, fakat bazen sabah geç gelir, bazen kahve molasını fazla uzatırdı. Pandemi sırasında şirket maliyetleri kısmaya başlamıştı. Bu kurgusal hikâyede yönetim, küçük hatalarını işten çıkarma maliyetini azaltmak için bahane etti.

Filip'e bir aylık ihbar süresi verildi; o süre boyunca hassas sistemlere erişimi devam etti. Kendini ihanete uğramış hissediyordu. Salgın sırasında işsiz ve gelirsiz kalmaktan korkuyordu.

Öfkeli bir veda mesajı atmadı. Depodaki otomasyona yıllarca uyuyacak bir sabotaj bıraktı. Sonra sessizce ayrıldı.

Dört yıl geçti. Ekipler, bağımlılıklar ve süreçler değişti. Kimse o eski otomasyonu yeterince incelemedi. Bir cuma gecesi mekanizma çalıştı. Commit'te Filip'in adı yazmıyordu.

**Sizin adınız yazıyordu.**

Hikâye kurgu. Git'teki kimlik sorunu ise gerçek.

## Git kim olduğunuzu bilmiyor

Git commit'lerinde `author` ve `committer` alanları bulunur. Bunlar **beyan edilen bilgiler**dir, doğrulanmış kimlikler değil. Commit oluşturan kişi istediği adı ve e-posta adresini yazabilir. GitHub adresi bir hesapla eşleştirip profil fotoğrafını gösterebilir. Bu, kodu kimin yazdığını veya push işlemini kimin yetkilendirdiğini kanıtlamaz.

Push; kullanıcı hesabı, PAT, GitHub App, deploy key veya workflow'un `GITHUB_TOKEN` anahtarıyla yapılmış olabilir. Denetim kayıtları ipucu verebilir; ama gerçek kişiyi her zaman belirlemez.

İki faktörlü kimlik doğrulama hesabınızı korur. Commit'teki `author` ve `committer` metinlerini doğrulamaz.

## Kanıtlar silinir, şüphe kalır

Şirket GitHub ile görüşür. Bazı kayıtlar hâlâ bulunabilir; bazıları saklama süresini aşmış olabilir. Bir hesabı silmek veya GDPR kapsamında veri silme talebinde bulunmak **bütün delilleri otomatik olarak yok etmez**; hukuki talepler için istisnalar vardır. Fakat dört yıl sonra kesin bir iz sürmek yine de mümkün olmayabilir.

Yetkileriniz kaldırılır. İş arkadaşlarınız mesafe koyar. Avukatlar devreye girer. Git kullanmamış insanlara profil fotoğrafının adli delil olmadığını anlatmak zorunda kalırsınız.

**Ceza mahkûmiyeti yalnızca böyle bir ilişkilendirmeye dayanmamalıdır.** Masumiyet karinesi ve somut kanıt esastır. Ama itibarınız, paranız ve on yıllık güveniniz soruşturma bitmeden zarar görebilir.

## Yardımcı olabilecek önlem: commit'leri imzalamak

Git, GPG, SSH ve X.509 (S/MIME) imzalarını destekler. Kriptografik imza, commit içeriğini ve meta verilerini özel anahtarla ilişkilendirir. GitHub imzayı doğrulayabilir ve koşullar karşılandığında `Verified` gösterebilir.

Adınızı herkes taklit edebilir. Ama özel anahtarınız olmadan **sizin geçerli imzanızı** oluşturamaz.

İmzalama için ayrı bir SSH anahtarı oluşturun:

```bash
ssh-keygen -t ed25519 -f ~/.ssh/git_signing
```

`~/.ssh/git_signing.pub` dosyasını GitHub'da **SSH and GPG keys** bölümüne **Signing Key** olarak ekleyin ve Git'i yapılandırın:

```bash
git config --global gpg.format ssh
git config --global user.signingkey ~/.ssh/git_signing.pub
git config --global commit.gpgsign true
git config --global tag.gpgSign true
```

GPG de kullanabilirsiniz. Açık anahtarı GitHub'a ekleyin, ardından:

```bash
gpg --full-generate-key
gpg --list-secret-keys --keyid-format=long
git config --global gpg.format openpgp
git config --global user.signingkey YOUR_KEY_ID
git config --global commit.gpgsign true
```

Özel anahtarınızı koruyun, ele geçirilirse iptal edin.

## Push yapılmadan önce engellemek

Bir `pre-push` Git hook'u gönderilecek commit'leri kontrol edip imzasız olanları reddedebilir:

```bash
git verify-commit COMMIT_HASH
```

SSH imzalarını yerel olarak doğrulamak için izin verilen imzacılar dosyasını ayarlayın:

```bash
git config --global gpg.ssh.allowedSignersFile ~/.config/git/allowed_signers
```

Ancak yerel hook'lar atlatılabilir. Esas kural **sunucuda** uygulanmalıdır. GitHub branch protection veya rulesets içinde **Require signed commits** seçeneğini etkinleştirin. Zorunlu pull request ve `CODEOWNERS` incelemeleri, force push yasağı, en düşük `GITHUB_TOKEN` yetkileri, harici denetim kayıtları ve test edilmiş yedeklemeler ekleyin. Yönetici ve uygulama istisnalarını da kontrol edin.

## Verified, beraat demek değildir

İmza, bir anahtarın bir nesneyi imzaladığını gösterir; klavyede kimin oturduğunu veya kodun zararsız olduğunu değil. Anahtar çalınabilir, otomasyon ele geçirilebilir.

İmzalar hikâyemizde kimlik taklidini zorlaştırırdı. **Tek başlarına sabotajı durduramazlardı.** Bunun için workflow denetimi ve yetki kısıtlaması gerekir.

## Hikâyeden çıkarılacak ders

Şirketler: ekranda görünen kimlikle kanıtlanmış kimliği karıştırmayın. Dalları, otomasyonu, log'ları ve yedekleri koruyun.

Geliştiriciler: emeğinizi imzalayın, anahtarlarınızı koruyun. GitHub avatarınızın size karşı suçlamaya dönüşmesine izin vermeyin.

Git hash'i bir nesnenin bütünlüğünü garanti eder, **yazarın kimliğini değil**.

İsim kanıt değildir. E-posta kanıt değildir. Avatar kanıt değildir.

**Ne olur, commit'lerinizi imzalayın.**
