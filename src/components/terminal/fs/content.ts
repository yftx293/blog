/**
 * Static text content for the pseudo-FS. Inlined directly into the
 * manifest (small, ships once with the page). Long-form content like
 * blog posts is fetched lazily through `endpoint`.
 */

/**
 * Hostname-style label for the FS root. Surfaced in the prompt host
 * segment and as the prefix of `pwd` output (so the tree visibly
 * "lives" on this machine). Change here, propagates everywhere.
 */
export const ROOT_LABEL = 'yu.devserver'

export const SOCIAL_LINKS: { label: string; href: string }[] = [
  { label: 'github', href: 'https://github.com/yftx293' }
]

export const README_TEXT = `yu.devserver — a small pseudo-FS for this blog.

If you're poking around:
  ls               — see what's here
  whoami           — a short introduction
  about            — read the about file
  blog             — open the blog
  notes            — open the notes
  github           — open GitHub
`

export const PROFILE = 'AI 原生产品、智能体系统与软件工程'
export const ABOUT_TEXT = `Yu · AI Product Engineer
信息与计算科学专业本科在读，主要关注${PROFILE}。

数学是我的学科背景，工程是我探索想法的方式，而设计与审美则影响着我对产品的判断。
`

export const NOW_TEXT = `当前探索

- 智能体运行时、上下文工程、记忆机制与多智能体协作
- 个人上下文与主动智能
- AI 原生产品与人机交互
`

export const PERSONALITY_TEXT = `# personality.conf
# terminal flavor only

style:     terminal-native, concise
voice:     calm, technical, still learning
focus:     agents, engineering systems, source reading
`

export const MOTD_TEXT = `Welcome to Yu's terminal.

This is a pseudo-FS exposing my site's content as a directory tree.
Type \`help\` for commands. \`exit\` or Esc to leave.
`
