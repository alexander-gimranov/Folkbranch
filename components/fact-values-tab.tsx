'use client'
import { useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { api, useApp } from '@/lib/client'
import { shortCatalog, type ShortKind } from '@/lib/fact-kinds'
import { personName } from '@/lib/types'

/**
 * The professions or the nationalities the cards use, with who has each. Renaming a value changes it on every card,
 * and renaming it to a value already in the list merges the two.
 */
export function FactValuesTab({ kind, onOpen }: { kind: ShortKind; onOpen: (id: string) => void }) {
  const { t, view: graph, byId, canEdit, archiveLang, confirm, notify } = useApp()
  const qc = useQueryClient()
  const [filter, setFilter] = useState('')
  const [editing, setEditing] = useState<{ from: string; to: string } | null>(null)
  const catalog = useMemo(() => shortCatalog(graph.persons, kind, archiveLang), [graph, kind, archiveLang])
  const q = filter.trim().toLowerCase()
  const rows = q ? catalog.filter((r) => r.value.toLowerCase().includes(q)) : catalog
  const profession = kind === 'Occupation'

  const rename = async () => {
    if (!editing) return
    const to = editing.to.trim()
    if (!to || to === editing.from) return setEditing(null)
    const other = catalog.find((r) => r.value !== editing.from && r.value.toLowerCase() === to.toLowerCase())
    if (other && !(await confirm(t('Merge «{a}» into «{b}»?').replace('{a}', () => editing.from).replace('{b}', () => other.value), t('Merge'), t('Every card with «{a}» gets «{b}». It can be undone from the history.').replace('{a}', () => editing.from).replace('{b}', () => other.value)))) return
    try {
      await api('fact-values/rename', { method: 'POST', json: { kind, from: editing.from, to: other?.value ?? to } })
      await qc.invalidateQueries({ queryKey: ['graph'] })
      setEditing(null)
    } catch (e) {
      notify(`${t('Not saved_failed')}: ${(e as Error).message}`)
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <p className="text-ink-soft">{profession
        ? t('Professions from the cards. Rename one to fix it on every card; rename it to another one in the list to merge them.')
        : t('Nationalities from the cards. Rename one to fix it on every card; rename it to another one in the list to merge them.')}</p>
      <p className="text-xs text-ink-faint">{t('To add a value, write it on a person\'s card under Details.')}</p>
      {catalog.length > 5 && <Input aria-label={t('Find a value')} placeholder={t('Find a value')} value={filter} onChange={(e) => setFilter(e.target.value)} />}
      {!catalog.length && <p className="text-ink-faint">{profession ? t('No professions yet.') : t('No nationalities yet.')}</p>}
      <ul className="flex flex-col">
        {rows.map((r) => (
          <li key={r.value} className="flex flex-col gap-1 border-b border-border py-2 last:border-0">
            {editing?.from === r.value
              ? (
                <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); rename() }}>
                  <Input autoFocus aria-label={t('New name')} value={editing.to} onChange={(e) => setEditing({ ...editing, to: e.target.value })} />
                  <Button size="sm" disabled={!editing.to.trim()}>{t('Save')}</Button>
                  <Button size="sm" type="button" variant="outline" onClick={() => setEditing(null)}>{t('Cancel')}</Button>
                </form>
              )
              : (
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <span className="font-medium break-anywhere">{r.value}</span>
                  <span className="ml-auto text-xs text-ink-faint">{t('People_count')}: {r.people.length}</span>
                </div>
              )}
            <span className="flex flex-wrap gap-x-2 text-xs">
              {r.people.slice(0, 8).map((id) => <button key={id} className="pick underline-offset-2 hover:underline" onClick={() => onOpen(id)}>{byId.get(id) ? personName(byId.get(id)!) || t('Untitled') : ''}</button>)}
              {r.people.length > 8 && <span className="text-ink-faint">+{r.people.length - 8}</span>}
            </span>
            {canEdit && editing?.from !== r.value && (
              <span className="flex gap-3 text-xs text-ink-soft">
                <button className="underline underline-offset-2 hover:text-ink" onClick={() => setEditing({ from: r.value, to: r.value })}>{t('Rename')}</button>
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
