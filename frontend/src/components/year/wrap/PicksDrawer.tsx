'use client'

import { useEffect, useRef } from 'react'

import type { SharePerson } from '@/lib/wrap/share'

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toLocaleUpperCase('en')
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toLocaleUpperCase('en')
}

function PersonChip({
  person,
  active,
  disabled,
  onSelect,
}: {
  person: SharePerson
  active: boolean
  disabled: boolean
  onSelect: () => void
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      disabled={disabled}
      aria-pressed={active}
      title={`${person.name} · ${person.count} ${person.count === 1 ? 'film' : 'films'}`}
      className="year-pick-chip"
    >
      <span className="year-pick-mono" aria-hidden="true">{initials(person.name)}</span>
      <span className="year-pick-text">
        <span className="year-pick-name">{person.name}</span>
        <span className="year-pick-count">{person.count} {person.count === 1 ? 'film' : 'films'}</span>
      </span>
    </button>
  )
}

export function PicksDrawer({
  id,
  actors,
  directors,
  actorName,
  directorName,
  onActorChange,
  onDirectorChange,
  onClose,
  disabled = false,
  labels,
}: {
  id?: string
  actors: SharePerson[]
  directors: SharePerson[]
  actorName: string | null
  directorName: string | null
  onActorChange: (name: string) => void
  onDirectorChange: (name: string) => void
  onClose?: () => void
  disabled?: boolean
  labels: { people: string; actors: string; directors: string; noCredits: string }
}) {
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    panelRef.current?.focus()
  }, [])

  useEffect(() => {
    if (!onClose) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
        return
      }
      if (event.key !== 'Tab') return
      const panel = panelRef.current
      if (!panel) return
      const focusable = [...panel.querySelectorAll<HTMLElement>('button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')]
      if (focusable.length === 0) {
        event.preventDefault()
        panel.focus()
        return
      }
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      const active = document.activeElement
      if (event.shiftKey) {
        if (active === first || active === panel || !panel.contains(active)) {
          event.preventDefault()
          last.focus()
        }
      } else if (active === last || active === panel || !panel.contains(active)) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  const empty = actors.length === 0 && directors.length === 0
  return (
    <div
      ref={panelRef}
      id={id}
      role="dialog"
      aria-modal="true"
      aria-label={labels.people}
      tabIndex={-1}
      data-testid="year-picks-drawer"
      className="year-picks"
    >
      <button type="button" className="year-picks-close" aria-label="Close" onClick={() => onClose?.()}>
        ×
      </button>
      {empty ? <p className="year-picks-empty" role="note">{labels.noCredits}</p> : null}
      {directors.length > 0 && (
        <fieldset className="year-picks-set">
          <legend>{labels.directors}</legend>
          <div className="year-pick-list">
            {directors.map((person) => (
              <PersonChip
                key={person.name}
                person={person}
                active={directorName === person.name}
                disabled={disabled}
                onSelect={() => onDirectorChange(person.name)}
              />
            ))}
          </div>
        </fieldset>
      )}
      {actors.length > 0 && (
        <fieldset className="year-picks-set">
          <legend>{labels.actors}</legend>
          <div className="year-pick-list">
            {actors.map((person) => (
              <PersonChip
                key={person.name}
                person={person}
                active={actorName === person.name}
                disabled={disabled}
                onSelect={() => onActorChange(person.name)}
              />
            ))}
          </div>
        </fieldset>
      )}
    </div>
  )
}
