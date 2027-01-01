export type ContributionLevel = 0 | 1 | 2 | 3 | 4

export type Contribution = {
  date: string
  count: number
  level: ContributionLevel
}

export type ContributionsPayload = {
  total: { lastYear: number } & Record<string, number>
  contributions: Contribution[]
  source?: 'graphql' | 'public-html' | 'public-api'
}

export type ContributionsResult =
  | { ok: true; data: ContributionsPayload }
  | { ok: false; status: number; error: string; detail?: unknown }

const LEVEL_MAP: Record<string, ContributionLevel> = {
  NONE: 0,
  FIRST_QUARTILE: 1,
  SECOND_QUARTILE: 2,
  THIRD_QUARTILE: 3,
  FOURTH_QUARTILE: 4
}

const GRAPHQL_QUERY = `
  query($login: String!) {
    user(login: $login) {
      contributionsCollection {
        contributionCalendar {
          totalContributions
          weeks {
            contributionDays {
              date
              contributionCount
              contributionLevel
            }
          }
        }
      }
    }
  }
`

function clampLevel(value: unknown): ContributionLevel {
  const n = Number(value)
  if (n === 1 || n === 2 || n === 3 || n === 4) return n
  return 0
}

function readAttr(attrs: string, name: string): string | null {
  const match = attrs.match(new RegExp(`\\b${name}=["']([^"']+)["']`, 'i'))
  return match?.[1] ?? null
}

/**
 * Parse GitHub's public `/users/<login>/contributions` HTML fragment into the
 * same `{ total, contributions }` shape returned by the GraphQL endpoint.
 */
export function parsePublicContributionsHtml(html: string): ContributionsPayload | null {
  // Map tooltip id -> numeric contribution count (e.g. "No contributions on ..." -> 0,
  // "12 contributions on ..." -> 12).
  const countsById = new Map<string, number>()
  const tooltipRegex = /<tool-tip\b([^>]*)>([\s\S]*?)<\/tool-tip>/gi
  let tipMatch: RegExpExecArray | null
  while ((tipMatch = tooltipRegex.exec(html)) !== null) {
    const forId = readAttr(tipMatch[1], 'for')
    if (!forId) continue
    const text = tipMatch[2]
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
    const countMatch = text.match(/^([\d,]+)\s+contribution/i)
    if (countMatch) {
      countsById.set(forId, Number(countMatch[1].replace(/,/g, '')))
    } else if (/^no\s+contribution/i.test(text)) {
      countsById.set(forId, 0)
    }
  }

  const contributions: Contribution[] = []
  const cellRegex = /<td\b([^>]*\bdata-date=["']\d{4}-\d{2}-\d{2}["'][^>]*)>/gi
  let cellMatch: RegExpExecArray | null
  while ((cellMatch = cellRegex.exec(html)) !== null) {
    const attrs = cellMatch[1]
    const date = readAttr(attrs, 'data-date')
    if (!date) continue
    const level = clampLevel(readAttr(attrs, 'data-level'))
    const id = readAttr(attrs, 'id')
    // A colour quartile is not a contribution count. Let the JSON mirror
    // supply the calendar if GitHub changes its tooltip markup.
    const count = id ? countsById.get(id) : undefined
    if (count === undefined || !Number.isSafeInteger(count)) return null
    contributions.push({ date, count, level })
  }

  if (contributions.length === 0) return null

  contributions.sort((a, b) => a.date.localeCompare(b.date))

  const headingMatch = html.match(/([\d,]+)\s+contributions?\s+in\s+the\s+last\s+year/i)
  const parsedTotal = headingMatch
    ? Number(headingMatch[1].replace(/,/g, ''))
    : contributions.reduce((sum, day) => sum + day.count, 0)

  return {
    total: { lastYear: Number.isFinite(parsedTotal) ? parsedTotal : 0 },
    contributions,
    source: 'public-html'
  }
}

async function fetchViaGraphQL(
  username: string,
  token: string,
  fetcher: typeof fetch
): Promise<ContributionsPayload | null> {
  const res = await fetcher('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'Yu-Blog'
    },
    body: JSON.stringify({ query: GRAPHQL_QUERY, variables: { login: username } }),
    signal: AbortSignal.timeout(6000)
  })
  if (!res.ok) return null

  const payload = (await res.json()) as {
    data?: {
      user?: {
        contributionsCollection?: {
          contributionCalendar?: {
            totalContributions: number
            weeks: {
              contributionDays: {
                date: string
                contributionCount: number
                contributionLevel: string
              }[]
            }[]
          }
        }
      }
    }
    errors?: { message: string }[]
  }

  if (payload.errors?.length) return null
  const calendar = payload.data?.user?.contributionsCollection?.contributionCalendar
  if (!calendar) return null

  const contributions: Contribution[] = []
  for (const week of calendar.weeks) {
    for (const day of week.contributionDays) {
      contributions.push({
        date: day.date,
        count: day.contributionCount,
        level: LEVEL_MAP[day.contributionLevel] ?? 0
      })
    }
  }

  return {
    total: { lastYear: calendar.totalContributions },
    contributions,
    source: 'graphql'
  }
}

async function fetchViaPublicHtml(
  username: string,
  fetcher: typeof fetch
): Promise<ContributionsPayload | null> {
  const res = await fetcher(
    `https://github.com/users/${encodeURIComponent(username)}/contributions`,
    {
      headers: {
        Accept: 'text/html',
        'User-Agent': 'Yu-Blog',
        'X-Requested-With': 'XMLHttpRequest'
      },
      signal: AbortSignal.timeout(6000)
    }
  )
  if (!res.ok) return null
  const html = await res.text()
  return parsePublicContributionsHtml(html)
}

async function fetchViaPublicMirror(
  username: string,
  fetcher: typeof fetch
): Promise<ContributionsPayload | null> {
  const res = await fetcher(
    `https://github-contributions-api.jogruber.de/v4/${encodeURIComponent(username)}?y=last`,
    {
      headers: { Accept: 'application/json', 'User-Agent': 'Yu-Blog' },
      signal: AbortSignal.timeout(6000)
    }
  )
  if (!res.ok) return null
  const payload = (await res.json()) as {
    total?: { lastYear?: number }
    contributions?: Array<{ date?: string; count?: number; level?: number }>
  }
  const contributions: Contribution[] = []
  for (const { date, count, level } of payload.contributions ?? []) {
    if (
      typeof date !== 'string' ||
      typeof count !== 'number' ||
      !Number.isSafeInteger(count) ||
      count < 0
    )
      return null
    contributions.push({ date, count, level: clampLevel(level) })
  }
  contributions.sort((a, b) => a.date.localeCompare(b.date))

  if (contributions.length === 0) return null

  const total =
    typeof payload.total?.lastYear === 'number' && Number.isFinite(payload.total.lastYear)
      ? payload.total.lastYear
      : contributions.reduce((sum, day) => sum + day.count, 0)

  return {
    total: { lastYear: total },
    contributions,
    source: 'public-api'
  }
}

export async function fetchGitHubContributions(
  username: string,
  options: { token?: string; fetcher?: typeof fetch } = {}
): Promise<ContributionsResult> {
  const login = username.trim()
  if (!/^[a-zA-Z0-9-]{1,39}$/.test(login)) {
    return { ok: false, status: 400, error: 'invalid username' }
  }

  const fetcher = options.fetcher ?? fetch

  if (options.token) {
    try {
      const data = await fetchViaGraphQL(login, options.token, fetcher)
      if (data) return { ok: true, data }
    } catch {
      // Fall through to public endpoints if token expired or GraphQL failed.
    }
  }

  try {
    const data = await fetchViaPublicHtml(login, fetcher)
    if (data) return { ok: true, data }
  } catch {
    // Fall through to secondary mirror.
  }

  try {
    const data = await fetchViaPublicMirror(login, fetcher)
    if (data) return { ok: true, data }
  } catch {
    // Exhausted all upstreams.
  }

  return { ok: false, status: 502, error: 'github contributions unavailable' }
}
