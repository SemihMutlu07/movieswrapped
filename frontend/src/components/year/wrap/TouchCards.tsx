'use client'

import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react'

import { filmHasPoster, filmImageSrc } from '@/lib/story-lab/buildYearStory'
import type { StoryFilm } from '@/lib/story-lab/types'
import type { WrappedStory } from '@/lib/story-year/fromYearPayload'
import { uniqueFilms, yearMomentStats } from '@/lib/wrap/cards'
import { wrapDate, wrapInt, wrapWeekday, type WrapCopy } from '@/lib/wrap/copy'
import type { WrapLocale } from '@/lib/wrap/locale'
import { clubOf, clubRoad, crownFilms, weekOf } from '@/lib/wrap/plan'
import { wrapTitles } from '@/lib/wrap/titles'
import { PERSONA_IDS, personaFor, type PersonaId } from '@/lib/wrap-moments/moments'

import { clamp01, countUp, posterOf, type CardProps } from './cardKit'
import { MOVIE_TYPES, MovieTypeIcon } from './MovieTypes'
import { WRAP_TAGS } from '@/lib/wrap/locale'

import { Fit, Poster, Shell, Title, delay } from './WrapShell'

type Hold = { onHold?: () => void }

/** A mouse can drag a sideways strip too. Fingers already can. */
function dragScroll(event: ReactPointerEvent<HTMLElement>) {
  if (event.pointerType !== 'mouse') return
  const strip = event.currentTarget
  const from = event.clientX
  const left = strip.scrollLeft
  const move = (next: PointerEvent) => { strip.scrollLeft = left - (next.clientX - from) }
  const stop = () => {
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', stop)
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', stop)
}

/** One film in a row of films. Without a poster its title keeps the place. */
function Frame({ film, className, eager = false }: { film: StoryFilm, className?: string, eager?: boolean }) {
  const src = filmImageSrc(film)
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img className={className} src={src} alt="" draggable={false} loading={eager ? 'eager' : 'lazy'} />
  ) : <i className={`blank${className ? ` ${className}` : ''}`}>{film.displayTitle}</i>
}

/** `*word*` in the card's colour, for the small lines. */
function marked(text: string) {
  return text.split('*').map((part, index) => (index % 2 ? <b key={index}>{part}</b> : part))
}

/* ---------- movie club: a card you can tilt and turn over ---------- */

export function ClubCard({ story, locale, elapsed, motion, onHold }: CardProps & Hold) {
  const t = wrapTitles(locale)
  const films = uniqueFilms(story)
  const count = films.length
  const club = clubOf(count)
  const [turned, setTurned] = useState(false)
  const [touched, setTouched] = useState(false)
  const ref = useRef<HTMLButtonElement>(null)
  const press = useRef<{ x: number, y: number, moved: number } | null>(null)
  if (!club) return null
  const name = `${club.size}+`
  const shown = countUp(count, elapsed, 700, 1500)
  const fill = club.next ? Math.min(100, (count / club.next) * 100) : 100

  function tilt(event: ReactPointerEvent<HTMLButtonElement>) {
    const card = ref.current
    const box = card?.parentElement?.getBoundingClientRect()
    if (!card || !box || !motion) return
    const x = clamp01((event.clientX - box.left) / box.width)
    const y = clamp01((event.clientY - box.top) / box.height)
    card.dataset.moving = 'true'
    card.style.setProperty('--ry', `${(x - 0.5) * 34}deg`)
    card.style.setProperty('--rx', `${(0.5 - y) * 24}deg`)
    card.style.setProperty('--gx', `${(turned ? 1 - x : x) * 100}%`)
    card.style.setProperty('--gy', `${y * 100}%`)
    if (press.current) press.current.moved = Math.max(press.current.moved, Math.hypot(event.clientX - press.current.x, event.clientY - press.current.y))
  }
  function rest() {
    const card = ref.current
    if (!card) return
    delete card.dataset.moving
    card.style.setProperty('--ry', '0deg')
    card.style.setProperty('--rx', '0deg')
  }

  return (
    <Shell id="29-kulup" motion={motion} lead={club.color}>
      <div className="wr-p">
        <Title text={t.club(name)} base={10.4} />
        <div className="wr-club-box wr-swing" style={delay(0.3)}>
          <button
            ref={ref}
            type="button"
            className="wr-club"
            data-free
            data-turned={turned ? 'true' : 'false'}
            data-idle={touched ? undefined : 'true'}
            aria-label={t.clubFlip}
            aria-pressed={turned}
            onPointerDown={(event) => {
              press.current = { x: event.clientX, y: event.clientY, moved: 0 }
              setTouched(true)
              onHold?.()
              tilt(event)
            }}
            onPointerMove={tilt}
            onPointerUp={rest}
            onPointerLeave={rest}
            onPointerCancel={rest}
            onClick={() => {
              const dragged = (press.current?.moved ?? 0) > 12
              press.current = null
              if (dragged) return
              setTouched(true)
              onHold?.()
              setTurned((value) => !value)
            }}
          >
            <span className="face" data-color={club.color}>
              <span className="who">@{story.username}</span>
              <span className="size">{name}</span>
              <span className="name">{t.clubName}</span>
              <span className="road">
                <em><span>{t.films(wrapInt(locale, shown), shown)}</span><span>{club.next ?? ''}</span></em>
                <u><i style={{ width: `${fill}%` }} /></u>
              </span>
            </span>
            <span className="face back" data-color={club.color === 'orange' ? 'blue' : 'orange'}>
              <span className="to"><span>{t.clubRoad}</span><b>{wrapInt(locale, count)}</b></span>
              {clubRoad(count).map((at) => {
                const film = films[at - 1]
                return (
                  <span key={at} className="stop">
                    <Frame film={film} />
                    <b>{at}</b>
                    <span><strong>{film.displayTitle}</strong>{wrapDate(locale, film.date)}</span>
                  </span>
                )
              })}
            </span>
          </button>
        </div>
        <p className="wr-line wr-up wr-foot" style={delay(1.3)}>
          {club.next ? t.clubNext(wrapInt(locale, club.next - count), `${club.next}+`) : t.clubTop}
          <small>{t.clubHint}</small>
        </p>
      </div>
    </Shell>
  )
}

/* ---------- first and last: the strip runs once, then it is yours to scroll ---------- */

export const ENDS_STRIP_MS = 6000
const REEL_WINDOW = 16

export function EndsCard({ story, locale, elapsed, motion, onHold }: CardProps & Hold) {
  const t = wrapTitles(locale)
  const films = story.films
  const total = films.length
  const first = story.firstWatch
  const last = story.lastWatch
  const strip = useRef<HTMLDivElement>(null)
  const [scrolled, setScrolled] = useState(total - 1)
  const free = elapsed >= ENDS_STRIP_MS
  const p = clamp01((elapsed - 700) / 5000)
  const eased = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2
  const at = free ? scrolled : Math.round(eased * (total - 1))
  const windowStart = Math.max(0, Math.min(total - REEL_WINDOW, at - Math.floor(REEL_WINDOW / 2)))
  const windowEnd = Math.min(total, windowStart + REEL_WINDOW)

  useEffect(() => {
    const el = strip.current
    if (el && !free) el.scrollLeft = eased * (el.scrollWidth - el.clientWidth)
  }, [eased, free])
  useEffect(() => {
    if (!free) return
    const el = strip.current
    if (el) el.scrollLeft = el.scrollWidth
    setScrolled(total - 1)
    onHold?.()
    // Runs once, when the strip arrives.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [free])
  useEffect(() => {
    for (const item of [first, last]) {
      const src = item ? posterOf(item) : null
      if (!src) continue
      const image = new Image()
      image.src = src
    }
  }, [first, last])

  if (!first || !last || total === 0) return null
  const film = films[Math.max(0, Math.min(total - 1, at))]
  const arrived = elapsed >= 5200
  const end = (item: StoryFilm, label: string) => (
    <>
      <Poster src={posterOf(item)} title={item.displayTitle} eager />
      <b>{label} · {wrapDate(locale, item.date)}</b>
      <span>{item.displayTitle}</span>
    </>
  )
  return (
    <Shell id="03-ilk-son" motion={motion}>
      <div className="wr-p">
        <Title text={t.ends} />
        <div className="wr-two">
          <div className="wr-swing" style={delay(0.3)}>{end(first, t.first)}</div>
          <div className="late" data-in={arrived ? 'true' : 'false'}>{end(last, t.last)}</div>
        </div>
        <div
          ref={strip}
          className="wr-reel"
          data-free={free ? true : undefined}
          role="group"
          aria-label={t.endsHint}
          onPointerDown={free ? dragScroll : undefined}
          onScroll={(event) => {
            if (!free) return
            const el = event.currentTarget
            const room = el.scrollWidth - el.clientWidth
            setScrolled(room > 0 ? Math.round((el.scrollLeft / room) * (total - 1)) : 0)
          }}
        >
          <div>
            {windowStart > 0 ? <i className="blank" aria-hidden="true" style={{ width: `calc(${windowStart} * 19.8 * var(--u) - 1.3 * var(--u))`, background: 'transparent' }} /> : null}
            {films.slice(windowStart, windowEnd).map((item, offset) => {
              const index = windowStart + offset
              return <Frame key={`${item.slug}-${index}`} film={item} className={index === at ? 'mid' : undefined} eager={index === 0 || index === total - 1} />
            })}
            {windowEnd < total ? <i className="blank" aria-hidden="true" style={{ width: `calc(${total - windowEnd} * 19.8 * var(--u) - 1.3 * var(--u))`, background: 'transparent' }} /> : null}
          </div>
        </div>
        <div className="wr-now">
          <p className="wr-line">{film.displayTitle}</p>
          <p>{t.endsAt(wrapDate(locale, film.date), wrapInt(locale, at + 1), wrapInt(locale, total))}</p>
          <p className="hint" style={{ opacity: free ? 1 : 0 }}>← {t.endsHint}</p>
        </div>
      </div>
    </Shell>
  )
}

/* ---------- streak: one day after another ---------- */

const STREAK_SLOTS = 8

export function StreakCard({ story, locale, elapsed, motion }: CardProps) {
  const t = wrapTitles(locale)
  const streak = story.streak
  if (!streak) return null
  const films = story.films.filter((film) => film.date >= streak.start && film.date <= streak.end)
  const watches = films.length
  const start = Date.parse(`${streak.start}T12:00:00Z`)
  const slots = Math.min(STREAK_SLOTS, streak.days)
  // A longer run shows eight of its nights, spread evenly from the first to the last.
  const nights = Array.from({ length: slots }, (_, index) => {
    const offset = slots > 1 ? Math.round((index * (streak.days - 1)) / (slots - 1)) : 0
    const date = new Date(start + offset * 86_400_000).toISOString().slice(0, 10)
    const that = films.filter((film) => film.date === date)
    return { date, number: offset + 1, film: that.find(filmHasPoster) ?? that[0] ?? null }
  })
  const pace = Math.min(460, 3700 / slots)
  const lit = Math.max(0, Math.min(slots, Math.floor((elapsed - 500) / pace) + 1))
  const done = lit === slots
  const shown = lit > 0 ? nights[lit - 1].number : 0
  const cols = slots === 6 ? 3 : slots <= 4 ? slots : 4
  const month = (iso: string) => new Intl.DateTimeFormat(WRAP_TAGS[locale], { month: 'short', timeZone: 'UTC' }).format(new Date(`${iso}T12:00:00Z`))
  return (
    <Shell id="13-seri" motion={motion}>
      <div className="wr-p">
        <div className={done ? 'wr-land' : undefined}><Title text={t.streak(wrapInt(locale, shown))} base={10.5} big={26} /></div>
        <div className="wr-chain" aria-hidden="true">
          <s><i style={{ width: `${slots > 1 ? (Math.max(0, lit - 1) / (slots - 1)) * 100 : 0}%` }} /></s>
          {nights.map((night, index) => {
            const changes = index === 0 || month(night.date) !== month(nights[index - 1].date)
            return (
              <span key={night.date} className="wr-chain-day">
                <b data-on={index < lit ? 'true' : 'false'}>{Number(night.date.slice(8))}</b>
                {changes ? <em>{month(night.date)}</em> : null}
              </span>
            )
          })}
        </div>
        <div className="wr-nights" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
          {nights.map((night, index) => (
            <div key={night.date} data-on={index < lit ? 'true' : 'false'}>
              <span>{wrapDate(locale, night.date)}</span>
              <Poster src={posterOf(night.film)} title={night.film?.displayTitle ?? ''} />
            </div>
          ))}
        </div>
        <p className="wr-line wr-foot" data-in={done ? 'true' : 'false'}>{t.streakLine(wrapInt(locale, watches))}</p>
      </div>
    </Shell>
  )
}

/* ---------- your week: seven circles, tap one for its films ---------- */

/** Where the circles sit, as a share of the box. The winner takes the middle. */
const WEEK_SPOTS = [[18, 20], [48.5, 14], [79, 16], [84, 48], [15, 53], [78, 80]] as const
const WEEK_COLORS = ['blue', 'green', 'blue', 'green', 'green', 'blue'] as const
const WEEK_FILMS = 20

export function WeekCard({ story, locale, motion, onHold }: CardProps & Hold) {
  const t = wrapTitles(locale)
  const week = weekOf(story)
  const [picked, setPicked] = useState<number | null>(null)
  const row = useRef<HTMLDivElement>(null)
  if (!week) return null
  const max = week.days[week.top].films.length
  const day = picked ?? week.top
  const films = week.days[day].films.filter(filmHasPoster).slice(0, WEEK_FILMS)
  let spot = 0
  return (
    <Shell id="30-gunler" motion={motion}>
      <div className="wr-p">
        <Title text={t.week(wrapWeekday(locale, week.top))} />
        <div className="wr-week">
          {week.days.map((item) => {
            const top = item.day === week.top
            const slot = top ? -1 : spot++
            const [x, y] = top ? [50, 56] : WEEK_SPOTS[slot]
            const size = top ? 37 : Math.max(13, 28 * Math.sqrt(item.films.length / max))
            return (
              <button
                key={item.day}
                type="button"
                className="wr-ball wr-pop"
                data-color={top ? 'orange' : WEEK_COLORS[slot]}
                aria-pressed={item.day === day}
                aria-label={`${wrapWeekday(locale, item.day)}, ${t.watches(wrapInt(locale, item.films.length), item.films.length)}`}
                style={{ left: `${x}%`, top: `${y}%`, ['--size' as string]: size.toFixed(1), ...delay(top ? 1.05 : 0.3 + slot * 0.09) }}
                onClick={() => {
                  setPicked(item.day)
                  if (row.current) row.current.scrollLeft = 0
                  onHold?.()
                }}
              >
                <b>{wrapWeekday(locale, item.day, 'short')}</b>
                <span>{item.films.length}</span>
              </button>
            )
          })}
        </div>
        <div className="wr-daybox wr-up" style={delay(1.5)}>
          <p className="wr-line">{marked(t.weekDay(wrapWeekday(locale, day), week.days[day].films.length))}</p>
          <div ref={row} className="wr-row" data-free onPointerDown={(event) => { onHold?.(); dragScroll(event) }}>
            {films.map((film, index) => (
              <figure key={`${day}-${film.slug}-${film.date}`} className="wr-in" style={delay(Math.min(index, 7) * 0.045)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={filmImageSrc(film) ?? undefined} alt={film.displayTitle} draggable={false} />
                <figcaption>{film.rating ? `★ ${film.rating}` : '–'}</figcaption>
              </figure>
            ))}
          </div>
          <p className="hint">{picked == null ? t.weekHint : t.weekMore}</p>
        </div>
      </div>
    </Shell>
  )
}

/* ---------- movie type: the icons spin, slow down and stop on theirs ---------- */

type Fact = { value: string, label: string }

function personaFactsFor(id: PersonaId, story: WrappedStory, copy: WrapCopy, locale: WrapLocale): Fact[] {
  const stats = yearMomentStats(story)
  const f = copy.facts
  const n = (value: number) => wrapInt(locale, value)
  const all: Record<string, Fact | null> = {
    timeTraveller: stats.medianYear ? { value: String(stats.medianYear), label: f.middleYear } : null,
    firstWeek: stats.newReleases ? { value: n(stats.newReleases), label: f.newReleases } : null,
    comfort: stats.rewatches > 1 ? { value: n(stats.rewatches), label: f.rewatches } : null,
    marathoner: stats.busiestDay > 1 ? { value: n(stats.busiestDay), label: f.busiestDay } : null,
    completionist: stats.topDirector && stats.topDirector.count > 1 ? { value: n(stats.topDirector.count), label: f.topDirector(stats.topDirector.name) } : null,
    toughCrowd: stats.average != null && stats.ratedCount > 0 ? { value: `★ ${stats.average.toFixed(1)}`, label: f.average } : null,
    writer: stats.reviews > 1 ? { value: n(stats.reviews), label: f.reviews } : null,
    regular: stats.streakDays > 1 ? { value: n(stats.streakDays), label: f.streakDays } : null,
    explorer: { value: n(stats.films), label: f.films },
  }
  const key = id === 'easyCrush' ? 'toughCrowd' : id
  const rest = ['explorer', 'completionist', 'marathoner', 'toughCrowd', 'writer', 'regular', 'comfort'].filter((item) => item !== key)
  return [key, ...rest].map((item) => all[item]).filter((fact): fact is Fact => Boolean(fact)).slice(0, 3)
}

/** When each icon comes up: fast at first, slower every time, the last one is theirs. */
const SPINS = 21
const SPIN_AT = Array.from({ length: SPINS + 1 }, (_, spin) => {
  let at = 700
  for (let index = 0; index < spin; index += 1) at += 62 + Math.pow(index / SPINS, 3) * 330
  return at
})
export const TYPE_LANDS_MS = SPIN_AT[SPINS]
const TYPE_OPENS_MS = TYPE_LANDS_MS + 1300

export function PersonaCard({ story, copy, locale, elapsed, motion }: CardProps) {
  const t = wrapTitles(locale)
  const id = personaFor(yearMomentStats(story))
  const persona = copy.personas[id]
  const now = motion ? elapsed : TYPE_OPENS_MS
  const landed = now >= TYPE_LANDS_MS
  const open = now >= TYPE_OPENS_MS
  let spin = 0
  while (spin < SPINS && now >= SPIN_AT[spin + 1]) spin += 1
  const home = PERSONA_IDS.indexOf(id)
  const showing = landed ? id : PERSONA_IDS[(home + spin + 10 - (SPINS % 10)) % 10]
  const type = MOVIE_TYPES[showing]
  const mine = MOVIE_TYPES[id].color
  const posters = [...new Set([...story.fiveStars, ...uniqueFilms(story)].map(posterOf).filter((src): src is string => Boolean(src)))].slice(0, 4)
  const facts = personaFactsFor(id, story, copy, locale)
  return (
    <Shell id="21-karakter" motion={motion} lead={mine === 'all' ? undefined : mine}>
      <div className="wr-p">
        <div className="wr-type wr-swing" data-color={type.color} data-open={open ? 'true' : 'false'} data-landed={landed ? 'true' : 'false'}>
          <p className="t1">{t.movieType(story.username)}</p>
          <div className="spot">
            <div
              key={landed ? 'mine' : spin}
              className={landed ? 'wr-stop' : 'wr-spin'}
              style={landed ? undefined : { ['--ms' as string]: `${SPIN_AT[spin + 1] - SPIN_AT[spin]}ms` }}
            >
              <MovieTypeIcon id={showing} live={landed && motion} />
            </div>
          </div>
          <Fit base={14} className="name t2" watch={persona.name}>{persona.name}</Fit>
          <p className="says t3">{persona.line}</p>
          <p className="you" aria-hidden={open}>{t.youAre}</p>
        </div>
        <div className="wr-after" data-open={open ? 'true' : 'false'}>
          {posters.length > 0 ? (
            <div className="wr-grid wr-g4 t4">
              {posters.map((src) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={src} src={src} alt="" />
              ))}
            </div>
          ) : null}
          <div>
            <p className="wr-k t5">{copy.because}</p>
            <div className="wr-facts t5">
              {facts.map((fact) => (
                <div key={fact.label}>
                  <b>{fact.value}</b>
                  <span>{fact.label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </Shell>
  )
}

/* ---------- crown your film of the year ---------- */

export function CrownCard({ story, copy, locale, motion, crown = null, onCrown, onSkip }: CardProps & {
  crown?: string | null
  onCrown?: (slug: string) => void
  onSkip?: () => void
}) {
  const t = wrapTitles(locale)
  const films = crownFilms(story)
  const rows = Math.ceil(films.length / 3)
  const winner = films.find((film) => film.slug === crown) ?? null
  return (
    <Shell id="31-tac" motion={motion}>
      <div className="wr-p">
        <Title text={t.crown} base={10} />
        <div className="wr-finals" data-done={winner ? 'true' : 'false'}>
          {films.map((film, index) => {
            const home: CSSProperties = film === winner
              ? { transform: `translate(calc(${1 - (index % 3)} * (100% + 2.6cqw)), calc(${(rows - 1) / 2 - Math.floor(index / 3)} * (100% + 2.6cqw))) scale(${rows > 1 ? 1.7 : 1.35})` }
              : {}
            return (
              <div key={film.slug} className="wr-pop" style={delay(0.35 + index * 0.08)}>
                <button
                  type="button"
                  aria-label={t.crownPick(film.displayTitle)}
                  data-win={film === winner ? 'true' : undefined}
                  disabled={Boolean(winner)}
                  style={home}
                  onClick={() => {
                    navigator.vibrate?.([12, 40, 18])
                    onCrown?.(film.slug)
                  }}
                >
                  <Poster src={posterOf(film)} title="" />
                </button>
              </div>
            )
          })}
          {winner ? <CrownMark /> : null}
        </div>
        <p className="wr-line wr-crown-cap" role="status">{winner ? winner.displayTitle : t.crownHint}</p>
        <button type="button" className="wr-skip" style={winner ? { visibility: 'hidden' } : undefined} onClick={onSkip}>
          {copy.skip}
        </button>
      </div>
    </Shell>
  )
}

function CrownMark() {
  return (
    <svg className="wr-crown" viewBox="0 0 120 80" aria-hidden="true">
      <path d="M10 72 4 20l28 22L60 6l28 36 28-22-6 52z" fill="#ff8f1f" stroke="#14181c" strokeWidth="4" strokeLinejoin="round" />
      <circle cx="60" cy="54" r="7" fill="#14181c" />
      <circle cx="32" cy="58" r="5" fill="#14181c" />
      <circle cx="88" cy="58" r="5" fill="#14181c" />
    </svg>
  )
}
