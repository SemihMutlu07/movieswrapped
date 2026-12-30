import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { paradeReadyPile, WrapCardView } from '@/components/year/wrap/WrapCards'
import { YearShareCard } from '@/components/year/wrap/YearShareCard'
import { STORY_FIXTURES } from '@/lib/story-year/fixtures'
import { yearStoryFromPayload } from '@/lib/story-year/fromYearPayload'
import { yearGuess } from '@/lib/story-year/yearMoments'

import { parseCompare, type WrapCompare } from './compare'
import { wrapCopy, wrapDate, wrapInt, wrapOneDecimal } from './copy'
import { parseFilmTwin } from '@/lib/story-year/filmTwin'
import { WRAP_LOCALES, resolveWrapLocale, wrapLocaleFromQuery } from './locale'
import { SCENES } from './orbs'
import { WRAP_CARD_IDS, clubOf, clubRoad, crownFilms, fiveStarFilms, fiveStarUniqueCount, hoursDotHot, hoursDots, personFilms, streakNights, uniqueSlugCount, weekOf, wrapPlan } from './plan'
import { SHARE_COLORS, SHARE_DESIGNS, favoritePerson, filmstripFrames, isCanvasShareDesign, shareDesigns, sharePeople } from './share'
import { wrapTitles } from './titles'
import { verdictPair } from './verdict'
import { filmImageSrc } from '@/lib/story-lab/buildYearStory'
import { uniqueFilms } from '@/lib/story-year/yearMoments'
import { personaFor } from '@/lib/wrap-moments/moments'
import { yearMomentStats } from './cards'

const fixture = (id: string) => STORY_FIXTURES.find((item) => item.id === id)!

const compare: WrapCompare = {
  people: 592,
  percentile: 87,
  only: ['heat', 'aftersun'],
  shared: { count: 2, slugs: ['heat', 'aftersun'] },
  loved: { slug: 'heat', you: 5, them: 3.1, raters: 16 },
  missed: { slug: 'blue-velvet', you: 1.5, them: 4, raters: 34 },
}

describe('wrap locale', () => {
  it('takes the first device language it speaks, else English', () => {
    expect(resolveWrapLocale(['tr-TR', 'en-US'])).toBe('tr')
    expect(resolveWrapLocale(['de-DE', 'fr-CA'])).toBe('fr')
    expect(resolveWrapLocale(['zh-CN'])).toBe('zh')
    expect(resolveWrapLocale(['pt-PT'])).toBe('pt')
    expect(resolveWrapLocale(['in-ID'])).toBe('id')
    expect(resolveWrapLocale(['es-419'])).toBe('es')
    expect(resolveWrapLocale(['ja-JP'])).toBe('en')
    expect(resolveWrapLocale([])).toBe('en')
  })

  it('lets ?lang= win, including the two-part tags', () => {
    expect(resolveWrapLocale(['tr-TR'], 'en')).toBe('en')
    expect(wrapLocaleFromQuery('zh-tw')).toBe('zh')
    expect(wrapLocaleFromQuery('pt-br')).toBe('pt')
    expect(wrapLocaleFromQuery('nope')).toBeNull()
  })

  it('formats numbers and days the way each language writes them', () => {
    expect(wrapOneDecimal('tr', 10.5)).toBe('10,5')
    expect(wrapOneDecimal('en', 10.5)).toBe('10.5')
    expect(wrapOneDecimal('fr', 1.25)).toBe('1,3')
    expect(wrapInt('en', 592)).toBe('592')
    expect(wrapDate('tr', '2026-12-22', 'upper')).toBe('22 ARALIK')
    expect(wrapDate('en', '2026-12-22')).toBe('December 22')
  })
})

describe('wrap copy', () => {
  it('has every line in every language', () => {
    const keys = Object.keys(wrapCopy('en'))
    for (const locale of WRAP_LOCALES) {
      const copy = wrapCopy(locale)
      for (const key of keys) {
        expect(copy[key as keyof typeof copy], `${locale}.${key}`).toBeTruthy()
      }
      for (const persona of Object.keys(wrapCopy('en').personas)) {
        expect(copy.personas[persona as keyof typeof copy.personas].name, `${locale} persona ${persona}`).toBeTruthy()
      }
    }
  })

  it('has every title in every language, and every mark is closed', () => {
    const say = (value: unknown): string[] => {
      if (typeof value === 'function') return [String((value as (...args: unknown[]) => string)('7', '7', '7'))]
      return value && typeof value === 'object' ? Object.values(value).flatMap(say) : [String(value)]
    }
    const keys = Object.keys(wrapTitles('en'))
    for (const locale of WRAP_LOCALES) {
      expect(Object.keys(wrapTitles(locale))).toEqual(keys)
      for (const text of say(wrapTitles(locale))) {
        expect(text.trim(), locale).toBeTruthy()
        for (const line of text.split('\n')) expect((line.match(/\*/g) ?? []).length % 2, `${locale}: ${line}`).toBe(0)
      }
    }
  })

  it('has no em dash in any language', () => {
    const say = (value: unknown): string[] => {
      if (typeof value === 'function') return say((value as (...args: unknown[]) => unknown)('7', '7', '7'))
      return value && typeof value === 'object' ? Object.values(value).flatMap(say) : [String(value)]
    }
    for (const locale of WRAP_LOCALES) {
      for (const text of [...say(wrapCopy(locale)), ...say(wrapTitles(locale))]) expect(text, locale).not.toContain('\u2014')
    }
  })

  it('drops "The" from the English movie types', () => {
    for (const persona of Object.values(wrapCopy('en').personas)) expect(persona.name).not.toMatch(/^The /)
  })
})

describe('compare', () => {
  it('reads a healthy block', () => {
    expect(parseCompare({ compare })).toEqual(compare)
  })

  it('is null when it is missing, null, or from too few people', () => {
    expect(parseCompare({})).toBeNull()
    expect(parseCompare({ compare: null })).toBeNull()
    expect(parseCompare({ compare: { ...compare, people: 99 } })).toBeNull()
    expect(parseCompare({ compare: { ...compare, percentile: 'high' } })).toBeNull()
    expect(parseCompare(null)).toBeNull()
  })

  it('drops a loved or missed film that does not meet the backend rules', () => {
    const fewRaters = parseCompare({ compare: { ...compare, loved: { ...compare.loved!, raters: 9 } } })
    expect(fewRaters?.loved).toBeNull()
    const close = parseCompare({ compare: { ...compare, missed: { ...compare.missed!, you: 3.6, them: 4 } } })
    expect(close?.missed).toBeNull()
    const noSlugs = parseCompare({ compare: { ...compare, shared: { count: 3, slugs: [] } } })
    expect(noSlugs?.shared).toBeNull()
  })
})

describe('wrap plan', () => {
  it('never carries the rewatch or the club card, and ends on the share page', () => {
    for (const item of STORY_FIXTURES) {
      const plan = wrapPlan(yearStoryFromPayload(item.payload)).map((card) => card.id)
      expect(plan).not.toContain('16-tekrar')
      expect(plan).not.toContain('11-kulup')
      expect(plan).not.toContain('29-kulup')
      expect(plan).not.toContain('10-you-can-see-everything')
      if (plan.length > 1) expect(plan.at(-1)).toBe('12-paylas')
      for (const id of plan) expect(WRAP_CARD_IDS).toContain(id)
    }
  })

  it('adds the verdict card after five stars only when a verdict pair exists', () => {
    for (const item of STORY_FIXTURES) {
      const story = yearStoryFromPayload(item.payload)
      const plan = wrapPlan(story).map((card) => card.id)
      const pair = verdictPair(story)
      expect(plan.includes('32-karar'), item.id).toBe(pair !== null)
      if (pair && plan.includes('04-tam-puan')) {
        expect(plan.indexOf('32-karar'), item.id).toBe(plan.indexOf('04-tam-puan') + 1)
      }
    }
    const compare = yearStoryFromPayload(fixture('compare').payload)
    const plan = wrapPlan(compare).map((card) => card.id)
    expect(plan).toContain('32-karar')
    expect(plan).not.toContain('29-kulup')
    const tiny = yearStoryFromPayload(fixture('tiny-three').payload)
    expect(verdictPair(tiny)).toBeNull()
    expect(wrapPlan(tiny).map((card) => card.id)).not.toContain('32-karar')
  })

  it('shows the verdict card for an eligible year and nothing for an ineligible one', () => {
    const { container, unmount } = render(
      <WrapCardView story={yearStoryFromPayload(fixture('compare').payload)} card="32-karar" copy={wrapCopy('en')} locale="en" motion={false} />,
    )
    const pair = verdictPair(yearStoryFromPayload(fixture('compare').payload))!
    expect(container.textContent).toContain(pair.winner.displayTitle)
    expect(container.textContent).toContain(pair.loser.displayTitle)
    expect(container.textContent).toContain('beats')
    unmount()
    const empty = render(
      <WrapCardView story={yearStoryFromPayload(fixture('tiny-one').payload)} card="32-karar" copy={wrapCopy('en')} locale="en" motion={false} />,
    )
    expect(empty.container.textContent).toBe('')
    empty.unmount()
  })

  it('hides the four crowd cards when compare is absent', () => {
    const plan = wrapPlan(yearStoryFromPayload(fixture('with-credits').payload)).map((card) => card.id)
    for (const card of ['22-yuzde', '24-tek', '27-sevdigin', '28-sevmedigin', '25-ortak']) {
      expect(plan, card).not.toContain(card)
    }
    expect(plan).toContain('08-oyuncu')
    expect(plan).toContain('26-yonetmen')
    expect(plan).toContain('23-saat')
  })

  it('shows the crowd cards when compare is present and the year has volume', () => {
    const plan = wrapPlan(yearStoryFromPayload(fixture('compare').payload)).map((card) => card.id)
    for (const card of ['27-sevdigin', '28-sevmedigin', '25-ortak']) {
      expect(plan, card).toContain(card)
    }
    expect(plan.indexOf('27-sevdigin')).toBeLessThan(plan.indexOf('28-sevmedigin'))
  })

  it('keeps the cards cut in #304 off, even when the data for them is there', () => {
    const story = yearStoryFromPayload(fixture('compare').payload)
    expect(story.compare?.only.length).toBeGreaterThan(0)
    const plan = wrapPlan({ ...story, hearts: 12 }).map((card) => card.id)
    for (const card of ['22-yuzde', '24-tek', '15-kalpler']) expect(plan, card).not.toContain(card)
    expect(plan.slice(plan.indexOf('01-intro'), plan.indexOf('01-intro') + 2)).toEqual(['01-intro', '02-toplam'])
  })

  it('is a short story under ten logs: no crowd cards even with compare', () => {
    const payload = structuredClone(fixture('tiny-three').payload)
    payload.compare = compare
    const plan = wrapPlan(yearStoryFromPayload(payload)).map((card) => card.id)
    for (const card of ['22-yuzde', '24-tek', '27-sevdigin', '28-sevmedigin', '25-ortak']) {
      expect(plan, card).not.toContain(card)
    }
  })

  it('asks the guess right before the card that answers it', () => {
    const payload = structuredClone(fixture('compare').payload)
    const plan = wrapPlan(yearStoryFromPayload(payload)).map((card) => card.id)
    const story = yearStoryFromPayload(payload)
    const guess = yearGuess(story)
    expect(guess).not.toBeNull()
    const reveal = guess?.kind === 'director' ? '26-yonetmen' : '05-ritim'
    expect(plan.indexOf('18-tahmin')).toBe(plan.indexOf(reveal) - 1)
  })
})

describe('colours', () => {
  it('leads a third of the cards with each colour', () => {
    const leads = Object.values(SCENES).map((scene) => scene.lead)
    for (const color of ['orange', 'green', 'blue']) {
      const share = leads.filter((lead) => lead === color).length / leads.length
      expect(share, color).toBeGreaterThan(0.28)
      expect(share, color).toBeLessThan(0.39)
    }
  })

  it('keeps the circles out of the title band and the closing line', () => {
    // How much of a band of the text column a circle covers.
    const cover = ([size, x, y]: number[], top: number, bottom: number) => {
      let hit = 0
      let all = 0
      for (let px = 40; px <= 350; px += 10) {
        for (let py = top; py <= bottom; py += 10) {
          all += 1
          if (Math.hypot(px - x - size / 2, py - y - size / 2) < size / 2) hit += 1
        }
      }
      return hit / all
    }
    const live = new Set(STORY_FIXTURES.flatMap((item) => wrapPlan(yearStoryFromPayload(item.payload)).map((card) => card.id)))
    live.delete('12-paylas')
    live.delete('21-karakter') // its top is a solid panel
    live.delete('00-durum') // its text sits in the middle
    expect(live.size).toBeGreaterThan(12)
    for (const id of live) {
      for (const orb of SCENES[id].orbs) {
        // The cover keeps all its text at the bottom.
        if (id !== '01-intro') expect(cover(orb, 80, 180), `${id} title`).toBeLessThan(0.08)
        // Person cards end on posters, whose ratings have plates of their own.
        if (id !== '08-oyuncu' && id !== '26-yonetmen') expect(cover(orb, 720, 780), `${id} closing line`).toBeLessThan(0.08)
      }
    }
  })
})

describe('movie club', () => {
  it('starts at fifty films and tops out at two hundred', () => {
    expect(clubOf(49)).toBeNull()
    expect(clubOf(50)).toEqual({ size: 50, color: 'green', next: 100 })
    expect(clubOf(166)).toEqual({ size: 100, color: 'blue', next: 200 })
    expect(clubOf(200)).toEqual({ size: 200, color: 'orange', next: null })
    expect(clubRoad(166)).toEqual([1, 50, 100, 150, 166])
    expect(clubRoad(50)).toEqual([1, 50])
  })
})

describe('the cards you can touch', () => {
  const heavy = yearStoryFromPayload(fixture('heavy').payload)

  it('puts every watch on its weekday', () => {
    const week = weekOf(heavy)
    if (!week) throw new Error('the heavy year has a clear weekday')
    expect(week.days.reduce((sum, day) => sum + day.films.length, 0)).toBe(heavy.films.length)
    expect(week.days[week.top].films.length).toBe(Math.max(...week.days.map((day) => day.films.length)))
  })

  it('needs three good films to ask for a crown', () => {
    for (const item of STORY_FIXTURES) {
      const story = yearStoryFromPayload(item.payload)
      const plan = wrapPlan(story).map((card) => card.id)
      if (plan.includes('31-tac')) {
        expect(crownFilms(story).length).toBeGreaterThanOrEqual(3)
        expect(plan.at(-2)).toBe('31-tac')
      }
    }
  })
})

describe('share card', () => {
  const story = yearStoryFromPayload(fixture('compare').payload)

  it('stays English whatever the wrap language', () => {
    render(<YearShareCard story={story} />)
    expect(screen.getByText('@yeliz')).toBeInTheDocument()
    expect(screen.getByText('2026')).toBeInTheDocument()
    expect(screen.getByText('films')).toBeInTheDocument()
    expect(screen.getByText('five stars')).toBeInTheDocument()
    expect(screen.getByText('movieswrapped.com')).toBeInTheDocument()
  })

  it('keeps a long crowned film title on the picks card', () => {
    const story = structuredClone(yearStoryFromPayload(fixture('compare').payload))
    const film = fiveStarFilms(story, 1)[0] ?? story.films[0]
    film.displayTitle = 'The Worst Person in the World'
    film.rating = 5
    story.fiveStars = [film, ...story.fiveStars.filter((item) => item.slug !== film.slug)]
    const { container } = render(<YearShareCard story={story} design="picks" crown={film.slug} />)
    expect(container.textContent).toContain('The Worst Person in the World')
    expect(container.textContent).toContain('Film of the year')
  })

  it('shows the crowned film on the crown design', () => {
    const film = crownFilms(story)[1]
    render(<YearShareCard story={story} design="crown" crown={film.slug} />)
    expect(screen.getByText('Film of the year')).toBeInTheDocument()
    expect(screen.getByText(film.displayTitle)).toBeInTheDocument()
  })

  it('carries the movie type badge on the crown design only', () => {
    const name = wrapCopy('en').personas[personaFor(yearMomentStats(story))].name
    const { container, unmount } = render(<YearShareCard story={story} design="crown" />)
    const badge = container.querySelector('.badge')
    expect(badge).toHaveTextContent(name)
    expect(badge?.querySelector('svg.wr-icon')).not.toBeNull()
    unmount()
    const picks = render(<YearShareCard story={story} design="picks" />)
    expect(picks.container.querySelector('.badge')).toBeNull()
    picks.unmount()
    const { container: tiny } = render(<YearShareCard story={yearStoryFromPayload(fixture('tiny-three').payload)} />)
    expect(tiny.querySelector('.badge')).toBeNull()
  })

  it('fills whole rows on the mosaic and shows dated diary frames on the filmstrip', () => {
    let sawMosaic = 0
    let sawStrip = 0
    for (const item of STORY_FIXTURES) {
      const year = yearStoryFromPayload(item.payload)
      const designs = shareDesigns(year)
      if (designs.includes('mosaic')) {
        const { container, unmount } = render(<YearShareCard story={year} design="mosaic" />)
        const wall = container.querySelector<HTMLElement>('.wall')!
        const cols = Number(/repeat\((\d+)/.exec(wall.style.gridTemplateColumns)?.[1])
        const rows = Number(/repeat\((\d+)/.exec(wall.style.gridTemplateRows)?.[1])
        expect(wall.children.length, item.id).toBe(cols * rows)
        sawMosaic += 1
        unmount()
      }
      if (designs.includes('filmstrip')) {
        const frames = filmstripFrames(year, 3)
        const { container, unmount } = render(<YearShareCard story={year} design="filmstrip" />)
        const strip = container.querySelectorAll('.strip-frame')
        expect(strip.length, item.id).toBe(frames.length)
        expect(strip.length, item.id).toBeGreaterThan(0)
        expect(container.textContent, item.id).toContain(frames[0].dateLabel)
        expect(container.textContent, item.id).toContain(String(year.stats.uniqueFilms || year.stats.logs))
        expect(container.textContent, item.id).not.toMatch(/movie club|100\+|club/i)
        expect(container.querySelector('.fan, .end u'), item.id).toBeNull()
        sawStrip += 1
        unmount()
      }
    }
    expect(sawMosaic).toBeGreaterThan(0)
    expect(sawStrip).toBeGreaterThan(0)
  })

  it('lists every credited person ranked by unique films, with no minimum cutoff', () => {
    const people = sharePeople(story)
    expect(people.actors[0].name).toBe('Greta Lee')
    expect(people.directors[0].name).toBe('Celine Sciamma')
    for (const list of [people.actors, people.directors]) {
      expect(list.length).toBeGreaterThan(1)
      for (let index = 1; index < list.length; index += 1) {
        expect(list[index].count).toBeLessThanOrEqual(list[index - 1].count)
      }
    }
    const crafted = structuredClone(yearStoryFromPayload(fixture('no-credits').payload))
    crafted.films[0].cast = ['Top Actor', 'Rare Actor']
    crafted.films[0].directors = ['Top Director']
    crafted.films[1].cast = ['Top Actor']
    crafted.films[1].directors = ['Top Director', 'Rare Director']
    crafted.films[2].cast = ['Top Actor', 'Second Actor']
    crafted.films[2].directors = ['Top Director']
    const made = sharePeople(crafted)
    expect(made.actors.map((person) => [person.name, person.count])).toEqual([
      ['Top Actor', 3],
      ['Rare Actor', 1],
      ['Second Actor', 1],
    ])
    expect(made.directors.map((person) => [person.name, person.count])).toEqual([
      ['Top Director', 3],
      ['Rare Director', 1],
    ])
    const rareActor = made.actors.find((person) => person.name === 'Rare Actor')!
    const rareDirector = made.directors.find((person) => person.name === 'Rare Director')!
    expect(favoritePerson(made.actors, rareActor.name)).toEqual(rareActor)
    expect(favoritePerson(made.directors, rareDirector.name)).toEqual(rareDirector)
  })

  it('shows independent actor and director picks, including less frequent names', () => {
    const crafted = structuredClone(yearStoryFromPayload(fixture('no-credits').payload))
    crafted.films[0].cast = ['Top Actor', 'Rare Actor']
    crafted.films[0].directors = ['Top Director']
    crafted.films[1].cast = ['Top Actor']
    crafted.films[1].directors = ['Top Director', 'Rare Director']
    crafted.films[2].cast = ['Top Actor', 'Second Actor']
    crafted.films[2].directors = ['Top Director']
    const people = sharePeople(crafted)
    const actor = people.actors.find((person) => person.count === 1)!
    const director = [...people.directors].reverse()[0]
    const { container, unmount } = render(
      <YearShareCard story={crafted} design="picks" actor={actor.name} director={director.name} />,
    )
    const picks = [...container.querySelectorAll('.pick')]
    expect(picks).toHaveLength(2)
    expect(picks[0].textContent).toContain('Director')
    expect(picks[0].textContent).toContain(director.name)
    expect(picks[1].textContent).toContain('Actor / Actress')
    expect(picks[1].textContent).toContain(actor.name)
    expect(picks[0].textContent).not.toContain(actor.name)
    unmount()
    const fallback = render(<YearShareCard story={crafted} design="picks" />)
    expect(fallback.container.textContent).toContain(people.directors[0].name)
    expect(fallback.container.textContent).toContain(people.actors[0].name)
  })

  it('shows honest placeholders when the diary has no credits, and no fake favorite', () => {
    const bare = yearStoryFromPayload(fixture('no-credits').payload)
    expect(sharePeople(bare)).toEqual({ actors: [], directors: [] })
    const { container } = render(<YearShareCard story={bare} design="picks" />)
    const empties = container.querySelectorAll('.pick[data-empty="true"]')
    expect(empties).toHaveLength(2)
    expect(container.textContent).toContain('No credits in this diary.')
    expect(container.querySelector('.pick .pick-name:not(.none)')).toBeNull()
  })

  it('keeps long favorite names readable and fits one/no choice cases', () => {
    const copy = structuredClone(yearStoryFromPayload(fixture('compare').payload))
    const longName = 'Maximiliana Alexandra von Habsburg-Lothringen'
    copy.films[0].cast = [longName]
    copy.films[0].directors = ['Ana']
    for (const film of copy.films.slice(1)) {
      film.cast = []
      film.directors = []
    }
    const people = sharePeople(copy)
    expect(people.actors.map((person) => person.name)).toEqual([longName])
    expect(people.directors.map((person) => person.name)).toEqual(['Ana'])
    const { container } = render(<YearShareCard story={copy} design="picks" actor={longName} director="Ana" />)
    expect(container.textContent).toContain(longName)
    expect(container.textContent).toContain('1 film')
    const nameEl = [...container.querySelectorAll<HTMLElement>('.pick-name')].find((el) => el.textContent === longName)!
    expect(nameEl.style.fontSize).toMatch(/^calc\(\d+(\.\d+)? \* var\(--s\)\)$/)
    const bare = structuredClone(copy)
    bare.films[0].cast = []
    bare.films[0].directors = []
    expect(sharePeople(bare)).toEqual({ actors: [], directors: [] })
    const one = structuredClone(copy)
    one.films[0].cast = ['Ana']
    const lone = sharePeople(one)
    expect(lone.actors).toHaveLength(1)
    expect(favoritePerson(lone.actors, null)?.name).toBe('Ana')
  })

  it('picks first, middle and last real diary logs for the filmstrip', () => {
    for (const item of STORY_FIXTURES) {
      const year = yearStoryFromPayload(item.payload)
      const frames = filmstripFrames(year, 3)
      const logs = [...year.films].sort((a, b) => a.date.localeCompare(b.date))
      if (logs.length === 0) {
        expect(frames).toEqual([])
        continue
      }
      expect(frames[0].film.date).toBe(logs[0].date)
      expect(frames[frames.length - 1].film.date).toBe(logs[logs.length - 1].date)
      expect(frames.length).toBe(Math.min(3, logs.length))
      expect(frames[0].role).toBe('first')
      if (frames.length > 1) expect(frames[frames.length - 1].role).toBe('last')
      if (frames.length === 3) expect(frames[1].role).toBe('middle')
      for (const frame of frames) expect(frame.dateLabel).toMatch(/^[A-Z][a-z]{2} \d+$|^\d{4}-\d{2}-\d{2}$/)
      expect(new Set(frames.map((frame) => frame.position)).size).toBe(frames.length)
    }
  })

  it('keeps text on every share colour at 4.5:1 or better', () => {
    const light = (hex: string) => {
      const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    const ratio = (a: string, b: string) => (Math.max(light(a), light(b)) + 0.05) / (Math.min(light(a), light(b)) + 0.05)
    for (const [id, theme] of Object.entries(SHARE_COLORS)) {
      expect(ratio(theme.ink, theme.ground), id).toBeGreaterThanOrEqual(4.5)
      expect(ratio(theme.hi, theme.ground), id).toBeGreaterThanOrEqual(4.5)
      expect(ratio(theme.tagInk, theme.tag), id).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('offers only the designs a year has films for, and each one renders', () => {
    for (const item of STORY_FIXTURES) {
      const year = yearStoryFromPayload(item.payload)
      const designs = shareDesigns(year)
      expect(designs[0], item.id).toBe('crown')
      for (const design of designs) {
        expect(SHARE_DESIGNS).toContain(design)
        if (isCanvasShareDesign(design)) continue
        const { container, unmount } = render(<YearShareCard story={year} design={design} color="paper" />)
        expect(container.textContent).not.toMatch(/NaN|undefined|null/)
        unmount()
      }
    }
  })
})

describe('film twin card', () => {
  const twinStory = yearStoryFromPayload(fixture('film-twin').payload)

  it('shows the twin, the three posters, the follow link and the opt-out', () => {
    render(
      <WrapCardView story={twinStory} card="17-ikiz" copy={wrapCopy('en')} locale="en" motion={false} />,
    )
    expect(screen.getByText('@deniz')).toBeInTheDocument()
    expect(screen.getByText('87%')).toBeInTheDocument()
    expect(screen.getByText('23 shared films')).toBeInTheDocument()
    const follow = screen.getByRole('link', { name: 'Follow on Letterboxd' })
    expect(follow).toHaveAttribute('href', 'https://letterboxd.com/deniz/')
    expect(follow).toHaveAttribute('target', '_blank')
    expect(follow).toHaveAttribute('rel', 'noopener noreferrer')
    const optOut = screen.getByRole('link', { name: 'Opt out of Film Twin' })
    expect(optOut.getAttribute('href') || '').toMatch(/^mailto:semihmutlu220@gmail\.com\?subject=/)
    const images = screen.getAllByRole('img')
    expect(images).toHaveLength(3)
    for (const image of images) {
      expect(image.getAttribute('src') || '').toMatch(/ltrbxd\.com/)
    }
  })

  it('is not planned when a signature film has no poster', () => {
    const payload = structuredClone(fixture('film-twin').payload)
    payload.stats!.film_twin!.gift_film!.poster = ''
    expect(parseFilmTwin(payload)).toBeNull()
    const plan = wrapPlan(yearStoryFromPayload(payload)).map((card) => card.id)
    expect(plan).not.toContain('17-ikiz')
  })
})

describe('wrap card numbers', () => {
  it('counts unique five-star films, not five-star logs', () => {
    const story = yearStoryFromPayload(fixture('heavy').payload)
    expect(fiveStarUniqueCount(story)).toBeLessThanOrEqual(story.stats.fiveStarCount)
    const { container } = render(<WrapCardView story={story} card="04-tam-puan" copy={wrapCopy('en')} locale="en" motion={false} />)
    expect(container.textContent).toMatch(new RegExp(`${fiveStarUniqueCount(story)} films?`))
  })

  it('says log N of N on the first and last strip', () => {
    expect(wrapTitles('en').endsAt('1 Jan', '166', '166')).toBe('1 Jan · log 166 of 166')
    expect(wrapTitles('tr').endsAt('1 Oca', '166', '166')).toMatch(/kayıt/)
  })

  it('says watches on the streak and weekday lines', () => {
    expect(wrapTitles('en').streakLine('9')).toMatch(/watches/)
    expect(wrapTitles('en').weekDay('Saturday', 34)).toMatch(/watches/)
  })

  it('says at least when a runtime is missing', () => {
    const story = yearStoryFromPayload(fixture('no-credits').payload)
    expect(story.films.some((film) => film.runtime == null)).toBe(true)
    const { container } = render(<WrapCardView story={story} card="23-saat" copy={wrapCopy('en')} locale="en" motion={false} />)
    expect(container.textContent).toMatch(/at least/i)
  })

  it('keeps undecoded parade posters off the pile', () => {
    const story = yearStoryFromPayload(fixture('compare').payload)
    const films = uniqueFilms(story).filter((film) => filmImageSrc(film))
    expect(films.length).toBeGreaterThan(16)
    const ready = new Set(films.slice(0, 4).map((film) => filmImageSrc(film)!))
    const pile = paradeReadyPile(films, films.length, ready)
    expect(pile.map((item) => item.film.slug)).toEqual(films.slice(0, 4).map((film) => film.slug))
    const { container } = render(<WrapCardView story={story} card="02-toplam" copy={wrapCopy('en')} locale="en" motion={false} elapsed={3200} />)
    expect(container.querySelectorAll('.wr-pile img')).toHaveLength(0)
  })

  it('hides a best rating when fewer than two of those films are rated', () => {
    const story = yearStoryFromPayload(fixture('with-credits').payload)
    if (!story.actor) throw new Error('with-credits needs an actor')
    const rated = story.actor.films.filter((film) => (film.rating ?? 0) > 0)
    render(<WrapCardView story={story} card="08-oyuncu" copy={wrapCopy('en')} locale="en" motion={false} />)
    if (rated.length < 2) expect(screen.queryByText(/best rating/i)).toBeNull()
    expect(uniqueSlugCount(story.actor.films)).toBeGreaterThan(0)
  })

  it('names the quietest bar, including a month that is still open', () => {
    const story = structuredClone(yearStoryFromPayload(fixture('heavy').payload))
    story.months = story.months.map((month) => ({ ...month, count: month.month === 12 ? 1 : month.month === 5 ? 7 : 12 }))
    story.quietMonth = { name: 'May', count: 7 }
    const { container } = render(<WrapCardView story={story} card="05-ritim" copy={wrapCopy('en')} locale="en" motion={false} />)
    expect(container.textContent).toContain('Quietest month December: 1.')
    expect(container.textContent).not.toContain('Quietest month May: 7.')
  })

  it('shows every poster the actor and director titles count', () => {
    const story = structuredClone(yearStoryFromPayload(fixture('with-credits').payload))
    const source = story.films.find((film) => filmImageSrc(film))
    if (!source) throw new Error('with-credits needs a poster')
    const posters = Array.from({ length: 15 }, (_, index) => ({ ...source, slug: `poster-${index}`, title: `Poster ${index}`, displayTitle: `Poster ${index}` }))
    if (!story.actor) throw new Error('with-credits needs an actor')
    story.actor.films = posters.slice(0, 9)
    const actor = render(<WrapCardView story={story} card="08-oyuncu" copy={wrapCopy('en')} locale="en" motion={false} />)
    expect(actor.container.querySelectorAll('.wr-pg .fi')).toHaveLength(9)
    actor.unmount()
    if (!story.directors[0]) throw new Error('with-credits needs a director')
    story.directors[0].films = posters
    const director = render(<WrapCardView story={story} card="26-yonetmen" copy={wrapCopy('en')} locale="en" motion={false} />)
    expect(director.container.querySelectorAll('.wr-pg .fi')).toHaveLength(15)
    expect(director.container.querySelector('.wr-pg')?.getAttribute('data-cols')).toBe('5')
    expect(director.container.textContent).not.toMatch(/\+\d+ more/)
  })

  it('caps a large actor grid at 15 posters and says how many more', () => {
    const story = structuredClone(yearStoryFromPayload(fixture('with-credits').payload))
    const source = story.films.find((film) => filmImageSrc(film))
    if (!source) throw new Error('with-credits needs a poster')
    if (!story.actor) throw new Error('with-credits needs an actor')
    story.actor.films = Array.from({ length: 22 }, (_, index) => ({ ...source, slug: `many-${index}`, title: `Many ${index}`, displayTitle: `Many ${index}` }))
    const { container } = render(<WrapCardView story={story} card="08-oyuncu" copy={wrapCopy('en')} locale="en" motion={false} />)
    expect(container.querySelectorAll('.wr-pg .fi')).toHaveLength(15)
    expect(container.textContent).toContain('+7 more')
  })

  it('keeps a long streak on consecutive nights and still lands on the full count', () => {
    expect(streakNights('2026-03-09', 25).map((night) => night.date.slice(8))).toEqual(['26', '27', '28', '29', '30', '31', '01', '02'])
    const story = structuredClone(yearStoryFromPayload(fixture('heavy').payload))
    if (!story.streak) throw new Error('heavy needs a streak')
    story.streak = { ...story.streak, days: 25, start: '2026-03-09', end: '2026-04-02' }
    const { container } = render(<WrapCardView story={story} card="13-seri" copy={wrapCopy('en')} locale="en" motion={false} elapsed={8000} />)
    const days = [...container.querySelectorAll('.wr-chain-day b')].map((node) => node.textContent)
    expect(days).toEqual(['26', '27', '28', '29', '30', '31', '1', '2'])
    expect(container.textContent).toMatch(/25/)
  })

  it('still caps a plain personFilms call at eight', () => {
    const story = yearStoryFromPayload(fixture('heavy').payload)
    expect(personFilms(story.films).length).toBeLessThanOrEqual(8)
  })

  it('says unique films on the count card, apart from the reel log count', () => {
    expect(wrapTitles('en').countLine('10')).toMatch(/unique films/)
    expect(wrapTitles('tr').countLine('10')).toMatch(/farklı film/)
    expect(wrapTitles('en').endsAt('1 Jan', '166', '166')).toMatch(/log 166 of 166/)
    const story = yearStoryFromPayload(fixture('heavy').payload)
    const { container } = render(<WrapCardView story={story} card="02-toplam" copy={wrapCopy('en')} locale="en" motion={false} elapsed={8000} />)
    expect(container.textContent).toMatch(/unique films/)
  })

  it('says how many five-star films are not on the poster grid', () => {
    const story = structuredClone(yearStoryFromPayload(fixture('with-credits').payload))
    const source = story.films.find((film) => film.rating === 5 && filmImageSrc(film)) ?? story.films[0]
    story.films = Array.from({ length: 15 }, (_, index) => ({ ...source, slug: `star-${index}`, rating: 5 }))
    story.fiveStars = story.films
    story.stats.fiveStarCount = 15
    const { container } = render(<WrapCardView story={story} card="04-tam-puan" copy={wrapCopy('en')} locale="en" motion={false} />)
    expect(container.querySelectorAll('.wr-grid img, .wr-g4 img').length).toBe(12)
    expect(container.textContent).toContain('+3 more')
  })

  it('explains the hours dots in every wrap language', () => {
    expect(hoursDots(48)).toMatchObject({ step: 1, unit: 'day', markHours: 24 })
    expect(hoursDotHot(23, 1, 48, 24)).toBe(true)
    expect(hoursDotHot(22, 1, 48, 24)).toBe(false)
    const scaled = hoursDots(1353)
    expect(scaled.count).toBeLessThanOrEqual(200)
    expect(scaled.unit).toBe('week')
    expect(168 % scaled.step).toBe(0)
    for (const locale of WRAP_LOCALES) {
      expect(wrapCopy(locale).hoursLegend('1', 1, 'day').length).toBeGreaterThan(8)
      expect(wrapCopy(locale).hoursLegend('7', 7, 'week').length).toBeGreaterThan(8)
      expect(wrapCopy(locale).fiveMore('3').length).toBeGreaterThan(2)
      expect(wrapCopy(locale).hoursLegend('7', 7, 'week')).not.toMatch(/24/)
    }
    const story = yearStoryFromPayload(fixture('heavy').payload)
    const { container } = render(<WrapCardView story={story} card="23-saat" copy={wrapCopy('en')} locale="en" motion={false} />)
    expect(container.textContent).toMatch(/Orange is one full (day|week)/)
  })
})
