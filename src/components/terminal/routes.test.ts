import { expect, test } from 'bun:test'

import type { DirNode } from './fs/types'
import { findPostPath, resolveOpenHref } from './routes'

const fs: DirNode = {
  type: 'dir',
  name: '',
  children: [
    { type: 'file', name: 'about', content: 'bio' },
    { type: 'dir', name: 'contact', children: [] },
    ...['blog', 'notes', 'blog_en', 'notes_en'].map((name) => ({
      type: 'dir' as const,
      name,
      children: [
        {
          type: 'dir' as const,
          name: 'sample-post',
          children: [
            {
              type: 'file' as const,
              name: 'post',
              href: (name.endsWith('_en') ? '/en/' : '/') + name.split('_')[0] + '/sample/post'
            }
          ]
        }
      ]
    }))
  ]
}

test('open resolves page names even when a shell node shadows the route', () => {
  for (const path of ['/about', '/contact', '/blog', '/notes', '/projects']) {
    expect(resolveOpenHref(fs, path, 'zh')).toBe(path)
    expect(resolveOpenHref(fs, path, 'en')).toBe('/en' + path)
  }
  expect(resolveOpenHref(fs, '/en/blog', 'zh')).toBe('/en/blog')
  expect(resolveOpenHref(fs, '/blog_en', 'en')).toBe('/en/blog')
  expect(resolveOpenHref(fs, '/etc', 'zh')).toBeUndefined()
})

test('open and cat resolve search URLs and real manifest names in both languages', () => {
  for (const name of ['blog', 'notes', 'blog_en', 'notes_en']) {
    const url = (name.endsWith('_en') ? '/en/' : '/') + name.split('_')[0] + '/sample/post'
    const path = '/' + name + '/sample-post'
    expect(findPostPath(fs, url)).toBe(path + '/post')
    for (const input of [url, path, path + '/post'])
      expect(resolveOpenHref(fs, input, 'zh')).toBe(url)
  }
  expect(findPostPath(fs, '/blog/missing')).toBeUndefined()
})
