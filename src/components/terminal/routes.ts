import { localizedPath, type Lang } from '@/i18n/ui'

import { getNode } from './fs/path'
import type { FsNode } from './fs/types'

// A collection URL and its shell directory need not share the same slug.
export function findPostPath(fs: FsNode, url: string): string | undefined {
  const match = url.match(/^\/(en\/)?(blog|notes)\//)
  if (!match) return
  const root = '/' + match[2] + (match[1] ? '_en' : '')
  const collection = getNode(fs, root)
  if (collection?.type !== 'dir') return
  for (const entry of collection.children) {
    if (entry.type !== 'dir') continue
    const post = entry.children.find((child) => child.type === 'file' && child.href === url)
    if (post) return root + '/' + entry.name + '/' + post.name
  }
}

export function resolveOpenHref(fs: FsNode, path: string, lang: Lang): string | undefined {
  if (path === '/blog_en' || path === '/notes_en') return '/en' + path.slice(0, -3)
  const route = path.match(
    /^\/(en\/)?(blog|notes|projects|links|search|about|contact|curated)(\/.*)?$/
  )
  if (route && !route[3]) return route[1] ? path : localizedPath(path, lang)

  const node = getNode(fs, path)
  const post = node?.type === 'dir' ? getNode(fs, path + '/post') : node
  if (post?.type === 'file' && post.href) return post.href
  if (!node && route) return path
}
