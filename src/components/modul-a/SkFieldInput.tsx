import { inputClass } from './FormCard'
import type { FieldConfig } from '@/lib/sk-types'

export function SkFieldInput({
  field,
  defaultValue,
  onChange,
}: {
  field: FieldConfig
  defaultValue?: string | null
  onChange?: (value: string) => void
}) {
  const value = defaultValue ?? ''

  if (field.type === 'textarea') {
    return (
      <div className="sm:col-span-2">
        <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400">
          {field.label}
        </label>
        <textarea
          name={field.name}
          required={field.required}
          defaultValue={value}
          onChange={onChange ? (e) => onChange(e.target.value) : undefined}
          rows={2}
          className={`${inputClass} h-auto py-2.5`}
        />
      </div>
    )
  }

  if (field.type === 'select') {
    return (
      <div>
        <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400">
          {field.label}
        </label>
        <select
          name={field.name}
          required={field.required}
          defaultValue={value}
          onChange={onChange ? (e) => onChange(e.target.value) : undefined}
          className={inputClass}
        >
          <option value="" disabled>
            Pilih {field.label.toLowerCase()}
          </option>
          {field.options?.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>
    )
  }

  return (
    <div>
      <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400">
        {field.label}
      </label>
      <input
        name={field.name}
        type={field.type}
        required={field.required}
        defaultValue={value}
        onChange={onChange ? (e) => onChange(e.target.value) : undefined}
        className={inputClass}
      />
    </div>
  )
}
