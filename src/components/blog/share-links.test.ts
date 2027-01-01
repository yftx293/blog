import { expect, test } from 'bun:test'

import { articleShareLinks } from './share-links'

const url = 'https://example.org/blog/post?a=1&b=2#heading'
const title = "Yu's 笔记 · C++ & AI #1"
const image = 'https://example.org/image?size=2&format=png'
const links = articleShareLinks(url, title, image)

test('X receives the unquoted title and complete URL as separate parameters', () => {
  expect(Object.fromEntries(new URL(links.x).searchParams)).toEqual({ text: title, url })
})

test('Weibo and Bluesky preserve special characters in article metadata', () => {
  expect(Object.fromEntries(new URL(links.weibo).searchParams)).toEqual({ title, url, pic: image })
  expect(new URL(links.bluesky).searchParams.get('text')).toBe(title + '\n' + url)
})
