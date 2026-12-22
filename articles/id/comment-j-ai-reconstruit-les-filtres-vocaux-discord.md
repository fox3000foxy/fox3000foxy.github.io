---
title: "Saya mencoba menghidupkan kembali filter suara Discord"
description: "Katalog lama yang hampir terlewat, 512 MB model ONNX, modul native yang harus dibedah, berjam-jam pengujian audio, dan akhirnya Flamingo, plugin Vencord yang menghidupkan kembali filter suara Discord yang sudah hilang."
date: 2026-12-09
tags: ["discord", "flamingo", "reverse-engineering", "cpp", "onnx", "vencord", "audio"]
author_pubkey: "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEoFS9I15CAZojXYc6NMqggEYGct9o9b3JnWdXWOtlzgs2lclmqw8adtWgXUeeBMRHvm5LoajQ+OcImaAyA8jwYA=="
author_sig: "9GcAKBWCfELiiphqeAWm4AQry2i77Bd9kYmiA54jG6sdCN8IrCmRD90vPShqmiTF0D4QZ/wM2uiRBMxudvsMQQ=="
---

Beberapa hari yang lalu, saya kembali menyentuh satu ide yang sudah lama saya simpan: **menemukan kembali filter suara lama Discord**. Bukan sekadar membuat ulang antarmuka yang menyerupainya. Saya ingin memahami cara kerjanya dan, kalau memungkinkan, menjalankannya lagi.

![Antarmuka historis filter suara Discord, ilustrasi referensi dari dokumentasi Discord](assets/flamingo/discord-historical-interface.png)

*Antarmuka historis Discord, disimpan sebagai referensi visual. Ini bukan tangkapan layar plugin Flamingo saat ini. Sumber: [Discord Support](https://support.discord.com/hc/en-us/articles/30152512891543-How-to-Use-Voice-Filters-on-Discord).*

Untuk konteks, Discord pernah bereksperimen dengan filter yang mengubah suara secara langsung. Sebagian adalah efek audio klasik, sebagian lainnya memakai model neural. Fitur ini sudah menghilang, tapi saya masih ingat suara-suaranya, pratinjaunya, dan terutama berkas-berkas yang sempat beredar pada masa itu.

![Filter Flamingo: Vencord mengirim blok mikrofon ke mesin native untuk DSP atau backend MeanVC2 terpisah.](assets/editorial/flamingo-architecture.svg)

*Jalur MeanVC2 bukan pemulihan pipeline neural historis Discord.*


Saya mengira bagian tersulit adalah menemukan modelnya. Ternyata, itu baru saja permulaan.

## Katalog yang hampir terlewat

Awalnya, kami mencari berkas ONNX yang keberadaannya sudah kami ketahui, tetapi kami tidak punya URL yang benar maupun inventaris yang bisa dipakai. Lalu kami menemukan kembali pesan lama yang berisi informasi katalog bulan Maret 2025. Barang itu benar-benar yang membuka jalannya pencarian.

Di dalamnya ada pemetaan antara suara-suara dan model-model, dengan referensi ke berkas yang didistribusikan Discord. Dan kejutannya: **beberapa URL masih berfungsi**.

Kami berhasil mengambil empat model:

| Model | Ukuran kira-kira | Fungsi |
| --- | ---: | --- |
| `asr_large` | 383 MB | Mengekstrak karakteristik ucapan |
| `pitch_small_3` | 11,6 MB | Mengestimasi nada suara |
| `energy_small_1` | 5,3 MB | Mengekstrak informasi energi |
| `vocoder_large_2` | 112,4 MB | Merekonstruksi sinyal audio |

Totalnya sedikit lebih dari **512 MB**. Kami sudah mendapatkan sebagian besar potongan teka-teki, tetapi belum cara menyusunnya dengan benar.

Saya juga ingin menyimpan referensi beserta sidik jari SHA-256-nya. Beberapa berkas bisa diverifikasi lewat Wayback Machine, tetapi tidak semua. Tujuannya adalah mendokumentasikan apa yang berhasil kami temukan, bukan mengaku bahwa pengarsipannya sudah lengkap.

## Menemukan kembali mesin aslinya

Model-model saja tidak cukup. Kami harus tahu urutan pemanggilannya, cara menyiapkan audio, cara mengelola state antara dua blok, dan bagaimana Discord memilih sebuah filter.

Dengan menelusuri manifest lama dari `discord-datamining`, kami menemukan distribusi modul `discord_voice_filters` untuk klien Windows milik Discord. Isinya: satu berkas native `.node`, ONNX Runtime, DirectML, dan JavaScript untuk menghubungkannya dengan klien.

Di titik itulah Ghidra masuk ke dalam cerita. Kami mulai membongkar dan mendekompilasi modul untuk memahami fungsinya, konstantanya, dan jalur pemrosesannya. Ini jelas bukan kode sumber aslinya: pseudo-C yang dihasilkan dekompiler tetap merupakan interpretasi atas binernya. Tapi ini memberi titik awal yang sangat konkret.

Kami menemukan antara lain vektor-vektor suara, konstruktor efek DSP, referensi ke filter pengembangan, dan state-state yang berulang pada vocoder. Beberapa nama yang tersembunyi di dalam biner bahkan tidak ada dalam katalog yang dikenal. Itu tidak berarti mereka pernah didistribusikan secara publik, hanya saja mereka ada di versi modul ini.

## Momen ketika kami akhirnya mendengar sesuatu

Kami membangun mesin uji pertama dengan ONNX Runtime, lalu memakai rekaman referensi untuk menghasilkan berkas WAV. **Skye** menjadi salah satu hasil pertama yang bisa didengar.

Masalahnya, berkas WAV yang berhasil dibuat bukan berarti rekonstruksi yang berhasil. Berkas itu bisa punya durasi yang tepat dan suara yang dikenali, sementara tetap sangat berbeda dari filter aslinya. Jadi kami mulai membandingkan tangkapan, spektrum, bentuk gelombang, dan terutama mendengarkan hasilnya.

Ada momen-momen yang cukup absurd. Satu versi **Villain** menghasilkan suara, tetapi hasilnya tidak sesuai dengan yang kami cari. **Ghost** jauh lebih kompleks daripada sekadar reverb. **Space Bunny** tampak dekat pada beberapa pengukuran, tanpa itu cukup untuk membuktikan kesetaraan secara persepsi. Dan beberapa perbandingan bias karena rekamannya saja bahkan tidak sejajar secara waktu.

Ini mengingatkan saya pada satu hal: dalam audio, **benchmark tidak menggantikan pendengaran**. Korelasi atau spektrum rata-rata bisa terlihat menjanjikan, tapi kalau hasilnya terdengar salah, ya terdengar salah.

## Delapan efek DSP dan tujuh suara neural

Pada akhirnya kami membagi pekerjaan ke dalam **15 filter**: delapan efek DSP dan tujuh suara neural. Untuk DSP, tujuannya adalah merekonstruksi pemrosesannya dalam C++, dengan pengujian yang bisa direproduksi. Untuk suara, kami juga harus menangani biaya model, pemuatan, latensi, dan kontinuitas audio.

Kami banyak merenungkan soal determinisme. Untuk membandingkan fungsi hasil rekonstruksi dengan referensinya, mendapatkan keluaran yang persis sama bisa sangat berguna. Tapi membekukan perilaku tertentu secara artifisial di dalam mesin akhir justru bisa menurunkan kualitas hasilnya. Jadi kami memisahkan kebutuhan pengujian dari kebutuhan pendengaran yang sesungguhnya.

Hal yang sama berlaku untuk performa. **RTF di bawah 1** berarti kita memproses satu detik audio dalam waktu komputasi kurang dari satu detik, tapi itu tidak menjamin pengalaman langsung yang baik. Perputusan sesaat, proses mulai, buffer, dan transisi antar blok sama pentingnya. Kami bereksperimen dengan thread, pramuat model, dan beberapa backend.

## Bagaimana kalau dijadikan plugin Discord sungguhan?

Pada satu titik, punya WAV demonstrasi saja tidak lagi cukup. Saya ingin memilih filter langsung dari Discord, mendengar pratinjaunya, dan memakainya sungguhan di mikrofon.

Jadi kami beralih ke integrasi **Vencord**. Ini berarti bekerja pada perekaman PCM, injeksi ke jalur audio, interaksi dengan WebRTC, antarmuka menu mikrofon, dan server native yang bertugas memproses sampel.

Rintangan besar pertama adalah membuat efek DSP berjalan. Untuk suara neural, kami akhirnya memilih backend **MeanVC2** yang terpisah daripada bergantung pada pipeline neural asli Discord. Ini pembedaan yang penting: proyek ini memulihkan pengalaman filternya, tetapi mesin neural saat ini bukan replika persis dari mesin historisnya.

Kami juga mengotomatiskan instalasi: unduhan runtime yang sesuai platform, verifikasi SHA-256, instalasi sumber daya yang diperlukan, dan penggunaan ulang berkas yang sudah ada. Idenya adalah menghindari memaksa orang merakit manual semua model dan biner sebelum mencoba pertama kali.

## Bug di menit terakhir, tentu saja

Tepat sebelum publikasi, suara neural berjalan di Windows, tetapi beberapa efek DSP membuat server native keluar dengan **kode 3**. Masalahnya bukan di Space Bunny itu sendiri.

Server mencoba memuat **Skye saat startup**, bahkan ketika kami hanya menginginkan satu efek DSP. Padahal model neural lama Discord tidak lagi diunduh oleh penginstal, karena suara kini memakai MeanVC2. Akibatnya, server berhenti bahkan sebelum sempat memproses satu efek pun.

Perbaikannya pada akhirnya cukup sederhana: tidak lagi menginisialisasi mesin neural historis di server itu dan memuat DSP yang diminta tepat pada saat dipakai. Ini jenis bug yang tampak sederhana begitu ketemu, tapi bisa memakan banyak waktu kalau kita lebih dulu menoleh ke filter yang gagal.

## Sabtu 5 Desember: membuat modul aslinya berbicara

Hari Sabtu, kami menghabiskan sebagian besar waktu untuk menjawab satu pertanyaan yang cukup dasar: **bagaimana mendapatkan keluaran audio dari modul Discord yang asli tanpa harus punya Discord di sekitarnya?** Di atas kertas, cukup memuat `.node` dan memanggil fungsi yang diekspos. Dalam praktiknya, modul itu menuntut seluruh lingkungan Electron dan dependensi native tertentu.

Kami mencoba beberapa jalur di bawah Wine, menelusuri pemanggilan N-API, mencari cara menginisialisasi katalog, dan memahami mengapa beberapa eksekusi berhenti dengan kode `-3`. Kami harus melakukan modifikasi tanda tangan dan memakai mode CPU untuk mendapatkan lingkungan yang bisa dipakai. Tujuannya bukan mendistribusikan biner yang dimodifikasi itu, melainkan membangun sebuah **oracle**, yaitu referensi untuk membandingkan mesin kami kelak.

Sinyal PCM pertama yang tidak senyap setelah memilih Skye menjadi tonggak yang sesungguhnya. Tapi keluarannya belum andal. Beberapa pengujian melewati 10 ms komputasi untuk jendela audio 10 ms. Artinya, kami menumpuk keterlambatan. Dan ketika pemrosesan dilakukan secara asinkron, mengukur hanya waktu pemanggilan di sisi JavaScript tidak menceritakan banyak hal.

Kami akhirnya merekam delapan efek DSP asli pada satu berkas referensi yang sama, **Record 17**, dengan mengalirkan data ke modul dalam blok 480 sampel pada 48 kHz. Itu setara dengan 10 ms audio per blok. Untuk memastikan perekaman yang andal, harness dengan sengaja memberi jeda 25 ms antar blok. Keluarannya bisa didengar, tapi itu sama sekali tidak membuktikan bahwa kami bisa menjalankannya secara real-time.

Nada halus ini muncul terus sepanjang proyek: berkas audio yang benar tidak berarti kami punya mesin yang siap untuk panggilan Discord.

## Rekonstruksi pertama: banyak WAV, banyak jalan buntu

Di awal, kami terutama berusaha merekonstruksi satu efek yang dikenali telinga. **Robot**, yang juga kami sebut DR01D, melewati beberapa versi sebelum mendapatkan hasil yang meyakinkan. Versi kelima diterima saat diuji dengan pendengaran. Padahal kami tahu generator pseudo-acak dan beberapa resonatornya belum jadi milik modul native.

**Deep Fried** menyusul. Kali ini hampir kebalikannya: hasilnya tampak berjalan dengan cepat, tetapi level keluarannya terlalu tinggi. Pada WAV referensi, kami mengukur RMS sekitar 0,627 dan puncak mendekati 0,99. Tidak ideal kalau kita ingin menyisakan ruang yang nyaman sebelum saturasi. Kami menyimpannya sebagai prototipe yang berfungsi, dengan catatan bahwa satu tahap quality pass akan diperlukan.

**Cave** dimulai sebagai reverb mandiri dalam C++, dengan struktur tipe Schroeder, delay line, dan allpass diffuser. Hasilnya memberi kesan yang diharapkan, yaitu suara di dalam gua, tetapi koefisien dan topologi persis dari mesin Discord belum terbukti. Memang harus memisahkan dua klaim ini: "terdengar seperti Cave" dan "kami mem-port Cave".

**Megaphone** lebih langsung. Kami bisa membandingkan satu versi dengan limiter dan mendapatkan validasi lewat pendengaran. Pada titik ini, empat DSP dianggap berfungsi dalam prototipe kami: Robot, Deep Fried, Cave, dan Megaphone.

Lalu ada Ghost.

## Ghost, atau cara membuang waktu dengan ide buruk yang terdengar bagus

Awalnya saya mengira Ghost bisa didekati dengan delay termodulasi, sedikit difusi, dan reverb. Versi pertama: hasilnya sama sekali tidak mirip referensi. Lalu kami mencoba versi kedua yang lebih spektral, dengan FFT, memori magnitudo, dan fase acak. Tetap tidak.

Jadi kami kembali ke Ghidra. Jalur pemrosesan yang sebenarnya memakai bank memori spektral, state internal, dan logika yang jauh lebih rumit daripada reverb yang awalnya saya bayangkan. Bersamaan dengan itu, kami bertanya-tanya apakah tangkapan yang kami sebut "native" itu benar-benar menerapkan filter yang tepat ke sesi yang tepat. Audit pertama atas harness membuatnya tampak tidak. Pengujian terisolasi baseline melawan Ghost kemudian menunjukkan bahwa pemilihan filter memang mengubah keluaran. Yang harus diperbaiki adalah interpretasi kami, bukan menghapus hasil eksperimennya.

Ini contoh yang cukup mewakili hari-hari seperti itu. Kami berjalan maju, merumuskan hipotesis, satu pengujian tampak mengonfirmasinya, lalu satu pengujian yang lebih terkontrol memaksa kami merevisi kesimpulan. Pada akhirnya saya memutuskan untuk menunda Ghost dan menyelesaikan filter lainnya dulu sebelum kembali ke sana.

## Space Bunny dan Tunetron: ketika dua spektrum bercerita dua hal

**Space Bunny** dan **Tunetron** menghadirkan masalah lain: bagaimana mengetahui apakah hasil kami benar-benar dekat dengan aslinya ketika pratinjau resmi tidak memakai suara maupun kalimat yang sama dengan pengujian kami? Membandingkan langsung spektrum rata-rata mereka memang menggoda, tapi itu akan menghasilkan kesimpulan yang rapuh.

Jadi kami merekam keluaran native pada **Record 17 yang sama**, dengan baseline dan sesi yang terpisah. Perbedaannya mencolok. Untuk Tunetron, pada pita 500 hingga 1.000 Hz, hasil C++ memuat sekitar 9,89 persen energi dibandingkan 40,05 persen pada tangkapan native. Untuk Space Bunny, korelasi amplop RMS mencapai 0,9647 pada perbandingan ini, yang jauh lebih menjanjikan. Tapi bahkan nilai bagus itu belum cukup untuk menyatakan bahwa suaranya terdengar identik.

Kami juga mencoba menemukan kembali perilaku internal, seperti variasi nada dan pemrosesan reverbnya. Implementasi awal memuat asumsi-asumsi yang tidak bisa kami atribusikan dengan pasti ke Discord. Semuanya disimpan sebagai percobaan, tidak diubah artifisial menjadi versi final.

## Mengganti metode: dari "terdengar mirip" ke bit yang persis

Salah satu perubahan terbesar adalah bekerja pada fungsi native yang diisolasi, alih-alih membandingkan dua mesin audio besar dari ujung ke ujung. Kami membangun harness deterministik, mengunci seed dan jam, menangkap state internal, dan membandingkan array `float32` **bit demi bit**.

Itu terdengar berlebihan untuk filter suara, tapi sangat membantu untuk menemukan satu kesalahan yang presisi. Ketika satu FFT menghasilkan 12.288 nilai identik dari 12.288, kita tahu tidak perlu mencari masalah di FFT itu. Ketika perbedaan mulai muncul setelah satu perkalian atau satu koreksi amplop, kita tahu ke mana harus melihat.

Jurnal mendokumentasikan beberapa sertifikasi pada korpus terkontrol: Tunetron, Deep Fried, Cave, lalu potongan-potongan Ghost dan Villain. Untuk Ghost, kami mula-mula mendapatkan **110.927 nilai identik dari 113.664** pada satu tahap modulasi. Perbedaan yang tersisa adalah **nol bertanda IEEE 754**. Dengan mempertahankan urutan operasi yang persis, kami naik ke 113.664 dari 113.664.

Secara teknis ini memikat, tapi menimbulkan satu pertanyaan: apakah kita harus tetap mempertahankan satu perkalian dengan nol kalau itu tidak mengubah suaranya? Untuk mesin referensi, iya, karena berguna untuk pengujian. Untuk versi teroptimasi, belum tentu, selama kita memverifikasi bahwa perilaku dan kualitasnya tidak mundur. Jadi kami memisahkan **referensi bit-exact** dan **mesin teroptimasi**.

Validasi yang persis selalu terikat pada kondisi tertentu: 48 kHz, blok 480 sampel, seed dan jam yang dikunci, kadang tabel inisialisasi yang ditangkap. Itu bukan bukti bahwa semua laju sampel dan semua konfigurasi identik dengan Discord.

## Villain: detektor nada yang tersembunyi di balik hasil akhirnya

Villain adalah contoh bagus dari kerja yang dimungkinkan oleh metode sebelumnya. Versi-versi awalnya jauh dari referensi. Daripada terus mengoprek equalisasi, kami mengisolasi detektor nada, filter IIR-nya, pencarian puncak, kontrollernya, dan pitch shifter-nya.

Kami menemukan bahwa urutan operasi itu penting, sampai ke detail aritmetika floating point. Satu ekspresi yang secara matematis ekuivalen bisa menghasilkan bit yang berbeda karena kompilator atau dekompiler mengelompokkan perkaliannya secara berbeda. Setelah poin-poin ini diperbaiki, perbandingan tahap FFT, magnitudo, amplop, dan kontroller mulai cocok.

Jurnal pada akhirnya melaporkan **30.720 sampel identik dari 30.720**, lalu **245.760 dari 245.760** untuk korpus panjang dengan kontroller otonom. Itu bukti yang kuat pada pengujian-pengujian ini, tanpa mengklaim bahwa kami mensertifikasi semua input yang mungkin.

## Suara neural: empat model, banyak state, dan satu pertanyaan nyata soal latensi

Untuk suara neural, pipeline aslinya berada pada ranah yang berbeda. Model-model tidak semuanya bekerja pada jendela dan frekuensi yang sama. Kami harus mengekstrak fitur, mengestimasi nada dan energi, menyusun input vocoder, dan mempertahankan state-nya dari satu pemanggilan ke pemanggilan berikutnya.

Jurnal mencatat antara lain **54 state rekuren** untuk vocoder dan jendela-jendela fitur yang harus tersinkron. Satu kesalahan offset antar blok bisa menghasilkan berkas audio yang tetap terdengar, sambil merusak transisi atau mengubah timbre.

Tujuh suara dieksplorasi dengan embedding-nya masing-masing. Hasil-hasil awal punya nilai penelitian, tapi belum ada validasi kesetiaan yang menyeluruh. Untuk versi yang ditujukan bagi pengguna, kami kemudian bereksperimen dengan backend lain, berbasis **MeanVC2**. Backend inilah yang akhirnya dipilih untuk suara neural pada plugin yang dipublikasikan.

Di sisi performa, kami menguji berbagai konfigurasi: ONNX pramuat, jumlah thread, WebAssembly, WebGPU, dan server native. Beberapa percobaan berada di bawah laju real-time, beberapa tidak. Dalam eksperimen kami, WebGPU bisa turun ke sekitar 0,6 RTF pada satu konfigurasi Windows, sementara WASM kadang melewati 2 RTF. Angka-angka ini bergantung pada mesin, model, dan protokol pengukuran; itu bukan benchmark universal.

![Perbandingan eksperimental spektrogram yang dilakukan selama riset audio](assets/flamingo/spectrogram-experiment.png)

*Perbandingan spektral dari eksperimen riset. Ini mengilustrasikan metode analisisnya, bukan bukti kesetiaan semua filter.*

Yang paling menyebalkan adalah bahwa RTF rata-rata yang bagus tidak mencegah putus-putus di awal rekaman. Kami pernah punya berkas yang tidak kehilangan satu sampel pun tapi kedetik pertamanya tersendat, dan versi cepat yang hasilnya lebih monoton daripada pratinjau sebelumnya. Itu mendorong kami menelaah buffer, crossfade, state persisten, dan pramuat, alih-alih sekadar berusaha menjalankan model lebih cepat.

## Minggu 6 dan Senin 7: mengubah laboratorium menjadi plugin Vencord

Mulai titik ini, kami benar-benar mulai membangun antarmuka dan integrasinya. Riwayat Git menceritakan rangkaian perubahan yang cukup padat: menu konteks mikrofon, kisi filter, kartu suara, potret, gradasi, ikon, pratinjau dengar, indikator seleksi, dan pembaruan pengaturan Discord.

Saya ingin menemukan kembali nuansa antarmuka historisnya, bukan sekadar menampilkan lima belas tombol. Jadi kami menata ulang kisi, warna yang berasosiasi dengan suara, tata letak potret yang sedikit keluar dari kartu, dan status seleksinya. Detail-detailnya penting: bintang pada mikrofon hanya boleh muncul ketika satu filter terpilih, menu di kanan harus segera diperbarui, dan pengaturan komputasi tidak ada tempatnya di menu konteks mikrofon.

Masalah terbesar tetap pada suara. Vencord bisa mengubah antarmuka, tapi **menyuntikkan PCM yang sudah diproses ke dalam panggilan Discord** jauh lebih rumit. Kami menelaah koneksi suara, callback rekaman mentah, titik masuk WebRTC, dan mekanisme pemfilteran media. Beberapa percobaan berhasil menangkap sampel, tapi gagal menyuntikkannya kembali ke jalur yang benar. Yang lain mengganggu kamera atau berbagi layar.

Jadi kami bolak-balik beberapa kali antara mesin-mesin audio, dengan satu batasan sederhana: satu filter suara tidak boleh merusak sisa panggilan Discord. Versi akhir plugin memakai WebRTC secara bawaan dalam konfigurasi yang diuji.

## Senin 7: membuat mesinnya bisa dipasang tanpa mengerjakan semuanya manual

Di awal, menjalankan mesin itu menuntut kita mengetahui jalur yang benar, model-modelnya, tabel DSP, dan dependensinya. Itu masih bisa diterima untuk bereksperimen di Stella, jauh kurang pas untuk orang yang meng-clone repositori di Windows.

Jadi kami menambahkan build lintas platform di GitHub Actions, arsip berversi, dan berkas `SHA256SUMS`. Plugin mengunduh runtime-nya sesuai sistem dan memverifikasi berkas-berkasnya. Ia juga mengambil tabel-tabel yang diperlukan untuk DSP. Belakangan, kami menambahkan instalasi sumber daya MeanVC2 beserta dependensinya.

Ini belum membuat Flamingo terpasang dengan satu klik: Vencord tetap harus dikompilasi bersama *userplugin*-nya. Tapi setidaknya, begitu plugin terpasang, tidak perlu lagi menaruh setiap model ONNX secara manual ke folder yang benar.

## Selasa 8: kilometer-kilometer terakhir selalu yang paling panjang

Hari Selasa, kami terutama mengonsolidasikan yang selama ini berjalan secara terpisah. Menunya bisa sebagus apa pun dan mesinnya bisa menghasilkan WAV secanggih apa pun, tanpa keduanya bekerja bersama dalam satu panggilan sungguhan.

Kami mengerjakan kontinuitas monitoring, pemilihan mikrofon, pemrosesan blok audio, mempertahankan state filter, dan penanganan galat. Backend MeanVC2 dihubungkan ke startup plugin dan ke panggilan audio. Kami juga bereksperimen dengan aplikasi desktop terpisah, tapi tetap pada tahap pratinjau, tanpa mikrofon virtual yang lengkap.

Sumber masalah lain adalah jarak antara runtime native dan mesin neural. Filter DSP bisa berfungsi sementara suara gagal karena lingkungan Python atau model yang hilang, dan sebaliknya. Pada akhirnya kami memisahkan proses-prosesnya agar mengganti filter tidak memicu pengaturan ulang yang tidak perlu.

Di sinilah kami juga mulai memperlakukan pesan galat sebagai fitur sungguhan. "Neural backend not connected yet" tidak cukup untuk memahami apakah masalahnya ada pada unduhan, sesi ONNX, atau prosesnya sendiri. Yang dibutuhkan adalah diagnostik yang bisa ditindaklanjuti, bukan sekadar tombol yang tidak melakukan apa-apa.

## Rabu 9: rilis, lalu crash terakhir

Rabu pagi, kami akhirnya punya integrasi yang berjalan di Windows. Suara neural lolos, antarmuka merespons, sumber daya terpasang otomatis. Tapi saat memverifikasi DSP, Space Bunny membuat server native keluar dengan kode 3.

Setelah menelaah proses startup, kami menemukan dependensi tersembunyinya: server DSP masih menginisialisasi Skye dengan model lama Discord, padahal plugin kini memakai MeanVC2 untuk suara. Kami menghapus inisialisasi yang tidak perlu itu, mempertahankan efek DSP, dan membuat ulang binernya.

Rilis **v1.0.1** kemudian dipublikasikan lengkap dengan arsipnya untuk Windows, Linux, dan macOS, sumber daya MeanVC2, dan checksum-nya. Plugin diuji ulang di Windows, lalu diumumkan secara publik.

Pada akhirnya, lima hari itu bukan berarti menulis lima belas filter dan satu antarmuka dalam sekali tarik napas. Kami berselang-seling antara mengais arsip, reverse engineering, pengukuran, pendengaran, prototipe yang dibuang, perbaikan tingkat rendah, pengujian di Wine, integrasi Discord, dan packaging. Dan masih ada jalur-jalur yang belum dituntaskan. Justru itulah yang membuat proyek ini menarik untuk diceritakan.


## Flamingo v1.0.1

Pada **9 Desember 2026**, kami merilis [Flamingo v1.0.1](https://github.com/fox3000foxy/Flamingo/releases/tag/v1.0.1), dengan mesin native dan plugin Vencord yang terdokumentasi. Repositorinya publik: [fox3000foxy/Flamingo](https://github.com/fox3000foxy/Flamingo).

Ini bukan plugin resmi dari Discord, juga bukan jaminan bahwa setiap filter identik bit demi bit dengan versi 2025-nya. Plugin Vencord saat ini dipasang sebagai *userplugin* yang dikompilasi bersama Vencord, bukan sebagai ekstensi mandiri yang bisa dipasang sekali klik. Dan model neuralnya memakai backend MeanVC2 milik kami.

Tapi hasilnya nyata: dari kenangan akan filter yang hilang dan satu katalog tua, kami sampai pada proyek C++ dengan efek audio, suara, antarmuka, dan rilis lintas platform.

Yang paling membekas pada saya bahkan bukan banyaknya kode yang ditulis dalam beberapa hari. Melainkan jumlah kali kami harus kembali ke bukti: satu hash, satu manifest, satu pemanggilan native, satu WAV, satu pengukuran, satu pengujian Windows. Tanpa itu, sangat mudah bagi kami untuk mengira "menghasilkan suara" sama dengan "menemukan kembali cara kerja aslinya".

Dan masih ada banyak yang bisa dikerjakan: memperbaiki kesetiaan akustik, menurunkan latensi, mengonsolidasikan pengujian, dan terus memahami detail mesin historisnya. Tapi untuk versi pertama yang bisa dipakai, ini sudah langkah yang tidak kecil.

---

*Sumber teknis: [repositori Flamingo](https://github.com/fox3000foxy/Flamingo), [rilis v1.0.1](https://github.com/fox3000foxy/Flamingo/releases/tag/v1.0.1), [manifest historis modul](https://github.com/xhyrom/discord-datamining/blob/a93b84477393985cdee4e32d15998b2b278cd238/data/client/channels/stable/host/modules/discord_voice_filters/info.json). Model dan sumber daya historis tetap tunduk pada hak pemiliknya.*
