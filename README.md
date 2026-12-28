# Signable E-Card (GitHub Pages)

Kartu ucapan 3D pop-up bertema Tahun Baru. Anda yang mengisi semua ucapan, lalu membagikan link-nya. Penerima hanya melihat kartu yang sudah terisi.

- **Link untuk penerima:** `https://v30-star.github.io/signable/`
- **Mode edit (untuk Anda):** `https://v30-star.github.io/signable/?edit`

## Cara mengisi kartu

1. Buka link **mode edit**. Panel "Mode edit kartu" muncul di kiri atas.
2. Kalau diminta, pilih desain (ulang tahun, perpisahan, anniversary, bayi).
3. Di **Menandatangani sebagai**, ketik nama orang pertama, lalu klik **Ganti**.
4. Klik **Buka kartu**, lalu **Tanda tangani kartu**. Tulis atau gambar ucapannya (**Gambar** / **Ketik**), lalu **Kembali ke kartu**. Ucapan tersimpan otomatis.
5. Ulangi langkah 3–4 untuk setiap orang. Setiap nama menjadi satu penanda tangan, dan namanya muncul saat penerima mengarahkan kursor atau mengetuk ucapan itu.
6. Opsional: buka **Teks di kartu** untuk mengganti tulisan di kartu, misalnya `headline2` → nama penerima. Klik **Terapkan teks**.
7. Klik **Pratinjau** untuk melihat kartu persis seperti yang dilihat penerima.
8. Klik **Unduh card.json**.
9. Di GitHub, buka repo ini → **Add file → Upload files** → unggah `card.json` (menggantikan yang lama) → **Commit changes**.
10. Tunggu sekitar 1 menit, lalu bagikan **link untuk penerima**.

Draf mode edit tersimpan di browser yang Anda pakai. Kalau pindah komputer, buka mode edit lalu **Muat ulang dari repo**, atau **Impor JSON**.

## Beberapa kartu sekaligus

Simpan kartu lain sebagai `cards/<nama>.json`, misalnya `cards/budi.json`.
- Edit: `…/signable/?card=budi&edit`
- Bagikan: `…/signable/?card=budi`

Tombol unduh di mode edit otomatis memberi nama file yang sesuai (`budi.json`). Unggah file itu ke folder `cards/`.

## Isi repo

| File | Isi |
|---|---|
| `index.html` | Halaman dan tampilan antarmuka |
| `app.js` | Kode kartu 3D (sudah dirapikan, bisa diedit). Pengaturan kecepatan/kualitas ada di blok `ECARD` paling atas |
| `ecard-host.js` | Pengganti penyimpanan Claude: membaca `card.json`, plus panel mode edit |
| `card.json` | Isi kartu: desain, teks, dan semua ucapan |
| `ecard-sound.js` | Suara: denting jam, kembang api, melodi "Auld Lang Syne" (domain publik), tombol 🔊. Volume/tempo di `SOUND` paling atas |

Bentuk `card.json`:

```json
{
  "design": "birthday",
  "copy": { "headline2": "BUDI" },
  "signers": {
    "s_sari": { "name": "Sari", "items": [ ... ] }
  }
}
```

`design` bisa `birthday` (sekarang bertema Tahun Baru), `farewell`, `anniversary`, atau `baby`. `items` dibuat oleh editor kartu, jadi jangan diketik manual.

## Mengedit kode

- Teks bawaan tiap desain: cari `"Selamat Tahun Baru"`, `"Bon Voyage"`, `"The Summit Log"`, atau `"Hello, Little One"` di `app.js`.
- Gambar Tahun Baru (jam, kembang api, tabung, sparkler): cari `[Tahun Baru]` di `app.js`.
- Maskot kelinci Koko (warna bulu, syal, gerakan lompat/lambai): cari `[Tahun Baru] Koko` di `app.js`. Warna ada di objek `C`, gerakan di `t.nyAnim.push(...)`.
- Teks tombol dan petunjuk di layar tanda tangan: di `app.js`, misalnya cari `"Tanda tangani kartu"` atau `"Selesai menggambar"`.
- Kecepatan dan kualitas grafis: blok `ECARD` di baris paling atas `app.js` (`textureScale`, `shadowMapSize`, `maxPixelRatio`, …).
- Teks tombol dan panel: `index.html`.

Setelah diedit dan di-commit, GitHub Pages memperbarui situs dalam ±1 menit.
