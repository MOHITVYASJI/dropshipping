'use client'

import { useEffect, useState } from 'react'
import { TOOLS, evaluate, type Row } from '@/features/platform/calculator/calc'

const KEY = 'bz_calculator'
const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 })
const plain = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 })
const show = (r: Row) => (r.value === null ? '-' : r.kind === 'pct' ? `${plain.format(r.value)}%` : r.kind === 'num' ? plain.format(r.value) : inr.format(r.value))
const input = 'mt-1 w-full rounded-md border bg-background p-2 text-sm font-normal'

export default function Page() {
  const [id, setId] = useState('pl')
  const [saved, setSaved] = useState<Record<string, Record<string, string>>>({})
  const [sum, setSum] = useState('')

  // figures stay in this browser only; nothing is sent to the server
  useEffect(() => {
    try { setSaved(JSON.parse(localStorage.getItem(KEY) || '{}')) } catch {}
  }, [])
  const save = (next: typeof saved) => {
    setSaved(next)
    try { localStorage.setItem(KEY, JSON.stringify(next)) } catch {}
  }

  const tool = TOOLS.find((t) => t.id === id)
  const typed = saved[id] ?? {}
  const values = Object.fromEntries((tool?.fields ?? []).map((f) => [f.key, typed[f.key] === undefined ? (f.def ?? 0) : Number(typed[f.key]) || 0]))
  const set = (key: string, value: string) => save({ ...saved, [id]: { ...typed, [key]: value } })
  const answer = evaluate(sum)

  return (
    <div className="mx-auto max-w-5xl space-y-4 p-4 sm:p-8">
      <h1 className="text-2xl font-bold">Business calculator</h1>
      <div className="flex flex-wrap gap-2">
        {[...TOOLS, { id: 'basic', title: 'Simple sum' }].map((t) => (
          <button key={t.id} type="button" aria-pressed={t.id === id} onClick={() => setId(t.id)} className={`rounded-full border px-3 py-1.5 text-sm font-medium ${t.id === id ? 'bg-foreground text-background' : ''}`}>{t.title}</button>
        ))}
      </div>

      {tool ? (
        <>
          <p className="text-sm text-muted-foreground">{tool.note}</p>
          <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">
            <div className="grid content-start gap-3 rounded-xl border p-4 sm:grid-cols-2">
              {tool.fields.map((f) => (
                <label key={f.key} className="block text-sm font-medium">
                  {f.label}
                  {f.options ? (
                    <select className={input} value={values[f.key]} onChange={(e) => set(f.key, e.target.value)}>
                      {f.options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
                    </select>
                  ) : (
                    <input className={input} type="number" inputMode="decimal" min="0" step="any" value={typed[f.key] ?? f.def ?? 0} onFocus={(e) => e.target.select()} onChange={(e) => set(f.key, e.target.value)} />
                  )}
                </label>
              ))}
              <button type="button" className="justify-self-start text-sm underline" onClick={() => save({ ...saved, [id]: {} })}>Clear this calculator</button>
            </div>
            <dl className="h-fit rounded-xl border p-4 lg:sticky lg:top-4" aria-live="polite">
              {tool.run(values).map((r) => (
                <div key={r.label} className={`flex justify-between gap-4 border-b py-2 text-sm last:border-0 ${r.strong ? 'font-bold' : ''}`}>
                  <dt>{r.label}</dt>
                  <dd className={`text-right tabular-nums ${r.value !== null && r.value < 0 ? 'text-red-600' : ''}`}>{show(r)}</dd>
                </div>
              ))}
            </dl>
          </div>
        </>
      ) : (
        <div className="max-w-md space-y-3 rounded-xl border p-4">
          <label className="block text-sm font-medium">
            Type any sum
            <input className={input} value={sum} onChange={(e) => setSum(e.target.value)} placeholder="(499*120 - 8500) * 18%" />
          </label>
          <output className="block text-3xl font-bold tabular-nums">{answer === null ? '-' : plain.format(answer)}</output>
          <p className="text-xs text-muted-foreground">Use + - * / % and brackets. 18% means 0.18.</p>
        </div>
      )}
      <p className="text-xs text-muted-foreground">These figures are for planning and stay on this device. Have a CA check anything you file.</p>
    </div>
  )
}
