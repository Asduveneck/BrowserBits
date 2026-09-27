import { expect, it } from 'vitest'
import {
  exceptionRegions,
  intersectRegions,
  matchesException,
  normalizeException,
  regionRegex,
} from './blockingExceptions'

it('normalizes path exceptions without broadening sibling names', () => {
  expect(normalizeException('REDDIT.com/r/programming')).toBe('reddit.com/r/programming/')
  expect(normalizeException('reddit.com/r/programming/')).toBe('reddit.com/r/programming/')
  expect(normalizeException('reddit.com')).toBe('reddit.com')
  expect(normalizeException('reddit.com/')).toBe('reddit.com')
  for (const path of [
    '/r/programming',
    '/r/programming/',
    '/r/programming/comments/123',
    '/r/programming?sort=new',
    '/r/programming/#posts',
  ]) {
    expect(matchesException(`https://www.reddit.com${path}`, 'reddit.com/r/programming/')).toBe(
      true,
    )
  }
  for (const path of [
    '/r/programminghumor',
    '/r/programminghumor/post',
    '/r/programming%2Fcomments',
    '/r/Programming',
  ]) {
    expect(matchesException(`https://reddit.com${path}`, 'reddit.com/r/programming/')).toBe(false)
  }
  expect(
    matchesException('https://reddit.com.evil/r/programming', 'reddit.com/r/programming/'),
  ).toBe(false)
})
it('matches emitted RE2-compatible regexes for roots, query strings, and children', () => {
  const regions = exceptionRegions('reddit.com/r/programming/')
  for (const [url, allowed] of [
    ['https://reddit.com/r/programming', true],
    ['https://reddit.com/r/programming?x=1', true],
    ['http://old.reddit.com.:8080/r/programming/comments/a%2Fb', true],
    ['https://reddit.com/r/programminghumor', false],
    ['https://reddit.com/r/programming%2Fcomments', false],
  ] as const) {
    expect(regions.some((region) => new RegExp(regionRegex(region)).test(url))).toBe(allowed)
  }
})
it('intersects only overlapping hosts and paths, including exact roots', () => {
  const [root, children] = exceptionRegions('reddit.com/r/programming/')
  expect(intersectRegions(root, { hostname: 'reddit.com', path: '/r/pro', exact: false })).toEqual(
    root,
  )
  expect(
    intersectRegions(children, {
      hostname: 'old.reddit.com',
      path: '/r/programming/comments',
      exact: false,
    }),
  ).toEqual({ hostname: 'old.reddit.com', path: '/r/programming/comments', exact: false })
  expect(intersectRegions(root, children)).toBeNull()
  expect(
    intersectRegions(children, {
      hostname: 'reddit.com',
      path: '/r/programminghumor',
      exact: false,
    }),
  ).toBeNull()
  expect(
    intersectRegions(children, {
      hostname: 'elsewhere.com',
      path: '/r/programming/',
      exact: false,
    }),
  ).toBeNull()
})
