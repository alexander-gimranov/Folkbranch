// The catalogs of professions and nationalities. They are no table of their own: a catalog is every value the cards
// already use for that kind of fact, so renaming a value rewrites it on each card that has it.
import { z } from 'zod'
import { getDb, schema } from '../db'
import { isKind, SHORT_KINDS } from '../fact-kinds'
import type { Fact } from '../types'
import { Actor, mutate, OpError, requireRole } from './core'
import { say } from './settings'

export const renameInput = z.object({
  kind: z.enum(SHORT_KINDS),
  from: z.string().trim().min(1).max(200),
  to: z.string().trim().min(1).max(200),
})

/**
 * Gives one value of a catalog a new spelling on every card. Case is ignored when matching, so "учитель" also
 * changes "Учитель". Renaming to a value already in use merges the two. One undo takes it all back.
 */
export function renameFactValue(actor: Actor, raw: unknown) {
  requireRole(actor, 'editor')
  const { kind, from, to } = renameInput.parse(raw)
  const match = from.toLowerCase()
  const db = getDb()
  const rows = db.select({ id: schema.persons.id, facts: schema.persons.facts }).from(schema.persons).all()
  const changes: { id: string; facts: Fact[] }[] = []
  for (const r of rows) {
    const facts = JSON.parse(r.facts || '[]') as Fact[]
    let changed = false
    const next = facts.map((f) => {
      if (!isKind(f.kind, kind) || f.note.trim().toLowerCase() !== match || f.note === to) return f
      changed = true
      return { ...f, note: to }
    })
    if (changed) changes.push({ id: r.id, facts: next })
  }
  if (!changes.length) throw new OpError(404, 'no card has this value')
  const label = kind === 'Occupation' ? say('Profession') : say('Nationality')
  mutate(actor, { summary: `${label}: ${from} → ${to}`, personIds: changes.map((x) => x.id) }, (c) => {
    for (const x of changes) c.update('persons', x.id, { facts: JSON.stringify(x.facts) })
  })
  return { changed: changes.length }
}
