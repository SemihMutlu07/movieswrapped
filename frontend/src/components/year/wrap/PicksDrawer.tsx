'use client'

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
  actors,
  directors,
  actorName,
  directorName,
  onActorChange,
  onDirectorChange,
  disabled = false,
  labels,
}: {
  actors: SharePerson[]
  directors: SharePerson[]
  actorName: string | null
  directorName: string | null
  onActorChange: (name: string) => void
  onDirectorChange: (name: string) => void
  disabled?: boolean
  labels: { people: string; actors: string; directors: string; noCredits: string }
}) {
  if (actors.length === 0 && directors.length === 0) {
    return <p className="year-picks-empty" role="note">{labels.noCredits}</p>
  }
  return (
    <div data-testid="year-picks-drawer" className="year-picks" aria-label={labels.people}>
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
