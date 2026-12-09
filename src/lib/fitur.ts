/**
 * Tombol "Reset semua data" hanya ada saat `npm run dev` (lokal), tidak pernah di build Vercel.
 * Dev memakai database utama, jadi reset di lokal = mengosongkan data asli.
 * Setelah stabil, boleh dihapus: ResetData.tsx, resetSemua di store, resetData di api.ts dan Code.gs.
 */
export const FITUR_RESET_DATA = import.meta.env.DEV
