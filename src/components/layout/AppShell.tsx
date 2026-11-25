'use client'

import { useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { usePathname } from 'next/navigation'
import {
  LayoutDashboard,
  FileText,
  PlusCircle,
  FolderArchive,
  User,
  LogOut,
  Menu,
  X,
  ChevronRight,
  ArrowRight,
  ArrowLeft
} from 'lucide-react'
import { FeedbackProvider, useFeedback } from '@/components/ui/Feedback'
import { logout } from '@/app/logout/actions'

// Logo desa (public/logo.png). Paling bagus bila latar logonya transparan.
function LogoDesa({ size }: { size: number }) {
  return (
    <Image
      src="/logo.png"
      alt="Logo Kabupaten Bandung Barat"
      width={size}
      height={size}
      priority
      style={{ width: size, height: size }}
      className="shrink-0 object-contain"
    />
  )
}

type ModulKode = 'A' | 'B'

interface AppShellProps {
  children: React.ReactNode
  userEmail?: string
  /** Modul yang sedang dibuka; menentukan menu sidebar. Default: A */
  modul?: ModulKode
}

// Daftar modul untuk tombol "Ganti Modul"
const MODUL_LIST: { kode: ModulKode; nama: string; href: string; label: string }[] = [
  { kode: 'A', nama: 'Administrasi', href: '/modul-a', label: 'Modul Registrasi' },
  { kode: 'B', nama: 'Pelayanan', href: '/modul-b', label: 'Modul Pelayanan' },
]

// Menu sidebar per modul
const MENU: Record<ModulKode, { group: string; items: { name: string; href: string; icon: typeof User }[] }[]> = {
  A: [
    { group: 'UTAMA', items: [{ name: 'Dashboard', href: '/modul-a', icon: LayoutDashboard }] },
    {
      group: 'REGISTRASI',
      items: [
        { name: 'Data Surat', href: '/modul-a/registrasi/data', icon: FileText },
        { name: 'Registrasi Baru', href: '/modul-a/registrasi/baru', icon: PlusCircle },
      ],
    },
    { group: 'MASTER DATA', items: [{ name: 'Jenis Surat', href: '/modul-a/master/jenis-surat', icon: FolderArchive }] },
    { group: 'PENGATURAN', items: [{ name: 'Profil Akun', href: '/modul-a/akun', icon: User }] },
  ],
  B: [{ group: 'UTAMA', items: [{ name: 'Dashboard', href: '/modul-b', icon: LayoutDashboard }] }],
}

export default function AppShell(props: AppShellProps) {
  return (
    <FeedbackProvider>
      <ShellInner {...props} />
    </FeedbackProvider>
  )
}

function ShellInner({ children, userEmail = 'staf@cibodas.desa.id', modul = 'A' }: AppShellProps) {
  const { confirm } = useFeedback()
  const pathname = usePathname()
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)

  const navigationMenu = MENU[modul]
  const modulAktif = MODUL_LIST.find((m) => m.kode === modul) ?? MODUL_LIST[0]
  const modulLain = MODUL_LIST.find((m) => m.kode !== modul) ?? MODUL_LIST[1]

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row">
      {/* Sidebar Mobile Navigation Bar */}
      <div className="md:hidden bg-gradient-to-r from-brand-900 to-brand-800 text-white p-4 flex items-center justify-between border-b border-white/10">
        <div className="flex items-center gap-2.5">
          <LogoDesa size={34} />
          <div>
            <h2 className="font-bold text-sm tracking-tight">Desa Cibodas</h2>
            <p className="text-[10px] text-white/60">{modulAktif.label}</p>
          </div>
        </div>
        <button
          onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          className="p-2 text-slate-300 hover:text-white rounded-lg focus:outline-none"
        >
          {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {/* Desktop Sidebar (Professional Dark Slate) */}
      <aside
        className={`fixed md:sticky top-0 z-40 h-screen w-64 bg-gradient-to-b from-brand-900 via-brand-800 to-slate-600 text-white/80 flex flex-col justify-between border-r border-white/10 transition-all duration-300 ${
          isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        }`}
      >
        <div className="p-5">
          {/* Header Brand */}
          <div className="flex items-center gap-3 pb-6 border-b border-white/10">
            <LogoDesa size={50} />
            <div>
              <h2 className="font-bold text-white text-base tracking-tight">Desa Cibodas</h2>
              <span className="text-[11px] font-medium bg-white/10 text-sky-200 px-2 py-0.5 rounded-full border border-white/15">
                {modulAktif.label}
              </span>
            </div>
          </div>

          {/* Group Menu Navigation */}
          <nav className="mt-6 space-y-6 overflow-y-auto max-h-[calc(100vh-320px)]">
            {navigationMenu.map((group, groupIdx) => (
              <div key={groupIdx} className="space-y-2">
                <p className="text-[10px] font-bold uppercase tracking-wider text-white/45 px-3">
                  {group.group}
                </p>
                <div className="space-y-1">
                  {group.items.map((item) => {
                    const Icon = item.icon
                    const isActive = pathname === item.href

                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setIsMobileMenuOpen(false)}
                        className={`flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-semibold transition-all ${
                          isActive
                            ? 'bg-blue-600 text-white shadow-sm'
                            : 'text-white/70 hover:text-white hover:bg-white/10'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-white/60'}`} />
                          <span>{item.name}</span>
                        </div>
                        {isActive && <ChevronRight className="w-3.5 h-3.5 text-white/80" />}
                      </Link>
                    )
                  })}
                </div>
              </div>
            ))}
          </nav>
        </div>

        <div>
          {/* Tombol pindah modul */}
          <div className="px-4 pb-4">
            <Link
              href={modulLain.href}
              onClick={() => setIsMobileMenuOpen(false)}
              className="group flex w-full items-center justify-between gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-sm font-semibold text-white shadow-sm transition-all hover:bg-white hover:text-brand-800"
            >
              {modul === 'B' && <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />}
              <span className="flex-1 text-left">
                <span className="block text-[10px] font-medium uppercase tracking-wider opacity-60">Pindah ke</span>
                Modul {modulLain.kode} · {modulLain.nama}
              </span>
              {modul === 'A' && <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />}
            </Link>
          </div>

        {/* User Info & Logout Button */}
        <div className="p-4 border-t border-white/10 bg-black/15">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-full bg-white/10 border border-white/15 flex items-center justify-center font-bold text-xs text-sky-200 shrink-0">
                {userEmail.substring(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-white truncate">{userEmail}</p>
                <p className="text-[10px] text-white/50 truncate">Staf Pelayanan</p>
              </div>
            </div>
            <button
              onClick={() =>
                confirm({
                  title: 'Keluar dari aplikasi?',
                  message: 'Sesi Anda akan diakhiri dan Anda perlu login kembali untuk melanjutkan.',
                  confirmLabel: 'Ya, keluar',
                  tone: 'primary',
                  onConfirm: () => logout(),
                })
              }
              className="p-1.5 text-white/60 hover:text-red-300 hover:bg-white/10 rounded-lg transition-colors"
              title="Logout"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 bg-slate-50">{children}</main>
    </div>
  )
}