import { NextResponse } from 'next/server'
import { createClient } from '@/utils/supabase/server'
import { buatZipBackupTahun } from '@/lib/backup-tahunan-modul-b'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json(
      { ok: false, pesan: 'Anda harus login untuk mengunduh backup.' },
      { status: 401 }
    )
  }

  // Semua akun yang sudah login (admin dan staf) boleh mengunduh backup.

  const parameterTahun = new URL(request.url).searchParams.get('tahun') ?? ''
  if (!/^\d{4}$/.test(parameterTahun)) {
    return NextResponse.json(
      { ok: false, pesan: 'Tahun backup tidak valid. Contoh: ?tahun=2025.' },
      { status: 400 }
    )
  }
  const tahun = Number(parameterTahun)

  try {
    const aliran = await buatZipBackupTahun(supabase, tahun, user.email ?? null)

    if (!aliran) {
      return NextResponse.json(
        { ok: false, pesan: `Belum ada data surat untuk tahun ${tahun}.` },
        { status: 404 }
      )
    }

    return new NextResponse(aliran, {
      status: 200,
      headers: {
        'Content-Type': 'application/zip',
        'Content-Disposition': `attachment; filename="backup-arsip-${tahun}.zip"`,
        'Cache-Control': 'no-store',
      },
    })
  } catch (err) {
    console.error(`Gagal membuat backup tahun ${tahun}:`, err)
    return NextResponse.json(
      { ok: false, pesan: 'Gagal membuat backup. Coba lagi beberapa saat.' },
      { status: 500 }
    )
  }
}
