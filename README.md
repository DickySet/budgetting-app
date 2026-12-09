# Neraca

PWA catatan keuangan & investasi keluarga. Datanya disimpan di **Google Spreadsheet**, backend-nya **Google Apps Script**, frontend-nya di-hosting di **Vercel**. Semuanya gratis.

```
HP (PWA, Vercel)  ⇄  Apps Script Web App  ⇄  Google Spreadsheet
                         ├─ tiap hari ±17:00 WIB: ambil harga saham & emas
                         └─ transaksi baru → Vercel /api/push → notifikasi ke HP lain
```

## Fitur

- **Dua tampilan, data sama.** Di HP berupa aplikasi untuk mencatat sehari-hari. Di laptop (layar ≥1024px) berupa dasbor untuk dievaluasi berdua, dengan menu di atas:
  - filter periode: bulan ini, bulan lalu, 3/6/12 bulan, tahun ini, atau tanggal bebas; semua angka dibandingkan dengan periode sebelumnya yang setara
  - kartu kekayaan bersih (komposisi kas/investasi, saldo tiap rekening) dan empat kartu angka kunci
  - poin untuk dibahas, dirangkum otomatis dari catatan
  - grafik batang pemasukan vs pengeluaran per bulan dengan garis **gaji acuan**, dan tren kekayaan bersih
  - pengeluaran per kategori, pengeluaran terbesar, tabel aktivitas dengan pencarian & saringan, tabel investasi
  - tombol Cetak untuk arsip PDF
  - halaman Transaksi, Investasi, dan Atur juga punya susunan laptop selebar layar
- **Gaji acuan** (Atur → Gaji acuan): gaji per bulan yang berlaku mulai bulan tertentu, tersimpan di sheet Pengaturan (`gaji_acuan`). Cukup tambah entri baru bila gaji berubah; bulan-bulan lama tetap memakai angka lamanya.
- **Satu dompet bersama**: semua rekening, investasi, dan transaksi tampil dalam satu tampilan keluarga. Login satu untuk berdua.
- Tampilan ala aplikasi bank di HP: blok coklat bergradasi dengan saldo yang menghitung naik, lembaran krem berisi daftar, tombol untuk sembunyikan saldo, mode terang/gelap (Atur → Tampilan). Grafik muncul saat dibuka.
- **Akun & kantong**: BCA, Seabank, Jago, Cash, dll. Tiap akun bisa dipecah ke kantong (Tabungan Nikah, Laptop, Budget Main, …).
- **Bagi gaji sekali tekan**: gaji cair di akhir bulan untuk bulan berikutnya. Yang cair mulai tanggal 20 dihitung gaji bulan depan (25 Nov = gaji Desember; batasnya `HARI_GAJIAN_MULAI` di `src/lib/bagiGaji.ts`). Setelah gaji dicatat (kategori "Gaji"), muncul layar untuk membagi gaji ke pos-pos (kantong/rekening). Kartu pengingatnya hilang begitu periode itu sudah dibagi. Angkanya terisi dari pembagian terakhir, atau dari transfer dalam 7 hari setelah gajian sebelumnya bila baru pertama kali. Bila gajinya berubah, ada tombol "Sesuaikan ke gaji baru" (proporsional). Satu tombol mencatat gaji + semua transfernya. Bisa juga dibuka dari kartu "Bagi gaji" di Beranda HP atau tombol di halaman Transaksi laptop. Polanya disimpan di Pengaturan (`pola_bagi_gaji`).
- **Transaksi**: keluar, masuk, atau transfer (antar akun maupun antar kantong). Nominal bisa diketik `50rb` atau `1,5jt`.
- **Saldo dihitung otomatis** dari semua transaksi. Nggak perlu copy tab tiap bulan lagi.
- **Investasi ngikutin harga pasar**:
  - Saham IDX: harga otomatis tiap hari (Yahoo Finance, cadangannya GOOGLEFINANCE).
  - Emas: otomatis dari harga emas dunia × kurs USD/IDR × faktor. Faktornya dikalibrasi dengan input harga buyback Antam/Pegadaian.
  - Reksadana: input NAB manual. Di antara input, nilainya diestimasi dari perkiraan return per tahun.
  - Nilai sekarang, modal, untung/rugi, grafik riwayat, dan proyeksi ke depan.
- **Offline**: transaksi tetap bisa dicatat tanpa sinyal, lalu terkirim otomatis pas online.
- **Notifikasi** (gratis, lewat Web Push): muncul saat HP lain mencatat pemasukan/pengeluaran ("Pengeluaran Rp 50.000 · Makan · BCA › Dapur"), dan peringatan saat pengeluaran bulan ini mencapai 80%/100% gaji acuan atau ada pengeluaran di atas batas. Diatur per HP di Atur → Notifikasi.
- Export CSV.

---

## Setup (sekali saja)

### 1. Spreadsheet + Apps Script

1. Buat **Google Spreadsheet baru**, misalnya "Neraca – Database".
2. Buka menu **Extensions → Apps Script**.
3. Hapus isi `Code.gs`, lalu paste semua isi file [`apps-script/Code.gs`](apps-script/Code.gs).
4. Klik ⚙️ **Project Settings**, centang **Show "appsscript.json" manifest file in editor**. Buka `appsscript.json`, lalu paste isi [`apps-script/appsscript.json`](apps-script/appsscript.json).
5. Di bagian atas `Code.gs`, isi username dan password login:
   ```js
   var LOGIN_USERNAME = 'kita';
   var LOGIN_PASSWORD = 'password-yang-kuat';
   ```
6. Pilih fungsi **`setup`** di toolbar, lalu klik **Run**.
   - Google akan minta izin. Klik **Review permissions** → pilih akun → **Advanced** → **Go to … (unsafe)** → **Allow**. Peringatan ini wajar untuk script buatan sendiri.
   - `setup` akan membuat tab `Akun`, `Kantong`, `Transaksi`, `Aset`, `MutasiAset`, `Harga`, `Pengaturan`, plus jadwal ambil harga harian.
7. **Kosongkan lagi** `LOGIN_PASSWORD = ''`, lalu Save. Password-nya sudah tersimpan sebagai hash di Script Properties.
8. Klik **Deploy → New deployment** → ⚙️ **Web app**:
   - Execute as: **Me**
   - Who has access: **Anyone**
   - Klik **Deploy**, lalu salin **Web app URL** (`https://script.google.com/macros/s/…/exec`).

> Kalau nanti `Code.gs` diubah: **Deploy → Manage deployments → ✏️ Edit → Version: New version → Deploy**. Dengan cara ini URL-nya tetap sama.
>
> Ganti password: isi lagi `LOGIN_PASSWORD`, jalankan `setup`, lalu kosongkan lagi.

### 2. Frontend di Vercel

1. Push folder ini ke repo GitHub (boleh private).
2. Di [vercel.com](https://vercel.com): **Add New → Project** → pilih repo-nya. Framework akan terdeteksi otomatis sebagai **Vite**.
3. Di **Environment Variables**, tambahkan `VITE_API_URL` = Web app URL dari langkah 1.8. Ini opsional, karena URL juga bisa diisi di layar login.
4. Klik **Deploy**. Hasilnya alamat seperti `keuangan-kita.vercel.app`.

### 3. Pasang di HP

- **Android (Chrome)**: buka alamatnya → menu ⋮ → **Add to Home screen / Install app**.
- **iPhone (Safari)**: buka alamatnya → tombol Share → **Add to Home Screen**.

Login pakai username dan password dari langkah 1.5. Lalu buka tab **Atur** untuk menambah akun, kantong, dan aset beserta saldo awalnya.

### 4. Notifikasi (opsional)

Apps Script tidak bisa mengenkripsi notifikasi web sendiri, jadi pengirimannya lewat fungsi kecil `api/push.js` di Vercel (gratis, ikut ter-deploy otomatis). Daftar HP penerima tetap disimpan di sheet **Perangkat** (dibuat otomatis, tidak ikut terkirim ke aplikasi).

1. Buat kunci sekali: `npx web-push generate-vapid-keys`. Atau pakai isi `.env.local` yang sudah dibuat untuk development.
2. Di Vercel → **Settings → Environment Variables**, tambahkan:
   - `VITE_VAPID_PUBLIC_KEY` = Public Key
   - `VAPID_PRIVATE_KEY` = Private Key
   - `PUSH_SECRET` = teks acak panjang (rahasia bersama dengan Apps Script)

   Lalu **Redeploy**, karena kunci publik ikut dimasukkan saat build.
3. Di Apps Script: tempel `Code.gs` terbaru, lalu **Project Settings → Script Properties**, tambahkan:
   - `PUSH_URL` = `https://<alamat-aplikasi>.vercel.app/api/push`
   - `PUSH_SECRET` = sama dengan di Vercel

   Lalu **Deploy → Manage deployments → Edit → Version: New version**, supaya kode baru dipakai.
4. Di tiap HP: **Atur → Notifikasi → Notifikasi di perangkat ini**, lalu tekan **Kirim notifikasi percobaan**. Isi juga "Nama perangkat" (mis. HP Dicky) supaya notifikasi di HP lain menyebut asalnya.

Catatan:
- **iPhone** (iOS 16.4 ke atas): notifikasi hanya jalan kalau aplikasi dibuka dari ikon di Layar Utama.
- HP yang mencatat tidak dikirimi notifikasi atas catatannya sendiri.
- Bila lebih dari 3 transaksi masuk sekaligus (mis. HP baru online), notifikasinya diringkas jadi satu.
- Logout otomatis menghentikan notifikasi di HP itu.

---

## Cara pakai investasi

1. **Atur → + Aset**: pilih jenisnya.
   - Saham: isi kode, misalnya `BBCA`. Harganya otomatis.
   - Emas: harganya otomatis.
   - Reksadana: harganya manual. Isi perkiraan return per tahun kalau mau ada estimasi harian, misalnya 4,5% untuk pasar uang.
2. Buka aset di tab **Investasi → Beli**. Isi jumlah (lot / gram / unit) dan total Rupiah-nya.
   - Untuk kepemilikan lama, kosongkan "Dibayar dari" supaya saldo kas tidak berkurang.
3. **Input harga**:
   - Reksadana: isi NAB terbaru sesekali.
   - Emas: isi harga buyback asli, lalu centang "kalibrasi". Setelah itu harga otomatis akan menyesuaikan.
4. Tombol **↻ Ambil harga terbaru** mengambil harga saat itu juga, tanpa menunggu jadwal jam 17:00.

---

## Development

```bash
npm install
node dev/mock-server.mjs --seed   # backend tiruan: menjalankan Code.gs asli di Node, login demo/demo
npm run dev                        # http://localhost:5173 → isi server http://localhost:8787
npm run build                      # build produksi ke dist/
```

- Mulai dari nol (tanpa data contoh): `node dev/mock-server.mjs`, tanpa `--seed`.
- `.env.development.local` berisi `VITE_API_URL=http://localhost:8787`, jadi saat development login langsung ke server tiruan.
- Pratinjau ukuran HP di laptop: buka `http://localhost:5173/dev/hp.html`.

`dev/mock-server.mjs` menjalankan `apps-script/Code.gs` yang asli dengan tiruan layanan Google, jadi perubahan di backend bisa dites lokal. Data contohnya ada di `dev/seed.json`.

Bila `.env.local` berisi `VITE_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, dan `PUSH_SECRET`, server tiruan juga menjalankan `api/push.js` dan mencetak setiap notifikasi yang dikirim (`[push] → …`), jadi notifikasi bisa dites di Chrome lewat localhost.

## Struktur

```
apps-script/      backend (ditempel ke Apps Script)
api/push.js       fungsi Vercel: kirim notifikasi (dipanggil Apps Script)
dev/              server tiruan + data contoh
src/
  api.ts          komunikasi ke Apps Script, cache & antrian offline
  store.tsx       state + sinkronisasi
  calc.ts         hitung saldo, posisi investasi, riwayat nilai, proyeksi
  format.ts       format Rupiah, tanggal, parsing input
  styles.css      Tailwind v4 + token warna (coklat, krem, putih, hitam) sebagai variabel CSS
  lib/            cn() untuk class, preset animasi (motion.ts), periode.ts (filter tanggal & pembanding),
                  gaji.ts (gaji acuan), bagiGaji.ts (pola & transfer bagi gaji), push.ts (notifikasi), aksi.ts, export CSV
  hooks/          useLedgerRows, usePersistentState/useToggle, useScrollLock, useElementSize
  components/
    ui/           komponen dasar reusable: Button, Sheet, Segmented, Field/Input/Select/Switch,
                  ListRow, Glyph, Section, Card, Stat, Money (angka menghitung), Collapse, BarList, Toast,
                  MetricCard + TrendPill (kartu angka HP & laptop), DateRangePicker,
                  report.tsx: Panel, Delta, ShareBar, DataTable
    layout/       AppHeader + BottomNav (HP), DesktopShell (menu atas laptop), navigation.ts (daftar tab),
                  Page/Hero/Body (blok coklat + lembaran krem di HP, judul biasa di laptop)
    charts/       NetWorthChart, LineChart (HP); CashflowChart, TrendChart (laporan laptop)
    Ledger.tsx, MonthSwitcher.tsx, pickers.tsx, FormTransaksi.tsx, BagiGaji.tsx
  pages/
    Beranda.tsx, Transaksi.tsx (HP), TransaksiDesktop.tsx (laptop), Login.tsx
    laporan/      dasbor laptop + useLaporan (semua hitungan & poin evaluasi), dipecah per kartu
    investasi/    halaman HP & laptop, kolom tabel, detail aset, form beli/jual, form harga, proyeksi
    pengaturan/   halaman, form rekening/kantong/aset/gaji acuan
```

Styling memakai Tailwind. Semua warna lewat variabel CSS (`--bg`, `--ink`, `--brand`, dst. di `src/styles.css`), jadi mengganti tema cukup di satu tempat. Class `on-brand` membalik warna untuk area coklat, jadi komponen yang sama tampil benar di atas coklat maupun krem. Animasi memakai [Motion](https://motion.dev); presetnya ada di `src/lib/motion.ts`, dan animasi otomatis dimatikan bila HP diset "kurangi gerakan".
