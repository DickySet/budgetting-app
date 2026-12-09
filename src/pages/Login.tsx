import { useState, type FormEvent, type InputHTMLAttributes, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { useStore } from '../store'
import { getApiUrl, setApiUrl } from '../api'
import { cn } from '../lib/cn'
import { NAMA_APP } from '../lib/merek'
import { bodyVariants, itemVariants, pageVariants } from '../lib/motion'
import { Icon, type IconName } from '../components/Icon'
import { Button, Collapse, Field, Input, berhasil } from '../components/ui'

const urlValid = (url: string) =>
  url.startsWith('https://script.google.com/') || (import.meta.env.DEV && url.startsWith('http://localhost'))

/** Layar masuk: panel merek (atas di HP, kiri di laptop) + form. */
export function Login() {
  const { login } = useStore()
  const [u, setU] = useState('')
  const [p, setP] = useState('')
  const [lihat, setLihat] = useState(false)
  // alamat server diambil dari build (VITE_API_URL); kolomnya hanya muncul bila belum ada sama sekali
  const [url, setUrl] = useState(getApiUrl())
  const [showUrl, setShowUrl] = useState(!getApiUrl())
  const [err, setErr] = useState('')
  const [loading, setLoading] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setErr('')
    if (!urlValid(url.trim())) {
      setShowUrl(true)
      return setErr('Isi alamat server: URL Web App dari Apps Script (https://script.google.com/macros/s/…/exec).')
    }
    // simpan hanya bila diisi manual; kalau dari build (VITE_API_URL), jangan dikunci di browser
    if (url.trim() !== (import.meta.env.VITE_API_URL || '')) setApiUrl(url)
    setLoading(true)
    try {
      await login(u, p)
      berhasil(`Berhasil masuk. Selamat datang di ${NAMA_APP}!`)
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e))
    } finally {
      setLoading(false)
    }
  }

  return (
    <motion.div
      variants={pageVariants}
      initial="hidden"
      animate="show"
      className="mx-auto flex min-h-dvh max-w-app flex-col bg-bg lg:grid lg:h-dvh lg:min-h-[560px] lg:max-w-none lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-5 lg:p-5"
    >
      <PanelMerek />

      <motion.form
        variants={bodyVariants}
        onSubmit={submit}
        className="relative -mt-8 flex flex-1 flex-col rounded-t-sheet bg-bg px-6 pt-7 pb-[calc(20px+env(safe-area-inset-bottom))] lg:m-0 lg:justify-center lg:overflow-y-auto lg:rounded-none lg:px-10"
      >
        <div className="mx-auto w-full max-w-[380px]">
          <h2 className="font-display text-[26px] leading-tight font-semibold tracking-tight max-lg:[@media(max-height:600px)]:mb-4 lg:text-[32px]">Masuk</h2>
          <p className="mt-1 mb-5 text-[15px] text-ink-2 max-lg:[@media(max-height:600px)]:hidden">Pakai akun bersama yang dibuat saat setup.</p>

          <Field label="Username">
            <IsianIkon icon="user" placeholder="Masukkan username" autoComplete="username" autoCapitalize="none" spellCheck={false} value={u} onChange={e => setU(e.target.value)} required />
          </Field>
          <Field label="Password">
            <IsianIkon
              icon="lock"
              placeholder="Masukkan password"
              type={lihat ? 'text' : 'password'}
              autoComplete="current-password"
              value={p}
              onChange={e => setP(e.target.value)}
              required
              trailing={
                <button
                  type="button"
                  onClick={() => setLihat(!lihat)}
                  aria-label={lihat ? 'Sembunyikan password' : 'Tampilkan password'}
                  className="grid size-10 place-items-center rounded-xl text-ink-2 transition-colors hover:text-ink"
                >
                  <Icon name={lihat ? 'eye-off' : 'eye'} size={18} />
                </button>
              }
            />
          </Field>

          <Collapse open={showUrl}>
            <Field label="Alamat server" hint="URL Web App dari Apps Script, berakhiran /exec.">
              <Input value={url} placeholder="https://script.google.com/macros/s/…/exec" onChange={e => setUrl(e.target.value)} />
            </Field>
          </Collapse>

          <AnimatePresence>
            {err && (
              <motion.p
                role="alert"
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="mb-3.5 flex gap-2 rounded-2xl bg-down/10 px-3.5 py-3 text-[14px] leading-snug text-down"
              >
                <Icon name="x" size={16} className="mt-0.5 shrink-0" />
                {err}
              </motion.p>
            )}
          </AnimatePresence>

          <Button type="submit" variant="primary" className="mt-1 w-full" disabled={loading} icon={loading ? 'refresh' : undefined} spinning={loading}>
            {loading ? 'Memeriksa…' : <span className="inline-flex items-center gap-2">Masuk <Icon name="arrow" size={18} /></span>}
          </Button>

          <p className="mt-5 flex items-center justify-center gap-1.5 text-[13px] text-ink-2">
            <Icon name="shield" size={14} />Data tersimpan di Google Sheet kalian sendiri
          </p>
        </div>
      </motion.form>
    </motion.div>
  )
}

/** Isian dengan ikon di kiri dan (opsional) tombol di kanan. */
function IsianIkon({ icon, trailing, className, ...rest }: InputHTMLAttributes<HTMLInputElement> & { icon: IconName; trailing?: ReactNode }) {
  return (
    <span className="relative block">
      <Icon name={icon} size={18} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-2" />
      <Input className={cn('pl-11', trailing && 'pr-12', className)} {...rest} />
      {trailing && <span className="absolute top-1/2 right-1.5 -translate-y-1/2">{trailing}</span>}
    </span>
  )
}

const FITUR: { icon: IconName; judul: string; isi: string }[] = [
  { icon: 'chart', judul: 'Laporan bulanan', isi: 'Pemasukan, pengeluaran, dan gaji acuan dalam satu layar untuk evaluasi berdua.' },
  { icon: 'bell', judul: 'Notifikasi pasangan', isi: 'Tiap catatan baru langsung muncul di HP satunya.' },
  { icon: 'gem', judul: 'Investasi ikut pasar', isi: 'Saham dan emas diperbarui otomatis setiap hari.' }
]

/** Panel coklat: nama aplikasi, tagline, pratinjau kartu; di laptop ditambah daftar fitur. */
function PanelMerek() {
  return (
    <div className="on-brand hero-bg relative overflow-hidden px-6 pt-[calc(20px+env(safe-area-inset-top))] pb-14 text-ink max-lg:[@media(max-height:600px)]:pb-12 lg:flex lg:flex-col lg:overflow-hidden lg:rounded-[32px] lg:p-12 lg:[@media(max-height:700px)]:p-9">
      {/* lingkaran dekoratif */}
      <span aria-hidden="true" className="pointer-events-none absolute -top-24 -right-20 size-72 rounded-full border-[40px] border-ink/[0.05]" />
      <span aria-hidden="true" className="pointer-events-none absolute -bottom-32 -left-24 hidden size-96 rounded-full border-[56px] border-ink/[0.04] lg:block" />

      <motion.div variants={itemVariants} className="relative flex items-center gap-2.5">
        <span className="grid size-10 place-items-center rounded-xl bg-ink font-display text-[15px] font-bold text-bg">Rp</span>
        <span className="font-display text-[17px] font-semibold tracking-tight">{NAMA_APP}</span>
      </motion.div>

      <motion.h1
        variants={itemVariants}
        className="relative mt-5 max-w-[13ch] font-display text-[32px] max-lg:[@media(max-height:640px)]:mt-3 max-lg:[@media(max-height:640px)]:text-[26px] leading-[1.05] font-semibold tracking-[-0.03em] lg:mt-16 lg:text-[54px] lg:[@media(max-height:700px)]:mt-8 lg:[@media(max-height:700px)]:text-[44px]"
      >
        Satu buku kas untuk berdua.
      </motion.h1>
      <motion.p variants={itemVariants} className="relative mt-2 max-w-[36ch] text-[15px] text-ink-2 lg:mt-3 lg:text-[17px] max-lg:[@media(max-height:760px)]:hidden">
        Catat harian dari HP, evaluasi bulanan dari laptop.
      </motion.p>

      <motion.div variants={itemVariants} className="relative mt-6 max-lg:[@media(max-height:830px)]:hidden lg:mt-12 lg:[@media(max-height:820px)]:hidden">
        <PratinjauKartu />
      </motion.div>

      <motion.ul variants={itemVariants} className="relative mt-auto hidden gap-6 pt-10 lg:grid lg:grid-cols-3 lg:[@media(max-height:480px)]:hidden">
        {FITUR.map(f => (
          <li key={f.judul}>
            <span className="grid size-10 place-items-center rounded-xl bg-zone"><Icon name={f.icon} size={18} /></span>
            <h3 className="mt-3 font-display text-[16px] font-semibold">{f.judul}</h3>
            <p className="mt-1 text-[14px] leading-snug text-ink-2">{f.isi}</p>
          </li>
        ))}
      </motion.ul>
    </div>
  )
}

const melayang = (jeda: number) => ({
  animate: { y: [0, -6, 0] },
  transition: { duration: 5, repeat: Infinity, ease: 'easeInOut' as const, delay: jeda }
})

/** Ilustrasi kartu saldo (angka disamarkan, bukan data asli) dengan dua chip transaksi melayang. */
function PratinjauKartu() {
  return (
    <div className="relative max-w-[380px] pr-4 pb-5">
      <motion.div {...melayang(0)} className="rounded-[22px] border border-rule bg-surface p-4 shadow-[0_24px_60px_-24px_rgb(0_0_0/0.55)] backdrop-blur-md">
        <div className="flex items-center justify-between text-[12px] text-ink-2">
          <span>Total kekayaan</span>
          <span className="inline-flex items-center gap-1 rounded-full bg-zone px-2 py-0.5 text-up">
            <Icon name="chart" size={12} />bulan ini
          </span>
        </div>
        <div className="mt-1 font-display text-[26px] font-semibold tracking-tight">Rp ••• ••• •••</div>
        <svg viewBox="0 0 300 64" className="mt-1 h-11 w-full lg:mt-2 lg:h-14" aria-hidden="true">
          <defs>
            <linearGradient id="login-area" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="currentColor" stopOpacity="0.28" />
              <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d="M0 52 C30 50 45 40 70 42 S110 30 135 34 S175 18 200 24 S250 8 300 6 V64 H0Z" fill="url(#login-area)" />
          <motion.path
            d="M0 52 C30 50 45 40 70 42 S110 30 135 34 S175 18 200 24 S250 8 300 6"
            fill="none"
            stroke="currentColor"
            strokeWidth={2.5}
            strokeLinecap="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 1.4, ease: 'easeOut', delay: 0.3 }}
          />
        </svg>
      </motion.div>

      <motion.span {...melayang(0.8)} className={cn(chip, '-top-4 right-0 rotate-3 bg-ink text-bg')}>
        <Icon name="in" size={14} />Gaji masuk
      </motion.span>
      <motion.span {...melayang(1.6)} className={cn(chip, 'bottom-0 -left-2 -rotate-2 border border-rule bg-surface backdrop-blur-md')}>
        <Icon name="out" size={14} />Belanja dapur
      </motion.span>
    </div>
  )
}

const chip = 'absolute inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-medium shadow-[0_10px_30px_-12px_rgb(0_0_0/0.5)]'
