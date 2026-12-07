// The role a new participant is offered first, from the kind of event as people write it.
import { describe, expect, it } from 'vitest'
import { firstRole, isKind, setShortFact, shortFact, shortValues } from '../lib/fact-kinds'
import type { Fact } from '../lib/types'

describe('the first role of a participant', () => {
  it('is a godparent at a baptism and a witness at a wedding, in Russian and English', () => {
    expect(['Крещение', 'Baptism', 'Christening'].map((k) => firstRole(k))).toEqual(['Крёстный отец', 'Крёстный отец', 'Крёстный отец'])
    expect(['Брак', 'Венчание', 'Marriage', 'Wedding'].map((k) => firstRole(k))).toEqual(['Свидетель', 'Свидетель', 'Свидетель', 'Свидетель'])
    expect(firstRole('Перепись')).toBe('Участник')
  })

  it('is the same in Spanish and Catalan', () => {
    expect(['Bautismo', 'Bautizo', 'Bateig', 'Baptisme'].map((k) => firstRole(k))).toEqual(Array(4).fill('Крёстный отец'))
    expect(['Matrimonio', 'Boda', 'Casamiento', 'Matrimoni', 'Casament', 'Noces', 'Boda civil'].map((k) => firstRole(k))).toEqual(Array(7).fill('Свидетель'))
    expect(firstRole('Censo')).toBe('Участник')
  })

  it('takes only whole Spanish and Catalan words, so an English kind reads as before', () => {
    expect(['Matrimonial dispute', 'Bodalla', 'Embodament'].map((k) => firstRole(k))).toEqual(Array(3).fill('Участник'))
  })
})

describe('the profession and nationality lines on the Details tab', () => {
  const id = () => 'new'
  const fact = (kind: string, note: string, more: Partial<Fact> = {}): Fact => ({ kind, date: '', place: '', note, source: '', ...more })

  it('know a kind in any language the archive or a file wrote it in', () => {
    expect(['Occupation', 'Профессия', 'профессия', 'Beruf', 'Profesión'].every((k) => isKind(k, 'Occupation'))).toBe(true)
    expect(['Национальность', 'Nationality'].every((k) => isKind(k, 'Nationality'))).toBe(true)
    expect(isKind('Residence', 'Occupation')).toBe(false)
    expect(isKind('', 'Occupation')).toBe(false)
  })

  it('show and change the first fact of the kind', () => {
    const facts = [fact('Residence', 'Kazan'), fact('Профессия', 'учитель', { date: '1950' }), fact('Профессия', 'директор')]
    expect(shortFact(facts, 'Occupation')?.note).toBe('учитель')
    const next = setShortFact(facts, 'Occupation', ' завуч ', 'Профессия', id)
    expect(next.map((f) => f.note)).toEqual(['Kazan', 'завуч', 'директор'])
    expect(next[1].date).toBe('1950')
  })

  it('add a fact in the archive language when there is none', () => {
    expect(setShortFact([], 'Nationality', 'татарин', 'Национальность', id)).toEqual([fact('Национальность', 'татарин', { id: 'new' })])
    expect(setShortFact([], 'Nationality', '  ', 'Национальность', id)).toEqual([])
  })

  it('remove an emptied fact only when it holds nothing else', () => {
    expect(setShortFact([fact('Occupation', 'smith')], 'Occupation', '', 'Occupation', id)).toEqual([])
    expect(setShortFact([fact('Occupation', 'smith', { place: 'Tula' })], 'Occupation', '', 'Occupation', id)).toEqual([fact('Occupation', '', { place: 'Tula' })])
  })

  it('offer every value the archive uses, most used first, each spelling once', () => {
    const people = [
      { facts: [fact('Профессия', 'учитель'), fact('Национальность', 'татарин')] },
      { facts: [fact('Occupation', 'Учитель '), fact('Residence', 'Kazan')] },
      { facts: [fact('Профессия', 'врач'), fact('Профессия', 'бухгалтер'), fact('Профессия', '')] },
    ]
    expect(shortValues(people, 'Occupation', 'ru')).toEqual(['учитель', 'бухгалтер', 'врач'])
    expect(shortValues(people, 'Nationality', 'ru')).toEqual(['татарин'])
    expect(shortValues([], 'Nationality', 'ru')).toEqual([])
  })
})
