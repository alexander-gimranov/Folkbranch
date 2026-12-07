// Renaming a profession or a nationality on every card at once, and taking it back with one undo.
import { describe, expect, it } from 'vitest'
import type { Actor } from '../lib/ops/core'
import * as core from '../lib/ops/core'
import { renameFactValue } from '../lib/ops/fact-values'
import * as people from '../lib/ops/people'
import { listHistory } from '../lib/ops/settings'
import type { Fact } from '../lib/types'

const owner: Actor = { userId: 'o', name: 'О', role: 'owner', personId: null }
const reader: Actor = { userId: 'r', name: 'Р', role: 'reader', personId: null }
const fact = (kind: string, note: string, more: Partial<Fact> = {}): Fact => ({ kind, date: '', place: '', note, source: '', ...more })
const make = (facts: Fact[]) => (people.createPerson(owner, { givenName: 'Тест', surname: 'Ф', facts } as never) as unknown as { id: string }).id
const notes = (id: string) => (JSON.parse(people.getPersonRow(id).facts) as Fact[]).map((f) => `${f.kind}: ${f.note}`)

describe('renaming a value of a catalog', () => {
  it('changes it on every card, in any case, and leaves other kinds alone', () => {
    const a = make([fact('Профессия', 'учитель', { date: '1950' }), fact('Национальность', 'учитель')])
    const b = make([fact('Occupation', 'Учитель ')])
    expect(renameFactValue(owner, { kind: 'Occupation', from: 'учитель', to: 'Учитель' })).toEqual({ changed: 2 })
    expect(notes(a)).toEqual(['Профессия: Учитель', 'Национальность: учитель'])
    expect(notes(b)).toEqual(['Occupation: Учитель'])
    expect(JSON.parse(people.getPersonRow(a).facts)[0].date).toBe('1950')
  })

  it('merges two values, and one undo takes it back', () => {
    const a = make([fact('Национальность', 'татарка')])
    const b = make([fact('Национальность', 'татарин')])
    renameFactValue(owner, { kind: 'Nationality', from: 'татарка', to: 'татарин' })
    expect([notes(a), notes(b)]).toEqual([['Национальность: татарин'], ['Национальность: татарин']])
    core.undo(owner, listHistory(owner)[0].id, 'undo')
    expect(notes(a)).toEqual(['Национальность: татарка'])
  })

  it('refuses a reader, an empty name and a value no card has', () => {
    make([fact('Профессия', 'кузнец')])
    expect(() => renameFactValue(reader, { kind: 'Occupation', from: 'кузнец', to: 'Кузнец' })).toThrow()
    expect(() => renameFactValue(owner, { kind: 'Occupation', from: 'кузнец', to: '  ' })).toThrow()
    expect(() => renameFactValue(owner, { kind: 'Occupation', from: 'пекарь', to: 'Пекарь' })).toThrow()
  })
})
