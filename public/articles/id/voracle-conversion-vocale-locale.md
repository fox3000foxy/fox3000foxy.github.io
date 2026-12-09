---
title: "Voracle: konversi suara secara lokal, dari laboratorium ke Android dan Chromium"
description: "Bagaimana saya melanjutkan riset audio Flamingo menjadi konversi suara lokal dengan MeanVC2, Vocos, Android, dan Chromium."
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
author_sig: "2Ue1Oac/XNCd/myvk5V/MbiTW5JaD6kzPygL2K65Tr21YwsQJdmtSIxlYju5rJUgZkkfQHhMbI2W+WYWjQJYMw=="
---

Filter suara mungkin tampak sederhana dari luar: pilih suara, bicara, lalu suara berubah. Namun, antara model yang menghasilkan WAV dan konversi langsung yang nyaman didengar, ada banyak hal yang harus diselaraskan: frekuensi sampel, jendela pemrosesan, status model yang berulang, buffer, perangkat audio, dan batasan platform.

[Voracle](https://github.com/fox3000foxy/Voracle) adalah proyek saya untuk mengeksplorasi konversi suara secara lokal di Android dan Chromium. Proyek ini bertumpu pada riset yang saya ceritakan dalam [artikel tentang Flamingo](/blog/comment-j-ai-reconstruit-les-filtres-vocaux-discord), tetapi kedua proyek ini perlu dibedakan. Flamingo berupaya menemukan dan mengintegrasikan filter suara yang berkaitan dengan Discord. Voracle adalah aplikasi konversi lokal dengan mesin MeanVC2 dan vocoder Vocos dalam versi yang dijelaskan oleh repositori publiknya.

Perbedaan ini penting. Menggunakan kembali gagasan, metode pengujian, atau pengalaman dari proyek lain tidak berarti model, suara, dan pipeline-nya sama. Saya ingin menjelaskan Voracle berdasarkan fungsinya dan bagian yang masih eksperimental, tanpa mengklaim tingkat kesetiaan yang tidak pernah dijanjikannya.

## Tujuannya: proses tetap di perangkat

![Pipeline audio lokal Voracle: blok mikrofon melalui prapemrosesan, MeanVC2, Vocos, lalu buffer keluaran.](assets/editorial/voracle-architecture.svg)

*Android dan Chromium berbagi tahap umum, tetapi memakai jalur audio khusus platform.*


Janji utama Voracle adalah inferensi audio dilakukan secara lokal. Mikrofon memasok audio ke mesin yang terpasang di perangkat, lalu sampel yang telah diubah dikirim kembali ke monitoring atau ke masukan audio yang disediakan oleh platform.

Dengan demikian, setiap potongan suara tidak perlu dikirim ke server jarak jauh untuk dikonversi. Ini menarik dari segi latensi, eksperimen offline di Android, dan pengurangan transfer audio. Namun, bukan berarti tidak ada unduhan sama sekali: ekstensi Chromium mengunduh model saat pertama kali digunakan dan menyimpannya dalam cache browser yang tervalidasi.

Gambaran umum alurnya seperti ini:

```text
Mikrofon
   |
   v
penangkapan audio dan blok berkelanjutan
   |
   v
prapemrosesan dan ekstraksi fitur
   |
   v
konversi MeanVC2 dengan profil suara
   |
   v
vocoder Vocos dan rekonstruksi
   |
   v
buffer keluaran -> monitoring atau perangkat virtual yang kompatibel
```

Pipeline dapat berbeda menurut klien. Mesin native Android, ekstensi Chromium, dan studio Web eksperimental belum tentu menggunakan filter, resampler, atau strategi buffer yang sama. Arsitektur yang serupa tidak berarti perilakunya identik sampai ke setiap bit.

## Pekerjaan yang dimulai bersama Flamingo

Dalam [artikel tentang Flamingo](/blog/comment-j-ai-reconstruit-les-filtres-vocaux-discord), saya menjelaskan tantangan memahami filter audio, membandingkan hasil, dan mengubah eksperimen riset menjadi integrasi yang dapat digunakan. Salah satu pelajaran terpenting adalah bahwa hasil suara saja tidak cukup untuk membuktikan sistem berjalan secara real-time atau mereproduksi referensi dengan tepat.

Sebuah WAV bisa terdengar masuk akal, tetapi menyimpan ketidakselarasan antarblok. Benchmark bisa menunjukkan waktu rata-rata yang baik, tetapi tetap mengalami putus-putus saat diputar. Kemiripan yang terdengar oleh telinga bisa menarik, tetapi tidak membuktikan bahwa implementasi aslinya telah dibuat ulang.

Voracle meneruskan kehati-hatian metodologis tersebut, tetapi tidak berupaya memulihkan pipeline neural asli Discord. Profil suara serta model MeanVC2/Vocos merupakan backend yang berbeda. Tujuan proyek ini adalah menyediakan konversi suara yang dapat digunakan dalam batasan platformnya, bukan menyatakan setiap suara sama persis dengan filter historis tertentu.

## Mengapa Android dan Chromium?

Saya menyukai proyek yang membuat pengalaman audio dapat diakses tanpa mengharuskan setiap orang memasang server Python yang rumit. Android dan Chromium menyediakan dua lingkungan yang sangat berbeda untuk mencapai hal itu.

Di Android, mesin C++ terintegrasi ke dalam aplikasi. README menjelaskan penangkapan mono 48 kHz dalam blok 20 ms, inferensi CPU, dan layanan latar depan untuk menjaga aliran audio tetap berjalan saat status aktivitas berubah. Aplikasi dapat memonitor hasilnya secara lokal. Aplikasi juga menyediakan pengaturan yang memengaruhi pemrosesan dan pemutaran, seperti volume, parameter konversi, dan pengurangan noise, bergantung pada versinya.

Di Chromium, ekstensi dapat bertindak sebagai mikrofon virtual di tingkat browser untuk situs yang memungkinkan pengguna memilih masukan audio secara eksplisit. Ini bukan perangkat global di seluruh sistem. Ekstensi perlu diekstrak ke lokasi stabil, mode pengembang harus diaktifkan untuk memuatnya, izin mikrofon harus diberikan, lalu Voracle dipilih di situs terkait. Kompatibilitas juga bergantung pada situs dan cara situs tersebut mencantumkan masukan audio.

Rincian ini mungkin tidak semenarik diagram model, tetapi menentukan apakah seseorang benar-benar dapat menggunakan proyeknya. "Berfungsi di browser" bukan berarti "berfungsi di semua aplikasi komputer".

## Blok audio dan kesinambungan

Suara langsung datang secara terus-menerus, tetapi model bekerja dengan jendela diskret. Sampel yang cukup harus dikumpulkan untuk membentuk sebuah jendela, status antar-pemanggilan harus dipertahankan, dan keluaran perlu direkonstruksi agar tidak terasa seperti dimulai ulang pada setiap blok.

Dalam kode audio Voracle, jalur browser menggunakan AudioWorklet untuk menangkap dan memutar sampel. Pekerjaan konversi dialihkan ke worker, sementara buffer melingkar menyerap perbedaan kecepatan antara masukan dan keluaran. Worklet memantau hal-hal seperti underrun, sampel yang hilang, dan jumlah audio yang sedang menunggu.

Prebuffer adalah kompromi. Jika terlalu pendek, inferensi yang agak lambat dapat menyebabkan kekurangan data dan jeda yang terdengar. Jika lebih panjang, pemutaran lebih stabil tetapi latensi meningkat. Penyesuaian kecepatan yang sangat kecil dapat membantu buffer kembali ke sasaran, tetapi tidak bisa menggantikan inferensi yang cukup cepat atau pemrosesan yang mempertahankan batas blok dengan benar.

Mesin ini juga menyimpan informasi yang melintasi beberapa pemanggilan: cache model, konteks audio terkini, overlap jendela, dan status vocoder. Terlalu sering meresetnya dapat merusak kesinambungan. Sebaliknya, jika status tersebut dipertahankan secara tidak konsisten, dua sesi atau konfigurasi bisa tercampur. Inilah salah satu alasan pergantian suara, model, atau parameter perlu diperlakukan sebagai transisi pipeline, bukan sekadar mengganti label di antarmuka.

## RTF: berguna, tetapi belum cukup

Untuk mengukur performa audio, saya menggunakan RTF, atau *Real-Time Factor*. Prinsipnya adalah membagi waktu komputasi dengan durasi audio yang diproses. RTF 0,5 berarti satu detik audio membutuhkan kira-kira setengah detik komputasi dalam kondisi pengukuran tersebut. RTF di bawah 1 umumnya diperlukan untuk mengikuti waktu nyata, tetapi tidak menjamin pemutaran yang lancar.

Kita perlu memperhitungkan latensi sebelum sampel pertama, sebaran waktu pemrosesan, prebuffer, jeda runtime, dan tugas lain yang berjalan bersamaan di ponsel. Mesin dengan RTF rata-rata 0,8 tetap bisa mengalami lonjakan yang melampaui waktu yang tersedia untuk memproses sebuah blok. Skor bagus pada satu berkas penuh juga tidak menunjukkan perilaku aplikasi saat layar mati atau ketika sistem mengatur akses mikrofon.

Server native menampilkan ukuran waktu pemrosesan dan RTF untuk blok audio, sehingga gejala ini lebih mudah diamati. Angka tersebut bergantung pada model, jumlah langkah, perangkat, dan konfigurasi. Karena itu, saya tidak menyajikannya sebagai janji "konversi real-time di ponsel apa pun".

Kesinambungan juga merupakan sifat perseptual. Kita perlu mendengarkan bunyi awal kata, jeda, perubahan nada, dan transisi antarblok. Nuansa seperti inilah yang saya pelajari untuk dianggap serius selama eksperimen Flamingo.

## Eksperimen WASM: sebuah jalur, bukan jaminan kesetaraan

Repositori ini juga memuat pekerjaan seputar studio WebAssembly. Pendekatan ini menarik karena menjalankan graf ONNX di browser tanpa memerlukan instalasi native konvensional. Studio memuat worker khusus, menjalankan tahap-tahap model, lalu menghubungkan hasilnya ke antarmuka monitoring.

Namun, dokumentasi repositori menyatakan dengan jelas bahwa varian ini masih eksperimental. Filter masukan dan resampling keluaran tidak sama dengan yang digunakan mesin native, dan kesetaraan audio dengan mesin tersebut belum diverifikasi. Probe WASM dapat menjalankan beberapa graf secara terpisah dengan masukan sintetis dan memeriksa apakah hasilnya berupa angka yang valid. Ini memastikan graf menghasilkan angka yang dapat digunakan dalam pengujian tersebut. Namun, pengujian itu sendiri tidak memvalidasi konversi lengkap, kesetiaan akustik, ataupun pengalaman mikrofon langsung yang identik dengan mesin C++.

Saya suka mengingatkan adanya perbedaan ini: "model berjalan dalam WASM" adalah satu tahap; "seluruh pipeline berfungsi seperti versi native" adalah tahap yang lain. Status streaming, resampling, rekonstruksi vocoder, buffer, dan fixture audio terkontrol perlu disambungkan sebelum kesimpulan yang lebih luas dapat dibuat.

## Batas mikrofon virtual di Android

Android menghadirkan batasan lain yang lebih kentara: sistem mengatur akses mikrofon dan persaingan antar-aplikasi. Aplikasi dapat menangkap suara dan memutarnya secara lokal, tetapi memasukkan mikrofon virtual ke aplikasi lain bukan kemampuan umum yang tersedia dengan cara yang sama di semua perangkat.

Repositori ini menjelaskan jalur virtual eksperimental untuk perangkat Samsung tertentu, menggunakan Shizuku dan aksi eksplisit untuk mempersiapkan lalu memulai aliran. Bahkan dalam konteks ini, Android dapat mengatur sesi penangkapan sedemikian rupa sehingga penangkapan bersamaan tidak diizinkan. README memperingatkan bahwa jalur ini tidak dijamin berfungsi di setiap perangkat yang sekilas tampak kompatibel.

Karena itu, fitur ini tidak boleh digambarkan sebagai keluaran audio sistem yang berlaku universal. Monitoring lokal adalah fitur yang berbeda. Jalur mikrofon virtual bersifat eksperimental dan bergantung pada perangkat serta kebijakan penangkapannya, dan tidak menghapus batasan tersebut. Headset tetap disarankan saat mencoba monitoring untuk menghindari umpan balik akustik.

## Model, cache, dan distribusi

Model merupakan bagian penting dari pengalaman ini. Pada ekstensi Chromium, penggunaan pertama mengunduh sekitar 176 MiB model dari GitHub. Berkas kemudian digunakan kembali dari cache lokal dan checksum-nya diverifikasi. Cara ini lebih praktis daripada meminta pengguna mengunduh setiap model secara manual, tetapi memerlukan unduhan awal yang cukup besar.

Versi Android yang dirilis menyertakan model di dalam APK, sehingga dapat digunakan offline setelah dipasang. Kemudahan ini membuat ukuran paket lebih besar. Untuk build dari sumber, model dan embedding yang diharapkan mesin perlu disiapkan. Graf, suara, embedding, dan pustaka pihak ketiga dapat memiliki lisensi berbeda. Periksa pemberitahuan lisensinya sebelum mendistribusikan ulang berkas.

Repositori publik menyediakan kode untuk mesin native, aplikasi Android, ekstensi Chromium, katalog, dan eksperimen Web. Repositori juga menjelaskan kehati-hatian saat merilis dan batas kompatibilitas. Menurut saya, aksesibilitas perangkat lunak tidak boleh disamakan dengan hak otomatis untuk mendistribusikan ulang setiap bobot model.

## Yang sudah dirilis dan yang masih perlu dijelajahi

Voracle tersedia untuk umum dan menyediakan panduan instalasi konkret untuk Android dan Chromium. Repositori dan rilisnya dapat dilihat di [GitHub](https://github.com/fox3000foxy/Voracle). Namun, hal ini tidak berarti semua pendekatan yang ada di pohon kerja telah tervalidasi sebagai fitur.

Klien Chromium yang dirilis dapat menggunakan mikrofon virtual di tingkat browser, dengan batas pemilihan dan kompatibilitas yang telah disebutkan. Aplikasi Android menyediakan konversi dan monitoring lokal pada perangkat yang dituju; APK awalnya ditandatangani untuk debug, bukan paket Play Store bertanda tangan produksi. Perutean virtual Samsung tetap merupakan eksperimen bersyarat.

Studio WASM mandiri juga dinyatakan eksperimental. Probe yang menjalankan graf satu per satu bukan validasi pipeline secara lengkap. Varian native dan WASM tidak otomatis memiliki kualitas, latensi, atau perilaku buffer yang sama.

Saya lebih suka memisahkan hal-hal tersebut dengan jelas. README yang membedakan apa yang sudah tersedia dari apa yang masih dikerjakan memberi dasar yang lebih baik bagi siapa pun yang ingin menguji, berkontribusi, atau memilih solusi lain. Ini memang kurang sensasional dibandingkan janji mutlak, tetapi jauh lebih berguna.

## Eksperimen lokal yang terus berkembang

Hal yang saya sukai dari Voracle adalah tantangan merangkai pipeline audio modern di lingkungan sehari-hari. Kita dapat mempelajari komponennya, menguji mesin native, membandingkan aplikasi Android, dan memeriksa eksperimen browser. Keputusannya tidak tersembunyi di balik API konversi jarak jauh: semuanya ada di kode publik, dan inferensi utamanya berlangsung secara lokal.

Proyek ini tidak menghilangkan kompromi. Model membutuhkan ruang, ponsel memiliki sumber daya terbatas, browser menetapkan aturan penangkapan, dan Android tetap mengendalikan mikrofon. Layanan hosting dan unduhan juga memiliki batas. "Open source" bukan berarti "infrastruktur tanpa batas" atau "semua model bebas dari segala ketentuan".

Bagi saya, visinya tetap menggugah: membuat konversi suara lebih mudah diakses, menjaga pemrosesan tetap lokal sebisa mungkin, dan mendokumentasikan apa yang benar-benar berfungsi. Pengalaman dari Flamingo menjadi pelajaran yang berharga, tetapi Voracle kini merupakan proyek terpisah dengan mesin, antarmuka, dan batasannya sendiri.

Kode sumber, dokumentasi, dan rilis tersedia di [fox3000foxy/Voracle](https://github.com/fox3000foxy/Voracle). Untuk memahami titik awal riset audio saya, baca juga [artikel tentang Flamingo](/blog/comment-j-ai-reconstruit-les-filtres-vocaux-discord).
