// What a kind of fact asks for besides when and where, and who can take part in an event. The words are the stored
// keys, shown translated, so an archive keeps the same fields whatever language it is read in.
import { translate } from './i18n'
import { ALL_LANGS, collator, type Lang } from './languages'
import type { Fact } from './types'

/** Kinds of fact that the Details tab shows as one line each, for the value most people want at a glance. */
export const SHORT_KINDS = ['Occupation', 'Nationality'] as const
export type ShortKind = (typeof SHORT_KINDS)[number]

/** Every word a short kind goes by: its key and its name in each language. Built on first use. */
let words: Record<ShortKind, Set<string>> | null = null
const wordsOf = (key: ShortKind) => {
  words ??= {
    Occupation: new Set(['occupation', ...ALL_LANGS.map((l) => translate(l, 'Occupation').toLowerCase())]),
    Nationality: new Set(['nationality', ...ALL_LANGS.map((l) => translate(l, 'Nationality').toLowerCase())]),
  }
  return words[key]
}

/** Whether a stored kind is this one, whatever language the archive or the imported file wrote it in. */
export const isKind = (kind: string, key: ShortKind) => wordsOf(key).has(kind.trim().toLowerCase())

/** The first fact of a kind: the one its line on the Details tab shows and changes. */
export const shortFact = (facts: Fact[], key: ShortKind) => facts.find((f) => isKind(f.kind, key))

/** One value of a catalog and the cards that use it. */
export interface CatalogEntry { value: string; people: string[] }

/**
 * The catalog of a kind: every value the archive already uses for it, used by the most people first, then in
 * alphabetical order. Spelling is kept as first written, so "Teacher" and "teacher" count as one.
 */
export function shortCatalog(people: { id?: string; facts: Fact[] }[], key: ShortKind, lang: Lang): CatalogEntry[] {
  const byValue = new Map<string, { value: string; people: Set<string>; n: number }>()
  people.forEach((p, i) => {
    for (const f of p.facts) {
      const value = f.note.trim()
      if (!value || !isKind(f.kind, key)) continue
      const k = value.toLowerCase()
      const entry = byValue.get(k) ?? { value, people: new Set<string>(), n: 0 }
      entry.people.add(p.id ?? String(i))
      entry.n++
      byValue.set(k, entry)
    }
  })
  const order = collator(lang)
  return [...byValue.values()]
    .sort((a, b) => b.people.size - a.people.size || b.n - a.n || order.compare(a.value, b.value))
    .map((x) => ({ value: x.value, people: [...x.people] }))
}

/** The values of a catalog alone, in its order: what the Details tab offers to pick from. */
export const shortValues = (people: { id?: string; facts: Fact[] }[], key: ShortKind, lang: Lang) => shortCatalog(people, key, lang).map((x) => x.value)

/**
 * Sets the value of a kind's line. With no fact of that kind, a new one is added under `word`, the kind in the
 * archive's language. An emptied fact that holds nothing else goes away; one with a date, a place or a source keeps them.
 */
export function setShortFact(facts: Fact[], key: ShortKind, value: string, word: string, id: () => string): Fact[] {
  const note = value.trim()
  const i = facts.findIndex((f) => isKind(f.kind, key))
  if (i < 0) return note ? [...facts, { id: id(), kind: word, date: '', place: '', note, source: '' }] : facts
  const f = facts[i]
  if (f.note === note) return facts
  const bare = !f.date && !f.place && !f.placeId && !f.source && !Object.values(f.fields ?? {}).some(Boolean) && !f.people?.length
  if (!note && bare) return facts.filter((_, j) => j !== i)
  return facts.map((x, j) => (j === i ? { ...x, note } : x))
}

/** Extra fields a kind of fact asks for: a military record names the unit and the rank. */
export const FACT_FIELDS: Record<string, string[]> = {
  'Воинская служба': ['Часть', 'Звание'],
  'Внешность': ['Рост', 'Глаза', 'Волосы', 'Приметы'],
  'Ранение': ['Какое'],
  'Плен': ['Где содержался'],
  'Награда': ['Название'],
  'Членство': ['Организация'],
}

/** Who else was there: in Russian church books mostly godparents and the priest. */
export const ROLES = ['Крёстный отец', 'Крёстная мать', 'Восприемник', 'Свидетель', 'Священник', 'Поручитель', 'Участник']

/** The role a new participant most likely has, from the kind of event. Spanish and Catalan as whole words. */
export const firstRole = (kind: string, t: (k: string) => string = (k) => k) =>
  /крещ|baptis|christen|\b(?:bautismo|bautizo|bateig)\b/i.test(kind) ? t('Крёстный отец') : /брак|венч|marri|wedding|\b(?:matrimonio?|boda|casamiento|casament|noces)\b/i.test(kind) ? t('Свидетель') : t('Участник')

/** The extra fields for a kind, whether it was written in Russian or in the archive's other language. */
export const fieldsFor = (kind: string, t: (k: string) => string = (k) => k) =>
  Object.entries(FACT_FIELDS).find(([k]) => k === kind || t(k) === kind)?.[1] ?? []

/** Everything a fact says, as one line: for search, print and files that have no place for structure. */
export const factWords = (f: Fact, t: (k: string) => string = (k) => k) => [
  f.note,
  ...Object.entries(f.fields ?? {}).filter(([, v]) => v).map(([k, v]) => `${t(k)}: ${v}`),
  ...(f.people ?? []).filter((p) => p.name).map((p) => `${p.role}: ${p.name}`),
].filter(Boolean).join('; ')
