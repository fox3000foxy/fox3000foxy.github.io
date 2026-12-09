---
title: "Bagaimana saya menggunakan GitHub untuk meng-host koleksi musik"
description: "RSS feed, file statis, manifest, dan sharding: kisah tentang arsitektur distribusi musik tanpa server aplikasi."
date: 2026-12-09
tags:
  - github
  - rss
  - music
  - infrastructure
  - automation
authors:
  - fox3000foxy
author_pubkey: "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEoFS9I15CAZojXYc6NMqggEYGct9o9b3JnWdXWOtlzgs2lclmqw8adtWgXUeeBMRHvm5LoajQ+OcImaAyA8jwYA=="
author_sig: "nBL3Yccvp7Vd3QAM+ljoIkLIPryEdL8O6Oy3i0IhbyZ9GSZrKPMpmy7vypl0k1bbemtl9aEEGWFM3oaYsVZRyw=="
---

Saya suka menulis kode sambil mendengarkan musik. Saya juga senang mencari solusi untuk masalah yang mungkin sebenarnya bisa saya selesaikan dengan jauh lebih sederhana.

Kali ini, saya ingin bereksperimen membuat koleksi musik yang bisa diakses melalui pemutar yang mendukung RSS, tanpa perlu memelihara server aplikasi hanya untuk menyajikan file audio.

Menurut saya, pemutar musik, katalog, dan server file tidak harus menjadi satu produk. Ketiganya bisa dipisahkan dan dihubungkan menggunakan format terbuka.

Bayangkan kumpulan rekaman yang boleh Anda distribusikan dan dapat diakses dari berbagai pemutar, tanpa akun di platform musik proprieter atau langganan perangkat lunak untuk mengelola koleksi. Katalognya portabel, file tetap menggunakan format standar, dan pemutarnya bisa diganti.

Mengapa RSS? Karena pemutar podcast sudah bisa mengambil katalog, menampilkan metadata, dan mengunduh file terkait. Saya tidak perlu membuat ulang semua fungsi itu.

## Katalog yang hanya berupa file XML

![Sharding RSS musik: manifest menghasilkan feed katalog yang merujuk shard audio statis.](assets/editorial/music-rss-sharding.svg)

*Katalog dibuat sebelum pemutaran; feed dan audio berupa berkas statis.*


RSS feed podcast berisi entri dengan judul, metadata, dan elemen `enclosure` yang merujuk ke file audio. Pemutar mengambil XML, lalu meminta file dari alamat yang tercantum.

Dengan begitu, katalog dan penyimpanan bisa sepenuhnya terpisah. Server yang menyediakan feed bahkan tidak perlu menyimpan file audio.

Dalam proyek saya, skrip Python membuat RSS dari manifest JSON bernama `tracks.json`. Manifest ini merepresentasikan koleksi dan menyediakan informasi yang diperlukan untuk membuat feed. Format audio yang digunakan adalah M4A, dengan tipe MIME `audio/mp4`.

## Awalnya saya tidak menggunakan shard

Pada 10 November, versi pertamanya mengandalkan repositori sumber dan sebuah RSS feed. Setelah itu, saya bereksperimen dengan Cloudflare R2 untuk memisahkan penyimpanan audio dari katalog. Manifest JSON muncul pada tahap ini, salah satunya untuk menghindari pembangunan ulang seluruh status secara membabi buta setiap kali ada pembaruan.

Kemudian saya mulai mengutak-atik VLC. Saya mencoba playlist XSPF, feed khusus dengan nama artis di judul, serta berbagai cara untuk menampilkan metadata. Perilaku pemutar tidak selalu sesuai harapan: beberapa kolom bergantung pada analisis file audio, bukan informasi dari feed.

Akhirnya, saya menghapus berbagai varian dan mempertahankan RSS saja. Hanya beberapa jam setelah commit pertama, arsitektur penyimpanannya juga berubah.

## Mengapa membagi penyimpanan?

Situs statis yang memuat beberapa file audio tidak terlalu rumit. Namun, koleksi yang terus bertambah memunculkan pertanyaan lain: ukuran deployment, waktu untuk mengambil file, dan biaya menerbitkan ulang seluruh katalog hanya karena perubahan kecil.

Saya bereksperimen dengan arsitektur berbasis shard. Shard hanyalah partisi koleksi yang berdiri sendiri. Kode saat ini menggunakan kelompok berisi 100 lagu, dengan perkiraan ukuran sekitar 250 MB per kelompok. Angka ini tetap perkiraan karena ukuran file berbeda-beda.

Nomor trek menentukan partisinya. Trek yang sudah diterbitkan tidak dipindahkan ke partisi lain setiap kali ada penambahan. Ini penting: URL yang sudah disimpan oleh pemutar seharusnya tidak berubah hanya karena ada lagu baru.

## Menggunakan manifest, bukan banyak katalog

Manifest pusat tetap menjadi sumber kebenaran. Feed utama berisi referensi ke berbagai partisi, dan setiap partisi juga bisa memiliki potongan RSS sendiri.

Kita tidak membutuhkan database yang terus berjalan untuk menjawab permintaan pembacaan. Katalog dibuat lebih awal, lalu klien membaca file statis.

Pemisahan ini sangat saya sukai: pekerjaan yang rumit dilakukan saat proses build, bukan setiap kali ada kunjungan.

## Mengotomatiskan pembaruan

GitHub Actions dapat membandingkan dua versi manifest dan menemukan partisi yang berubah. Perubahan ukuran, entri baru, atau penghapusan dapat memicu build ulang yang terarah.

Workflow juga menggunakan sparse checkout agar hanya mengambil file yang diperlukan untuk build. Hasilnya dirangkai menjadi artefak statis, tanpa perlu menyalin semua file biner ke riwayat setiap repositori publikasi.

Pelajaran utama dari arsitektur ini adalah pentingnya membedakan penyimpanan sumber, katalog, dan artefak yang didistribusikan. Ketiganya memiliki tanggung jawab berbeda, meskipun awalnya mungkin tampak sama.

## Detail yang memakan waktu lebih lama dari perkiraan

Deployment partisi pertama mengungkap masalah yang cukup sepele: nama file. Spasi, Unicode, dan tanda kurung siku tidak memiliki arti yang sama bagi Git dan ekspresi glob.

Riwayat proyek menunjukkan beberapa upaya untuk mengambil file, termasuk dengan `git archive` dan `git cat-file`. Beberapa pendekatan terlalu lambat pada clone parsial. Akhirnya, kode kembali menggunakan sparse checkout, dengan penanganan eksplisit untuk karakter khusus.

Saat melihat riwayat sepuluh repositori publikasi, saya menemukan tiga prototipe awal yang hampir bersamaan menerima perbaikan yang sama. Tujuh repositori lainnya baru muncul setelah tahap tersebut. Repositori publikasi pertama memiliki sepuluh commit, dua berikutnya masing-masing sembilan, dan tujuh sisanya masing-masing hanya dua.

Ini cukup menggambarkan perkembangan proyek: menguji arsitektur pada beberapa partisi, memperbaiki masalah build, lalu menggunakan kembali pola yang sama untuk partisi lainnya. Template bersama mencegah kita harus memelihara sepuluh implementasi berbeda.

Pada hari-hari berikutnya, saya terus memperbaiki sinkronisasi: manifest yang belum cocok dengan commit yang sudah di-deploy, entri duplikat setelah penomoran ulang, serta pembaruan yang perlu dipicu dengan membandingkan status yang diinginkan dengan status yang benar-benar telah diterbitkan.

Pada 29 November, saya juga memperbarui sampul album, dari gambar mini berukuran 120 piksel menjadi gambar 1080 piksel. Commit migrasi menyatakan bahwa data audio tetap identik bit demi bit.

Per 3 Desember, repositori sumber memiliki 80 commit. Ditambah 9 commit di katalog publik dan 42 commit di sepuluh repositori publikasi, totalnya menjadi 131 commit di dua belas repositori. Jadi, sistem ini bukan sesuatu yang saya rancang dengan sempurna sejak awal, melainkan hasil dari serangkaian perbaikan kecil yang akhirnya membentuk arsitektur yang konsisten.

## Yang akan saya lakukan untuk koleksi jangka panjang

GitHub Pages memiliki batas ukuran, lalu lintas, dan penggunaan. Membagi file ke beberapa situs bukan berarti kita boleh melampaui kuota atau mengakali ketentuan layanan. Untuk koleksi besar atau layanan streaming permanen, penyimpanan objek atau hosting pribadi yang sesuai lebih tepat.

Ada juga perbedaan penting antara memiliki file musik dan memiliki hak untuk mendistribusikannya. Repositori sumber yang privat tidak menjadikan file yang diterbitkan di situs publik ikut privat. Arsitektur seperti ini hanya boleh digunakan untuk rekaman pribadi, karya dengan lisensi yang sesuai, atau file yang hak distribusinya sudah diperoleh.

## Gratis sebagai pilihan desain

Hal yang menarik bagi saya dari eksperimen ini adalah mengurangi jumlah komponen yang perlu dipelihara dan dibiayai. RSS feed tidak memerlukan server komputasi yang terus berjalan. File audio statis tidak membutuhkan API khusus agar bisa diputar.

Untuk koleksi kecil yang distribusinya diizinkan, paket gratis yang sesuai mungkin sudah cukup. Untuk koleksi yang lebih besar, arsitektur yang sama bisa dipindahkan ke hosting pribadi atau penyimpanan objek. Prinsipnya tetap sama, meskipun biaya penyimpanan dan bandwidth berubah.

Ini juga merupakan bentuk kemandirian: katalog tidak terikat pada aplikasi tertentu. Kita bisa berganti pemutar atau penyedia hosting tanpa membangun ulang seluruh sistem.

## Kesimpulan saya

Hal paling menarik dari eksperimen ini bukanlah GitHub itu sendiri. Yang menarik adalah melihat bahwa teknologi yang sudah cukup lama seperti RSS masih berguna ketika dipadukan dengan alat otomatisasi modern.

Manifest, generator XML, dan file statis sudah cukup untuk membangun sebagian besar sistem distribusi. Kita tidak perlu membuat API untuk setiap masalah.

Dan inilah jenis pengetahuan yang senang saya bagikan secara gratis: gagasan dan pilihan arsitektur yang dapat digunakan orang lain dalam proyek mereka sendiri.
