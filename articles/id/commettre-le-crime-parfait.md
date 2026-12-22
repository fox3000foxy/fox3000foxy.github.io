---
title: "Melakukan Kejahatan Sempurna (Tolong Tanda Tangani Commit Kalian)"
description: "Sabotase GitHub, identitas yang dipalsukan, dan sepuluh tahun karier terancam: alasan commit harus ditandatangani."
date: 2026-12-22
tags: ["git", "github", "security", "cryptography", "devops"]
authors:
  - fox3000foxy
author_pubkey: "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEoFS9I15CAZojXYc6NMqggEYGct9o9b3JnWdXWOtlzgs2lclmqw8adtWgXUeeBMRHvm5LoajQ+OcImaAyA8jwYA=="
author_sig: "TOfvD0h8QY/FUBO2rffsCplAiUwkcvrmrJs1+kjK+o9V5QeAYD94U8MLTMUchh9CaW0sVxXgAnHW2IXTnRMZKg=="
---

Bayangkan kamu sudah sepuluh tahun bekerja di sebuah perusahaan. Seluruh kode sumber disimpan di GitHub: repository privat, izin akses yang rapi, pengujian otomatis, CI, dan workflow deployment. Kelihatannya aman. Cabang utamanya bernama `main` atau `master`? Terserah, bukan itu masalahnya.

Jumat, pukul lima sore. Kamu menutup IDE, pulang, dan siap menikmati akhir pekan.

Pukul 21.43, ponselmu berdering. Bosmu menelepon.

“Production mati total! Pelanggan nggak bisa mengakses apa pun! Kamu ngapain?!”

Kamu membuka GitHub. Repository utama **kosong**. Kode hilang, pengujian hilang, dokumentasi hilang. Yang tersisa cuma workflow untuk deployment ke production.

Kamu membuka commit terakhir. **Foto profilmu. Namamu. Alamat emailmu.**

Lho, kok bisa?! Kamu dari tadi di rumah. Laptop kantor sudah mati. Kamu tidak melakukan push. Halamannya kamu refresh. Hasilnya tetap sama.

Sepuluh tahun membangun sistem ini. Sekarang justru kamulah tersangka pertama dalam penghancurannya.

## Workflow yang mencurigakan

Di riwayat GitHub Actions, ada workflow terjadwal yang berjalan tepat sebelum alarm berbunyi. Berkas YAML-nya sudah dihapus, tetapi riwayat eksekusi dan log-nya mungkin masih tersedia sampai masa retensinya habis.

Log menunjukkan operasi Git yang merusak: membuat riwayat baru, mengganti cabang utama, dan menyisakan workflow deployment saja. Lalu muncul `git config user.name` dan `git config user.email` dengan **identitasmu**. Ada pula perintah mengambil skrip dari server lain.

Kamu tahu bagaimana insiden terjadi, tetapi tidak tahu siapa yang menyiapkannya. Sebagian catatan audit sudah tidak tersedia. Riwayat repository ditulis ulang. Bosmu menuntut nama pelakunya, dan kamu tidak punya jawaban.

## Empat tahun sebelumnya

Sebut saja mantan rekan kerja itu **Filip**. Orangnya ramah, walau kadang terlambat masuk pagi dan terlalu lama menikmati kopi. Saat pandemi, perusahaan memangkas biaya. Dalam kisah fiksi ini, manajemen menjadikan kesalahan-kesalahan kecil itu alasan untuk menghemat biaya pemecatannya.

Filip mendapat masa pemberitahuan satu bulan dan masih memiliki akses sensitif. Ia marah, takut kehilangan penghasilan di tengah pandemi, dan merasa dikhianati.

Alih-alih membuat keributan, ia meninggalkan sabotase yang tertidur di dalam otomatisasi repository. Lalu ia pergi.

Empat tahun berlalu. Tim berganti, dependency diperbarui, workflow lama dibiarkan. Sampai suatu Jumat malam, sabotase itu aktif. Nama yang muncul di commit bukan Filip.

**Melainkan namamu.**

Ceritanya fiksi. Celah atribusi identitas Git yang mendasarinya nyata.

## Git sebenarnya tidak tahu siapa kamu

Commit Git menyimpan `author` dan `committer`. Keduanya **keterangan yang dituliskan**, bukan bukti identitas. Pembuat commit bisa memasukkan nama dan email sesuka hati. GitHub dapat mencocokkan email dengan akun dan menampilkan foto profilnya, tetapi itu tidak membuktikan siapa yang menulis kode atau mengautentikasi push.

Push bisa memakai akun pengguna, PAT, GitHub App, deploy key, atau `GITHUB_TOKEN` milik workflow. Log audit bisa memberi petunjuk tentang kredensial yang dipakai, tetapi belum tentu mengidentifikasi manusia di baliknya.

Autentikasi dua faktor melindungi akun GitHub-mu. Fitur itu tidak memverifikasi isi kolom `author` dan `committer`.

## Bukti hilang, kecurigaan bertahan

Perusahaan menghubungi GitHub. Beberapa log mungkin masih ada; yang lain mungkin sudah melewati batas penyimpanan. Menghapus akun atau meminta penghapusan data menurut GDPR **tidak otomatis menghapus semua bukti**; ada pengecualian untuk tuntutan hukum. Tetapi empat tahun kemudian, atribusi yang pasti bisa saja sulit diperoleh.

Aksesmu dicabut. Rekan kerja mulai menjaga jarak. Pengacara ikut turun tangan. Kamu harus menjelaskan kepada orang yang tak pernah menggunakan Git bahwa avatar bukan bukti forensik.

**Putusan pidana seharusnya tidak didasarkan hanya pada atribusi tersebut.** Asas praduga tak bersalah dan bukti yang nyata tetap penting. Namun reputasi, biaya hukum, dan sepuluh tahun kepercayaan bisa rusak sebelum penyelidikan selesai.

## Yang bisa membantu: tanda tangan commit

Git mendukung tanda tangan GPG, SSH, dan X.509 (S/MIME). Tanda tangan kriptografis mengikat isi serta metadata commit ke kunci privat. GitHub dapat memeriksanya dan menampilkan `Verified` jika persyaratannya terpenuhi.

Orang lain bisa menyalin namamu. Namun tanpa kunci privatmu, mereka tidak bisa membuat **tanda tangan valid milikmu**.

Buat kunci SSH khusus untuk penandatanganan:

```bash
ssh-keygen -t ed25519 -f ~/.ssh/git_signing
```

Tambahkan `~/.ssh/git_signing.pub` di GitHub melalui **SSH and GPG keys**, pilih **Signing Key**, kemudian atur Git:

```bash
git config --global gpg.format ssh
git config --global user.signingkey ~/.ssh/git_signing.pub
git config --global commit.gpgsign true
git config --global tag.gpgSign true
```

Bisa juga dengan GPG: buat kunci, unggah kunci publik ke GitHub, lalu atur:

```bash
gpg --full-generate-key
gpg --list-secret-keys --keyid-format=long
git config --global gpg.format openpgp
git config --global user.signingkey YOUR_KEY_ID
git config --global commit.gpgsign true
```

Lindungi kunci privat dan cabut kepercayaannya jika bocor.

## Tolak commit tanpa tanda tangan sebelum push

Hook Git `pre-push` bisa memeriksa commit yang akan dikirim dan menolak yang tidak memiliki tanda tangan tepercaya:

```bash
git verify-commit COMMIT_HASH
```

Untuk memverifikasi tanda tangan SSH secara lokal, tentukan berkas penanda tangan yang diizinkan:

```bash
git config --global gpg.ssh.allowedSignersFile ~/.config/git/allowed_signers
```

Namun hook lokal bisa dilewati. Kebijakan sesungguhnya harus diterapkan **di server**. Aktifkan **Require signed commits** melalui branch protection atau rulesets GitHub. Wajibkan pull request dan tinjauan `CODEOWNERS`, larang force push, batasi izin `GITHUB_TOKEN`, simpan log audit secara terpisah, dan uji backup. Periksa pula pengecualian untuk admin dan aplikasi.

## Verified bukan bukti tak bersalah

Tanda tangan membuktikan bahwa suatu kunci menandatangani objek, bukan siapa yang memegang keyboard atau apakah perubahannya aman. Kunci dapat dicuri dan otomatisasi dapat diretas.

Tanda tangan akan mempersulit pemalsuan identitas dalam cerita kita. **Namun tanda tangan saja tidak akan menghentikan sabotase.** Pengawasan workflow dan pembatasan izin juga diperlukan.

## Pelajarannya

Untuk perusahaan: jangan samakan identitas yang tampil di layar dengan identitas yang terbukti. Amankan branch, workflow, log, dan backup.

Untuk developer: tanda tangani pekerjaanmu dan jaga kuncimu. Jangan biarkan avatar GitHub berubah menjadi tuduhan terhadapmu.

Hash Git menjamin integritas sebuah objek, **bukan identitas penulisnya**.

Nama bukan bukti. Email bukan bukti. Avatar bukan bukti.

**Jadi, tolong tanda tangani commit kalian.**
