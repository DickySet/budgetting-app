import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import type { TitikNilai } from '../../calc'
import { rp, rpShort, tglPendek } from '../../format'
import { easeOut } from '../../lib/motion'
import { useElementSize } from '../../hooks/useElementSize'
import { Disclosure } from '../ui'

const H = 200
const PAD = { top: 14, right: 12, bottom: 24, left: 52 }

const KeyNilai = () => <i className="inline-block size-3 rounded-[3px] border-t-2 border-brand bg-brand/25" />
const KeyModal = () => <i className="inline-block w-4 border-t-2 border-dashed border-modal" />

/** Nilai investasi vs modal dari waktu ke waktu: satu sumbu Rupiah, crosshair + tooltip, tabel opsional. */
export function LineChart({ data, title }: { data: TitikNilai[]; title: string }) {
  const [ref, { width }] = useElementSize<HTMLDivElement>()
  const w = Math.max(240, width)
  const [hover, setHover] = useState<number | null>(null)

  const g = useMemo(() => {
    if (data.length < 2) return null
    const t0 = Date.parse(data[0].tanggal)
    const t1 = Date.parse(data[data.length - 1].tanggal)
    const vals = data.flatMap(d => [d.nilai, d.modal])
    const span = Math.max(...vals) - Math.min(...vals) || Math.max(...vals) || 1
    const lo = Math.max(0, Math.min(...vals) - span * 0.1)
    const hi = Math.max(...vals) + span * 0.1
    const iw = w - PAD.left - PAD.right
    const ih = H - PAD.top - PAD.bottom
    const x = (d: string) => PAD.left + (t1 === t0 ? iw / 2 : ((Date.parse(d) - t0) / (t1 - t0)) * iw)
    const y = (v: number) => PAD.top + ih - ((v - lo) / (hi - lo)) * ih
    const nilai = data.map((d, i) => `${i ? 'L' : 'M'}${x(d.tanggal).toFixed(1)},${y(d.nilai).toFixed(1)}`).join('')
    // modal berubah bertahap (step), bukan garis miring
    const modal = data.map((d, i) => (i === 0 ? `M${x(d.tanggal).toFixed(1)},${y(d.modal).toFixed(1)}` : `H${x(d.tanggal).toFixed(1)}V${y(d.modal).toFixed(1)}`)).join('')
    const base = PAD.top + ih
    const area = `${nilai}L${x(data[data.length - 1].tanggal).toFixed(1)},${base}L${x(data[0].tanggal).toFixed(1)},${base}Z`
    const ticks = [0, 1, 2, 3].map(i => lo + ((hi - lo) * i) / 3)
    return { x, y, nilai, modal, area, ticks, iw, ih }
  }, [data, w])

  if (!g) {
    return <p ref={ref} className="py-6 text-[15px] text-ink-2">Grafik muncul setelah ada minimal 2 hari data harga.</p>
  }

  const onMove = (e: React.PointerEvent<SVGRectElement>) => {
    const px = e.clientX - e.currentTarget.ownerSVGElement!.getBoundingClientRect().left
    let best = 0
    data.forEach((d, i) => Math.abs(g.x(d.tanggal) - px) < Math.abs(g.x(data[best].tanggal) - px) && (best = i))
    setHover(best)
  }

  const last = data[data.length - 1]
  const h = hover !== null ? data[hover] : null
  const axis = 'fill-ink-2 text-[13px] tabular'

  return (
    <figure className="m-0" aria-label={title}>
      <figcaption className="mb-1.5 flex gap-4 text-[13px] text-ink-2">
        <span className="inline-flex items-center gap-1.5"><KeyNilai /> Nilai pasar</span>
        <span className="inline-flex items-center gap-1.5"><KeyModal /> Modal</span>
      </figcaption>
      <div ref={ref} className="relative w-full">
        <svg width={w} height={H} className="block overflow-visible" role="img" aria-label={`${title}: nilai terakhir ${rp(last.nilai)}`}>
          {g.ticks.map(t => (
            <g key={t}>
              <line className="stroke-rule" x1={PAD.left} x2={w - PAD.right} y1={g.y(t)} y2={g.y(t)} />
              <text className={axis} x={PAD.left - 6} y={g.y(t) + 4} textAnchor="end">{rpShort(t)}</text>
            </g>
          ))}
          <text className={axis} x={PAD.left} y={H - 6}>{tglPendek(data[0].tanggal)}</text>
          <text className={axis} x={w - PAD.right} y={H - 6} textAnchor="end">{tglPendek(last.tanggal)}</text>
          <motion.path d={g.area} className="fill-brand/20" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.6, delay: 0.3 }} />
          <motion.path d={g.modal} className="fill-none stroke-modal stroke-[1.5] [stroke-dasharray:4_3]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.4, delay: 0.5 }} />
          <motion.path
            d={g.nilai}
            className="fill-none stroke-brand stroke-2 [stroke-linejoin:round]"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.9, ease: easeOut }}
          />
          {h && (
            <>
              <line className="stroke-ink" x1={g.x(h.tanggal)} x2={g.x(h.tanggal)} y1={PAD.top} y2={PAD.top + g.ih} />
              <circle className="fill-brand stroke-bg stroke-2" cx={g.x(h.tanggal)} cy={g.y(h.nilai)} r={4.5} />
            </>
          )}
          <rect
            x={PAD.left} y={0} width={g.iw} height={H} fill="transparent" className="touch-pan-y"
            onPointerMove={onMove} onPointerDown={onMove} onPointerLeave={() => setHover(null)}
          />
        </svg>
        <AnimatePresence>
          {h && (
            <motion.div
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0, left: Math.min(Math.max(g.x(h.tanggal) - 98, 0), w - 196) }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="on-surface pointer-events-none absolute top-0 w-49 rounded-2xl bg-bg px-3 py-2.5 text-[13px]"
            >
              <div className="mb-1 text-ink-2">{tglPendek(h.tanggal)}</div>
              <div className="grid grid-cols-[16px_auto_1fr] items-center gap-1.5"><KeyNilai /><b className="font-display whitespace-nowrap">{rp(h.nilai)}</b><span className="text-right text-ink-2">Nilai</span></div>
              <div className="grid grid-cols-[16px_auto_1fr] items-center gap-1.5"><KeyModal /><b className="font-display whitespace-nowrap">{rp(h.modal)}</b><span className="text-right text-ink-2">Modal</span></div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <Disclosure title="Lihat sebagai tabel" variant="plain" className="mt-1">
        <table className="mb-2 w-full border-collapse text-[13px] tabular">
          <thead><tr className="text-ink-2"><th className="py-1 text-left font-medium">Tanggal</th><th className="py-1 text-right font-medium">Nilai</th><th className="py-1 text-right font-medium">Modal</th></tr></thead>
          <tbody>
            {[...data].reverse().map(d => (
              <tr key={d.tanggal} className="border-t border-rule">
                <td className="py-1">{tglPendek(d.tanggal)}</td><td className="py-1 text-right">{rp(d.nilai)}</td><td className="py-1 text-right">{rp(d.modal)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Disclosure>
    </figure>
  )
}
