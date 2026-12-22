---
title: "Aku mencoba memasukkan kekacauan manusia ke dalam persamaan"
description: "Bagaimana beberapa rumus matematika, kebetulan, dan ketidaksempurnaan bisa membuat objek virtual terasa punya kepribadian."
date: 2026-12-17
tags: ["balade", "mathematics", "psychology", "javascript", "research"]
author_pubkey: "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEoFS9I15CAZojXYc6NMqggEYGct9o9b3JnWdXWOtlzgs2lclmqw8adtWgXUeeBMRHvm5LoajQ+OcImaAyA8jwYA=="
author_sig: "5CAGiIuOoEVmCWhLKbt2EXkzLQcsjZczdIcVf5wyzBmfyJaNDtgbDqxWj4SKu9DC5hGy4e5yYQ2slxwOc7xE6A=="
---

Gerakkan mouse kamu dari satu ujung layar ke ujung lainnya. Sekarang coba reproduksi persis gerakan yang sama.

Kamu kemungkinan besar akan sampai ke tujuan yang sama, tapi kamu tidak akan mereproduksi sempurna akselerasi, keraguan, dan koreksi kecil dari gerakan pertamamu. Dan tetap saja, kamu tidak merasa sedang menyelesaikan masalah matematika yang sangat rumit.

Itulah tepatnya yang aku coba reproduksi dengan Balade.

![Balade, tema Ghost](assets/balade/balade_ghost_promo_1140x560.png)

Balade adalah ekstensi browser yang memunculkan kursor-kursor kecil otonom di halaman web. Mereka berkeliaran, memeriksa elemen, saling mengikuti, saling dorong, dan bahkan bisa terlihat bosan.

Apakah itu berguna? Tidak juga. Tapi di balik panah-panah kecil itu ada pertanyaan yang menurutku menarik: sampai sejauh mana kita bisa melangkah dengan matematika sebelum kita mulai melihat kepribadian di balik beberapa piksel?

## Masalah kesempurnaan

Untuk memindahkan sebuah objek dari titik A ke titik B, solusi yang paling jelas adalah menginterpolasi koordinatnya. Secara matematis, itu rapi. Secara visual, itu sangat mekanis.

Kita bisa menambahkan akselerasi dan perlambatan. Tapi masih ada yang kurang: komputer tidak meleset dari targetnya, tidak berubah pikiran, dan tidak punya alasan untuk berputar.

Dengan ChatGPT dan Claude, aku menjelajahi berbagai jalur matematika untuk mereproduksi bukan hanya gerakannya, tapi juga ketidaksempurnaan yang menyertainya. Sebagian risetku juga membahas CursorSwarm, yang mekanisme-nya aku dokumentasikan sebelum membuat implementasiku sendiri tanpa memakai ulang kodenya.

Dan cukup cepat, aku sadar bahwa sebagian jawabannya sudah ada jauh sebelum browser web.

## Pada 1954, seseorang sudah punya sebagian jawabannya

Paul Fitts mempelajari hubungan antara kecepatan dan presisi gerakan manusia. Mencapai target memakan waktu lebih lama ketika targetnya jauh atau kecil.

Di Balade, aku menggunakan formulasi logaritmik dari hukum ini:

**T = (0,08 + 0,085 × log₂(1 + D/W)) / v**

D mewakili jarak, W lebar target (minimal 4 piksel), dan v kecepatan khas kursornya. Durasi sebelum kecepatan ini diterapkan dibatasi antara 0,12 dan 0,75 detik.

Untuk target 24 piksel dan kecepatan satuan, menempuh 100 piksel memakan waktu sekitar 0,28 detik, dibandingkan 0,51 detik untuk 800 piksel. Delapan kali lebih jauh, tapi kurang dari dua kali lebih lama.

Kita mulai mereproduksi sebuah batasan dari sistem motorik manusia tanpa mereproduksi otak yang mengendalikannya.

## Bentuk sebuah gerakan

Mengetahui berapa lama sebuah gerakan berlangsung tidak memberi tahu kita cara melakukannya.

Pada 1985, Tamar Flash dan Neville Hogan menerbitkan model koordinasi lengan manusia berdasarkan minimisasi jerk, turunan dari akselerasi. Untuk perpindahan yang dinormalisasi dengan kondisi diam di ujung-ujungnya, kita memperoleh fungsi ini:

**s(t) = 10t³ - 15t⁴ + 6t⁵**

```javascript
function minimumJerk(t) {
    return t * t * t * (10 + t * (-15 + 6 * t));
}
```

Beberapa perkalian cukup untuk menghasilkan progresi yang mempercepat lalu melambat dengan lembut.

Di Balade, lintasan dibangun dari busur lingkaran yang disambung secara tangensial. Kita memperoleh kurva, bentuk S, kait, atau riak. Parameterisasi berdasarkan panjang busur memungkinkan bentuk jalur dipisahkan dari progresi temporalnya.

Geometri menentukan jalur. Fitts menentukan durasi. Minimum jerk menentukan progresi. Dan setiap kursor bisa mendistorsi progresi itu menurut tanda motoriknya sendiri.

![Demo animasi Balade](assets/balade/promo-ghost.gif)

Tapi bahkan dengan semua itu, kursor-kursorku masih bisa terlihat artifisial. Mereka terlalu bagus.

## Mengajarkan mesin untuk berbuat salah

Ketika kamu mencoba mencapai tombol kecil, kadang kamu melewatinya sebelum kembali lagi. Jadi aku memperkenalkan ketidaksempurnaan ini: sebuah kursor bisa meleset dari tujuannya, berhenti sebentar, lalu melakukan koreksi yang lebih presisi.

Kalau setiap kursor meleset tepat satu kali dari targetnya, dengan amplitudo yang tepat sama, kita hanya mengganti kesempurnaan mekanis dengan ketidaksempurnaan mekanis.

Harus ada unsur ketidakpastian.

## Entropi, atau mengapa kebetulan saja tidak cukup

Pada 1948, Claude Shannon memperkenalkan ukuran ketidakpastian dalam teori informasinya:

**H(X) = -∑ pᵢ log₂(pᵢ)**

Bayangkan empat lintasan yang mungkin. Jika kursor selalu mengambil lintasan yang sama, entropi pilihan itu nol. Jika keempatnya sama mungkin, nilainya dua bit.

Apakah memaksimalkan entropi ini akan membuat kursor kita lebih manusiawi? Tidak. Kursor yang posisinya sepenuhnya acak di setiap frame akan terlihat seperti bug grafis.

Yang aku cari ada di antara keduanya: perilaku yang logikanya bisa kita pahami tanpa harus bisa memprediksi setiap detailnya.

Tujuannya tetap bisa dipahami, tapi cara mencapainya bervariasi. Parameter individual, batasan geometris, dan keadaan internal menstrukturkan variabilitas ini.

Aku di sini tidak mengukur entropi nyata gerakan manusia, dan aku juga tidak membuktikan kekacauan deterministik dalam arti matematis. Entropi informasional berfungsi bagiku sebagai kerangka untuk memikirkan ketidakpastian perilaku-perilaku ini.

## Makhluk hidup, perlawanan aneh terhadap kekacauan

Di [Le Jeu de la Vie 2.0](https://youtu.be/cKkFzGMfWA8?t=470), EGO memperkenalkan xenobot, struktur biologis yang dirancang dari sel embrional Xenopus laevis. Karya Kriegman, Blackiston, Levin, dan Bongard memadukan desain algoritmik dan fabrikasi biologis.

Sekitar 8 menit 50 detik, EGO membahas khususnya penyuntikan RNA messenger untuk mengarahkan diferensiasi sel. Tapi bagian yang paling menarik bagiku datang [sekitar 22 menit 20 detik](https://youtu.be/cKkFzGMfWA8?t=1340), ketika ia berbicara tentang entropi.

Sebuah sel mempertahankan organisasinya, memperbaiki strukturnya, dan menghabiskan energi untuk menjaga fungsinya. Makhluk hidup mempertahankan keteraturan secara lokal dengan menukar materi dan energi dengan lingkungannya, tanpa melanggar hukum kedua termodinamika.

Aku jelas tidak sedang membandingkan objek JavaScript-ku dengan organisme biologis.

Tapi refleksi ini menarik bagiku karena alasan lain: di Balade, aku berusaha mempertahankan koherensi perilaku meskipun ketidakpastian terus-menerus dimasukkan.

Entropi termodinamika dan entropi informasional tidak bisa dipertukarkan. Namun keduanya membawa kita di sini untuk memikirkan pertanyaan yang sama: bagaimana sebuah organisasi bisa bertahan di tengah fluktuasi?

## Memberi kepribadian pada sebuah variabel

![Kursor tema Classic](assets/balade/theme-classic.png)

Di Balade, sebagian kursor lebih cepat, sebagian lainnya lebih ragu-ragu. Sebagian mengikuti sesamanya, sementara yang lain lebih suka sendirian.

Mereka punya tanda motorik, temperamen, peran sosial, suasana hati, dan kebiasaan. Secara teknis, kita selalu berbicara tentang parameter, probabilitas, dan mesin keadaan kecil.

Kursor yang tidak sabar tidak merasakan ketidaksabaran apa pun. Kursor yang menyendiri tidak merasakan kesepian apa pun.

Namun, jika sebuah kursor secara sistematis lebih energik daripada yang lain, kita mulai mengenalinya dari cara bergeraknya. Kepribadian yang sepenuhnya acak bukanlah kepribadian, melainkan rangkaian perilaku tanpa kesinambungan.

Interaksi kolektif juga terinspirasi dari karya Craig Reynolds tentang perilaku otonom. Aturan lokal bisa menghasilkan konfigurasi kolektif tanpa konduktor mengendalikan setiap perpindahan. Pegas redaman khususnya memungkinkan simulasi sebagian dorongan-dorongan itu.

## Mensimulasikan kebosanan

Bagaimana membuat kursor paham bahwa ia sudah cukup memeriksa sebuah elemen?

Balade menggunakan gagasan kejenuhan. Semakin sering sebuah elemen dikunjungi, semakin tidak menarik ia menjadi. Kejenuhan ini menurun secara bertahap, pada skala sepuluh menit. Elemen yang tidak pernah dijelajahi menjadi relatif lebih menarik.

Kursor bisa terlihat kehilangan minat pada sebuah tombol, pergi menjelajahi hal lain, lalu kembali nanti.

Ia tidak sadar dirinya bosan. Aku tidak perlu mereproduksi kebosanan itu sendiri, hanya sebagian manifestasi yang bisa diamatinya.

Rantai Markov orde satu juga memungkinkan pembelajaran lokal urutan klik dan antisipasi sebagian tujuan. Klik dan ketukan hantu dari kursor tetap merupakan simulasi visual: mereka tidak mengubah field halaman.

![Balade, tema Field Notebook](assets/balade/theme-field-notebook.png)

## Beberapa segitiga dan sebuah lingkaran

Pada 1944, Fritz Heider dan Marianne Simmel memperlihatkan kepada partisipan sebuah animasi yang terdiri dari bentuk-bentuk geometris sederhana.

Tidak ada wajah, tidak ada dialog. Hanya gerakan.

Dan tetap saja, para partisipan secara spontan menggambarkan cerita, mengatribusikan niat pada bentuk-bentuk itu, dan menafsirkan interaksi mereka sebagai relasi sosial.

Tidak ada apa pun dalam geometri segitiga yang bisa merasakan kemarahan. Pengamatlah yang membangun tafsir ini dari gerakannya.

Lebih dari 80 tahun kemudian, aku merasa eksperimen ini sangat relevan ketika kita berbicara tentang karakter virtual atau bahkan sekadar kursor mouse sederhana.

## Mengapa kita terikat pada piksel?

Itu justru judul video lain dari EGO: [Mengapa kita terikat pada piksel?](https://youtu.be/lQsNrwK9Esk).

Kita bisa terikat pada karakter fiksi, makhluk virtual, atau objek yang kita beri nama, meskipun kita tahu ia tidak punya kesadaran sama sekali.

Mengetahui sifat artifisial sesuatu tidak mencegah kita mengatribusikan karakteristik manusia padanya. Itu yang terutama disebut antropomorfisme.

Di Balade, kursor bahkan tidak punya wajah. Ia tidak perlu tersenyum untuk terlihat senang, atau berbicara untuk terlihat tidak sabar.

Ia bergerak. Dan otak kita melakukan sebagian sisanya.

Sebagian kepribadian yang kita rasakan tidak ditemukan langsung di kode sumber. Ia ditemukan dalam tafsir yang kita buat atas eksekusinya.

![Balade, tema Clay Pebbles](assets/balade/theme-clay-pebbles.png)

## Lalu kecerdasan buatan dalam semua ini di mana?

Ada sesuatu yang cukup ironis dalam fakta bahwa aku menggunakan dua kecerdasan buatan untuk mengembangkan sistem yang tidak menggunakan jaringan saraf mana pun.

ChatGPT dan Claude menemaniku menjelajahi model-model matematika, merumuskan hipotesis, dan melakukan eksperimen.

Tapi setelah Balade dijalankan di browsermu, tidak ada LLM yang memutuskan aksi berikutnya dari sebuah kursor. Tidak ada inferensi jarak jauh, tidak ada model generatif. Hanya matematika klasik, keadaan, interaksi, dan kebetulan.

Kecerdasan buatan ikut dalam perancangan sistem, bukan dalam operasinya.

## Bahkan kekacauan pun harus efisien

Jelas saja semua ini harus berjalan di browser tanpa mengubah setiap halaman web menjadi benchmark CPU.

Pada bench berisi 200 000 gerakan masing-masing 24 langkah, beberapa substitusi dievaluasi:

| Optimisasi | Hasil dalam benchmark |
| --- | --- |
| Rotasi heading iteratif | Sekitar 4 kali lebih cepat |
| Kurva progresi yang sudah dihitung sebelumnya | Menghilangkan pangkat per frame |
| Sudut rangkap tiga tanpa atan2 | Sekitar 3 kali lebih cepat |
| Jarak kuadrat | Sekitar 2 kali lebih cepat |
| Tabel sinus | Sekitar 3 kali lebih lambat, ditolak |

Optimisasi yang secara matematis menarik tidak selalu merupakan optimisasi komputasi. Kita harus mengukur. Hasil-hasil ini menyangkut operasi yang diuji, bukan akselerasi keseluruhan dari ekstensi.

## Makalah ilmiah

Aku ingin mendokumentasikan eksperimen ini dengan cara selain README GitHub. Jadi aku menulis makalah berjudul **Balade: Bagaimana panah-panah kecil belajar terlihat hidup**.

Makalah ini merinci model-model matematika, konstanta-konstantanya, perilaku yang diimplementasikan, eksperimen performa, dan kesalahan yang ditemui selama pengembangan. Ini adalah karya independen, bukan tinjauan sejawat.

- [Baca makalahnya dalam bahasa Prancis (PDF)](https://github.com/fox3000foxy/balade-extension/releases/latest/download/balade.fr.pdf)
- [Read the paper in English (PDF)](https://github.com/fox3000foxy/balade-extension/releases/latest/download/balade.en.pdf)
- [Sumber LaTeX](https://github.com/fox3000foxy/balade-extension/tree/main/paper)
- [Situs Balade dan demo](https://fox3000foxy.github.io/balade-extension/)
- [Penjelasan interaktif tentang model](https://fox3000foxy.github.io/balade-extension/how-it-works.html)

## Akhirnya, apa yang sebenarnya aku reproduksi?

Aku tidak mereproduksi otak manusia. Aku tidak menciptakan kesadaran. Aku juga tidak membuktikan bahwa lintasan-lintasanku secara statistik tidak bisa dibedakan dari lintasan pengguna sungguhan.

Aku hanya mencoba mereproduksi cukup banyak karakteristik gerakan dan perilaku manusia sehingga objek virtual bisa terlihat digerakkan oleh sesuatu.

Kode tidak merasakan apa pun. Variabel tidak berpikir. Kursor-kursor tidak punya kesadaran akan keberadaan mereka sendiri.

Tapi jika salah satunya menghilang setelah menghabiskan beberapa jam berkeliaran di layarmu, apakah kamu akan menyadari ketiadaannya?

Dan jika ya, apa tepatnya yang akan hilang bagimu?

Beberapa piksel?

Atau kepribadian yang telah kamu berikan pada mereka?

## Sumber dan referensi

- Fitts (1954), [The Information Capacity of the Human Motor System in Controlling the Amplitude of Movement](https://doi.org/10.1037/h0055392).
- Shannon (1948), [A Mathematical Theory of Communication](https://doi.org/10.1002/j.1538-7305.1948.tb01338.x).
- Flash dan Hogan (1985), [The Coordination of Arm Movements: An Experimentally Confirmed Mathematical Model](https://doi.org/10.1523/JNEUROSCI.05-07-01688.1985).
- Heider dan Simmel (1944), [An Experimental Study of Apparent Behavior](https://doi.org/10.2307/1416950).
- Reynolds (1987), [Flocks, Herds and Schools](https://doi.org/10.1145/37401.37406).
- Reynolds (1999), [Steering Behaviors For Autonomous Characters](https://www.red3d.com/cwr/steer/).
- Nass dan Moon (2000), [Machines and Mindlessness](https://doi.org/10.1111/0022-4537.00153).
- Epley, Waytz, dan Cacioppo (2007), [On Seeing Human](https://doi.org/10.1037/0033-295X.114.4.864).
- Kriegman, Blackiston, Levin, dan Bongard (2020), [A scalable pipeline for designing reconfigurable organisms](https://doi.org/10.1073/pnas.1910837117).
- EGO, [Le Jeu de la Vie 2.0](https://youtu.be/cKkFzGMfWA8) dan [Mengapa kita terikat pada piksel?](https://youtu.be/lQsNrwK9Esk).
- Fox3000foxy, [Balade: Bagaimana panah-panah kecil belajar terlihat hidup](https://github.com/fox3000foxy/balade-extension/releases/latest/download/balade.fr.pdf).
- [Catatan riset tentang CursorSwarm](https://github.com/fox3000foxy/balade-extension/blob/main/docs/research.fr.md).
- [Kode sumber Balade](https://github.com/fox3000foxy/balade-extension).
