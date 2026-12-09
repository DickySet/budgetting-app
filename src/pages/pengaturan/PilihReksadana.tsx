import { useEffect, useState } from 'react'
import { cariReksadana, type Reksadana } from '../../api'
import { num, tglPendek } from '../../format'
import { cn } from '../../lib/cn'
import { Field, Input } from '../../components/ui'
import { Icon } from '../../components/Icon'

/**
 * Cari & pilih reksadana supaya NAB-nya diambil otomatis tiap hari.
 * `kode` = id reksadana yang sudah terhubung (kosong bila belum).
 */
export function PilihReksadana({ kode, namaAset, onPilih }: { kode: string; namaAset: string; onPilih: (f: Reksadana | null) => void }) {
  const [ganti, setGanti] = useState(!kode)
  const [q, setQ] = useState(kode ? '' : namaAset)
  const [hasil, setHasil] = useState<Reksadana[] | null>(null)
  const [dipilih, setDipilih] = useState<Reksadana | null>(null)
  const [sibuk, setSibuk] = useState(false)
  const [err, setErr] = useState('')

  useEffect(() => {
    const kata = q.trim()
    if (!ganti || kata.length < 3) { setHasil(null); return }
    let batal = false
    const t = setTimeout(() => {
      setSibuk(true); setErr('')
      cariReksadana(kata)
        .then(r => { if (!batal) setHasil(r) })
        .catch(e => { if (!batal) setErr(e instanceof Error ? e.message : String(e)) })
        .finally(() => { if (!batal) setSibuk(false) })
    }, 500)
    return () => { batal = true; clearTimeout(t) }
  }, [q, ganti])

  if (!ganti) {
    return (
      <div className="-mt-1.5 mb-3.5 flex items-start justify-between gap-3 rounded-2xl bg-zone px-3.5 py-2.5 text-[13px]">
        <span className="min-w-0">
          <span className="block font-medium text-ink">{dipilih?.nama ?? namaAset ?? 'Reksadana terhubung'}</span>
          <span className="block text-ink-2">
            {dipilih ? `NAB ${num(dipilih.nab)} (${tglPendek(dipilih.tanggal)}) · ` : ''}NAB diambil otomatis tiap hari dari Pasardana.
          </span>
        </span>
        <button type="button" className="shrink-0 font-medium text-brand" onClick={() => { setGanti(true); setQ(dipilih?.nama ?? namaAset) }}>Ganti</button>
      </div>
    )
  }

  return (
    <Field label="Cari reksadana" as="div" hint={kode ? undefined : 'Ketik sebagian nama, mis. "sucorinvest money market". NAB-nya lalu diambil otomatis tiap hari.'}>
      <Input value={q} placeholder="Nama reksadana" onChange={e => setQ(e.target.value)} aria-label="Cari reksadana" />
      {sibuk && <span className="text-[13px] text-ink-2">Mencari…</span>}
      {err && <span className="text-[13px] text-down">Gagal mencari: {err}</span>}
      {!sibuk && hasil && hasil.length === 0 && <span className="text-[13px] text-ink-2">Tidak ketemu. Coba kata lain.</span>}
      {hasil && hasil.length > 0 && (
        <ul className="flex max-h-64 flex-col overflow-y-auto rounded-[14px] border border-rule">
          {hasil.map(f => (
            <li key={f.id} className="border-b border-rule last:border-0">
              <button
                type="button"
                className={cn('flex w-full items-start justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-zone', f.id === kode && 'bg-zone')}
                onClick={() => { setDipilih(f); setGanti(false); onPilih(f) }}
              >
                <span className="min-w-0">
                  <span className="block text-[14px] font-medium">{f.nama}</span>
                  <span className="block text-[12px] text-ink-2">{f.kategori || 'Reksadana'} · NAB {tglPendek(f.tanggal)}</span>
                </span>
                <span className="amt shrink-0 text-[13px] tabular">{num(f.nab)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {kode && (
        <button type="button" className="inline-flex items-center gap-1 self-start text-[13px] text-ink-2" onClick={() => { setGanti(false); setQ('') }}>
          <Icon name="x" size={13} />Batal ganti
        </button>
      )}
    </Field>
  )
}
