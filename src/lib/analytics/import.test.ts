import { describe, expect, test } from 'vitest'
import { engagementRate, parseDate, parseMetricsCsv } from './import'

describe('metrics CSV import', () => {
  test('maps common export headers and parses every row', () => {
    // Arrange
    const csv = [
      'Date,Platform,Post URL,Impressions,Interactions,Link Clicks',
      '2026-11-02,Instagram,https://example.com/p/1,"1,240",88,12',
      '03/11/2026,LinkedIn,,640,21,',
    ].join('\n')
    // Act
    const result = parseMetricsCsv(csv)
    // Assert
    expect(result.errors).toEqual([])
    expect(result.rows).toEqual([
      {
        date: '2026-11-02',
        channel: 'instagram',
        url: 'https://example.com/p/1',
        impressions: 1240,
        engagements: 88,
        clicks: 12,
      },
      {
        date: '2026-11-03',
        channel: 'linkedin',
        url: null,
        impressions: 640,
        engagements: 21,
        clicks: 0,
      },
    ])
  })

  test('reports missing required columns instead of guessing', () => {
    expect(parseMetricsCsv('foo,bar\n1,2').missingColumns).toEqual([
      'date',
      'impressions',
      'channel',
    ])
  })

  test('uses the chosen channel when the file has no channel column', () => {
    const result = parseMetricsCsv('date,views\n2026-11-02,10', { fallbackChannel: 'tiktok' })
    expect(result.rows[0]?.channel).toBe('tiktok')
  })

  test('collects row errors with their line numbers and keeps the good rows', () => {
    const csv = [
      'date,channel,impressions',
      '2026-02-30,instagram,5',
      '2026-11-02,myspace,5',
      '2026-11-02,x,-3',
      '2026-11-02,twitter,7',
    ].join('\n')
    const result = parseMetricsCsv(csv)
    expect(result.errors.map((e) => e.line)).toEqual([2, 3, 4])
    expect(result.rows).toHaveLength(1)
    expect(result.rows[0]?.channel).toBe('x')
  })

  test('reads day/month or month/day dates as asked', () => {
    expect(parseDate('03/11/2026', true)).toBe('2026-11-03')
    expect(parseDate('03/11/2026', false)).toBe('2026-03-11')
    expect(parseDate('2026-11-02T10:00:00Z')).toBe('2026-11-02')
  })

  test('engagement rate is undefined without impressions', () => {
    expect(engagementRate(5, 0)).toBeNull()
    expect(engagementRate(5, 100)).toBe(0.05)
  })
})
