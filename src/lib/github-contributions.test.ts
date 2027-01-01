import { describe, expect, test } from 'bun:test'

import { fetchGitHubContributions, parsePublicContributionsHtml } from './github-contributions'

const sampleHtml = `
  <h2 id="js-contribution-activity-description">1,234 contributions in the last year</h2>
  <table>
    <tbody>
      <tr>
        <td id="day-2" data-date="2026-10-02" data-level="3"></td>
        <td id="day-1" data-date="2026-10-01" data-level="0"></td>
      </tr>
    </tbody>
  </table>
  <tool-tip for="day-1">No contributions on October 1st.</tool-tip>
  <tool-tip for="day-2">12 contributions on October 2nd.</tool-tip>
`

describe('parsePublicContributionsHtml', () => {
  test('extracts sorted daily cells, tooltip counts, levels, and total', () => {
    const parsed = parsePublicContributionsHtml(sampleHtml)
    expect(parsed).toEqual({
      total: { lastYear: 1234 },
      contributions: [
        { date: '2026-10-01', count: 0, level: 0 },
        { date: '2026-10-02', count: 12, level: 3 }
      ],
      source: 'public-html'
    })
  })

  test('returns null when no contribution cells exist', () => {
    expect(parsePublicContributionsHtml('<div>empty</div>')).toBeNull()
  })
})

describe('fetchGitHubContributions', () => {
  test('rejects invalid GitHub usernames', async () => {
    const result = await fetchGitHubContributions('../bad user')
    expect(result).toEqual({ ok: false, status: 400, error: 'invalid username' })
  })

  test('uses GraphQL first when token is present and succeeds', async () => {
    const calls: string[] = []
    const fetcher = (async (input: string | URL | Request) => {
      const url = String(input)
      calls.push(url)
      return Response.json({
        data: {
          user: {
            contributionsCollection: {
              contributionCalendar: {
                totalContributions: 42,
                weeks: [
                  {
                    contributionDays: [
                      {
                        date: '2026-10-01',
                        contributionCount: 4,
                        contributionLevel: 'SECOND_QUARTILE'
                      }
                    ]
                  }
                ]
              }
            }
          }
        }
      })
    }) as typeof fetch

    const result = await fetchGitHubContributions('yftx293', { token: 'ghp_test', fetcher })
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.data.source).toBe('graphql')
      expect(result.data.total.lastYear).toBe(42)
      expect(result.data.contributions).toEqual([{ date: '2026-10-01', count: 4, level: 2 }])
    }
    expect(calls).toEqual(['https://api.github.com/graphql'])
  })

  test('falls back to public GitHub HTML when token is missing', async () => {
    const calls: string[] = []
    const fetcher = (async (input: string | URL | Request) => {
      const url = String(input)
      calls.push(url)
      if (url.includes('github.com/users/yftx293/contributions')) {
        return new Response(sampleHtml, { status: 200 })
      }
      return new Response('', { status: 404 })
    }) as typeof fetch

    const result = await fetchGitHubContributions('yftx293', { fetcher })
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.data.source).toBe('public-html')
      expect(result.data.total.lastYear).toBe(1234)
    }
    expect(calls).toEqual(['https://github.com/users/yftx293/contributions'])
  })

  test('uses the mirror when an active cell is missing its count', async () => {
    const incomplete = sampleHtml.replace('12 contributions', 'unknown')
    expect(parsePublicContributionsHtml(incomplete)).toBeNull()
    const fetcher = (async (input: string | URL | Request) =>
      String(input).includes('jogruber.de')
        ? Response.json({ contributions: [{ date: '2026-10-02', count: 12, level: 3 }] })
        : new Response(incomplete)) as typeof fetch
    const result = await fetchGitHubContributions('yftx293', { fetcher })
    expect(result.ok && result.data.source).toBe('public-api')
    expect(result.ok && result.data.total.lastYear).toBe(12)
  })

  test('falls back to public JSON mirror when GraphQL and public HTML fail', async () => {
    const calls: string[] = []
    const fetcher = (async (input: string | URL | Request) => {
      const url = String(input)
      calls.push(url)
      if (url.includes('jogruber.de')) {
        return Response.json({
          total: { lastYear: 9 },
          contributions: [{ date: '2026-10-01', count: 9, level: 4 }]
        })
      }
      return new Response('unavailable', { status: 500 })
    }) as typeof fetch

    const result = await fetchGitHubContributions('yftx293', { token: 'expired', fetcher })
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.data.source).toBe('public-api')
      expect(result.data.total.lastYear).toBe(9)
    }
    expect(calls.length).toBe(3)
  })

  test('does not report a missing mirror count as zero', async () => {
    const fetcher = (async () =>
      Response.json({
        contributions: [{ date: '2026-10-02', level: 3 }]
      })) as typeof fetch
    const result = await fetchGitHubContributions('yftx293', { fetcher })
    expect(result.ok).toBe(false)
  })

  test('returns 502 when every upstream fails', async () => {
    const fetcher = (async () => new Response('down', { status: 503 })) as typeof fetch
    const result = await fetchGitHubContributions('yftx293', { fetcher })
    expect(result).toEqual({ ok: false, status: 502, error: 'github contributions unavailable' })
  })
})
