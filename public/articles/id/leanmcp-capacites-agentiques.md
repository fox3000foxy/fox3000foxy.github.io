---
title: "LeanMCP: memberi kemampuan agentik kepada AI tanpa menyerahkan kunci sistem"
description: "Mengapa saya memulai dengan server MCP Python, lalu menulis ulang dalam C++20: arsitektur, sesi, worker terbatas, dan batas keamanan."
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
author_sig: "uaMSbnc+ZkzaiTVdsfM0Bzck0XMW+8x9z6ogZu4SUBjnR5ebcsSaI2O0M3idM5i0nslWvaBpqO/aiGgV5RYS0w=="
---

AI yang bisa menjelaskan perintah Linux itu praktis. AI yang bisa memeriksa keadaan mesin dan menjalankan beberapa operasi yang sudah ditentukan adalah jenis alat yang berbeda. Tujuan awal saya nyaris paradoks: memberi AI kemampuan agentik tanpa memasang kumpulan alat khusus di klien. [Model Context Protocol](https://modelcontextprotocol.io/) memungkinkan kemampuan ini ditempatkan di server tersendiri. Itulah gagasan di balik [LeanMCP](https://github.com/fox3000foxy/LeanMCP): menghubungkan asisten yang kompatibel dengan MCP ke diagnostik Linux tanpa langsung memberinya shell tanpa batas.

Saya memulai dengan pertanyaan sederhana: bisakah AI dibuat lebih berguna pada mesin sungguhan tanpa menjadikan server sebagai pintu belakang? Jawabannya bukan, "cukup gunakan MCP". Protokol ini menyediakan antarmuka untuk menemukan dan memanggil alat. Izin, autentikasi, batas eksekusi, dan pemilihan alat tetap harus dirancang.

Proyek ini masih eksperimental. Saya lebih suka mengatakannya sejak awal, karena jarak antara demo yang menarik dan layanan yang siap diekspos ke Internet sangatlah jauh.

## Memberi alat, tetapi alat apa?

![Arsitektur LeanMCP: permintaan MCP terautentikasi memilih tindakan eksplisit dengan perintah tetap dan worker terbatas.](assets/editorial/leanmcp-architecture.svg)

*Batas worker membatasi sumber daya, tetapi bukan sandbox.*


Kata "agentik" bisa memberi kesan bahwa AI tiba-tiba mendapat akses umum ke komputer. Padahal belum tentu demikian. Server MCP dapat mengumumkan daftar fungsi yang eksplisit, masing-masing dengan parameter dan cakupan yang sudah ditentukan. Klien kemudian dapat meminta salah satunya untuk dijalankan.

Untuk LeanMCP, titik awalnya adalah diagnostik mesin Linux. Informasi yang dapat ditampilkan antara lain ruang disk, memori, kernel, proses, layanan tertentu, serta keadaan mesin virtual jika perintah terkait tersedia. Daftar perintah bawaan mengubah nama aksi yang dikenal menjadi program dan argumen tertentu. Model ini sangat berbeda dari meneruskan string sembarang ke `/bin/sh`.

```text
Asisten
   |
   | permintaan MCP terautentikasi
   v
LeanMCP
   |
   +--> alat diagnostik yang tercantum secara eksplisit
   |
   +--> respons terstruktur
```

Jadi, server tidak menebak arti "periksa mesin". Server menyediakan operasi bernama yang implementasinya dapat ditinjau. Ini batas yang berguna: asisten memilih dari kemampuan yang tersedia, tetapi server tetap bertanggung jawab menentukan apa yang diterima dan bagaimana menjalankannya.

## Prototipe pertamanya dibuat dengan Python

Kisahnya dimulai dari versi Python yang menggunakan FastMCP dan Uvicorn. Versi ini memungkinkan saya merangkai transport HTTP, pengelolaan MCP, dan alat diagnostik nyata dengan cepat. Repositori acuan tetap menjadi prototipe terpisah tanpa riwayat Git publik yang bisa digunakan, jadi rincian tahap pertama ini berasal dari kode dan README-nya, bukan kronologi commit.

Versi ini menggunakan Streamable HTTP, URL `/mcp`, dan token yang dikirim sebagai parameter kueri. Server membandingkan token tersebut dan dapat menyediakan beberapa alat: mencantumkan perintah, menjalankan aksi yang sudah ditentukan, memeriksa item sementara, serta menawarkan pembersihan dengan pratinjau. Alat shell sembarang tersedia sebagai opsi yang harus diaktifkan secara eksplisit, disertai peringatan jelas tentang hak aksesnya.

Prototipe ini juga mengungkap tantangan operasional: proses Python dan lingkungan dependensinya memakan cukup banyak memori untuk layanan yang sebagian besar hanya menunggu permintaan. Dalam salah satu pengamatan historis, RSS gabungan Python dan `uv` mendekati 97 MiB. Angka ini menggambarkan instalasi dan pengamatan tersebut, bukan aturan umum tentang Python atau perbandingan terkontrol antarpenerapan. Namun, angka itu cukup untuk membuat saya ingin mencoba versi native yang lebih kecil.

Tujuannya bukan membuktikan bahwa C++ selalu lebih baik. Saya terutama ingin memahami apa yang benar-benar dibutuhkan server, membatasi dependensi runtime, dan melihat apakah implementasi yang lebih langsung lebih cocok untuk peran layanan Linux kecil.

## Penulisan ulang dalam C++20

Repositori publik [LeanMCP](https://github.com/fox3000foxy/LeanMCP) memuat implementasi C++20 yang antara lain menggunakan json-c dan OpenSSL. Server membuka socket lokal, menangani permintaan HTTP, memeriksa token, lalu berkomunikasi menggunakan JSON-RPC/MCP. Kodenya singkat dibandingkan tumpukan web Python lengkap, tetapi "singkat" tidak otomatis berarti "aman" atau "lengkap".

Biner native yang diamati di pohon kerja berukuran sekitar 136 KiB. Ini ukuran satu executable tertentu yang dibuat dengan konfigurasi tertentu. Angka itu bukan ukuran keseluruhan instalasi, juga bukan ukuran pustaka bersama, berkas konfigurasi, perintah sistem yang dipanggil, atau alat pengembangan. Angka 9,3 MiB untuk RSS native berasal dari pengukuran historis dan jangan disamakan dengan ukuran biner tersebut. Keduanya menjawab pertanyaan yang berbeda.

![Pengamatan RSS historis LeanMCP: Python dengan uv mendekati 97 MiB dan C++ native diamati pada 9,3 MiB.](assets/editorial/leanmcp-rss-observations.svg)

*Ini bukan pengukuran terkontrol atau perbandingan setara.*

Demikian pula, pengamatan memori Python dan C++ bukan benchmark yang dapat direproduksi dengan kondisi "semua hal lainnya sama". Versi, proses yang disertakan, pustaka yang dimuat, sesi, dan waktu pengukuran dapat mengubah RSS. Saya menganggapnya sebagai petunjuk yang mendorong pembuatan prototipe, bukan janji peningkatan untuk sembarang penerapan.

Perbedaan penting lainnya adalah server native menjalankan executable berdasarkan path dan argumen eksplisit untuk aksi yang sudah ditentukan. Sejumlah kontrol dibatasi: jumlah koneksi simultan dibatasi, sesi memiliki batas waktu idle, dan tabel sesi memiliki kapasitas maksimum. Batas ini membuat perilaku lebih mudah diprediksi ketika terjadi kesalahan atau permintaan berlebihan. Namun, batas tersebut bukan perlindungan lengkap dari penyerang.

## Sesi MCP bukan hal sepele

Server Streamable HTTP MCP bukan sekadar menerima permintaan JSON lalu mengirimkan JSON kembali. Inisialisasi menegosiasikan versi protokol dan dapat membuat sesi yang harus digunakan kembali oleh klien. Setelah itu, server perlu menangani header, ID sesi, notifikasi, pemanggilan alat, dan respons dalam urutan yang tepat.

Commit publik menceritakan beberapa masalah yang ditemui. Setelah kerangka awal, saya harus memperbaiki penanganan beberapa header `Accept`, menangani Unicode di JSON dengan benar, lalu membatasi pertumbuhan sesi dengan kedaluwarsa dan penghapusan LRU. Perbaikan lain mengatasi pipe yang macet dan worker yang jenuh ketika proses anak tetap membuka file descriptor.

Hal-hal ini mudah diremehkan jika hanya melihat demo tempat `tools/list` berfungsi. Klien sungguhan dapat menggunakan kembali sesi, mengirim permintaan secara bersamaan, terputus di tengah pemrosesan, atau mengirim header dalam bentuk yang tidak terduga. Implementasi harus menangani situasi tersebut dengan baik atau menjelaskan secara terang apa yang belum didukung.

Versi saat ini masih merupakan prarilis eksperimental. README publik masih mencantumkan keterbatasan protokol dan pengujian yang perlu dilengkapi, terutama seputar pembatalan, ketahanan HTTP, dan beberapa skenario pembersihan. Fakta bahwa aplikasi klien resmi atau ChatGPT telah diuji tidak berarti semua klien MCP, semua versi protokol, dan semua konfigurasi kompatibel.

## Worker terbatas bukan sandbox

Saat layanan menjalankan proses, setidaknya ada tiga hal yang perlu dikendalikan: apa yang boleh dijalankan, berapa lama proses boleh berjalan, dan berapa banyak sumber daya yang boleh digunakan. Daftar aksi adalah penghalang pertama. Batas waktu dan batas keluaran mengurangi beberapa risiko proses macet. Jumlah worker yang dibatasi mencegah setiap koneksi memicu thread tanpa batas.

Namun, batas di tingkat aplikasi tidak mengisolasi proses. Alat yang dijalankan LeanMCP mewarisi izin akun yang menjalankan server. Jika akun tersebut dapat membaca berkas, menulis ke direktori, atau mengakses socket lokal, suatu alat berpotensi melakukan hal yang sama. Menjalankan program tanpa hak root adalah praktik baik untuk mengurangi hak istimewa, tetapi itu tidak menciptakan sandbox.

Yang terpenting, opsi shell berbeda sifatnya dari aksi yang telah ditentukan. Jika diaktifkan, perintah yang diterima dijalankan dengan izin akun layanan. Anotasi MCP yang menandai suatu operasi sebagai destruktif atau membuka akses ke dunia luar tidak dengan sendirinya memblokir apa pun. Anotasi itu memberi informasi kepada klien, bukan menggantikan kebijakan otorisasi di sisi server.

Karena itu, saya tidak akan menggambarkan LeanMCP sebagai cara aman untuk mengekspos shell kepada AI. README merekomendasikan transport privat yang tepercaya dan menegaskan bahwa server ini bukan sandbox. Parameter yang dikirim dalam URL juga bisa muncul di log proxy. Token dalam query string tetap merupakan rahasia yang dapat bocor melalui sistem perantara.

## Alat pembersihan perlu kehati-hatian khusus

Pemeriksaan dan penghapusan berkas sementara menunjukkan mengapa antarmuka perlu memperlambat aksi berbahaya. Pada versi Python acuan, alat pembersihan terlebih dahulu meminta pratinjau. Pengguna dapat mengonfirmasi penghapusan setelahnya, dan calon berkas harus memenuhi beberapa kriteria: berkas reguler, dimiliki akun layanan, sudah cukup lama, jumlah hard link sesuai, serta inode dan perangkatnya telah diperiksa.

Meski sudah ada langkah pencegahan tersebut, README mengingatkan bahwa pemeriksaan berkas yang terbuka dengan `lsof` merupakan upaya terbaik. Pemeriksaan ini tidak membuktikan bahwa tidak ada proses lain yang menggunakan target, dan kondisi balapan masih dapat terjadi antara pemeriksaan dan penghapusan. Jadi, jangan merangkumnya sebagai "pembersihan ini aman". Pratinjau membantu mencegah kesalahan, tetapi tidak membuat penghapusan menjadi atomik atau bebas risiko.

Kita juga perlu memperhatikan cakupan operasi sebenarnya: pemeriksaan dapat mencantumkan entri pada tingkat teratas, tetapi ukuran direktori tidak dihitung secara rekursif. Untuk alat yang memanipulasi sistem berkas, penjelasan batas ini sama pentingnya dengan namanya.

## Mengapa menulisnya sebagai perangkat lunak open source?

Menurut saya, membangun antarmuka antara model dan mesin sungguhan itu menarik, tetapi hasilnya hanya berguna jika batas-batasnya terlihat. Protokol MCP mempermudah integrasi. Kode dan alatnya dapat diperiksa. Pengguna bisa memahami kemampuan yang tersedia dan memutuskan apakah tingkat isolasi yang mereka miliki cukup untuk mengaktifkannya.

Ini juga soal aksesibilitas teknis. Server Linux kecil yang dapat dikompilasi secara lokal dan tidak bergantung pada layanan hosted besar mungkin lebih mudah dipelajari, dimodifikasi, dan disesuaikan. Open source tidak menghapus biaya pemeliharaan, risiko, atau keterbatasan perangkat keras. Namun, setidaknya kita dapat memeriksa apa yang terjadi, alih-alih diminta memercayai kotak hitam.

Saya tidak ingin memberi kesan bahwa infrastruktur tidak membutuhkan biaya. Mesin tetap harus mendapat daya, dirawat, dan dilindungi. Paket gratis atau komputer yang sudah tersedia mungkin cukup untuk laboratorium pribadi, tetapi bukan berarti kapasitasnya tak terbatas untuk diberikan kepada semua orang.

## Berikutnya: dari proof of concept menuju sesuatu yang lebih tangguh

Penulisan ulang native ini merupakan latihan yang berguna, tetapi masih ada jarak antara "server merespons" dan "kita bisa memercayakan sebuah mesin kepadanya". Area pengembangan yang jelas mencakup pengujian protokol dengan beberapa klien, perilaku saat dibebani, batas waktu pembersihan, kesalahan jaringan, dan kebijakan akses yang tidak hanya mengandalkan URL rahasia.

Saya juga ingin terus membedakan hal yang dijamin protokol dari hal yang dijamin implementasi. MCP menjelaskan cara mengumumkan dan memanggil alat. MCP tidak secara ajaib membuat perintah aman, menentukan siapa yang berhak menjalankannya, atau mengubah Linux menjadi sandbox.

Bagi saya, justru di situlah eksperimen ini menarik. AI tidak membutuhkan akses penuh agar lebih berguna. Segelintir kemampuan yang dipilih dengan baik, masing-masing didokumentasikan dan dibatasi, sudah cukup untuk membuat diagnostik lebih interaktif. Dan saat cakupannya perlu diperluas, keamanannya juga harus berkembang.

LeanMCP tetap merupakan proyek eksperimental. Gunakan dengan memahami risikonya dan di lingkungan yang sesuai. Repositori publik memungkinkan Anda mengikuti kode dan perkembangannya: [fox3000foxy/LeanMCP](https://github.com/fox3000foxy/LeanMCP).
