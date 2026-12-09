// Server tiruan untuk development: menjalankan apps-script/Code.gs ASLI di Node
// dengan tiruan layanan Google (SpreadsheetApp, Utilities, dll). Data disimpan di memori.
//
//   node dev/mock-server.mjs [--seed]
//   lalu di layar login isi server: http://localhost:8787  (user: demo / pass: demo)
import http from 'node:http'
import fs from 'node:fs'
import vm from 'node:vm'
import crypto from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const here = path.dirname(fileURLToPath(import.meta.url))
const PORT = Number(process.env.PORT || 8787)

// kunci notifikasi dari .env.local (lihat README) supaya api/push.js bisa jalan lokal
const envFile = path.join(here, '../.env.local')
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^([A-Z_]+)=(.*)$/)
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2]
  }
}
process.env.VAPID_SUBJECT ||= 'mailto:dev@example.com' // subjek localhost ditolak server push Apple
const { default: pushHandler } = await import('../api/push.js')
const PUSH_URL = `http://localhost:${PORT}/api/push`

/** Jalankan api/push.js tanpa HTTP (Vercel-style req/res tiruan). */
function jalankanPush(body) {
  return new Promise(resolve => {
    const res = { code: 200, status(c) { this.code = c; return this }, json(o) { resolve({ code: this.code, body: o }) } }
    pushHandler({ method: 'POST', headers: { host: 'localhost' }, body }, res).catch(e => resolve({ code: 500, body: { error: String(e) } }))
  })
}

// ---------------------------------------------------------------- tiruan Google Sheets
class Range {
  constructor(sheet, r, c, nr = 1, nc = 1) { Object.assign(this, { sheet, r, c, nr, nc }) }
  getValues() {
    const out = []
    for (let i = 0; i < this.nr; i++) {
      const row = this.sheet.rows[this.r - 1 + i] || []
      out.push(Array.from({ length: this.nc }, (_, j) => row[this.c - 1 + j] ?? ''))
    }
    return out
  }
  getValue() { return this.getValues()[0][0] }
  setValues(v) {
    v.forEach((row, i) => {
      const target = (this.sheet.rows[this.r - 1 + i] ||= [])
      row.forEach((x, j) => (target[this.c - 1 + j] = x))
    })
    return this
  }
  setFormula(f) {
    // hanya untuk gfPrice: kembalikan "tidak tersedia" (0) supaya jalur fallback teruji
    this.setValues([[0]]); this.formula = f; return this
  }
  clearContent() { return this.setValues([['']]) }
  setFontWeight() { return this }
  setBackground() { return this }
  setNumberFormat() { return this }
}
class Sheet {
  constructor(name) { this.name = name; this.rows = []; this.protections = [] }
  getName() { return this.name }
  getRange(a, b, c, d) {
    if (typeof a === 'string') return new Range(this, 1, 1)
    return new Range(this, a, b, c, d)
  }
  getLastRow() {
    for (let i = this.rows.length - 1; i >= 0; i--) if ((this.rows[i] || []).some(v => v !== '' && v !== undefined)) return i + 1
    return 0
  }
  getMaxRows() { return 1000 }
  appendRow(row) { this.rows[this.getLastRow()] = [...row] }
  deleteRow(n) { this.rows.splice(n - 1, 1) }
  deleteRows(n, k) { this.rows.splice(n - 1, k) }
  setFrozenRows() {}
  hideSheet() { return this }
  protect() { const p = { setDescription: () => p, setWarningOnly: () => p }; this.protections.push(p); return p }
  getProtections() { return this.protections }
}
const sheets = new Map()
const ss = {
  getSheetByName: n => sheets.get(n) || null,
  insertSheet: n => { const s = new Sheet(n); sheets.set(n, s); return s },
  getSheets: () => [...sheets.values()],
  deleteSheet: s => sheets.delete(s.name),
  setSpreadsheetTimeZone() {}
}

const props = new Map()
const google = {
  SpreadsheetApp: { getActive: () => ss, flush() {}, ProtectionType: { SHEET: 'SHEET' } },
  PropertiesService: {
    getScriptProperties: () => ({ getProperty: k => props.get(k) ?? null, setProperty: (k, v) => props.set(k, String(v)) })
  },
  LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
  ScriptApp: {
    getProjectTriggers: () => [],
    deleteTrigger() {},
    newTrigger: () => { const t = { timeBased: () => t, everyDays: () => t, atHour: () => t, inTimezone: () => t, create: () => t }; return t }
  },
  ContentService: {
    MimeType: { JSON: 'json' },
    createTextOutput: s => ({ content: s, setMimeType() { return this } })
  },
  Logger: { log: (...a) => console.log('[Logger]', ...a) },
  Utilities: {
    getUuid: () => crypto.randomUUID(),
    sleep: () => {},
    DigestAlgorithm: { SHA_256: 'sha256' },
    Charset: { UTF_8: 'utf8' },
    computeDigest: (alg, s) => crypto.createHash(alg).update(s, 'utf8').digest(),
    computeHmacSha256Signature: (v, k) => crypto.createHmac('sha256', k).update(v).digest(),
    base64Encode: b => Buffer.from(b).toString('base64'),
    base64EncodeWebSafe: b => Buffer.from(b).toString('base64url'),
    formatDate: (d, tz) => new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d)
  },
  CacheService: (() => {
    const isi = new Map() // kunci -> { nilai, habis }
    const ada = k => { const v = isi.get(k); return v && v.habis > Date.now() ? v.nilai : null }
    const cache = {
      get: ada,
      getAll: keys => Object.fromEntries(keys.map(k => [k, ada(k)]).filter(([, v]) => v !== null)),
      put: (k, v, s = 600) => isi.set(k, { nilai: String(v), habis: Date.now() + s * 1000 }),
      putAll: (o, s = 600) => Object.entries(o).forEach(([k, v]) => cache.put(k, v, s))
    }
    return { getScriptCache: () => cache }
  })(),
  UrlFetchApp: {
    // Apps Script sinkron, jadi pakai curl sinkron di sini
    fetch(url, opts = {}) {
      if (url === PUSH_URL) {
        // server ini sendiri yang mengirim push; tidak bisa dipanggil sinkron dari proses yang sama, jadi kirim di belakang
        const body = JSON.parse(opts.payload)
        body.messages.forEach(m => console.log(`[push] → ${m.subscription.endpoint.slice(-6)}: ${m.payload.title} | ${m.payload.body}`))
        jalankanPush(body).then(r => console.log('[push]', r.code, JSON.stringify(r.body)))
        return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ sent: body.messages.length, gone: [] }) }
      }
      try {
        const out = execFileSync('curl', ['-s', '-A', 'Mozilla/5.0', '--max-time', '40', '-w', '\n%{http_code}', url], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
        const i = out.lastIndexOf('\n')
        const body = out.slice(0, i), code = Number(out.slice(i + 1))
        return { getResponseCode: () => code, getContentText: () => body }
      } catch (e) {
        return { getResponseCode: () => 0, getContentText: () => '' }
      }
    }
  }
}

const ctx = vm.createContext({ ...google, console, Date, JSON, Math, Number, String, Object, Array, Error, isFinite, encodeURIComponent })
vm.runInContext(fs.readFileSync(path.join(here, '../apps-script/Code.gs'), 'utf8'), ctx, { filename: 'Code.gs' })

// setup dengan akun demo
vm.runInContext("LOGIN_USERNAME='demo'; LOGIN_PASSWORD='demo'; setup();", ctx)
if (process.env.PUSH_SECRET) {
  props.set('PUSH_URL', PUSH_URL)
  props.set('PUSH_SECRET', process.env.PUSH_SECRET)
} else {
  console.log('Notifikasi lokal nonaktif: .env.local belum berisi kunci (lihat README)')
}

const call = obj => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(obj) } }).content)

if (process.argv.includes('--seed')) {
  const { data } = call({ action: 'login', data: { username: 'demo', password: 'demo' } })
  const seed = JSON.parse(fs.readFileSync(path.join(here, 'seed.json'), 'utf8'))
  const res = call({ action: 'batch', token: data.token, data: { ops: seed } })
  console.log('Seed:', res)
}

http.createServer((req, res) => {
  const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' }
  if (req.method === 'OPTIONS') { res.writeHead(204, cors); return res.end() }
  if (req.method === 'GET') { res.writeHead(200, { ...cors, 'Content-Type': 'application/json' }); return res.end(ctx.doGet().content) }
  let body = ''
  req.on('data', c => (body += c))
  req.on('end', () => {
    const out = ctx.doPost({ postData: { contents: body } }).content
    const parsed = JSON.parse(body || '{}')
    console.log(new Date().toISOString().slice(11, 19), parsed.action, parsed.action === 'batch' ? `${parsed.data.ops.length} ops` : '', JSON.parse(out).ok ? 'ok' : JSON.parse(out).error)
    res.writeHead(200, { ...cors, 'Content-Type': 'application/json' })
    res.end(out)
  })
}).listen(PORT, () => console.log(`Mock Apps Script di http://localhost:${PORT}  (login: demo / demo)`))
