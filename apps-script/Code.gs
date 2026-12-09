/**
 * Backend Neraca (keuangan keluarga) — Google Apps Script
 * Bisa ditempel di spreadsheet (Extensions > Apps Script), atau di project Apps Script yang berdiri sendiri:
 * di project mandiri, `setup` membuat spreadsheet "Neraca – Database" di Drive dan mengingat id-nya.
 *
 * Langkah pertama kali (lihat README):
 *   1. Isi LOGIN_USERNAME & LOGIN_PASSWORD di bawah, jalankan fungsi `setup`.
 *   2. Kosongkan lagi password di file ini (sudah tersimpan aman sebagai hash).
 *   3. Deploy > New deployment > Web app (Execute as: Me, Who has access: Anyone).
 */

// ====== DIISI SEKALI, LALU KOSONGKAN LAGI SETELAH `setup` DIJALANKAN ======
var LOGIN_USERNAME = '';
var LOGIN_PASSWORD = '';
// ==========================================================================

var TOKEN_DAYS = 90;
var TZ = 'Asia/Jakarta';

/** Struktur tabel. Kolom pertama selalu `id` (kecuali Harga & Pengaturan punya kunci sendiri). */
var SCHEMA = {
  Akun: ['id', 'nama', 'tipe', 'pemilik', 'saldo_awal', 'urutan', 'aktif'],
  Kantong: ['id', 'akun_id', 'nama', 'saldo_awal', 'target', 'urutan', 'aktif'],
  Transaksi: ['id', 'tanggal', 'tipe', 'nominal', 'akun_id', 'kantong_id', 'ke_akun_id', 'ke_kantong_id',
    'kategori', 'catatan', 'oleh', 'dibuat'],
  Aset: ['id', 'nama', 'jenis', 'kode', 'pemilik', 'sumber_harga', 'faktor', 'return_tahunan', 'urutan', 'aktif'],
  MutasiAset: ['id', 'tanggal', 'aset_id', 'tipe', 'jumlah', 'nominal', 'akun_id', 'kantong_id', 'catatan', 'oleh', 'dibuat'],
  Harga: ['id', 'tanggal', 'aset_id', 'harga', 'sumber'],
  Pengaturan: ['id', 'nilai'],
  // HP yang menerima notifikasi. Hanya dipakai server: tidak ikut dikirim ke aplikasi & tidak bisa diubah lewat `batch`.
  Perangkat: ['id', 'endpoint', 'p256dh', 'auth', 'nama', 'notif_transaksi', 'notif_peringatan', 'dibuat']
};
var PRIVAT = ['Perangkat'];
/** Kolom yang disimpan sebagai teks biasa (biar tanggal tidak diubah otomatis oleh Sheets). */
var TEXT_COLS = ['id', 'tanggal', 'akun_id', 'kantong_id', 'ke_akun_id', 'ke_kantong_id', 'aset_id', 'kode', 'dibuat', 'endpoint', 'p256dh', 'auth'];
var NUM_COLS = ['saldo_awal', 'target', 'nominal', 'jumlah', 'harga', 'faktor', 'return_tahunan', 'urutan'];

// ---------------------------------------------------------------- setup

/** Spreadsheet database: yang menempel ke script ini, atau yang dibuat `setup` untuk project mandiri. */
function db_() {
  var ss = SpreadsheetApp.getActive();
  if (ss) return ss;
  var id = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  if (id) return SpreadsheetApp.openById(id);
  throw new Error('Database belum ada. Jalankan fungsi setup dulu.');
}

function setup() {
  var ss = SpreadsheetApp.getActive();
  if (!ss) {
    var p = PropertiesService.getScriptProperties();
    var id = p.getProperty('SPREADSHEET_ID');
    ss = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.create('Neraca – Database');
    p.setProperty('SPREADSHEET_ID', ss.getId());
    Logger.log('Database spreadsheet: ' + ss.getUrl());
  }
  ss.setSpreadsheetTimeZone(TZ);
  Object.keys(SCHEMA).forEach(function (name) {
    var sh = ss.getSheetByName(name) || ss.insertSheet(name);
    var cols = SCHEMA[name];
    sh.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight('bold').setBackground('#eef2f7');
    sh.setFrozenRows(1);
    cols.forEach(function (c, i) {
      if (TEXT_COLS.indexOf(c) >= 0) sh.getRange(2, i + 1, sh.getMaxRows() - 1, 1).setNumberFormat('@');
      else if (NUM_COLS.indexOf(c) >= 0) sh.getRange(2, i + 1, sh.getMaxRows() - 1, 1).setNumberFormat('#,##0.####');
    });
    if (sh.getProtections(SpreadsheetApp.ProtectionType.SHEET).length === 0) {
      sh.protect().setDescription('Sebaiknya diubah lewat aplikasi').setWarningOnly(true);
    }
  });
  // tab bawaan yang kosong (mis. "Sheet1") dibuang
  ss.getSheets().forEach(function (sh) {
    if (!SCHEMA[sh.getName()] && sh.getName() !== '_gf' && sh.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(sh);
  });

  var props = PropertiesService.getScriptProperties();
  if (!props.getProperty('SECRET')) props.setProperty('SECRET', Utilities.getUuid() + Utilities.getUuid());
  if (!props.getProperty('PUSH_URL')) Logger.log('Notifikasi: isi Script Properties PUSH_URL & PUSH_SECRET (lihat README) bila ingin notifikasi.');
  if (LOGIN_USERNAME && LOGIN_PASSWORD) {
    var salt = Utilities.getUuid();
    props.setProperty('LOGIN_USER', LOGIN_USERNAME.trim().toLowerCase());
    props.setProperty('LOGIN_SALT', salt);
    props.setProperty('LOGIN_HASH', sha256(salt + LOGIN_PASSWORD));
  }
  if (!props.getProperty('LOGIN_HASH')) throw new Error('Isi LOGIN_USERNAME & LOGIN_PASSWORD dulu, lalu jalankan setup lagi.');

  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'updateHarga') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('updateHarga').timeBased().everyDays(1).atHour(17).inTimezone(TZ).create();
  Logger.log('Setup selesai. Sekarang kosongkan LOGIN_PASSWORD di kode, lalu Deploy sebagai Web app.');
}

// ---------------------------------------------------------------- HTTP

function doGet() {
  return json({ ok: true, app: 'keuangan', time: new Date().toISOString() });
}

function doPost(e) {
  try {
    var req = JSON.parse(e.postData.contents);
    if (req.action === 'login') return json({ ok: true, data: login(req.data || {}) });
    verifyToken(req.token);
    switch (req.action) {
      case 'getAll': return json({ ok: true, data: getAll() });
      case 'batch': return json({ ok: true, data: batch(req.data.ops || [], req.data.perangkat) });
      case 'daftarPerangkat': return json({ ok: true, data: daftarPerangkat(req.data || {}) });
      case 'hapusPerangkat': return json({ ok: true, data: hapusPerangkat(req.data || {}) });
      case 'tesNotif': return json({ ok: true, data: tesNotif(req.data || {}) });
      case 'updateHarga': return json({ ok: true, data: updateHarga() });
      case 'cariReksadana': return json({ ok: true, data: cariReksadana((req.data || {}).q) });
      case 'resetData': return json({ ok: true, data: resetData() }); // MASA UJI COBA: hapus baris ini setelah stabil
      default: throw new Error('Aksi tidak dikenal: ' + req.action);
    }
  } catch (err) {
    return json({ ok: false, error: String(err && err.message || err) });
  }
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// ---------------------------------------------------------------- auth

function sha256(s) {
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8);
  return Utilities.base64Encode(bytes);
}

function sign(payload) {
  var secret = PropertiesService.getScriptProperties().getProperty('SECRET');
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(payload, secret));
}

function login(d) {
  var props = PropertiesService.getScriptProperties();
  var user = String(d.username || '').trim().toLowerCase();
  var ok = user === props.getProperty('LOGIN_USER') &&
    sha256(props.getProperty('LOGIN_SALT') + String(d.password || '')) === props.getProperty('LOGIN_HASH');
  if (!ok) {
    Utilities.sleep(1500); // perlambat tebak-tebakan password
    throw new Error('Username atau password salah');
  }
  var exp = String(Date.now() + TOKEN_DAYS * 86400000);
  return { token: exp + '.' + sign(exp) };
}

function verifyToken(token) {
  var parts = String(token || '').split('.');
  if (parts.length !== 2 || sign(parts[0]) !== parts[1] || Number(parts[0]) < Date.now()) {
    throw new Error('AUTH: sesi habis, silakan login lagi');
  }
}

// ---------------------------------------------------------------- data

function sheet(name) {
  if (!SCHEMA[name]) throw new Error('Tabel tidak dikenal: ' + name);
  var ss = db_();
  var sh = ss.getSheetByName(name);
  if (!sh && PRIVAT.indexOf(name) >= 0) {
    // tabel baru yang ditambahkan setelah setup awal: buat otomatis
    sh = ss.insertSheet(name);
    sh.getRange(1, 1, 1, SCHEMA[name].length).setValues([SCHEMA[name]]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  if (!sh) throw new Error('Sheet ' + name + ' belum ada, jalankan setup');
  return sh;
}

function readTable(name) {
  var sh = sheet(name);
  var cols = SCHEMA[name];
  var n = sh.getLastRow() - 1;
  if (n < 1) return [];
  var values = sh.getRange(2, 1, n, cols.length).getValues();
  return values.filter(function (r) { return r[0] !== ''; }).map(function (r) {
    var o = {};
    cols.forEach(function (c, i) {
      var v = r[i];
      if (v instanceof Date) v = Utilities.formatDate(v, TZ, 'yyyy-MM-dd');
      o[c] = v;
    });
    return o;
  });
}

function getAll() {
  var out = {};
  Object.keys(SCHEMA).forEach(function (name) {
    if (PRIVAT.indexOf(name) < 0) out[name] = readTable(name);
  });
  out.serverTime = new Date().toISOString();
  return out;
}

function toRow(name, obj) {
  return SCHEMA[name].map(function (c) {
    var v = obj[c];
    if (v === undefined || v === null) return '';
    if (NUM_COLS.indexOf(c) >= 0 && v !== '') return Number(v);
    if (typeof v === 'boolean') return v;
    return String(v);
  });
}

/**
 * ops: [{op:'upsert', table, row} | {op:'delete', table, id}] — idempoten, aman diulang.
 * `perangkat` = id HP pengirim, supaya HP itu tidak dikirimi notifikasi atas catatannya sendiri.
 */
/**
 * MASA UJI COBA: kosongkan semua tabel data (judul kolom tetap). Daftar HP untuk notifikasi (Perangkat) tidak ikut.
 * Hapus fungsi ini dan case 'resetData' di doPost setelah aplikasi stabil.
 */
function resetData() {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var dihapus = 0;
    Object.keys(SCHEMA).forEach(function (name) {
      if (PRIVAT.indexOf(name) >= 0) return;
      var sh = sheet(name);
      var n = sh.getLastRow() - 1;
      if (n > 0) { sh.deleteRows(2, n); dihapus += n; }
    });
    return { dihapus: dihapus };
  } finally {
    lock.releaseLock();
  }
}

function batch(ops, perangkat) {
  ops.forEach(function (o) {
    if (PRIVAT.indexOf(o.table) >= 0) throw new Error('Tabel ' + o.table + ' tidak bisa diubah lewat batch');
  });
  var hasil = tulis(ops);
  var notif = 0;
  if (hasil.baru.length) {
    try { notif = notifTransaksiBaru(hasil.baru, perangkat); } catch (err) { Logger.log('Notifikasi gagal: ' + err); }
  }
  return { applied: ops.length, notif: notif };
}

/** Terapkan operasi ke sheet. Mengembalikan transaksi yang baru dibuat (bukan hasil ubah). */
function tulis(ops) {
  var baru = [];
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var cache = {};
    function idx(name) {
      if (!cache[name]) {
        var sh = sheet(name);
        var n = sh.getLastRow() - 1;
        var ids = n > 0 ? sh.getRange(2, 1, n, 1).getValues().map(function (r) { return String(r[0]); }) : [];
        cache[name] = { sh: sh, ids: ids };
      }
      return cache[name];
    }
    ops.forEach(function (o) {
      var t = idx(o.table);
      if (o.op === 'upsert') {
        var row = toRow(o.table, o.row);
        var i = t.ids.indexOf(String(o.row.id));
        if (i >= 0) t.sh.getRange(i + 2, 1, 1, row.length).setValues([row]);
        else {
          t.sh.appendRow(row);
          t.ids.push(String(o.row.id));
          if (o.table === 'Transaksi') baru.push(o.row);
        }
      } else if (o.op === 'delete') {
        var j = t.ids.indexOf(String(o.id));
        if (j >= 0) { t.sh.deleteRow(j + 2); t.ids.splice(j, 1); }
      } else {
        throw new Error('Operasi tidak dikenal: ' + o.op);
      }
    });
    return { baru: baru };
  } finally {
    lock.releaseLock();
  }
}

// ---------------------------------------------------------------- notifikasi
//
// Apps Script tidak bisa mengenkripsi Web Push, jadi pengiriman diserahkan ke fungsi kecil di Vercel (api/push.js).
// Script Properties: PUSH_URL = https://<aplikasi>.vercel.app/api/push, PUSH_SECRET = sama dengan di Vercel.

var BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
var AMBANG = [1, 0.8]; // peringatan saat pengeluaran bulan ini melewati 100% / 80% gaji acuan

function rupiah(n) {
  var s = String(Math.round(Math.abs(Number(n) || 0))).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return (n < 0 ? '-' : '') + 'Rp ' + s;
}
function bool(v) { return v === true || String(v).toUpperCase() === 'TRUE'; }

function pengaturan(id) {
  var r = readTable('Pengaturan').filter(function (p) { return String(p.id) === id; })[0];
  return r ? String(r.nilai) : '';
}

/** Gaji acuan yang berlaku di bulan `ym` (riwayat JSON di Pengaturan `gaji_acuan`). */
function gajiPada(ym) {
  var list;
  try { list = JSON.parse(pengaturan('gaji_acuan') || '[]'); } catch (e) { return 0; }
  var n = 0;
  list.sort(function (a, b) { return String(a.mulai).localeCompare(String(b.mulai)); })
    .forEach(function (g) { if (String(g.mulai) <= ym) n = Number(g.nominal) || 0; });
  return n;
}

function daftarPerangkat(d) {
  var endpoint = String(d.endpoint || '');
  if (!d.id || endpoint.indexOf('https://') !== 0 || !d.p256dh || !d.auth) throw new Error('Data langganan notifikasi tidak lengkap');
  var lama = readTable('Perangkat').filter(function (p) { return p.id === d.id; })[0];
  tulis([{ op: 'upsert', table: 'Perangkat', row: {
    id: d.id, endpoint: endpoint, p256dh: d.p256dh, auth: d.auth, nama: String(d.nama || '').slice(0, 40),
    notif_transaksi: d.notif_transaksi !== false, notif_peringatan: d.notif_peringatan !== false,
    dibuat: lama ? lama.dibuat : new Date().toISOString()
  } }]);
  return { ok: true };
}

function hapusPerangkat(d) {
  tulis([{ op: 'delete', table: 'Perangkat', id: String(d.id || '') }]);
  return { ok: true };
}

function tesNotif(d) {
  var p = readTable('Perangkat').filter(function (x) { return x.id === d.id; })[0];
  if (!p) throw new Error('Perangkat ini belum terdaftar untuk notifikasi');
  var sent = kirimPush([{ p: p, payload: { title: 'Notifikasi aktif', body: 'Pemasukan & pengeluaran akan muncul di sini.', tag: 'tes', url: '/' } }]);
  if (!sent) throw new Error('Notifikasi belum terkirim. Cek PUSH_URL & PUSH_SECRET di Script Properties.');
  return { sent: sent };
}

/** Notifikasi untuk transaksi baru + peringatan pengeluaran. Mengembalikan jumlah notifikasi terkirim. */
/** Gaji yang dibagi langsung ke beberapa kantong (catatan sama) dijadikan satu notifikasi. */
function gabungGaji_(tx) {
  var out = [], grup = {};
  tx.forEach(function (t) {
    if (t.tipe !== 'masuk' || !/gaji/i.test(t.kategori) || !t.catatan) return out.push(t);
    var k = t.tanggal + '|' + t.catatan;
    if (!grup[k]) { grup[k] = { id: t.id, tipe: 'masuk', tanggal: t.tanggal, nominal: 0, kategori: t.kategori, catatan: t.catatan, akun_id: '', kantong_id: '', _ke: 0, _asli: t }; out.push(grup[k]); }
    grup[k].nominal += Number(t.nominal);
    grup[k]._ke++;
  });
  return out.map(function (g) { return g._ke === 1 ? g._asli : g; });
}

function notifTransaksiBaru(rows, pengirimId) {
  var tx = gabungGaji_(rows.filter(function (t) { return t.tipe === 'masuk' || t.tipe === 'keluar'; }));
  if (!tx.length) return 0;
  var hp = readTable('Perangkat');
  if (!hp.length) return 0;

  var nama = {};
  readTable('Akun').forEach(function (a) { nama[a.id] = a.nama; });
  readTable('Kantong').forEach(function (k) { nama[k.id] = k.nama; });
  var batas = Number(pengaturan('notif_batas_besar')) || 0;
  var pengirim = hp.filter(function (p) { return p.id === pengirimId; })[0];
  var dari = pengirim && pengirim.nama ? ' · dari ' + pengirim.nama : '';
  var lain = hp.filter(function (p) { return p.id !== pengirimId; });
  var pesan = [];
  function ke(list, payload) { list.forEach(function (p) { pesan.push({ p: p, payload: payload }); }); }
  function besar(t) { return t.tipe === 'keluar' && batas > 0 && Number(t.nominal) >= batas; }
  function detail(t) {
    var tempat = t._ke ? 'dibagi ke ' + t._ke + ' kantong' : (nama[t.akun_id] || '') + (t.kantong_id && nama[t.kantong_id] ? ' › ' + nama[t.kantong_id] : '');
    return [t.kategori || 'Tanpa kategori', tempat].filter(String).join(' · ') + (t.catatan ? ' — ' + t.catatan : '') + dari;
  }
  function judul(t) { return (t.tipe === 'masuk' ? 'Pemasukan ' : besar(t) ? 'Pengeluaran besar ' : 'Pengeluaran ') + rupiah(t.nominal); }

  if (tx.length <= 3) {
    // satu notifikasi per transaksi: "Pengeluaran Rp 50.000" / "Makan · BCA › Dapur — catatan"
    tx.forEach(function (t) {
      var penerima = lain.filter(function (p) { return bool(p.notif_transaksi) || (besar(t) && bool(p.notif_peringatan)); });
      ke(penerima, { title: judul(t), body: detail(t), tag: 'tx-' + t.id, url: '/', penting: besar(t) });
    });
  } else {
    // banyak sekaligus (mis. HP baru online): satu ringkasan, pengeluaran besar tetap dikirim satu-satu
    var masuk = 0, keluar = 0;
    tx.forEach(function (t) { if (t.tipe === 'masuk') masuk += Number(t.nominal); else keluar += Number(t.nominal); });
    ke(lain.filter(function (p) { return bool(p.notif_transaksi); }), {
      title: tx.length + ' transaksi baru', body: 'Pengeluaran ' + rupiah(keluar) + ', pemasukan ' + rupiah(masuk) + dari, tag: 'tx-ringkas', url: '/'
    });
    tx.filter(besar).forEach(function (t) {
      ke(lain.filter(function (p) { return bool(p.notif_peringatan); }), { title: judul(t), body: detail(t), tag: 'tx-' + t.id, url: '/', penting: true });
    });
  }

  // peringatan: pengeluaran bulan berjalan melewati 80% / 100% gaji acuan (ke semua HP, termasuk pengirim)
  var ym = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd').slice(0, 7);
  var tambahan = tx.filter(function (t) { return t.tipe === 'keluar' && String(t.tanggal).slice(0, 7) === ym; })
    .reduce(function (s, t) { return s + Number(t.nominal); }, 0);
  var gaji = tambahan ? gajiPada(ym) : 0;
  if (gaji > 0) {
    var sesudah = readTable('Transaksi').filter(function (t) { return t.tipe === 'keluar' && String(t.tanggal).slice(0, 7) === ym; })
      .reduce(function (s, t) { return s + Number(t.nominal); }, 0);
    var sebelum = sesudah - tambahan;
    var bln = BULAN[Number(ym.slice(5, 7)) - 1];
    AMBANG.some(function (a) {
      if (sebelum >= a * gaji || sesudah < a * gaji) return false;
      ke(hp.filter(function (p) { return bool(p.notif_peringatan); }), {
        title: a >= 1 ? 'Pengeluaran ' + bln + ' melewati gaji' : 'Pengeluaran ' + bln + ' sudah ' + Math.round(a * 100) + '% dari gaji',
        body: rupiah(sesudah) + ' dari gaji acuan ' + rupiah(gaji) + ' (' + ((sesudah / gaji) * 100).toFixed(1).replace('.', ',') + '%).',
        tag: 'anggaran-' + ym, url: '/', penting: true
      });
      return true;
    });
  }

  return kirimPush(pesan);
}

/** pesan: [{ p: baris Perangkat, payload }]. Endpoint yang sudah tidak berlaku dihapus otomatis. */
function kirimPush(pesan) {
  if (!pesan.length) return 0;
  var props = PropertiesService.getScriptProperties();
  var url = props.getProperty('PUSH_URL');
  var secret = props.getProperty('PUSH_SECRET');
  if (!url || !secret) { Logger.log('Notifikasi dilewati: PUSH_URL / PUSH_SECRET belum diisi'); return 0; }
  var res = UrlFetchApp.fetch(url, {
    method: 'post',
    contentType: 'application/json',
    muteHttpExceptions: true,
    payload: JSON.stringify({
      secret: secret,
      messages: pesan.map(function (m) {
        return { subscription: { endpoint: m.p.endpoint, keys: { p256dh: m.p.p256dh, auth: m.p.auth } }, payload: m.payload };
      })
    })
  });
  if (res.getResponseCode() !== 200) { Logger.log('Push gagal ' + res.getResponseCode() + ': ' + res.getContentText()); return 0; }
  var out = JSON.parse(res.getContentText());
  if (out.gone && out.gone.length) {
    var mati = readTable('Perangkat').filter(function (p) { return out.gone.indexOf(p.endpoint) >= 0; });
    if (mati.length) tulis(mati.map(function (p) { return { op: 'delete', table: 'Perangkat', id: p.id }; }));
  }
  return out.sent || 0;
}

// ---------------------------------------------------------------- harga harian

var OZ_TO_GRAM = 31.1034768;

/** Dijalankan otomatis tiap hari ±17:00 WIB, bisa juga dipanggil dari aplikasi. */
function updateHarga() {
  var today = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
  var aset = readTable('Aset').filter(function (a) { return a.aktif !== false && a.sumber_harga === 'auto'; });
  var ops = [], log = [];
  var goldPerGram = null;
  var reksadana = null;

  aset.forEach(function (a) {
    try {
      var price = null, tgl = today;
      if (a.jenis === 'saham') {
        price = yahooPrice(String(a.kode).toUpperCase() + '.JK') || gfPrice('IDX:' + String(a.kode).toUpperCase());
      } else if (a.jenis === 'emas') {
        if (goldPerGram === null) goldPerGram = fetchGoldPerGram();
        price = goldPerGram * (Number(a.faktor) || 1);
      } else if (a.jenis === 'kripto') {
        price = yahooPrice(String(a.kode).toUpperCase() + '-IDR');
      } else if (a.jenis === 'reksadana') {
        if (reksadana === null) reksadana = ambilReksadana_();
        var f = reksadana[String(a.kode)];
        if (f) { price = f.nab; tgl = f.tanggal || today; } // NAB dicatat pada tanggal NAB-nya (biasanya H-1)
      }
      if (price && isFinite(price) && price > 0) {
        price = Math.round(price * 100) / 100;
        ops.push({ op: 'upsert', table: 'Harga', row: { id: tgl + '_' + a.id, tanggal: tgl, aset_id: a.id, harga: price, sumber: 'auto' } });
        log.push(a.nama + ': ' + price);
      } else {
        log.push(a.nama + ': gagal ambil harga');
      }
    } catch (err) {
      log.push(a.nama + ': error ' + err);
    }
  });
  if (ops.length) batch(ops);
  Logger.log(log.join('\n'));
  return { tanggal: today, updated: ops.length, log: log };
}

function yahooPrice(symbol) {
  try {
    var url = 'https://query1.finance.yahoo.com/v8/finance/chart/' + encodeURIComponent(symbol) + '?range=1d&interval=1d';
    var res = UrlFetchApp.fetch(url, { muteHttpExceptions: true, headers: { 'User-Agent': 'Mozilla/5.0' } });
    if (res.getResponseCode() !== 200) return null;
    var meta = JSON.parse(res.getContentText()).chart.result[0].meta;
    return Number(meta.regularMarketPrice) || null;
  } catch (e) {
    return null;
  }
}

/** Cadangan: rumus GOOGLEFINANCE di sheet bantu tersembunyi. */
function gfPrice(ticker) {
  var ss = db_();
  var sh = ss.getSheetByName('_gf') || ss.insertSheet('_gf').hideSheet();
  var cell = sh.getRange('A1');
  cell.setFormula('=GOOGLEFINANCE("' + ticker.replace(/"/g, '') + '")');
  SpreadsheetApp.flush();
  var v = Number(cell.getValue());
  cell.clearContent();
  return v > 0 ? v : null;
}

// ---------------------------------------------------------------- reksadana (NAB harian dari Pasardana)

var PASARDANA_URL = 'https://pasardana.id/api/FundSearchResult/GetAll';

/**
 * Semua reksadana beserta NAB terakhirnya, { id: { id, nama, nab, tanggal, kategori } }.
 * Data penuh ±6 MB, jadi versi ringkasnya disimpan di cache 6 jam (dipecah karena batas 100 KB per kunci).
 */
function ambilReksadana_() {
  var teks = bacaCacheBesar_('reksadana');
  if (!teks) {
    var res = UrlFetchApp.fetch(PASARDANA_URL, { muteHttpExceptions: true, headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' } });
    if (res.getResponseCode() !== 200) throw new Error('data reksadana tidak tersedia (' + res.getResponseCode() + ')');
    var semua = JSON.parse(res.getContentText().replace(/^\uFEFF/, ''));
    teks = semua
      .filter(function (f) { return f.Id && Number(f.NetAssetValue) > 0; })
      .map(function (f) {
        return [f.Id, String(f.Name || '').replace(/[|\r\n]/g, ' '), f.NetAssetValue, String(f.LastUpdate || '').slice(0, 10), f.ConservativeCategory || ''].join('|');
      })
      .join('\n');
    simpanCacheBesar_('reksadana', teks, 6 * 3600);
  }
  var out = {};
  teks.split('\n').forEach(function (baris) {
    var k = baris.split('|');
    out[k[0]] = { id: k[0], nama: k[1], nab: Number(k[2]), tanggal: k[3], kategori: k[4] };
  });
  return out;
}

/** Cari reksadana menurut nama (semua kata harus ada), untuk form aset. */
function cariReksadana(q) {
  var kata = String(q || '').toLowerCase().split(/\s+/).filter(function (w) { return w; });
  if (!kata.length) return [];
  var semua = ambilReksadana_();
  return Object.keys(semua)
    .map(function (id) { return semua[id]; })
    .filter(function (f) { var n = f.nama.toLowerCase(); return kata.every(function (w) { return n.indexOf(w) >= 0; }); })
    .sort(function (a, b) { return b.tanggal.localeCompare(a.tanggal) || a.nama.localeCompare(b.nama); })
    .slice(0, 12);
}

/** CacheService membatasi 100 KB per kunci: teks dipecah ke beberapa kunci. Diam bila cache tidak tersedia. */
function simpanCacheBesar_(kunci, teks, detik) {
  try {
    var potong = {}, n = 0;
    for (var i = 0; i < teks.length; i += 90000) potong[kunci + '_' + n++] = teks.slice(i, i + 90000);
    potong[kunci + '_n'] = String(n);
    CacheService.getScriptCache().putAll(potong, detik);
  } catch (e) { /* tanpa cache: ambil ulang lain kali */ }
}
function bacaCacheBesar_(kunci) {
  try {
    var cache = CacheService.getScriptCache();
    var n = Number(cache.get(kunci + '_n'));
    if (!n) return null;
    var keys = [];
    for (var i = 0; i < n; i++) keys.push(kunci + '_' + i);
    var got = cache.getAll(keys), teks = '';
    for (var j = 0; j < n; j++) { if (got[keys[j]] == null) return null; teks += got[keys[j]]; }
    return teks;
  } catch (e) {
    return null;
  }
}

/** Harga emas dunia (USD/troy oz) × kurs USD/IDR ÷ 31,1 = Rupiah per gram. */
function fetchGoldPerGram() {
  var usdPerOz = yahooPrice('GC=F');
  var usdIdr = yahooPrice('USDIDR=X') || gfPrice('CURRENCY:USDIDR');
  if (!usdPerOz || !usdIdr) throw new Error('harga emas / kurs tidak tersedia');
  return usdPerOz * usdIdr / OZ_TO_GRAM;
}
