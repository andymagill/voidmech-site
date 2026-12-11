import { describe, expect, it } from 'vitest'
import { privacyPolicy, terms } from '#/content/legal'
import { legalDate } from './LegalPage'

describe('legalDate', () => {
  it('writes the day, the month by name and the year, with no locale', () => {
    expect(legalDate('2026-12-10')).toBe('10 December 2026')
    expect(legalDate('2027-01-02')).toBe('2 January 2027')
  })
})

describe('the legal documents', () => {
  it.each([privacyPolicy, terms])('$path has unique section anchors and a valid date', (doc) => {
    const ids = doc.sections.map(({ id }) => id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ids) expect(id).toMatch(/^[a-z][a-z-]*$/)
    expect(doc.date).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(new Date(`${doc.date}T00:00:00Z`).toISOString().slice(0, 10)).toBe(doc.date)
  })
})
