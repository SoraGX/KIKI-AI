# ikoAS AI V3 - Auto Stock Footage Hunter + Long Script Intelligence

Website statis (HTML, CSS, JavaScript) untuk GitHub Pages. Tanpa API key, tanpa backend, tanpa biaya.
Semua fitur versi sebelumnya dipertahankan (pilihan sumber, kandidat per adegan, filter lisensi komersial, preview, buka sumber, unduh, ekspor kredit, mode kata kunci).

## Yang baru di V3
- Naskah panjang (sampai 100.000 karakter) dianalisis bertahap: Analisis naskah > Pembagian adegan > Pencarian footage, dengan indikator progres dan tombol Hentikan.
- Pembagian adegan berdasarkan paragraf, penanda waktu/tahun, perubahan lokasi, penanda peristiwa/kontras, dan pergeseran kosakata. Kalimat tidak pernah dipotong di tengah; pemeriksaan integritas membuktikan seluruh teks asli tercakup. Alasan pemisahan ditampilkan per adegan.
- Deskripsi visual per adegan (templat berbasis aturan) dan 3-5 kata kunci English per adegan.
- Skor relevansi 0-100 per video, dihitung dari kecocokan kata kunci dengan judul, deskripsi, dan kategori. Video di bawah skor minimum disembunyikan (bisa ditampilkan manual).
- Tanpa duplikat: satu video tidak dipakai di dua adegan (dicek dari URL dan judul yang dinormalisasi).
- Metadata kreator, sumber asli, dan lisensi (dengan tautan) tetap ditampilkan dan ikut diekspor.
- Scene Editor: sunting teks, deskripsi, dan kata kunci; Regenerate Keywords (4 strategi bergilir); Search Scene Again; Gabung, Pisah di kursor, Hapus, geser atas/bawah; Replace Footage (tombol "Pakai ini"); Kamus tambahan (kata Indonesia = English) yang disimpan di browser.
- Status jujur per adegan: Belum dicari, Mencari, Ditemukan, Tidak ditemukan, Error. Tidak ada hasil yang dikarang.

## File yang harus diganti / ditambah di GitHub
Ganti (upload dengan nama sama, timpa): `index.html`, `style.css`, `core.js`, `app.js`, `README.md`.
Tambah baru: `intel.js` (WAJIB, `index.html` memuatnya; tanpa file ini aplikasi tidak jalan), `sample-naskah.txt`, `test-v3.js`, `test-ui.js`, `test-eval.js`.
`test.js` tidak berubah (tetap boleh dipertahankan).
Setelah upload, tunggu 1-2 menit lalu buka website dengan refresh paksa (Ctrl+F5, atau hapus cache di HP) agar file lama tidak terpakai.

## Cara menguji
Uji manual di browser (utama):
1. Buka website, tempel isi `sample-naskah.txt`, klik **Analisis Saja**. Harapan: 5 adegan, ringkasan menyebut "OK, seluruh naskah tercakup", belum ada pencarian.
2. Klik **Cari Semua Adegan**. Harapan: bar progres bergerak, tiap adegan berstatus Ditemukan atau Tidak ditemukan, tiap footage terpilih punya skor, lisensi, dan kreator.
3. Ubah kata kunci di satu adegan lalu klik **Search Scene Again**. Klik **Regenerate Keywords**. Pada adegan Ditemukan klik **Pakai ini** di alternatif untuk mengganti footage.
4. Pastikan tidak ada judul video terpilih yang sama di dua adegan.
5. Uji kasus gagal: ketik `zxqvw plmokn` sebagai kata kunci; harapan "Tidak ditemukan", tanpa kartu video.
6. Klik **Ekspor kredit footage terpilih** dan **Ekspor adegan**.
Jika ada yang gagal, kirim pesan error atau screenshot-nya.

Uji otomatis (opsional, butuh Node 18+):
- `node test.js` dan `node test-v3.js`: logika (data tiruan).
- `npm install jsdom` lalu `node test-ui.js`: alur antarmuka di browser tiruan.
- `node test-eval.js`: ukur deteksi batas adegan pada 2 naskah berlabel.

## Batasan (jujur)
- Ini BUKAN model AI. Pembagian adegan, deskripsi, dan kata kunci memakai aturan, kamus (sekitar 250 entri Indonesia ke English), dan penanda kata. Sistem tidak memahami cerita; ia membaca sinyal permukaan. Kamus yang terbatas berarti kata benda Indonesia di luar kamus tidak punya kata kunci otomatis (sistem memberi peringatan, bukan menebak). Naskah English: kata kerja dan kata sifat ikut menjadi kata kunci, sunting di editor.
- Akurasi belum terbukti pada naskah sungguhan. Hasil uji kecil pada naskah yang saya tulis sendiri (4-5 adegan): pada 4 naskah yang dipakai menyetel aturan, batas adegan 100% cocok (angka optimis karena aturan disesuaikan dengannya). Pada 2 naskah baru yang belum dipakai menyetel: Indonesia 80% precision/recall dan English 75% sebelum perbaikan; setelah dua perbaikan umum, Indonesia 100% dan English 75% (satu batas bergeser satu kalimat). Angka ini hanya gambaran, bukan jaminan.
- Pergeseran topik bisa salah potong pada narasi panjang satu suasana atau salah gabung bila tidak ada penanda; koreksi dengan Gabung / Pisah di kursor.
- Skor relevansi hanya mengukur teks metadata, bukan isi gambar. Video dengan judul samar (misal "VID_2020") bisa relevan tetapi berskor rendah, dan sebaliknya.
- Belum diuji ke server asli Wikimedia Commons dan Internet Archive (lingkungan pembuatan tidak punya akses). Alur diuji dengan respons tiruan berformat API asli. Query lisensi Internet Archive adalah bagian paling berisiko; jika Archive selalu kosong atau error, pesan error akan tampil per sumber dan Commons tetap bekerja.
- Banyak adegan berarti banyak permintaan ke server publik (maks. 4 query per adegan, jeda 150 ms). Naskah sangat panjang butuh waktu; gunakan Hentikan bila perlu.
- Stok video Commons/Archive terbatas; tema spesifik sering menghasilkan "Tidak ditemukan". Itu disengaja: lebih baik kosong daripada tidak relevan. Turunkan skor minimum bila ingin lebih banyak hasil.
- Lisensi Internet Archive adalah pernyataan pengunggah; selalu periksa halaman sumber.
- Pexels tidak dimasukkan (tidak ada pencarian publik tanpa API key).
