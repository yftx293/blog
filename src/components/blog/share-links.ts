export function articleShareLinks(url: string, title: string, image: string) {
  return {
    weibo:
      'https://service.weibo.com/share/share.php?' +
      new URLSearchParams({ url, title, pic: image }),
    x: 'https://x.com/intent/tweet?' + new URLSearchParams({ text: title, url }),
    bluesky: 'https://bsky.app/intent/compose?' + new URLSearchParams({ text: title + '\n' + url })
  }
}
