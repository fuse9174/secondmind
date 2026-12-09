import { expect, it } from 'vitest'
import { thumb } from './scrollbars'

it('thumb: none without overflow, proportional with a floor, ends at the track ends', () => {
  expect(thumb(0, 500, 500, 480)).toBeNull()
  expect(thumb(0, 500, 1000, 400)).toEqual({ size: 200, offset: 0 })
  expect(thumb(500, 500, 1000, 400)).toEqual({ size: 200, offset: 200 })
  expect(thumb(0, 100, 100000, 400)!.size).toBe(24)
})
