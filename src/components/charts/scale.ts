/** Langkah sumbu yang "bulat" (1, 2, 2.5, 5 × 10ⁿ). */
export function langkahBulat(rentang: number, jumlah = 4) {
  const kasar = rentang / jumlah || 1
  const p = 10 ** Math.floor(Math.log10(kasar))
  const n = kasar / p
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p
}

/** Domain dan garis bantu sumbu-y yang dibulatkan agar label mudah dibaca. */
export function sumbu(lo: number, hi: number, jumlah = 4) {
  if (hi === lo) hi = lo + 1
  const s = langkahBulat(hi - lo, jumlah)
  const a = Math.floor(lo / s) * s
  const b = Math.ceil(hi / s) * s
  const ticks: number[] = []
  for (let v = a; v <= b + s / 2; v += s) ticks.push(v)
  return { lo: a, hi: b, ticks }
}

/** Batang dengan sudut atas membulat, alas rata di garis dasar. */
export function batang(x: number, y: number, w: number, h: number, r = 4) {
  if (h <= 0) return ''
  const rr = Math.min(r, w / 2, h)
  return `M${x},${y + h}V${y + rr}Q${x},${y} ${x + rr},${y}H${x + w - rr}Q${x + w},${y} ${x + w},${y + rr}V${y + h}Z`
}
