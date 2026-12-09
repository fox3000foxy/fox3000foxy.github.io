---
title: "AuroFlow: bagaimana jika GitHub Actions bisa menjadi host mesin virtual Windows?"
description: "Eksperimen virtualisasi dengan QEMU/KVM, Windows, GitHub Actions, dan penyimpanan persisten di Hugging Face."
date: 2026-12-09
tags:
  - github
  - virtualization
  - open-source
  - infrastructure
authors:
  - fox3000foxy
author_pubkey: "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEoFS9I15CAZojXYc6NMqggEYGct9o9b3JnWdXWOtlzgs2lclmqw8adtWgXUeeBMRHvm5LoajQ+OcImaAyA8jwYA=="
author_sig: "b/vt1dvKDfppLb3IHcd0J3wDeSTs24gtlAfXABQP0s95tPNx48DFod/JGfQNqq2jH5Kq1hz73E7/fBgxPkOLTA=="
---

Anda mungkin mengenal GitHub Actions sebagai alat untuk mengompilasi proyek, menjalankan pengujian, atau menerapkan situs web. Namun, apa sebenarnya runner GitHub Actions itu? Runner adalah mesin tempat kita bisa menjalankan kode selama waktu terbatas.

Bagaimana kalau program yang kita jalankan ternyata sebuah hypervisor?

Bayangkan bisa bereksperimen dengan sistem Windows sungguhan tanpa membeli komputer kedua, menyewa server sepanjang tahun, atau memelihara hypervisor sendiri di rumah. Yang terpenting, kita juga bisa mempelajari kode yang membuat semua ini berjalan.

Yang membuat saya takjub adalah semua komponennya sebenarnya sudah tersedia. GitHub Actions untuk menjalankan pekerjaan, QEMU untuk virtualisasi, RDP untuk interaksi, dan QCOW2 untuk persistensi. Masing-masing bukan hal baru. Namun, jika digabungkan, semuanya bisa mengubah cara kita memandang kemampuan lingkungan continuous integration untuk eksperimen yang diizinkan.

Pertanyaan seperti inilah yang senang saya pikirkan. Bukan berarti solusinya lebih praktis daripada VPS, tetapi saya suka memahami sejauh mana teknologi bisa dikembangkan. Dari situlah [AuroFlow](https://github.com/fox3000foxy/auroflow) lahir.

## Awalnya, AuroFlow bahkan belum ada

Saat menelusuri riwayat Git, saya menemukan 85 commit antara 26 dan 27 November: 32 untuk engine dan 53 untuk antarmuka. Commit pertama engine dibuat pada 26 November pukul 10.22 waktu Prancis. Saat itu proyeknya masih bernama Windows Golden dan belum memiliki dasbor.

Pukul 10.31, workflow mandiri pertama muncul. Beberapa menit kemudian, saya sudah mengerjakan persistensi dan proses shutdown yang tertib. Berikutnya, saya menambahkan cache dan tunnel RDP, lalu memperbaiki proses-proses yang tidak berhenti dengan benar.

Tidak semuanya langsung berhasil. Saya sempat mencoba melakukan cache pada paket APT, mengganti implementasi pertama yang bermasalah, lalu akhirnya menghapus optimasi tersebut. Terkadang, menghapus kode lebih menarik daripada menambahkannya.

Pukul 14.06, Windows Golden Panel pertama muncul di repositori terpisah. Keesokan paginya, proyek ini berganti nama menjadi AuroFlow. Antarmukanya kemudian berkembang menjadi dasbor yang bisa menemukan workspace dan menampilkan sumber daya VM.

Beberapa jejak perkembangan engine: [workflow pertama](https://github.com/fox3000foxy/auroflow-engine/commit/b138c0c), [persistensi QCOW2](https://github.com/fox3000foxy/auroflow-engine/commit/e53ec3f), [penghapusan cache APT](https://github.com/fox3000foxy/auroflow-engine/commit/e235c0e).

## Mesin virtual di dalam workflow

![Arsitektur AuroFlow: runner sementara menjalankan VM Windows, menyediakan RDP, lalu menyimpan perubahan QCOW2 dan status untuk dipulihkan.](assets/editorial/auroflow-architecture.svg)

*Workflow, akses jarak jauh, dan persistensi membentuk siklus hidup VM.*


Idenya adalah menjalankan mesin virtual Windows 10 IoT Enterprise LTSC 2021 sungguhan di runner Linux menggunakan QEMU dan akselerasi perangkat keras KVM. Ini bukan simulasi desktop di browser. Windows benar-benar berjalan di dalam mesin virtual.

Engine proyek, [auroflow-engine](https://github.com/fox3000foxy/auroflow-engine), menyiapkan lingkungan, mengambil image disk, lalu menjalankan QEMU. Driver VirtIO sudah terpasang di image acuan. Ukurannya 4,82 GiB setelah dikompresi.

Keunggulan KVM adalah kita tidak perlu mengemulasikan setiap instruksi prosesor dengan perangkat lunak. Sistem tamu bisa memanfaatkan virtualisasi perangkat keras jika runner menyediakannya. Ini perbedaan yang cukup besar saat kita menginginkan lebih dari sekadar layar mulai Windows.

## Lalu, bagaimana cara mengakses desktop?

Menjalankan mesin virtual di runner jarak jauh itu bagus. Bisa berinteraksi dengannya tentu lebih baik.

Saya menggunakan RDP untuk mengakses desktop Windows dan ngrok untuk membuat koneksi jaringan. Dasbor mengambil status sesi dan memungkinkan kita membuat file koneksi RDP. Alamat koneksi dienkripsi dengan kunci publik Curve25519, sementara kunci privat tetap berada di browser.

Enkripsi ini tentu saja tidak menggantikan autentikasi Windows. Lindungi akun tamu dengan kata sandi yang kuat dan batasi akses jaringan. Tunnel bukan jaminan keamanan.

## Masalah mesin sementara

Runner akan dihapus setelah workflow selesai. Jadi, jika saya mengubah file di Windows, memasang perangkat lunak, atau mengubah pengaturan, saya tidak bisa mengandalkan disk runner untuk menyimpan perubahan tersebut.

Saya bisa saja menyimpan image lengkap setiap kali mesin dimatikan. Namun, memindahkan beberapa gigabita hanya untuk beberapa file yang berubah terasa kurang efisien.

QCOW2 memungkinkan pembuatan disk diferensial yang merujuk ke image dasar yang tidak berubah. Penulisan dari Windows masuk ke lapisan ini, bukan ke image aslinya. Saat shutdown berjalan dengan baik, engine mengompresi lapisan baru menggunakan Zstandard dan menyimpannya di dataset Hugging Face privat, bersama status UEFI dan TPM.

Saat dinyalakan kembali, engine memulihkan rangkaian lapisan sebelum menjalankan Windows. Ada juga operasi konsolidasi: dalam sebuah pengujian yang terdokumentasi, tiga lapisan dengan total 1090,3 MiB diperkecil menjadi 998,1 MiB, atau berkurang 8,5 persen, dengan pemulihan dan proses boot yang turut diverifikasi.

## Apakah cache benar-benar sepadan?

Benchmark awal engine mencatat waktu 52,79 detik untuk menyiapkan image tanpa cache. Dengan cache, proses persiapannya sendiri turun menjadi 3,46 detik. Angkanya tampak luar biasa, tetapi kita juga perlu menghitung sekitar 39 detik untuk memulihkan cache.

Jadi, total waktunya turun dari 52,79 menjadi sekitar 42,46 detik, atau berkurang hampir 20 persen. Angka ini bukan pengukuran waktu boot Windows secara keseluruhan. Saya suka menegaskan perbedaan ini karena benchmark yang mengabaikan biaya pekerjaan yang dialihkan ke tempat lain bisa memberi kesan yang sangat menyesatkan.

![Pengukuran historis persiapan image AuroFlow: 52,79 dtk tanpa cache, 42,46 dtk termasuk pemulihan cache.](assets/editorial/auroflow-benchmark.svg)

*Total mencakup sekitar 39 dtk pemulihan dan 3,46 dtk persiapan; bukan waktu boot Windows penuh.*

Penyimpanan diferensial pertama yang terdokumentasi membutuhkan sekitar 17 detik. Workflow menyediakan waktu khusus untuk operasi ini: dari durasi maksimum yang disetel menjadi 300 menit, workflow meminta shutdown ACPI setelah 287 menit. Jika shutdown yang tertib gagal, engine memilih untuk tidak menerbitkan disk yang mungkin tidak konsisten.

Cache APT akhirnya dihapus: 42 baris dihapus dan dua ditambahkan. Optimasi ternyata tidak selalu berarti menumpuk berbagai mekanisme cache.

Pengukuran awalnya didokumentasikan di [README engine](https://github.com/fox3000foxy/auroflow-engine#caching-and-performance).

## Dasbor tanpa server aplikasi

Saya tidak ingin menambahkan server permanen hanya untuk memulai workflow. Karena itu, dasbor Astro berkomunikasi langsung dengan API GitHub dan Hugging Face. Sebuah Cloudflare Worker kecil berfungsi sebagai perantara untuk GitHub Device Flow, karena endpoint OAuth-nya tidak mengizinkan permintaan CORS dari browser.

Perbaikan perantara CORS pada hari pertama memerlukan perubahan di tujuh file dan penambahan pengujian. Keesokan harinya, enkripsi sesi diterapkan di kedua sisi, engine dan antarmuka, sebelum akhirnya mewajibkan sesi terenkripsi.

Status yang ditampilkan tidak hanya bergantung pada status workflow, tetapi juga mempertimbangkan tahap yang sedang dijalankan. VM yang masih mengunduh disk belum siap, meskipun GitHub menyatakan job sedang berjalan.

Dengan demikian, dasbor membedakan tahap mulai, siap digunakan, berhenti, dan menyimpan. Dasbor juga memeriksa bahwa informasi koneksi memang sesuai dengan workflow yang aktif.

## Batasan eksperimen ini

AuroFlow tetap merupakan eksperimen virtualisasi di lingkungan CI. Kuota, batas durasi, ketersediaan KVM, dan ketentuan layanan tetap berlaku. GitHub Actions bukan layanan VPS gratis tanpa batas. Eksperimen seperti ini harus digunakan untuk tujuan yang diizinkan, mematuhi lisensi Windows, dan memakai infrastruktur yang sesuai untuk desktop jarak jauh permanen.

Penghentian mendadak juga bisa membuat lapisan terakhir gagal disimpan. Persistensi bukan jaminan bahwa data tidak akan hilang.

## Hal yang benar-benar saya sukai dari gagasan ini

Akses ke infrastruktur komputasi sering dikaitkan dengan biaya berlangganan. Padahal, untuk belajar, menguji hypervisor, atau memahami persistensi sistem, kita belum tentu perlu memiliki seluruh infrastrukturnya.

AuroFlow menggambarkan gagasan ini: memanfaatkan sumber daya yang sudah tersedia untuk membangun lingkungan eksperimen dengan perangkat lunak open source yang bisa dipelajari siapa saja. Paket gratis dapat membuat eksperimen semacam ini bisa dilakukan tanpa biaya tambahan, selama penggunaannya tetap sesuai batas dan ketentuan layanan. Perangkat lunaknya sendiri tidak perlu berubah menjadi layanan berlangganan.

Ini bukan penemuan baru dalam virtualisasi. Ini hanyalah cara lain untuk merangkai berbagai alat, dan itulah yang menurut saya keren.

## Mengapa membagikan semua ini?

Saya sebenarnya bisa menyimpan proyek ini untuk diri sendiri. Namun, hal yang saya sukai dari open source adalah siapa pun bisa membaca engine, memahami pilihan teknisnya, dan mungkin menemukan solusi yang lebih baik daripada solusi saya.

Yang menarik bagi saya bukanlah menjual mesin virtual. Saya ingin menunjukkan bahwa workflow juga bisa menjadi laboratorium virtualisasi, sekaligus berbagi pelajaran yang saya dapat saat membangun sistem ini.

- [AuroFlow, dasbor](https://github.com/fox3000foxy/auroflow)
- [AuroFlow Engine](https://github.com/fox3000foxy/auroflow-engine)
