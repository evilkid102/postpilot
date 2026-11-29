import { describe, expect, test } from 'vitest'
import { demoDrafts, demoRewrite } from './demo'
import { normaliseDrafts } from './types'

const request = {
  brief: 'Launching our winter menu on Friday. Free cookie with every coffee this week.',
  brandName: 'Blue Fern Café',
  voice: '',
  channels: ['instagram' as const],
  count: 4,
  maxCaptionLength: 2200,
}

describe('demo AI', () => {
  test('returns the requested number of drafts built from the brief', () => {
    const drafts = demoDrafts(request)
    expect(drafts).toHaveLength(4)
    expect(drafts[0]?.caption).toContain('Blue Fern Café')
    expect(drafts.some((d) => d.caption.includes('free cookie'))).toBe(true)
  })

  test('is deterministic so demos and tests are repeatable', () => {
    expect(demoDrafts(request)).toEqual(demoDrafts(request))
  })

  test('respects the caption limit of the tightest channel', () => {
    const drafts = demoDrafts({ ...request, brief: 'x'.repeat(600), maxCaptionLength: 280 })
    expect(drafts.every((d) => d.caption.length <= 280)).toBe(true)
  })

  test('rewrites captions for each style', () => {
    const caption = 'We are open late! Come by tonight. Great vibes.'
    expect(demoRewrite({ caption, style: 'shorter', voice: '', maxCaptionLength: 2200 })).toBe(
      'We are open late.',
    )
    expect(demoRewrite({ caption, style: 'cta', voice: '', maxCaptionLength: 2200 })).toMatch(
      /link in our bio/,
    )
  })
})

describe('normaliseDrafts', () => {
  test('clamps model output to safe bounds and drops empty captions', () => {
    // Arrange
    const raw = [
      { title: '', caption: '  ', dayOffset: 0, hour: 9 },
      { title: '', caption: 'ok', dayOffset: 40, hour: 2 },
      { title: 'T', caption: 'y'.repeat(400), dayOffset: -3, hour: 23.6 },
    ]
    // Act
    const out = normaliseDrafts(raw, { count: 5, maxCaptionLength: 280 })
    // Assert
    expect(out).toEqual([
      { title: 'Draft 1', caption: 'ok', dayOffset: 13, hour: 7 },
      { title: 'T', caption: 'y'.repeat(280), dayOffset: 0, hour: 20 },
    ])
  })
})
