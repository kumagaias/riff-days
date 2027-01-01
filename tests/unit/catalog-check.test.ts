// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { changes, disallowed, extract } from '../../scripts/catalog-check.mjs'

describe('catalog check', () => {
  it('keeps only branch links and dates, and says what changed', () => {
    const studios = { kind: 'studios', match: 'https://example\\.test/[a-z]+/' }
    expect(extract('<a href="https://example.test/b/">B</a><a href="https://example.test/a/">A</a> https://example.test/a/', studios, '2027-01-02'))
      .toEqual(['https://example.test/a/', 'https://example.test/b/'])
    expect(extract('<p>2027年 5月 1日, 2027.07.17 and old news of 2026.12.25</p>', { kind: 'festival' }, '2027-01-02')).toEqual(['2027.07.17', '2027年5月1日'])
    expect(changes(['a', 'b'], ['b', 'c'])).toEqual({ added: ['c'], removed: ['a'] })
  })

  it('respects a robots.txt that closes the path to every crawler', () => {
    const robots = 'User-agent: GoogleOther\nDisallow: /\n\nUser-agent: *\nDisallow: /private/'
    expect(disallowed(robots, '/private/list')).toBe(true)
    expect(disallowed(robots, '/band/east.php')).toBe(false)
  })
})
