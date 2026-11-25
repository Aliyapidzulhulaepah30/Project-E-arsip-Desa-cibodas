'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ArrowRight, ArrowLeft } from 'lucide-react'

/**
 * Tombol link pindah modul untuk header dashboard.
 * Di Modul A tampil "Ke Modul B", di Modul B tampil "Ke Modul A".
 */
export function ModulSwitch() {
  const pathname = usePathname()
  const diModulB = pathname.startsWith('/modul-b')

  return diModulB ? (
    <Link
      href="/modul-a"
      className="inline-flex items-center gap-2 rounded-lg border border-white/25 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white transition-all hover:bg-white hover:text-brand-800"
    >
      <ArrowLeft className="h-4 w-4" />
      Ke Modul A
    </Link>
  ) : (
    <Link
      href="/modul-b"
      className="inline-flex items-center gap-2 rounded-lg border border-white/25 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white transition-all hover:bg-white hover:text-brand-800"
    >
      Ke Modul B
      <ArrowRight className="h-4 w-4" />
    </Link>
  )
}