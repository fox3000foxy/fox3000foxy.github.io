---
title: "PiperBot: membuat bot Discord berbicara dengan sintesis suara serverless"
description: "Dari cache ONNX persisten di mesin lokal ke API Piper berbasis WebAssembly, lalu endpoint Discord di Cloudflare Workers."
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
author_sig: "Sgbr+HAwHcGttdqXOnPtQo/llqQ2CGYmQz6b4uyu6B4jtFQ3WQ2q+AwyFYm1DZd2KkQUz1rjSspVKe5PcZeZNQ=="
---

Bot Discord yang mengubah teks menjadi berkas audio terdengar biasa saja. Namun, di balik perintah seperti `/infer run` tersembunyi beberapa pekerjaan: menemukan suara, mengunduh model, memfonemkan teks, menjalankan ONNX, membuat WAV, lalu mengirimkan berkas itu ke Discord tanpa membiarkan mesin terus sibuk.

Itulah alur yang saya jajaki melalui [PiperBot](https://github.com/fox3000foxy/piperbot). Proyek ini bermula sebagai bot TypeScript yang menggunakan mesin Piper native dengan sesi ONNX yang disimpan di memori. Kemudian proyek ini dilengkapi API HTTP, lalu varian serverless yang menempatkan mesin dan bot Discord di dua lingkungan berbeda.

Kronologinya cukup menarik. Pada 15 Oktober, saya sudah mencoba menghindari menjalankan ulang seluruh mesin setiap kali melakukan sintesis. Keesokan harinya, API HTTP mulai hadir. Pada 14 November, saya mencoba pendekatan yang sama sekali berbeda: fonemisasi eSpeak dalam WebAssembly, inferensi ONNX WASM di Vercel, dan interaksi Discord yang diverifikasi oleh Cloudflare Worker.

![Jalur PiperBot: inferensi Piper native berantrean atau interaksi Discord melalui Worker dan API WASM.](assets/editorial/piperbot-architecture.svg)

*Keduanya memiliki kompromi runtime, deployment, dan cache yang berbeda.*

## Tahap pertama: jangan mulai ulang Piper untuk setiap kalimat

Versi pertama bot ini adalah proses TypeScript persisten dengan `discord.js`. Bot menyediakan perintah seperti `/infer run`, `/models`, `/dataset list`, dan `/help`. Pengguna memilih model, memasukkan teks, lalu dapat mengatur beberapa parameter sintesis: `length_scale`, `noise_scale`, `noise_w`, speaker untuk model multi-suara, jeda antarkalimat, atau volume.

Hal utamanya adalah masa hidup mesin. Cara sederhana memanggil Piper adalah menjalankan proses baru untuk setiap teks. Cara ini berfungsi, tetapi mengulang pekerjaan yang mahal: memulai proses, memuat model, dan menginisialisasi runtime. Sebaliknya, integrasi native `pipertts` mempertahankan sesi ONNX yang sudah terbuka. Catatan proyek mencatat inferensi hangat sekitar 260 ms, dibandingkan kira-kira 2,5 detik untuk strategi menjalankan CLI yang digunakan sebagai pembanding. Hasil ini berlaku untuk konteks dan konfigurasi tersebut, bukan benchmark umum Piper.

Model dicari melalui katalog suara dan diunduh sesuai kebutuhan dari Hugging Face. Berkas disimpan di RAM, di `/dev/shm` jika area tersebut tersedia. Cache mempertahankan suara yang digunakan selama lima menit tanpa aktivitas, lalu eviksi menghapus berkas terkait. Dengan begitu, setiap model tidak disimpan di memori tanpa batas, tetapi permintaan berulang tetap bisa dilayani lebih cepat.

```text
Perintah Discord
       |
       v
Antrean FIFO --> suara ditemukan --> model dalam cache RAM
                                      |
                                      v
                                 sesi ONNX
                                      |
                                      v
                                     WAV
```

Saya memilih antrean FIFO yang hanya memproses satu sintesis pada satu waktu. Ini batasan yang disengaja, bukan teknik paralelisasi. Cara ini membuat beban lebih mudah diprediksi dan mencegah beberapa inferensi berat saling berebut dalam proses yang sama. Sebagai gantinya, permintaan harus menunggu giliran. Bot menetapkan batas tunggu antrean 60 detik: jika permintaan belum mulai dalam rentang itu, permintaan dibatalkan agar tidak menunggu tanpa batas.

## API kecil untuk memisahkan Discord dari mesin

Pada 16 Oktober, repositori menambahkan API HTTP lokal. API ini menyediakan endpoint seperti `/health`, `/models`, `/speakers`, dan `/synthesize`. Pemisahan ini membagi dua tanggung jawab: antarmuka Discord menangani interaksi dan menampilkan hasil, sementara layanan inferensi menghasilkan audio.

Pemisahan ini berguna bahkan sebelum membahas serverless. API dapat diuji tanpa bot. API juga dapat melayani klien selain Discord. Untuk sintesis, handler mencari model, memvalidasi teks, lalu meneruskan opsi ke suara yang dimuat. Responsnya langsung berupa WAV, sementara header melaporkan waktu inferensi.

Antrean tetap memproses permintaan secara berurutan. Ini bukan detail implementasi yang ingin saya sembunyikan: jika layanan menerima pekerjaan melebihi kapasitasnya, latensi akan meningkat. Antrean membutuhkan strategi untuk menghadapi kepenuhan dan anggaran operasional, bukan sekadar menumpuk permintaan.

Pada tahap ini, bot dan API berjalan dalam proses yang perlu dimulai dan dipelihara. Untuk proyek pribadi, cara ini mungkin masuk akal. Namun, saya juga ingin menguji apakah pemrosesan dapat dipindahkan ke fungsi yang dipanggil sesuai kebutuhan.

## Jalur Vercel: kompilasi komponennya alih-alih menjalankan Piper

Repositori [piper-vercel](https://github.com/fox3000foxy/piper-vercel) menjajaki arsitektur lain. Alih-alih memuat modul native, fungsi Vercel menggunakan fonemisator eSpeak yang dikompilasi ke WebAssembly, lalu `onnxruntime-web` dengan backend WASM untuk menjalankan model Piper.

Alurnya menjadi seperti ini:

```text
Teks
  -> eSpeak / piper-phonemize dalam WASM
  -> fonem IPA
  -> ID model
  -> ONNX Runtime Web dalam WASM
  -> sampel PCM
  -> WAV
```

Perbedaan antara "WASM tersedia" dan "paket berjalan begitu saja dalam fungsi serverless" ternyata membutuhkan pekerjaan tambahan. Paket fonemisasi juga menyertakan bridge native `.node`, yang tidak sesuai dengan runtime tujuan. Karena itu, kode menggunakan antarmuka WASM tanpa memuat bridge tersebut, menginisialisasi data eSpeak secara eksplisit, dan menyalin pohon direktori datanya ke `/tmp`, yang dapat ditulisi di lingkungan ini.

Riwayat proyek menunjukkan tahapan yang dilalui: inferensi Piper pertama dalam WASM, penggunaan fonemisator WASM saja, penambahan data eSpeak lengkap, lalu dukungan untuk beberapa suara dan model. Berkas WASM dan data fonemisasi disertakan dalam bundel fungsi. Sementara itu, model dicari melalui katalog dan diunduh dari Hugging Face saat diperlukan.

Kode mempertahankan sesi ONNX di memori dengan cache LRU yang dibatasi untuk dua suara. Jadi, penggunaan memorinya tidak tak terbatas, dan fungsi yang baru menyala mungkin perlu mengunduh serta menginisialisasi model sebelum melakukan sintesis. Dalam lingkungan dengan masa hidup yang berubah-ubah, cache memori hanyalah optimasi sementara: cache mempercepat permintaan saat hangat, tetapi kita tidak boleh menganggapnya akan bertahan pada setiap pemanggilan.

Konversi PCM ke WAV juga dilakukan di API. Prosesnya membuat header RIFF, format mono 16-bit, dan frekuensi sampel yang berasal dari konfigurasi model. Implementasi ini tidak menghasilkan audio secara streaming: inferensi membuat hasilnya terlebih dahulu, lalu handler mengirimkan berkas lengkap.

## Worker untuk menerima interaksi Discord

Komponen ketiga adalah [piper-interactions-worker](https://github.com/fox3000foxy/piper-interactions-worker), Cloudflare Worker dengan Hono. Alih-alih mempertahankan koneksi Gateway, integrasinya menggunakan URL Interaction Endpoint Discord. Discord mengirimkan peristiwa HTTP ke Worker.

Verifikasi Ed25519 merupakan bagian pentingnya. Worker membaca body mentah dan header tanda tangan, lalu memverifikasi tanda tangan dengan kunci publik Discord sebelum mem-parsing dan menangani interaksi. Langkah ini memungkinkan Worker menolak permintaan yang tidak berasal dari mekanisme bertanda tangan yang diharapkan. Namun, langkah tersebut tidak menggantikan perlindungan terhadap rahasia konfigurasi lain, seperti token aplikasi atau akses ke API inferensi.

Untuk sebuah perintah, Worker segera membalas dengan tanda terima yang ditangguhkan, lalu memulai pekerjaan berikutnya menggunakan `waitUntil`. Worker mengambil definisi model dari API, mengirimkan teks dan parameter ke endpoint sintesis, menerima byte WAV, lalu mengubah balasan Discord melalui webhook-nya. Dalam arsitektur ini, Worker tidak menjalankan modelnya sendiri. Worker mengatur API sintesis yang di-host di Vercel.

```text
Discord
  | POST bertanda tangan
  v
Cloudflare Worker
  | verifikasi Ed25519
  | tanda terima cepat
  +-----------------------> API Vercel
                               | fonemisator WASM
                               | ONNX Runtime Web
                               v
                            audio WAV
  <--------------------- Worker memperbarui pesan
```

Respons `/models` dan `/dataset` dapat dibagi ke beberapa halaman menggunakan tombol. Status halaman dikodekan dalam `custom_id` tombol, bukan disimpan di sesi aplikasi persisten. Meski begitu, riwayat tidak sepenuhnya hilang: hasilnya berisi jejak yang dikodekan dengan karakter tak terlihat. Tombol "Stats" dapat menguraikannya untuk menampilkan informasi seperti model, speaker, sejumlah parameter, dan durasi keseluruhan.

Idenya menarik, tetapi perlu dijelaskan dengan tepat. Ini bukan basis data persisten dan bukan teknik privasi. Informasi dibawa di dalam konten interaksi dan tetap terkait dengan pesan Discord. Mekanisme ini menghindari penyimpanan tabel sesi untuk status tampilan di sisi Worker.

## Kaitannya dengan eksperimen serverless lainnya

Arsitektur ini mengingatkan saya pada [Konosuba RPG](/blog/konosuba-rpg), yang saya ceritakan di artikel lain. Dalam kedua kasus, Discord dapat mengirim interaksi HTTP bertanda tangan ke sebuah endpoint, dan aplikasi tidak bergantung pada proses yang terus-menerus mempertahankan koneksi Gateway. Kedua proyek ini menunjukkan cara membangun interaksi tanpa status aplikasi persisten untuk setiap klik.

Perbandingannya berhenti ketika kebutuhan keduanya berbeda. Konosuba RPG menghitung ulang status pertarungan dan membuat gambar; PiperBot meminta inferensi audio dari layanan lain lalu mengirimkan berkas. Saya tidak mengklaim Konosuba RPG menggunakan PiperBot atau pipeline TTS ini. Ini analogi arsitektur seputar interaksi HTTP, bukan ketergantungan teknis antara kedua proyek.

## Kompromi serverless

Serverless mengubah bentuk infrastruktur, bukan batasan fisiknya. Fungsi yang baru menyala perlu memuat lingkungannya, mungkin mengambil model, lalu menginisialisasi mesin WASM. Fungsi yang hangat dapat menggunakan kembali cache memori, tetapi perilaku ini bukan penyimpanan yang terjamin. Model berukuran besar juga dapat menambah waktu unduh, kebutuhan memori, dan ukuran artefak.

Kita juga perlu memikirkan konkurensi. Versi native pertama secara eksplisit mengurutkan sintesis dalam FIFO. Pada API serverless, cache suara dan fungsi inferensi berada di lingkungan yang mungkin digunakan kembali, tetapi jangan mengubah fakta itu menjadi janji bahwa semua permintaan akan diserialkan secara global atau berbagi memori antarinstans. Platform dapat membuat beberapa instans independen, dan kuota serta batas setiap paket tetap berlaku.

Karena itu, saya tidak ingin menyajikan susunan ini sebagai infrastruktur gratis dan tak terbatas. Paket gratis membuat eksperimen lebih mudah diakses, tetapi memiliki anggaran, ketentuan, dan batas yang dapat berubah. Model yang diunduh menggunakan jaringan, eksekusi menggunakan komputasi, dan Discord memiliki batas respons serta ukuran lampirannya sendiri.

Perlindungan data juga perlu dipertimbangkan. Dalam alur serverless, teks yang akan disintesis melewati API Vercel, yang meneruskannya ke mesin. Jangan mengirimkan data sensitif ke sana tanpa meninjau penerapan, log, dan ketentuan penyedia. Fungsi yang berumur singkat tidak dengan sendirinya menjamin bahwa konten tidak pernah dicatat ke log.

## Hal yang saya sukai dari proyek ini

PiperBot menyatukan berbagai keputusan berbeda di sekitar gagasan sederhana: memungkinkan orang menjelajahi suara komunitas dan langsung mencobanya di Discord. Proses native persisten menunjukkan manfaat mempertahankan model dalam keadaan termuat. API HTTP menunjukkan cara memisahkan antarmuka dari mesin. Prototipe Vercel menunjukkan bahwa bridge native dapat diganti dengan komponen WebAssembly, dengan konsekuensi jalur integrasi yang berbeda. Worker menunjukkan bahwa bot dapat menangani interaksi tanpa mempertahankan koneksi permanen.

Ketiganya bukan versi yang bisa saling menggantikan. Versi native adalah bot TypeScript dengan dependensi runtime persisten. API lokal menambahkan titik integrasi. Versi Vercel/Cloudflare membagi pemrosesan ke beberapa layanan. Setiap opsi menggeser kompromi: memori, cold start, unduhan model, pemeliharaan, dan visibilitas data.

Saya lebih suka menunjukkan kompromi tersebut daripada menjual slogan "serverless". Arsitektur tanpa server aplikasi permanen memang praktis, tetapi fungsi tetap membutuhkan komputasi, model harus berasal dari suatu tempat, dan seseorang harus memelihara semuanya.

Untuk mengikuti berbagai bagian proyek ini, berikut repositorinya: [PiperBot](https://github.com/fox3000foxy/piperbot), [API sintesis Vercel](https://github.com/fox3000foxy/piper-vercel), dan [endpoint Discord Cloudflare](https://github.com/fox3000foxy/piper-interactions-worker). Riwayat pada 15 dan 16 Oktober, lalu 14 November, menunjukkan bahwa arsitektur ini tidak muncul sekaligus. Justru perjalanan eksperimen itulah yang menarik bagi saya.
