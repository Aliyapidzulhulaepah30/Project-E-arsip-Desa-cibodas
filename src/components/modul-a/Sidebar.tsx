'use client'

import Link from 'next/link'
import Image from 'next/image'
import { usePathname } from 'next/navigation'
import { logout } from '@/app/modul-a/akun/actions'

type NavItem = { href: string; label: string; icon: string }
type NavGroup = { title?: string; items: NavItem[] }

const groups: NavGroup[] = [
  { items: [{ href: '/modul-a', label: 'Dashboard', icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6' }] },
  {
    title: 'Registrasi',
    items: [
      { href: '/modul-a/registrasi/data', label: 'Data surat', icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4' },
      { href: '/modul-a/registrasi/baru', label: 'Registrasi baru', icon: 'M12 4v16m8-8H4' },
      { href: '/modul-a/laporan/rekap', label: 'Rekap', icon: 'M4 20V10m6 10V4m6 16v-7m4 7H2' },
    ],
  },
  {
    title: 'Master data',
    items: [{ href: '/modul-a/master/jenis-surat', label: 'Jenis surat', icon: 'M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10' }],
  },
  {
    title: 'Akun',
    items: [{ href: '/modul-a/akun', label: 'Profil', icon: 'M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z' }],
  },
]

export function Sidebar({
  userEmail,
  open,
  onClose,
}: {
  userEmail: string
  open: boolean
  onClose: () => void
}) {
  const pathname = usePathname()
  const initials = (userEmail || '?').slice(0, 2).toUpperCase()

  return (
    <>
      {/* Backdrop mobile */}
      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 shrink-0 -translate-x-full transform flex-col bg-gradient-to-b from-[#0b1f3f] via-[#123258] to-[#1d4d85] transition-transform duration-200 ease-out lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          open ? 'translate-x-0' : ''
        }`}
      >
        <div className="flex items-center gap-2.5 px-4 pb-5 pt-5">
          <Image
            src="/logo.png"
            alt="Logo Desa Cibodas"
            width={32}
            height={32}
            className="h-8 w-8 shrink-0 rounded-md bg-white object-contain"
          />
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-white">Desa Cibodas</p>
            <p className="text-[11px] text-white/60">E-Arsip</p>
          </div>
          <button
            onClick={onClose}
            aria-label="Tutup menu"
            className="ml-auto rounded-lg p-1.5 text-white/70 hover:bg-white/10 lg:hidden"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <nav className="flex flex-1 flex-col gap-4 overflow-y-auto px-3 pb-4">
          {groups.map((group, i) => (
            <div key={i}>
              {group.title && (
                <p className="mb-1.5 px-3 text-[11px] font-medium text-white/50">
                  {group.title}
                </p>
              )}
              <div className="flex flex-col gap-0.5">
                {group.items.map((item) => {
                  const active =
                    item.href === '/modul-a'
                      ? pathname === '/modul-a'
                      : pathname.startsWith(item.href)

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={onClose}
                      className={`flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-[13px] transition-colors ${
                        active
                          ? 'bg-white/15 font-medium text-white'
                          : 'text-white/80 hover:bg-white/10'
                      }`}
                    >
                      <svg className="h-[17px] w-[17px] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d={item.icon} />
                      </svg>
                      {item.label}
                    </Link>
                  )
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="flex flex-col gap-2.5 border-t border-white/15 px-3 pb-4 pt-3">
          <div className="flex items-center gap-2.5 px-2">
            <div className="flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-full bg-white/20 text-[11px] font-medium text-white">
              {initials}
            </div>
            <p className="truncate text-xs text-white/75">{userEmail}</p>
          </div>
          <Link
            href="/modul-b"
            onClick={onClose}
            className="flex items-center gap-2.5 rounded-lg border border-white/25 bg-white/10 px-3 py-2.5 text-[13px] font-medium text-white transition-colors hover:bg-white/20"
          >
            <svg className="h-[17px] w-[17px] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M14 5l7 7-7 7M21 12H3" />
            </svg>
            Ke Modul B
          </Link>
          <form action={logout}>
            <button
              type="submit"
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-[13px] text-white/75 transition-colors hover:bg-white/10"
            >
              <svg className="h-[17px] w-[17px] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
              Logout
            </button>
          </form>
        </div>
      </aside>
    </>
  )
}