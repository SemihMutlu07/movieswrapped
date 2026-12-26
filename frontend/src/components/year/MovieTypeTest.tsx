'use client'

import { useReducedMotion } from 'framer-motion'
import { useEffect, useMemo, useState, type FormEvent } from 'react'

import { fetchYearWrapped } from '@/lib/api'
import { storyFixture } from '@/lib/story-year/fixtures'
import { yearStoryFromPayload, type WrappedStory } from '@/lib/story-year/fromYearPayload'
import { yearMomentStats } from '@/lib/wrap/cards'
import { wrapCopy } from '@/lib/wrap/copy'
import { PERSONA_IDS, personaFor, personaSignals, type PersonaId } from '@/lib/wrap-moments/moments'

import { MOVIE_TYPES, MovieTypeIcon } from './wrap/MovieTypes'
import { Orbs } from './wrap/Orbs'
import { PersonaCard } from './wrap/TouchCards'

import './year-story.css'
import './wrap/wrap-story.css'
import './movie-type-test.css'

/** Past the end of the spin: the card is open. */
const OPEN = 1_000_000

type Panel = 'all' | 'rules' | null

/** Test page for the movie type card. It shows the real card, so what you see here is what the wrap plays. */
export function MovieTypeTest() {
  const [story, setStory] = useState<WrappedStory>(() => yearStoryFromPayload(storyFixture('compare')!.payload))
  const [id, setId] = useState<PersonaId>('timeTraveller')
  const [locale, setLocale] = useState<'en' | 'tr'>('en')
  const [panel, setPanel] = useState<Panel>(null)
  const [spin, setSpin] = useState(1)
  const [elapsed, setElapsed] = useState(0)
  const [name, setName] = useState('')
  const [note, setNote] = useState('')
  const reduce = useReducedMotion()
  const copy = useMemo(() => wrapCopy(locale), [locale])
  const stats = yearMomentStats(story)
  const own = personaFor(stats)
  const signals = [...personaSignals(stats)].sort((a, b) => b[1] - a[1])
  const at = PERSONA_IDS.indexOf(id)

  // `spin` 0 is a card that opens at once. Any other number plays the roulette from the start.
  useEffect(() => {
    if (spin === 0) {
      setElapsed(OPEN)
      return
    }
    const from = performance.now()
    let frame = 0
    const tick = (now: number) => {
      setElapsed(now - from)
      if (now - from < 10_000) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [spin])

  async function load(username: string) {
    const handle = username.trim().replace(/^@/, '').toLowerCase()
    if (!/^[a-z0-9_]{1,30}$/.test(handle)) {
      setNote('Type a Letterboxd username.')
      return
    }
    setNote(`Loading @${handle}…`)
    try {
      const next = yearStoryFromPayload(await fetchYearWrapped(handle))
      if (!next.stats.uniqueFilms) throw new Error('empty year')
      setStory(next)
      setId(personaFor(yearMomentStats(next)))
      setSpin((value) => value + 1)
      setNote('')
    } catch {
      setNote(`No prepared wrap for @${handle}.`)
    }
  }

  // ?type=, ?lang= and ?u= open the page on one case, for links and for screenshots.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const type = PERSONA_IDS.find((item) => item === params.get('type'))
    if (params.get('lang') === 'tr') setLocale('tr')
    if (type) setId(type)
    const user = params.get('u')
    if (user) {
      setName(user)
      setPanel('rules')
      void load(user)
    }
  }, [])

  function show(next: PersonaId) {
    setId(next)
    setSpin(0)
    setPanel(null)
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    void load(name)
  }

  return (
    <div className="year-player mt" data-player="true" data-type={id} lang={locale}>
      <div className="year-player-stage">
        <Orbs card="21-karakter" live />
        <div className="year-player-slide">
          <div className="wr-frame">
            <PersonaCard key={`${id}-${spin}`} story={story} copy={copy} locale={locale} elapsed={elapsed} motion={!reduce} type={id} />
          </div>
        </div>
      </div>

      {panel === 'all' ? (
        <div className="mt-sheet mt-all">
          {PERSONA_IDS.map((item) => (
            <button key={item} type="button" data-color={MOVIE_TYPES[item].color} onClick={() => show(item)}>
              <MovieTypeIcon id={item} live={!reduce} />
              <b>{copy.personas[item].name}</b>
            </button>
          ))}
        </div>
      ) : null}

      {panel === 'rules' ? (
        <div className="mt-sheet mt-rules" lang="en">
          <form onSubmit={submit}>
            <label htmlFor="mt-user">Which type does this person get?</label>
            <div>
              <input id="mt-user" value={name} onChange={(event) => setName(event.target.value)} placeholder="semihmutsuz" autoCapitalize="none" autoCorrect="off" spellCheck={false} />
              <button type="submit">Check</button>
            </div>
          </form>
          <p role="status">{note || <>@{story.username} gets <b>{copy.personas[own].name}</b></>}</p>
          <ul>
            {signals.map(([item, strength]) => (
              <li key={item} data-on={strength >= 1 ? 'true' : undefined}>
                <span>{copy.personas[item].name}</span>
                <i><u style={{ width: `${Math.min(100, Math.max(0, strength) * 50)}%` }} /></i>
                <span>{strength.toFixed(2)}</span>
              </li>
            ))}
          </ul>
          <small>The highest number wins if it reaches 1, the white line. If nothing does, the type is {copy.personas.explorer.name}.</small>
          <button type="button" onClick={() => { setSpin((value) => value + 1); setId(own); setPanel(null) }}>Play their card</button>
        </div>
      ) : null}

      <div className="mt-bar">
        <div>
          <button type="button" aria-label="Previous type" onClick={() => show(PERSONA_IDS[(at + 9) % 10])}>‹</button>
          <span>
            {at + 1} of 10
            <small>{id === own ? `@${story.username}’s own type` : `preview, numbers from @${story.username}`}</small>
          </span>
          <button type="button" aria-label="Next type" onClick={() => show(PERSONA_IDS[(at + 1) % 10])}>›</button>
        </div>
        <div>
          <button type="button" onClick={() => { setPanel(null); setSpin((value) => value + 1) }}>Spin</button>
          <button type="button" aria-pressed={panel === 'all'} onClick={() => setPanel(panel === 'all' ? null : 'all')}>All 10</button>
          <button type="button" aria-pressed={panel === 'rules'} onClick={() => setPanel(panel === 'rules' ? null : 'rules')}>Rules</button>
          <button type="button" aria-label="Switch language" onClick={() => setLocale(locale === 'en' ? 'tr' : 'en')}>{locale === 'en' ? 'TR' : 'EN'}</button>
        </div>
      </div>
    </div>
  )
}
