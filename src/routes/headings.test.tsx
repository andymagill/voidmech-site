// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
} from '@tanstack/react-router'
import Header from '#/components/Header'
import { installTurnstile } from '#/test/turnstile'
import type { Poll } from '#/content/polls'
import { hangarShips, mechanics, siteLinks } from '#/content/site-content'
import type { Release } from '#/lib/releases'
import { Route as IndexRoute } from './index'
import { Route as RoadmapRoute } from './roadmap'
import { Route as ReleaseRoute } from './releases.$version'
import { Route as GalleryRoute } from './gallery'
import { Route as PrivacyRoute } from './privacy'
import { Route as TermsRoute } from './terms'
import { privacyPolicy, terms } from '#/content/legal'

/**
 * Document outline per page: exactly one `h1`, and no level skipped on the way
 * down (h2 -> h4 is a skip; going back up is fine). The real route tree isn't
 * rendered because its root is the full HTML shell; instead each page component
 * is mounted under the real `Header` in a small test router.
 */

const mockPolls = vi.hoisted(() => ({
  list: [] as Poll[],
}))

vi.mock('#/content/polls', async (importOriginal) => {
  const original = await importOriginal<typeof import('#/content/polls')>()
  return {
    ...original,
    get polls() {
      return mockPolls.list
    },
  }
})

/** One release whose changelog has its own headings, so the h3 -> h4 nesting is checked. */
const mockReleases = vi.hoisted(() => ({
  list: [] as Release[],
}))

const testRelease: Release = {
  version: '9.9.9-test',
  date: '2026-01-01',
  body: '### Added\n- A thing\n\n### Fixed\n- Another',
}

const olderRelease: Release = {
  version: '9.9.8-test',
  date: '2025-12-01',
  body: '### Changed\n- Older thing',
}

vi.mock('#/lib/releases', async (importOriginal) => {
  const original = await importOriginal<typeof import('#/lib/releases')>()
  return {
    ...original,
    get releases() {
      return mockReleases.list
    },
    latestRelease: () => mockReleases.list[0],
  }
})

const option = (id: string) => ({
  id,
  kicker: `Option ${id}`,
  title: `Title ${id}`,
  body: `Body ${id}`,
  tint: 'cyan' as const,
})

const openPoll: Poll = {
  id: 'open-poll',
  question: 'Open question',
  description: 'Open description',
  opensAt: '2020-01-01T00:00:00Z',
  closesAt: null,
  options: [option('a'), option('b')],
}

const closedPoll: Poll = {
  id: 'closed-poll',
  question: 'Closed question',
  description: 'Closed description',
  opensAt: '2019-01-01T00:00:00Z',
  closesAt: '2019-06-01T00:00:00Z',
  options: [option('c'), option('d')],
}

const noVote = { hasVoted: false, optionId: null, votedAt: null, nextVoteAt: null }

/** GET /api/votes/:id -> an open ballot for `openPoll`, final results for `closedPoll`. */
function stubVoteApi() {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      const closed = String(url).includes(closedPoll.id)
      const poll = closed ? closedPoll : openPoll
      const body = closed
        ? {
            poll: { id: poll.id, status: 'closed', opensAt: poll.opensAt, closesAt: poll.closesAt },
            voter: { ...noVote, canVote: false },
            results: { total: 3, counts: { c: 2, d: 1 } },
          }
        : {
            poll: { id: poll.id, status: 'open', opensAt: poll.opensAt, closesAt: null },
            voter: { ...noVote, canVote: true },
            results: null,
          }
      return new Response(JSON.stringify(body), { status: 200 })
    }),
  )
}

type PageRoute = { options: { component?: unknown; loader?: unknown } }

/** Mounts `page` at `pattern` (its own path, e.g. `/releases/$version`) and opens `path`. */
async function renderPage(path: string, page: PageRoute, pattern = path) {
  const Page = page.options.component as () => React.JSX.Element
  const loader = page.options.loader as ((ctx: { params: Record<string, string> }) => unknown) | undefined
  const rootRoute = createRootRoute({
    component: () => (
      <>
        <Header />
        <Outlet />
      </>
    ),
  })
  const pageRoute = createRoute({ getParentRoute: () => rootRoute, path: pattern, component: Page, loader })
  const router = createRouter({
    routeTree: rootRoute.addChildren([pageRoute]),
    history: createMemoryHistory({ initialEntries: [path] }),
  })

  render(<RouterProvider router={router} />)
  await screen.findByRole('main')
}

/** Heading levels in document order, with their text for failure messages. */
function outline() {
  return Array.from(document.body.querySelectorAll('h1, h2, h3, h4, h5, h6')).map((heading) => ({
    level: Number(heading.tagName[1]),
    text: heading.textContent?.trim() ?? '',
  }))
}

function expectValidOutline() {
  const headings = outline()
  expect(headings.filter(({ level }) => level === 1)).toHaveLength(1)
  expect(headings[0].level).toBe(1)

  headings.forEach(({ level, text }, index) => {
    if (index === 0) return
    const previous = headings[index - 1]
    expect(
      level <= previous.level + 1,
      `"${text}" (h${level}) follows "${previous.text}" (h${previous.level}), skipping a level`,
    ).toBe(true)
  })
}

describe('heading outline', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_TURNSTILE_SITE_KEY', 'test-site-key')
    window.localStorage.clear()
    installTurnstile()
    mockPolls.list = [openPoll]
    mockReleases.list = [testRelease]
    stubVoteApi()
  })

  afterEach(() => {
    cleanup()
    delete window.turnstile
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it('/ has one h1 and a clean outline, with the system cards one level under "Core systems"', async () => {
    await renderPage('/', IndexRoute)
    expectValidOutline()

    const levels = Object.fromEntries(outline().map(({ level, text }) => [text, level]))
    expect(levels['Core systems']).toBe(2)
    for (const { title } of mechanics) expect(levels[title]).toBe(3)
  })

  it('/ no longer carries the latest build or release notes', async () => {
    await renderPage('/', IndexRoute)
    expectValidOutline()
    expect(screen.queryByRole('heading', { name: 'Latest build' })).toBeNull()
    expect(screen.queryByRole('heading', { name: '9.9.9-test' })).toBeNull()
  })

  it('/ puts the FAQ above the support section', async () => {
    await renderPage('/', IndexRoute)
    const titles = outline().map(({ text }) => text)
    expect(titles.indexOf('Pilot briefing')).toBeLessThan(titles.indexOf('Keep the signal open'))
  })

  describe('/roadmap', () => {
    it('nests the featured poll: page h1, poll h2, options h3', async () => {
      await renderPage('/roadmap', RoadmapRoute)
      await screen.findByRole('radio', { name: /Title a/ })

      expectValidOutline()
      const levels = Object.fromEntries(outline().map(({ level, text }) => [text, level]))
      expect(levels['Open question']).toBe(2)
      expect(levels['Title a']).toBe(3)
      expect(levels['Title b']).toBe(3)
    })

    it('puts the poll first and nests the release log in "Latest build": h2 section, h3 version, h4 changelog', async () => {
      await renderPage('/roadmap', RoadmapRoute)
      await screen.findByRole('radio', { name: /Title a/ })

      expectValidOutline()
      const headings = outline()
      expect(headings[0]).toEqual({ level: 1, text: 'VoidMech roadmap' })
      expect(headings[1].text).toBe('Open question')
      expect(document.querySelector('main > section')?.getAttribute('aria-labelledby')).toBe(
        'community-poll-title',
      )
      const levels = Object.fromEntries(headings.map(({ level, text }) => [text, level]))
      expect(levels['Latest build']).toBe(2)
      expect(levels['9.9.9-test']).toBe(3)
      expect(levels['Added']).toBe(4)
      expect(levels['Fixed']).toBe(4)
    })

    it('shows only the newest release in full and links the earlier ones to their own pages', async () => {
      mockReleases.list = [testRelease, olderRelease]
      await renderPage('/roadmap', RoadmapRoute)
      await screen.findByRole('radio', { name: /Title a/ })

      expectValidOutline()
      const levels = Object.fromEntries(outline().map(({ level, text }) => [text, level]))
      expect(levels['9.9.9-test']).toBe(3)
      expect(levels['Earlier releases']).toBe(3)
      // The older release is a link, not an entry: no heading, no changelog.
      expect(levels['9.9.8-test']).toBeUndefined()
      expect(levels['Changed']).toBeUndefined()

      expect(screen.getByRole('link', { name: '9.9.9-test' }).getAttribute('href')).toBe('/releases/9.9.9-test')
      const earlier = screen.getByRole('navigation', { name: 'Earlier releases' })
      expect(within(earlier).getByRole('link', { name: '9.9.8-test' }).getAttribute('href')).toBe(
        '/releases/9.9.8-test',
      )
    })

    it('has no "Earlier releases" list with a single release', async () => {
      await renderPage('/roadmap', RoadmapRoute)
      await screen.findByRole('radio', { name: /Title a/ })
      expect(screen.queryByRole('heading', { name: 'Earlier releases' })).toBeNull()
    })

    it('still has a clean outline with no open poll and no published release', async () => {
      mockPolls.list = []
      mockReleases.list = []
      await renderPage('/roadmap', RoadmapRoute)

      expectValidOutline()
      expect(screen.getByRole('heading', { name: 'Latest build' })).toBeTruthy()
      expect(screen.queryByRole('heading', { name: '9.9.9-test' })).toBeNull()
    })

    it('nests past polls under "Past polls": h2 section, h3 question, h4 options and results', async () => {
      mockPolls.list = [openPoll, closedPoll]
      await renderPage('/roadmap', RoadmapRoute)
      await waitFor(() =>
        expect(screen.getAllByRole('heading', { name: 'Results' }).length).toBeGreaterThan(0),
      )

      expectValidOutline()
      const levels = Object.fromEntries(outline().map(({ level, text }) => [text, level]))
      expect(levels['Past polls']).toBe(2)
      expect(levels['Closed question']).toBe(3)
      expect(levels['Title c']).toBe(4)
      expect(levels['Title d']).toBe(4)
      expect(levels['Results']).toBe(4)
    })
  })

  describe('/gallery', () => {
    const picturedRelease: Release = {
      version: '9.9.7-test',
      date: '2025-11-01',
      body: [
        '### Added',
        '- Harpoon',
        '  ![A harpoon on the mining column](https://voidmech.com/media/harpoon-1a2b3c4d.jpg)',
        '- Blast',
        '  [![A blast that knocks rocks loose](/media/blast-1.jpg)](/media/blast-2.mp4)',
        '- Elsewhere',
        '  ![Not the site](https://example.com/a.jpg)',
      ].join('\n'),
    }

    it('leads with the videos, then screenshots, template ships, then release pictures: h1, h2 sections, h3 ships and versions', async () => {
      mockReleases.list = [testRelease, picturedRelease, olderRelease]
      await renderPage('/gallery', GalleryRoute)

      expectValidOutline()
      const headings = outline()
      expect(headings.map(({ level, text }) => `h${level} ${text}`)).toEqual([
        'h1 Gallery',
        'h2 Videos',
        'h2 Screenshots',
        'h2 Template ships',
        ...hangarShips.map(({ name }) => `h3 ${name}`),
        'h2 From the releases',
        'h3 9.9.7-test',
      ])
      expect(screen.getByRole('link', { name: '9.9.7-test' }).getAttribute('href')).toBe('/releases/9.9.7-test')
      expect(screen.getByRole('link', { name: 'Gallery' }).getAttribute('href')).toBe('/gallery')

      const releases = document.querySelector('section[aria-labelledby="gallery-releases"]') as HTMLElement
      expect(within(releases).getByRole('button', { name: 'Expand screenshot: A harpoon on the mining column' })).toBeTruthy()
      expect(within(releases).getByRole('button', { name: 'Play clip: A blast that knocks rocks loose' })).toBeTruthy()
      expect(within(releases).getByText('A harpoon on the mining column')).toBeTruthy()
      expect(releases.innerHTML).not.toContain('example.com')
    })

    it('has no release section while no release carries a picture', async () => {
      await renderPage('/gallery', GalleryRoute)
      expectValidOutline()
      expect(screen.getByRole('heading', { name: 'Videos' })).toBeTruthy()
      expect(screen.queryByRole('heading', { name: 'From the releases' })).toBeNull()
    })
  })

  describe('/privacy and /terms', () => {
    it.each([
      ['/privacy', PrivacyRoute, privacyPolicy],
      ['/terms', TermsRoute, terms],
    ] as const)('%s: h1 title with its version and date, h2 sections, h3 subsections, a contents link per section', async (path, route, doc) => {
      await renderPage(path, route)

      expectValidOutline()
      expect(outline().map(({ level, text }) => `h${level} ${text}`)).toEqual([
        `h1 ${doc.title}`,
        ...doc.sections.flatMap((section) => [
          `h2 ${section.title}`,
          ...(section.subsections ?? []).map(({ title }) => `h3 ${title}`),
        ]),
      ])
      expect(screen.getByText(`Version ${doc.version}`)).toBeTruthy()
      expect(document.querySelector('time')?.getAttribute('dateTime')).toBe(doc.date)

      const contents = screen.getByRole('navigation', { name: 'Contents' })
      for (const section of doc.sections) {
        expect(within(contents).getByRole('link', { name: section.title }).getAttribute('href')).toBe(`#${section.id}`)
        expect(document.getElementById(section.id)).toBeTruthy()
      }
    })

    it('links each page to the other', async () => {
      await renderPage('/privacy', PrivacyRoute)
      expect(screen.getByRole('link', { name: 'terms' }).getAttribute('href')).toBe('/terms')
      cleanup()
      await renderPage('/terms', TermsRoute)
      expect(screen.getByRole('link', { name: 'privacy policy' }).getAttribute('href')).toBe('/privacy')
    })
  })

  describe('/releases/$version', () => {
    beforeEach(() => {
      mockReleases.list = [testRelease, olderRelease]
    })

    it('titles the page with the version (h1) and nests the changelog under it (h2)', async () => {
      await renderPage('/releases/9.9.8-test', ReleaseRoute, '/releases/$version')

      expectValidOutline()
      const levels = Object.fromEntries(outline().map(({ level, text }) => [text, level]))
      expect(levels['VoidMech 9.9.8-test']).toBe(1)
      expect(levels['Changed']).toBe(2)
      expect(levels['Added']).toBeUndefined()
    })

    it('links the neighbouring releases and back to the release log', async () => {
      await renderPage('/releases/9.9.8-test', ReleaseRoute, '/releases/$version')

      const nav = screen.getByRole('navigation', { name: 'Other releases' })
      expect(within(nav).getByRole('link', { name: /9\.9\.9-test/ }).getAttribute('href')).toBe(
        '/releases/9.9.9-test',
      )
      expect(screen.getByRole('link', { name: /Release log/ }).getAttribute('href')).toBe('/roadmap#release-log')
    })

    it('marks the newest release as the current build and shows the alpha notice', async () => {
      await renderPage('/releases/9.9.9-test', ReleaseRoute, '/releases/$version')

      expectValidOutline()
      expect(screen.getByText(/Current build/)).toBeTruthy()
      expect(screen.getByText(/Download at your own discretion/)).toBeTruthy()
      expect(screen.getByText('VoidMech 9.9.9-test is the current alpha build for Windows.')).toBeTruthy()
    })

    it('offers the latest version on itch.io from every release page', async () => {
      await renderPage('/releases/9.9.8-test', ReleaseRoute, '/releases/$version')

      expectValidOutline()
      const callout = screen.getByRole('complementary', { name: 'Download the latest version' })
      expect(within(callout).getByText(/9\.9\.8-test is an older build/)).toBeTruthy()
      const link = within(callout).getByRole('link', { name: 'Download 9.9.9-test on itch.io' })
      expect(link.getAttribute('href')).toBe(siteLinks.itch)
    })
  })
})
