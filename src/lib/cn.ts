import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

/** Gabungkan class Tailwind; class yang datang belakangan menimpa yang bentrok. */
export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs))
