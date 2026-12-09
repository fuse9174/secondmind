import { describe, expect, it } from 'vitest'
import { fdRange } from './utils'

describe('fdRange', () => {
  it('shares the year when both ends are in it', () => expect(fdRange('2027-01-25', '2027-01-29')).toBe('25 Jan – 29 Jan 2027'))
  it('keeps both years across a year change', () => expect(fdRange('2026-12-25', '2027-01-08')).toBe('25 Dec 2026 – 8 Jan 2027'))
  it('shows one day once', () => { expect(fdRange('2027-01-25', '2027-01-25')).toBe('25 Jan 2027'); expect(fdRange('2027-01-25', '')).toBe('25 Jan 2027') })
  it('is empty without a start', () => expect(fdRange('', '')).toBe(''))
})
