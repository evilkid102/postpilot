import type { BriefRequest, ContentAi, DraftPost, RewriteRequest } from './types'

/**
 * Deterministic stand-in used when ANTHROPIC_API_KEY is not set. The UI labels its output
 * "Demo AI". It builds drafts from the brief's own sentences rather than pretending to be clever.
 */
export function createDemoAi(): ContentAi {
  return {
    mode: 'demo',
    draftFromBrief: async (request) => demoDrafts(request),
    rewriteCaption: async (request) => demoRewrite(request),
  }
}

const ANGLES = [
  ['Announcement', (topic: string, brand: string) => `Big news from ${brand}: ${topic}`],
  ['Behind the scenes', (topic: string) => `A look behind the scenes: ${topic}`],
  ['Tip', (topic: string) => `Quick tip: ${topic}`],
  ['Question', (topic: string) => `We want to hear from you. ${topic} What do you think?`],
  ['Reminder', (topic: string) => `Reminder: ${topic}`],
] as const

function sentences(brief: string): string[] {
  const parts = brief
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim().replace(/[.!?]+$/, ''))
    .filter((s) => s.length > 3)
  return parts.length > 0 ? parts : [brief.trim()]
}

export function demoDrafts(request: BriefRequest): DraftPost[] {
  const topics = sentences(request.brief)
  const spacing = Math.max(1, Math.floor(7 / Math.max(request.count, 1)))
  return Array.from({ length: request.count }, (_, i) => {
    const topic = topics[i % topics.length]!
    const [label, write] = ANGLES[i % ANGLES.length]!
    const caption = `${write(lowerFirst(topic), request.brandName)}.`
    return {
      title: `${label}: ${truncate(topic, 60)}`,
      caption: truncate(caption, request.maxCaptionLength),
      dayOffset: Math.min(i * spacing, 13),
      hour: [9, 12, 17][i % 3]!,
    }
  })
}

export function demoRewrite(request: RewriteRequest): string {
  const text = request.caption.trim()
  switch (request.style) {
    case 'shorter': {
      const first = sentences(text)[0] ?? text
      return truncate(`${first}.`, request.maxCaptionLength)
    }
    case 'friendlier':
      return truncate(`Hey friends! ${text}`, request.maxCaptionLength)
    case 'professional':
      return truncate(
        text.replace(/!+/g, '.').replace(/\s*[\u{1F300}-\u{1FAFF}]/gu, ''),
        request.maxCaptionLength,
      )
    case 'cta':
      return truncate(`${text}\n\nLearn more via the link in our bio.`, request.maxCaptionLength)
  }
}

function lowerFirst(s: string): string {
  return s.length > 1 && s[1] === s[1]!.toLowerCase() ? s[0]!.toLowerCase() + s.slice(1) : s
}

function truncate(s: string, max: number): string {
  return s.length <= max ? s : `${s.slice(0, Math.max(0, max - 1)).trimEnd()}…`
}
