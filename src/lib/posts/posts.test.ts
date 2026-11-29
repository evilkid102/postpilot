import { describe, expect, test } from 'vitest'
import {
  addMonths,
  dayKey,
  defaultTimeOn,
  monthGrid,
  moveToDay,
  parseMonthParam,
} from './calendar'
import { checkCaption, countHashtags, visibleLength } from './channels'
import { availableActions } from './status'

describe('caption checks', () => {
  test('counts an emoji as one character', () => {
    // Arrange
    const caption = 'Hi 👋🏽'
    // Act
    const length = visibleLength(caption)
    // Assert
    expect(length).toBe(4)
  })

  test('flags X when a caption is over 280 characters but not LinkedIn', () => {
    const caption = 'a'.repeat(300)
    const issues = checkCaption(caption, ['x', 'linkedin'])
    expect(issues).toEqual([{ channel: 'x', message: 'X allows 280 characters (20 over).' }])
  })

  test('flags Instagram when there are more than 30 hashtags', () => {
    const caption = Array.from({ length: 31 }, (_, i) => `#tag${i}`).join(' ')
    expect(countHashtags(caption)).toBe(31)
    expect(checkCaption(caption, ['instagram'])[0]?.message).toMatch(/30 hashtags/)
  })

  test('does not count a # inside a word or URL fragment as a hashtag', () => {
    expect(countHashtags('Issue#4 see https://x.com/a#b and #real')).toBe(1)
  })
})

describe('available actions', () => {
  const member = { role: 'member' as const, isAuthor: false, hasPublishing: false }
  const admin = { role: 'admin' as const, isAuthor: false, hasPublishing: true }

  test('members can submit drafts but not sign off internal reviews', () => {
    expect(availableActions('draft', member)).toContain('submit')
    expect(availableActions('internal_review', member)).not.toContain('approve_internal')
    expect(availableActions('internal_review', admin)).toContain('approve_internal')
  })

  test('approved posts can be published, and "publish now" needs a connected destination', () => {
    expect(availableActions('approved', member)).toContain('mark_published')
    expect(availableActions('approved', member)).not.toContain('publish_now')
    expect(availableActions('approved', admin)).toContain('publish_now')
  })

  test('published posts cannot be edited, and only managers can delete them', () => {
    expect(availableActions('published', { ...member, isAuthor: true })).toEqual([])
    expect(availableActions('published', admin)).toEqual(['delete'])
  })
})

describe('calendar', () => {
  test('builds Monday-first weeks that cover the whole month', () => {
    // Arrange: March 2027 starts on a Monday and has 31 days
    const grid = monthGrid(new Date(2027, 2, 15))
    // Assert
    expect(grid).toHaveLength(5)
    expect(dayKey(grid[0]![0]!)).toBe('2027-03-01')
    expect(dayKey(grid[4]![6]!)).toBe('2027-04-04')
    expect(grid.every((w) => w.length === 7)).toBe(true)
  })

  test('pads the first week with the previous month', () => {
    const grid = monthGrid(new Date(2026, 11, 1)) // Dec 2026 starts on a Tuesday
    expect(dayKey(grid[0]![0]!)).toBe('2026-11-30')
  })

  test('moving a post to another day keeps its local time', () => {
    const original = new Date(2026, 11, 3, 14, 30).toISOString()
    const moved = new Date(moveToDay(original, '2026-12-09'))
    expect([moved.getDate(), moved.getHours(), moved.getMinutes()]).toEqual([9, 14, 30])
  })

  test('posts without a time land at 10:00 local', () => {
    expect(new Date(defaultTimeOn('2026-12-09')).getHours()).toBe(10)
  })

  test('ignores malformed month params', () => {
    const now = new Date(2026, 10, 29)
    expect(dayKey(parseMonthParam('2026-13', now))).toBe('2026-11-01')
    expect(dayKey(parseMonthParam('2027-02', now))).toBe('2027-02-01')
    expect(dayKey(addMonths(new Date(2026, 11, 1), 1))).toBe('2027-01-01')
  })
})
