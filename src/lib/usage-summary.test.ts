import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { MAX_MAP_KEYS, parseSessionSummary, SummaryError } from './usage-summary'

const EXAMPLE = JSON.parse(readFileSync('docs/integrations/usage-session-v1.json', 'utf8')) as Record<
  string,
  unknown
>
const NOW = new Date('2026-12-10T15:30:00.000Z')

const parse = (overrides: Record<string, unknown> = {}) => parseSessionSummary({ ...EXAMPLE, ...overrides }, NOW)
const refusal = (overrides: Record<string, unknown>) => {
  try {
    parse(overrides)
  } catch (error) {
    if (error instanceof SummaryError) return error.message
    throw error
  }
  return null
}

describe('parseSessionSummary', () => {
  it("parses the contract's example", () => {
    const session = parse()
    expect(session).toMatchObject({
      installId: EXAMPLE.install_id,
      sessionId: EXAMPLE.session_id,
      started: '2026-12-10T14:00:00.000Z',
      durationS: 3600,
      unknownVersion: false,
    })
    expect(session.payload.frames.world).toEqual([0, 0, 1200, 500, 200, 50, 10, 2, 1])
  })

  it('cuts any start time down to its hour', () => {
    expect(parse({ started: '2026-12-10T14:59:59.999Z' }).started).toBe('2026-12-10T14:00:00.000Z')
    expect(parse({ started: '2026-12-10T09:41Z' }).started).toBe('2026-12-10T09:00:00.000Z')
  })

  it.each([
    ['not UTC', '2026-12-10T14:00:00+01:00', 'started must be a UTC time, YYYY-MM-DDTHH:00:00Z'],
    ['a date only', '2026-12-10', 'started must be a UTC time, YYYY-MM-DDTHH:00:00Z'],
    ['an hour with no minutes', '2026-12-10T09Z', 'started must be a UTC time, YYYY-MM-DDTHH:00:00Z'],
    ['an impossible date', '2026-02-30T10:00:00Z', 'started is not a real time'],
    ['in the future', '2026-12-10T17:00:00Z', 'started is in the future'],
    ['over 30 days ago', '2026-11-01T00:00:00Z', 'started is too long ago'],
  ])('refuses a start time that is %s', (_name, started, message) => {
    expect(refusal({ started })).toBe(message)
  })

  it.each([
    [2, 4],
    [4, 4],
    [12, 8],
    [16, 16],
    [31.9, 16],
    [128, 64],
  ])('puts %s GB of RAM in the %s GB band', (ramGb, band) => {
    expect(parse({ ram_gb: ramGb }).ramGb).toBe(band)
  })

  it('treats a mistyped or malformed optional machine member as absent', () => {
    expect(parse({ ram_gb: '16', cpu_cores: null, screen: '1920 x 1080', ui_scale: 'big', gpu: 7 })).toMatchObject({
      ramGb: null,
      cpuCores: null,
      screen: null,
      uiScale: null,
      gpu: null,
    })
  })

  it('strips control characters from the free text and cuts it to length', () => {
    const session = parse({ gpu: `Radeon\u0000\nRX ${'9'.repeat(400)}`, os: '   ' })
    expect(session.gpu).toMatch(/^Radeon RX 9+$/)
    expect(session.gpu).toHaveLength(200)
    expect(session.os).toBeNull()
  })

  it('clamps a negative counter to 0', () => {
    expect(parse({ use: { launch: -5 } }).payload.use.launch).toBe(0)
  })

  it.each([
    ['a counter that is not a number', { use: { launch: '5' } }, 'use.launch must be a number'],
    ['a map that is not an object', { blocks: [1, 2] }, 'blocks must be an object'],
    ['outcomes that are not an object', { outcomes: 'none' }, 'outcomes must be an object'],
    ['a frames entry of the wrong length', { frames: { world: [1, 2] } }, 'frames.world must be an array of 9 numbers'],
    ['a load that is not an object', { loads: { world: 5 } }, 'loads.world must be an object'],
    ['a key with a capital', { blocks: { Hull: 1 } }, 'blocks has a key that is not a game id'],
    ['a key over 32 characters', { use: { ['a'.repeat(33)]: 1 } }, 'use has a key that is not a game id'],
    ['an outcome key outside the pattern', { outcomes: { kills: { 'pirate-boss': 1 } } }, 'outcomes.kills has a key that is not a game id'],
    ['a platform that is not a game id', { platform: 'Windows 11' }, 'platform must be a game id'],
    ['no version', { version: undefined }, 'version is missing or not valid'],
    ['schema 2', { schema: 2 }, 'schema must be 1'],
    ['a negative duration', { duration_s: -1 }, 'duration_s must be a number of seconds'],
    ['an install id that is not a UUID', { install_id: 'abcdefabcdefabcdef' }, 'install_id must be a UUID'],
  ])('refuses %s', (_name, overrides, message) => {
    expect(refusal(overrides)).toBe(message)
  })

  it(`refuses a map with more than ${MAX_MAP_KEYS} keys`, () => {
    const blocks = Object.fromEntries(Array.from({ length: MAX_MAP_KEYS + 1 }, (_, n) => [`block_${n}`, 1]))
    expect(refusal({ blocks })).toBe(`blocks has more than ${MAX_MAP_KEYS} keys`)
  })

  it('takes any game id as a map key, so a new feature needs no site change', () => {
    expect(parse({ use: { warp_drive_used: 3 } }).payload.use).toEqual({ warp_drive_used: 3 })
  })

  it('fills absent maps with empty ones', () => {
    const session = parse({ modes: undefined, frames: undefined, loads: undefined, use: undefined, blocks: undefined, outcomes: undefined })
    expect(session.payload).toEqual({
      modes: {},
      frames: {},
      loads: {},
      use: {},
      blocks: {},
      outcomes: { lost_by: {}, lost_to: {}, kills: {}, hits: {}, damage: {} },
    })
  })
})
