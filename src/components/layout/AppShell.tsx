'use client'

import { useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { usePathname } from 'next/navigation'
import type { LucideIcon } from 'lucide-react'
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
  ScanBarcode,
  Inbox,
  Archive,
  Map,
  Printer,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Users,
  DatabaseBackup,
  Trash2
} from 'lucide-react'
import { logout } from '@/app/modul-a/akun/actions'

export type NavItem = {
  name: string
  href: string
  icon: LucideIcon
}

export type NavGroup = {
  group: string
  items: NavItem[]
}

export type AppAccent = 'blue' | 'emerald'

interface AppShellProps {
  children: React.ReactNode
  userEmail?: string
  /** Menu sidebar. Bawaannya menu Modul A atau B sesuai `accent`. */
  navigation?: NavGroup[]
  /** Warna aksen sidebar. 'blue' = Modul A (bawaan), 'emerald' = Modul B. */
  accent?: AppAccent
  /** Label modul di bawah nama desa, mis. 'Modul Registrasi'. */
  brandLabel?: string
  /** Teks kecil di header mobile. Bawaannya subjudul Modul A. */
  brandSubtitle?: string
  /** Jumlah surat menunggu diarsipkan; tampil sebagai badge di menu Antrean Arsip. */
  antreanCount?: number
  /** Tampilkan menu khusus admin Modul B (Kelola Akun & Backup Data). */
  isAdmin?: boolean
}

// Menu Navigasi Modul A (Registrasi Surat) — nilai bawaan AppShell jika accent="blue".
const NAVIGASI_MODUL_A: NavGroup[] = [
  {
    group: 'UTAMA',
    items: [
      { name: 'Dashboard', href: '/modul-a', icon: LayoutDashboard }
    ]
  },
  {
    group: 'REGISTRASI',
    items: [
      { name: 'Data Surat', href: '/modul-a/registrasi/data', icon: FileText },
      { name: 'Registrasi Baru', href: '/modul-a/registrasi/baru', icon: PlusCircle },
      { name: 'Rekap', href: '/modul-a/laporan/rekap', icon: BarChart3 }
    ]
  },
  {
    group: 'MASTER DATA',
    items: [
      { name: 'Jenis Surat', href: '/modul-a/master/jenis-surat', icon: FolderArchive },
      { name: 'Data Penduduk', href: '/modul-a/master/penduduk', icon: Users }
    ]
  },
  {
    group: 'PENGATURAN',
    items: [
      { name: 'Profil Akun', href: '/modul-a/akun', icon: User },
      { name: 'Log Hapus Data', href: '/log-hapus', icon: Trash2 }
    ]
  }
]

// Menu Navigasi Modul B (Pengarsipan Surat) — nilai bawaan AppShell jika accent="emerald".
function buatNavigasiModulB(isAdmin: boolean): NavGroup[] {
  const pengaturan: NavItem[] = [
    { name: 'Profil Akun', href: '/modul-b/akun', icon: User },
    { name: 'Log Hapus Data', href: '/log-hapus', icon: Trash2 },
    { name: 'Backup Data', href: '/modul-b/backup', icon: DatabaseBackup },
  ]

  if (isAdmin) {
    pengaturan.push({ name: 'Kelola Akun', href: '/modul-b/kelola-akun', icon: Users })
  }

  return [
    {
      group: 'UTAMA',
      items: [
        { name: 'Dashboard', href: '/modul-b', icon: LayoutDashboard },
        { name: 'Scan / Cari', href: '/modul-b/scan', icon: ScanBarcode },
      ],
    },
    {
      group: 'PENGARSIPAN',
      items: [
        { name: 'Antrean Arsip', href: '/modul-b/arsipkan', icon: Inbox },
        { name: 'Daftar Arsip', href: '/modul-b/arsip', icon: Archive },
      ],
    },
    {
      group: 'LOKASI & BARCODE',
      items: [
        { name: 'Map & Sekat', href: '/modul-b/lokasi', icon: Map },
        { name: 'Cetak Label', href: '/modul-b/lokasi/cetak', icon: Printer },
      ],
    },
    {
      group: 'PENGATURAN',
      items: pengaturan,
    },
  ]
}

// Kelas Tailwind ditulis lengkap (bukan interpolasi) supaya ikut ter-compile.
const ACCENT: Record<AppAccent, { logo: string; chip: string; active: string; avatar: string }> = {
  blue: {
    logo: 'bg-blue-600 shadow-blue-900/50',
    chip: 'text-blue-400',
    active: 'bg-blue-600 text-white shadow-sm',
    avatar: 'text-blue-400',
  },
  emerald: {
    logo: 'bg-emerald-600 shadow-emerald-900/50',
    chip: 'text-emerald-400',
    active: 'bg-emerald-600 text-white shadow-sm',
    avatar: 'text-emerald-400',
  },
}

export default function AppShell({
  children,
  userEmail = 'staf@cibodas.desa.id',
  navigation,
  accent = 'blue',
  brandLabel,
  brandSubtitle,
  antreanCount = 0,
  isAdmin = false,
}: AppShellProps) {
  const pathname = usePathname()
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const warna = ACCENT[accent]
  const daftarNavigasi =
    navigation ?? (accent === 'emerald' ? buatNavigasiModulB(isAdmin) : NAVIGASI_MODUL_A)
  const labelAktif = brandLabel ?? (accent === 'emerald' ? 'Pengarsipan Surat' : 'Modul Registrasi')
  const subjudulAktif = brandSubtitle ?? (accent === 'emerald' ? 'Sistem Pengarsipan Surat' : 'Sistem Registrasi Surat')
  const diModulB = accent === 'emerald'
  const modulTujuan = diModulB
    ? { kode: 'A', nama: 'Registrasi Surat', href: '/modul-a' }
    : { kode: 'B', nama: 'Pengarsipan Surat', href: '/modul-b' }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row">
      {/* Sidebar Mobile Navigation Bar */}
      <div className="md:hidden print:hidden bg-slate-900 text-white p-4 flex items-center justify-between border-b border-slate-800">
        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white p-0.5 shadow-sm">
            <Image
              src="/logo.png"
              alt="Logo Desa Cibodas"
              width={32}
              height={32}
              priority
              className="h-full w-full object-contain"
            />
          </div>
          <div>
            <h2 className="font-bold text-sm tracking-tight">Desa Cibodas</h2>
            <p className="text-[10px] text-slate-400">{subjudulAktif}</p>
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
        className={`fixed md:sticky print:hidden top-0 z-40 h-screen w-64 bg-slate-900 text-slate-300 flex flex-col justify-between border-r border-slate-800 transition-all duration-300 ${
          isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        }`}
      >
        <div className="p-5">
          {/* Header Brand */}
          <div className="flex items-center gap-3 pb-6 border-b border-slate-800">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white p-1 shadow-md">
              <Image
                src="/logo.png"
                alt="Logo Desa Cibodas"
                width={36}
                height={36}
                className="h-full w-full object-contain"
              />
            </div>
            <div>
              <h2 className="font-bold text-white text-base tracking-tight">Desa Cibodas</h2>
              <span className={`text-[11px] font-medium bg-slate-800 px-2 py-0.5 rounded-full border border-slate-700 ${warna.chip}`}>
                {labelAktif}
              </span>
            </div>
          </div>

          {/* Group Menu Navigation */}
          <nav className="mt-6 space-y-6 overflow-y-auto max-h-[calc(100vh-220px)]">
            {daftarNavigasi.map((group, groupIdx) => (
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
                            ? warna.active
                            : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-white/60'}`} />
                          <span>{item.name}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          {item.href === '/modul-b/arsipkan' && antreanCount > 0 && (
                            <span
                              title={`${antreanCount} surat menunggu diarsipkan`}
                              className={`inline-flex items-center justify-center min-w-5 h-5 px-1.5 rounded-full text-[10px] font-bold ${
                                isActive
                                  ? 'bg-white text-emerald-700'
                                  : 'bg-amber-500 text-slate-900'
                              }`}
                            >
                              {antreanCount > 99 ? '99+' : antreanCount}
                            </span>
                          )}
                          {isActive && <ChevronRight className="w-3.5 h-3.5 text-white/80" />}
                        </div>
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
              href={modulTujuan.href}
              onClick={() => setIsMobileMenuOpen(false)}
              className="group flex w-full items-center justify-between gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-sm font-semibold text-white shadow-sm transition-all hover:bg-white hover:text-brand-800"
            >
              {diModulB && <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />}
              <span className="flex-1 text-left">
                <span className="block text-[10px] font-medium uppercase tracking-wider opacity-60">Pindah ke</span>
                Modul {modulTujuan.kode} · {modulTujuan.nama}
              </span>
              {!diModulB && <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />}
            </Link>
          </div>

        {/* User Info & Logout Button */}
        <div className="p-4 border-t border-white/10 bg-black/15">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className={`w-8 h-8 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center font-bold text-xs shrink-0 ${warna.avatar}`}>
                {userEmail.substring(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-white truncate">{userEmail}</p>
                <p className="text-[10px] text-white/50 truncate">Staf Pelayanan</p>
              </div>
            </div>
            <form action={logout}>
              <button
                type="submit"
                className="p-1.5 text-slate-400 hover:text-red-400 hover:bg-slate-800 rounded-lg transition-colors"
                title="Logout"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 bg-slate-50 print:bg-white">{children}</main>
    </div>
  )
}