import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { getSemihStory } from '@/lib/story-lab/fixture'
import { approvedSide } from '@/lib/story-lab/variant'

import { StoryCard } from './StoryCard'

describe('StoryCard', () => {
  const story = getSemihStory()

  it('renders the total card from the diary, not a hardcoded poster set', () => {
    render(
      <div style={{ width: 390, height: 844 }}>
        <StoryCard story={story} card="02-toplam" side={approvedSide('02-toplam')} frame="story" play={false} />
      </div>,
    )
    expect(screen.getByText('farklı film')).toBeInTheDocument()
    expect(screen.getByText('165')).toBeInTheDocument()
    expect(screen.getByText('262 saat', { exact: false })).toBeInTheDocument()
  })

  it('keeps the owner’s joke copy on the Zendaya card', () => {
    render(
      <div style={{ width: 390, height: 844 }}>
        <StoryCard story={story} card="09-zendaya" side={approvedSide('09-zendaya')} frame="story" play={false} />
      </div>,
    )
    expect(screen.getByText('BU YIL KAÇ DEFA ZENDAYA İZLEDİN?', { exact: false })).toBeInTheDocument()
    expect(screen.getByText(/Rüyamda zendaya/)).toBeInTheDocument()
  })
})
