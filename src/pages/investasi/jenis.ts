import type { Posisi } from '../../calc'
import type { JenisAset } from '../../types'
import type { IconName } from '../../components/Icon'

export const URUTAN_JENIS: JenisAset[] = ['saham', 'emas', 'reksadana', 'kripto', 'lainnya']

export const JENIS: Record<JenisAset, { label: string; icon: IconName }> = {
  saham: { label: 'Saham', icon: 'chart' },
  emas: { label: 'Emas', icon: 'gem' },
  reksadana: { label: 'Reksadana', icon: 'pie' },
  kripto: { label: 'Kripto', icon: 'coin' },
  lainnya: { label: 'Lainnya', icon: 'box' }
}

export const LABEL_HARGA: Record<Posisi['hargaJenis'], string> = {
  auto: 'otomatis', manual: 'input manual', estimasi: 'estimasi', 'harga beli': 'harga beli', kosong: 'belum ada harga'
}
