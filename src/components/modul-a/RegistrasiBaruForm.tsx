'use client'

import { useState } from 'react'
import { skMenu, getSkType, type SkMenuOption } from '@/lib/sk-types'
import { SkFieldInput } from './SkFieldInput'
import { inputClass } from './FormCard'
import { SubmitButton } from '@/components/ui/SubmitButton'
import { registrasiSurat } from '@/app/modul-a/registrasi/actions'

/** Memetakan kode tabel fisik dari ?type=... ke pilihan di dropdown. */
function resolveInitial(code?: string): { menuKey: string; varian: string } {
  if (!code) return { menuKey: '', varian: '' }

  const single = skMenu.find(
    (m): m is Extract<SkMenuOption, { kind: 'single' }> =>
      m.kind === 'single' && m.code === code
  )
  if (single) return { menuKey: single.code, varian: '' }

  const group = skMenu.find(
    (m): m is Extract<SkMenuOption, { kind: 'group' }> =>
      m.kind === 'group' && m.options.some((o) => o.value === code)
  )
  if (group) return { menuKey: group.key, varian: code }

  return { menuKey: '', varian: '' }
}

export function RegistrasiBaruForm({
  initialCode,
  message,
}: {
  initialCode?: string
  message?: string
}) {
  const initial = resolveInitial(initialCode)
  const [menuKey, setMenuKey] = useState(initial.menuKey) // code untuk 'single', key untuk 'group'
  const [varian, setVarian] = useState(initial.varian) // resolved code untuk grup

  const menuItem = skMenu.find((m) => (m.kind === 'single' ? m.code : m.key) === menuKey)
  const resolvedCode =
    menuItem?.kind === 'single' ? menuItem.code : menuItem?.kind === 'group' ? varian : ''
  const config = resolvedCode ? getSkType(resolvedCode) : undefined
  const butuhVarian = menuItem?.kind === 'group'
  const siapDiisi = Boolean(config) && (!butuhVarian || varian !== '')

  return (
    <form
      action={registrasiSurat}
      className="overflow-hidden rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-100 via-slate-50 to-white shadow-[0_16px_40px_-16px_rgba(15,23,42,0.18)] dark:border-slate-800 dark:from-slate-900 dark:via-slate-900 dark:to-slate-950"
    >
      <div className="h-1.5 w-full bg-gradient-to-r from-brand-800 via-brand-600 to-brand-400" />

      <div className="p-6 sm:p-7">
        {message && (
          <div
            role="alert"
            className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-400"
          >
            {message}
          </div>
        )}

        <p className="mb-4 text-xs font-semibold uppercase tracking-wide text-brand-700 dark:text-brand-400">
          Langkah 1 — Pilih Jenis Surat
        </p>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Jenis Surat
            </label>
            <select
              value={menuKey}
              onChange={(e) => {
                setMenuKey(e.target.value)
                setVarian('')
              }}
              className={inputClass}
            >
              <option value="" disabled>
                Pilih Jenis Surat
              </option>
              {skMenu.map((m) => (
                <option key={m.kind === 'single' ? m.code : m.key} value={m.kind === 'single' ? m.code : m.key}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          {menuItem?.kind === 'group' && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400">
                {menuItem.variantLabel}
              </label>
              <select
                value={varian}
                onChange={(e) => setVarian(e.target.value)}
                className={inputClass}
              >
                <option value="" disabled>
                  Pilih {menuItem.variantLabel.toLowerCase()}
                </option>
                {menuItem.options.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Nilai final jenis surat (kode tabel fisik) yang dikirim ke server action */}
        <input type="hidden" name="kode_jenis" value={resolvedCode} />

        {siapDiisi && config && (
          <>
            <div className="mt-6 border-t border-slate-200 pt-5 dark:border-slate-800">
              <p className="mb-4 text-xs font-semibold uppercase tracking-wide text-brand-700 dark:text-brand-400">
                Langkah 2 — Isi Data {config.label}
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                {config.fields.map((field) => (
                  <SkFieldInput key={field.name} field={field} />
                ))}
              </div>
            </div>

            <div className="mt-6 border-t border-slate-200 pt-5 dark:border-slate-800">
              <SubmitButton
                loadingText="Menyimpan..."
                className="w-fit bg-gradient-to-r from-brand-700 to-brand-600 px-5 hover:from-brand-800 hover:to-brand-700"
              >
                Simpan Registrasi
              </SubmitButton>
            </div>
          </>
        )}
      </div>
    </form>
  )
}
