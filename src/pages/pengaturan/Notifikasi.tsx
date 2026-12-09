import { useEffect, useState } from 'react'
import { useStore } from '../../store'
import * as api from '../../api'
import { rp } from '../../format'
import { aktifkan, bacaPref, cekStatus, matikan, perbaruiPref, type PrefNotif, type StatusNotif } from '../../lib/push'
import { Button, Card, Collapse, Field, Input, NominalInput, Section, Switch, berhasil, gagal } from '../../components/ui'

const KUNCI_BATAS = 'notif_batas_besar'

const PESAN: Partial<Record<StatusNotif, string>> = {
  'tidak-didukung': 'Browser ini belum mendukung notifikasi. Di Android pakai Chrome; di iPhone pakai Safari lalu tambahkan ke Layar Utama.',
  'perlu-layar-utama': 'Di iPhone, notifikasi hanya bisa dari aplikasi yang dipasang: buka di Safari → tombol Bagikan → "Tambahkan ke Layar Utama", lalu buka dari ikon itu.',
  'belum-disiapkan': 'Kunci notifikasi belum diatur di server (VITE_VAPID_PUBLIC_KEY). Lihat README bagian Notifikasi.',
  diblokir: 'Izin notifikasi diblokir. Izinkan lagi di pengaturan situs browser, lalu muat ulang halaman ini.'
}

/** Atur notifikasi untuk HP ini + batas pengeluaran besar (berlaku untuk semua HP). */
export function PengaturanNotifikasi({ polos = false }: { polos?: boolean }) {
  const { db, upsert } = useStore()
  const [status, setStatus] = useState<StatusNotif | null>(null)
  const [pref, setPref] = useState<PrefNotif>(bacaPref)
  const [sibuk, setSibuk] = useState(false)
  const batasTersimpan = Number(db.Pengaturan.find(p => p.id === KUNCI_BATAS)?.nilai) || 0
  const [batas, setBatas] = useState(batasTersimpan)

  useEffect(() => {
    cekStatus().then(setStatus)
  }, [])
  useEffect(() => setBatas(batasTersimpan), [batasTersimpan])

  const jalankan = async (fn: () => Promise<void>) => {
    setSibuk(true)
    try {
      await fn()
    } catch (e) {
      gagal(e instanceof Error ? e.message : String(e))
    } finally {
      setSibuk(false)
    }
  }

  const aktif = status === 'aktif'
  const bisa = status === 'aktif' || status === 'mati'
  const ubahPref = (patch: Partial<PrefNotif>) => {
    const next = { ...pref, ...patch }
    setPref(next)
    if (aktif) void jalankan(() => perbaruiPref(next))
  }

  return (
    <Section
      title={polos ? undefined : 'Notifikasi'}
      lipat={polos ? undefined : 'kk_lipat_notif'}
      ringkas={status && (aktif ? <span className="text-up">Aktif</span> : 'Mati')}
      className={polos ? 'mt-0' : undefined}
    >
      <p className="mb-2 text-[14px] text-ink-2">Muncul saat HP lain mencatat pemasukan atau pengeluaran, dan saat pengeluaran perlu diperhatikan.</p>
      <Card className="py-3.5">
        <Switch
          checked={aktif}
          label="Notifikasi di perangkat ini"
          description={status === null ? 'Memeriksa…' : PESAN[status] ?? (aktif ? 'Aktif' : 'Mati')}
          onChange={on => {
            if (!bisa || sibuk) return
            void jalankan(async () => {
              if (on) {
                const s = await aktifkan(pref)
                setStatus(s)
                if (s === 'aktif') berhasil('Notifikasi aktif di perangkat ini')
              } else {
                await matikan()
                setStatus('mati')
                berhasil('Notifikasi dimatikan')
              }
            })
          }}
        />

        <Collapse open={aktif}>
          <div className="border-t border-rule pt-3.5 [--surface:var(--zone)]">
            <Field label="Nama perangkat" hint="Muncul di notifikasi HP lain, mis. “dari HP Dicky”. Boleh dikosongkan.">
              <Input
                value={pref.nama}
                maxLength={40}
                placeholder="mis. HP Dicky"
                onChange={e => setPref({ ...pref, nama: e.target.value })}
                onBlur={() => ubahPref({})}
              />
            </Field>
            <Switch
              checked={pref.notif_transaksi}
              label="Transaksi dari perangkat lain"
              description="“Pengeluaran Rp 50.000 · Makan · BCA › Dapur”"
              onChange={v => ubahPref({ notif_transaksi: v })}
            />
            <Switch
              checked={pref.notif_peringatan}
              label="Peringatan pengeluaran"
              description="Saat pengeluaran bulan ini mencapai 80% dan 100% gaji acuan, dan saat ada pengeluaran besar."
              onChange={v => ubahPref({ notif_peringatan: v })}
            />
            <NominalInput label="Batas pengeluaran besar" value={batas} onChange={setBatas} />
            {batas !== batasTersimpan && (
              <Button size="sm" variant="primary" className="-mt-1 mb-3" onClick={() => { upsert('Pengaturan', { id: KUNCI_BATAS, nilai: String(batas) }); berhasil(`Batas pengeluaran besar ${rp(batas)} disimpan`) }}>
                Simpan batas {rp(batas)}
              </Button>
            )}
            <Button
              size="md"
              icon="check"
              spinning={sibuk}
              disabled={sibuk}
              onClick={() => jalankan(async () => {
                await api.tesNotif()
                berhasil('Notifikasi percobaan dikirim')
              })}
            >
              Kirim notifikasi percobaan
            </Button>
          </div>
        </Collapse>
      </Card>
    </Section>
  )
}
