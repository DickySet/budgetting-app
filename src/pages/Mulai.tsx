import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { useStore } from '../store'
import { hitungSaldo } from '../calc'
import { rp, today } from '../format'
import { cn } from '../lib/cn'
import { NAMA_APP } from '../lib/merek'
import { gajiPada } from '../lib/gaji'
import { itemVariants } from '../lib/motion'
import { useGaji } from '../hooks/useGaji'
import { usePersistentState } from '../hooks/usePersistentState'
import type { Akun, Aset, Kantong } from '../types'
import { Body, Hero } from '../components/layout/Page'
import { Icon, type IconName } from '../components/Icon'
import { Button } from '../components/ui'
import { FormAkun } from './pengaturan/FormAkun'
import { FormKantong } from './pengaturan/FormKantong'
import { FormAset } from './pengaturan/FormAset'
import { FormGaji } from './pengaturan/FormGaji'
import { akunBaru, asetBaru, kantongBaru } from './pengaturan/baru'

const KUNCI_SELESAI = 'kk_mulai_selesai' // tanda lama, per perangkat
const KUNCI_SELESAI_BERSAMA = 'persiapan_selesai' // di sheet Pengaturan: berlaku untuk semua perangkat

/**
 * Layar persiapan tampil selama belum ada rekening/aset, atau selama persiapan belum beres:
 * belum ada transaksi, keempat langkah belum lengkap, dan belum ada yang menekan "Mulai mencatat"
 * (di perangkat mana pun).
 */
export function usePerluMulai() {
  const { db, upsert } = useStore()
  const gaji = useGaji()
  const [selesaiLokal, setSelesaiLokal] = usePersistentState(KUNCI_SELESAI, false)
  const selesaiBersama = db.Pengaturan.some(p => p.id === KUNCI_SELESAI_BERSAMA && p.nilai)
  const kosong = !db.Akun.length && !db.Aset.length
  const lengkap = db.Akun.some(a => a.aktif) && db.Kantong.length > 0 && gaji.list.length > 0 && db.Aset.length > 0
  const perlu = kosong || (!selesaiLokal && !selesaiBersama && !lengkap && !db.Transaksi.length)
  const selesai = () => {
    setSelesaiLokal(true)
    if (!selesaiBersama) upsert('Pengaturan', { id: KUNCI_SELESAI_BERSAMA, nilai: today() })
  }
  return [perlu, selesai] as const
}

interface Langkah {
  id: string
  icon: IconName
  judul: string
  isi: string
  contoh: string[]
  selesai: boolean
  ringkasan: string
  opsional?: boolean
  terkunci?: string
  tombol: string
  buka: () => void
}

const KEUNTUNGAN: { icon: IconName; judul: string; isi: string }[] = [
  { icon: 'chart', judul: 'Laporan bulanan', isi: 'Pemasukan vs pengeluaran per bulan, dibandingkan dengan gaji acuan.' },
  { icon: 'transfer', judul: 'Bagi gaji sekali tekan', isi: 'Gaji langsung dibagi ke kantong-kantong dengan angka bulan lalu.' },
  { icon: 'bell', judul: 'Notifikasi pasangan', isi: 'Tiap catatan baru muncul di HP satunya, plus peringatan bila boros.' },
  { icon: 'gem', judul: 'Investasi ikut pasar', isi: 'Nilai saham dan emas diperbarui otomatis tiap hari.' }
]

/** Panduan awal: rekening → kantong → gaji acuan → investasi; tiap langkah membuka form-nya langsung. */
export function LayarMulai({ onSelesai }: { onSelesai: () => void }) {
  const { db } = useStore()
  const gaji = useGaji()
  const [akunForm, setAkunForm] = useState<Akun | null>(null)
  const [kantongForm, setKantongForm] = useState<Kantong | null>(null)
  const [asetForm, setAsetForm] = useState<Aset | null>(null)
  const [gajiForm, setGajiForm] = useState(false)

  const akunAktif = db.Akun.filter(a => a.aktif).sort((a, b) => a.urutan - b.urutan)
  const gajiSekarang = gajiPada(gaji.list, today().slice(0, 7))
  const saldo = useMemo(() => hitungSaldo(db), [db])
  const totalKas = akunAktif.reduce((s, a) => s + (saldo.akun.get(a.id) || 0), 0)
  const daftar = (nama: string[]) => (nama.length > 3 ? `${nama.slice(0, 3).join(', ')} +${nama.length - 3}` : nama.join(', '))

  const langkah: Langkah[] = [
    {
      id: 'rekening', icon: 'bank', judul: 'Tambah rekening',
      isi: 'Semua tempat uang kalian. Isi saldonya hari ini, catatan lama tidak perlu dimasukkan.',
      contoh: ['BCA', 'Seabank', 'GoPay', 'Tunai'],
      selesai: akunAktif.length > 0, ringkasan: `${daftar(akunAktif.map(a => a.nama))} · saldo ${rp(totalKas)}`,
      tombol: 'Tambah rekening', buka: () => setAkunForm(akunBaru(db))
    },
    {
      id: 'kantong', icon: 'box', judul: 'Bagi jadi kantong', opsional: true,
      isi: 'Pisahkan uang di dalam rekening untuk tujuan tertentu.',
      contoh: ['Dana darurat', 'Tabungan nikah', 'Belanja dapur'],
      selesai: db.Kantong.length > 0, ringkasan: daftar(db.Kantong.map(k => k.nama)),
      terkunci: akunAktif.length ? undefined : 'Tambah rekening dulu',
      tombol: 'Tambah kantong', buka: () => akunAktif[0] && setKantongForm(kantongBaru(db, akunAktif[0].id))
    },
    {
      id: 'gaji', icon: 'receipt', judul: 'Atur gaji acuan',
      isi: 'Jadi patokan grafik bulanan, pembagian gaji, dan peringatan pengeluaran.',
      contoh: [],
      selesai: gaji.list.length > 0, ringkasan: gajiSekarang ? `${rp(gajiSekarang)} per bulan` : 'Tersimpan',
      tombol: 'Isi gaji', buka: () => setGajiForm(true)
    },
    {
      id: 'investasi', icon: 'gem', judul: 'Catat investasi', opsional: true,
      isi: 'Saham, emas, reksadana. Harganya mengikuti pasar.',
      contoh: ['BBCA', 'Emas Antam', 'Reksadana'],
      selesai: db.Aset.length > 0, ringkasan: daftar(db.Aset.map(a => a.nama)),
      tombol: 'Tambah aset', buka: () => setAsetForm(asetBaru(db))
    }
  ]
  const jumlahSelesai = langkah.filter(l => l.selesai).length
  const aktif = langkah.find(l => !l.selesai && !l.terkunci)?.id
  const bisaMulai = akunAktif.length > 0 || db.Aset.length > 0

  return (
    <>
      <Hero className="lg:pb-8">
        <p className="text-[13px] font-medium tracking-wide text-ink-2 uppercase">Langkah awal</p>
        <h1 className="mt-1 font-display text-[30px] leading-tight font-semibold tracking-[-0.025em] lg:text-[36px]">Siapkan {NAMA_APP}</h1>
        <p className="mt-1 text-[15px] text-ink-2">Sekitar 5 menit, cukup sekali untuk berdua.</p>
        <div className="mt-5 flex items-center gap-3 lg:max-w-md">
          <div className="flex flex-1 gap-1.5">
            {langkah.map(l => (
              <span key={l.id} className="h-1.5 flex-1 overflow-hidden rounded-full bg-ink/15">
                <motion.span
                  className="block h-full rounded-full bg-ink"
                  initial={false}
                  animate={{ width: l.selesai ? '100%' : '0%' }}
                  transition={{ type: 'spring', stiffness: 220, damping: 30 }}
                />
              </span>
            ))}
          </div>
          <span className="text-[13px] font-medium tabular text-ink-2">{jumlahSelesai} dari {langkah.length}</span>
        </div>
      </Hero>

      <Body>
        <div className="lg:grid lg:grid-cols-12 lg:items-start lg:gap-8">
          <div className="lg:col-span-7">
            <ol className="flex flex-col gap-3">
              {langkah.map((l, i) => <KartuLangkah key={l.id} no={i + 1} l={l} aktif={aktif === l.id} />)}
            </ol>

            <motion.div variants={itemVariants} className="sticky bottom-[calc(76px+env(safe-area-inset-bottom))] z-10 mt-5 lg:static">
              <Button variant="primary" className="w-full shadow-card" disabled={!bisaMulai} onClick={onSelesai}>
                <span className="inline-flex items-center gap-2">
                  {bisaMulai ? 'Mulai mencatat' : 'Tambah satu rekening untuk mulai'}
                  {bisaMulai && <Icon name="arrow" size={18} />}
                </span>
              </Button>
              {bisaMulai && <p className="mt-2 text-center text-[13px] text-ink-2">Semuanya bisa diubah lagi kapan saja di menu Atur.</p>}
            </motion.div>
          </div>

          <motion.aside variants={itemVariants} className="mt-8 lg:col-span-5 lg:mt-0">
            <div className="on-brand card-grad shadow-card relative overflow-hidden rounded-[24px] p-5 lg:p-6">
              <span aria-hidden="true" className="pointer-events-none absolute -top-10 -right-10 size-36 rounded-full border-[22px] border-ink/[0.06]" />
              <h2 className="relative font-display text-[18px] font-semibold">Setelah siap, kalian dapat</h2>
              <ul className="relative mt-4 flex flex-col gap-4">
                {KEUNTUNGAN.map(k => (
                  <li key={k.judul} className="flex gap-3">
                    <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-ink/12"><Icon name={k.icon} size={17} /></span>
                    <span>
                      <span className="block text-[15px] font-semibold">{k.judul}</span>
                      <span className="block text-[13px] leading-snug text-ink-2">{k.isi}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <p className="mt-4 flex gap-2 rounded-2xl border border-rule px-4 py-3 text-[13px] leading-snug text-ink-2">
              <Icon name="eye" size={16} className="mt-0.5 shrink-0" />
              Saldo awal = saldo di rekening hari ini. Mulai besok cukup catat pemasukan dan pengeluaran baru.
            </p>
          </motion.aside>
        </div>
      </Body>

      <AnimatePresence>
        {akunForm && <FormAkun key="akun" akun={akunForm} onClose={() => setAkunForm(null)} />}
        {kantongForm && <FormKantong key="kantong" kantong={kantongForm} onClose={() => setKantongForm(null)} />}
        {asetForm && <FormAset key="aset" aset={asetForm} onClose={() => setAsetForm(null)} />}
        {gajiForm && <FormGaji key="gaji" onClose={() => setGajiForm(false)} />}
      </AnimatePresence>
    </>
  )
}

function KartuLangkah({ no, l, aktif }: { no: number; l: Langkah; aktif: boolean }) {
  return (
    <motion.li
      variants={itemVariants}
      layout="position"
      className={cn(
        'relative rounded-[22px] border bg-surface p-4 transition-shadow',
        aktif ? 'border-transparent shadow-card ring-2 ring-accent/50' : 'border-rule',
        l.terkunci && 'opacity-60'
      )}
    >
      <div className="flex gap-3.5">
        <span
          className={cn(
            'relative grid size-12 shrink-0 place-items-center rounded-2xl',
            l.selesai ? 'bg-up/15 text-up' : aktif ? 'on-brand card-grad text-ink' : 'bg-zone text-ink'
          )}
        >
          <Icon name={l.selesai ? 'check' : l.icon} size={20} stroke={l.selesai ? 2.6 : 2} />
          {!l.selesai && (
            <span className="absolute -top-1.5 -left-1.5 grid size-5 place-items-center rounded-full border-2 border-surface bg-ink text-[11px] font-bold text-bg">
              {no}
            </span>
          )}
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-display text-[17px] leading-tight font-semibold">{l.judul}</h3>
            {l.opsional && !l.selesai && <span className="rounded-full bg-zone px-2 py-0.5 text-[11px] font-medium text-ink-2">Opsional</span>}
          </div>
          <p className={cn('mt-1 text-[14px] leading-snug', l.selesai ? 'font-medium text-ink' : 'text-ink-2')}>
            {l.selesai ? l.ringkasan : l.isi}
          </p>
          {!l.selesai && l.contoh.length > 0 && (
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {l.contoh.map(c => <span key={c} className="rounded-full border border-rule px-2.5 py-0.5 text-[12px] text-ink-2">{c}</span>)}
            </div>
          )}
          <div className="mt-3">
            {l.terkunci ? (
              <span className="inline-flex items-center gap-1.5 text-[13px] text-ink-2"><Icon name="lock" size={14} />{l.terkunci}</span>
            ) : l.selesai ? (
              <Button variant="ghost" size="link" icon="plus" onClick={l.buka}>Tambah lagi</Button>
            ) : (
              <Button variant={aktif ? 'primary' : 'soft'} size="sm" icon="plus" onClick={l.buka}>{l.tombol}</Button>
            )}
          </div>
        </div>
      </div>
    </motion.li>
  )
}
