import type { APIRoute } from 'astro'
import { fetchGitHubContributions } from '@/lib/github-contributions'

// SSR endpoint — runs on demand so any optional GITHUB_TOKEN stays server-side
// and falls back to public contribution data when no token is configured.
export const prerender = false

export const GET: APIRoute = async ({ url }) => {
  const username = url.searchParams.get('username') ?? 'yftx293'
  const token = import.meta.env.GITHUB_TOKEN ?? process.env.GITHUB_TOKEN

  const result = await fetchGitHubContributions(username, { token })
  if (!result.ok) {
    return json({ error: result.error }, result.status)
  }

  return new Response(
    JSON.stringify({
      total: result.data.total,
      contributions: result.data.contributions
    }),
    {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=3600'
      }
    }
  )
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' }
  })
}
