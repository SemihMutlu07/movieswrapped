import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { wrapCopy } from '@/lib/wrap/copy'
import { PERSONA_IDS } from '@/lib/wrap-moments/moments'

const fetchYearWrapped = vi.hoisted(() => vi.fn())
vi.mock('@/lib/api', async (original) => ({ ...(await original<typeof import('@/lib/api')>()), fetchYearWrapped }))

import { storyFixture } from '@/lib/story-year/fixtures'

import { MovieTypeTest } from './MovieTypeTest'

describe('movie types test page', () => {
  beforeEach(() => {
    fetchYearWrapped.mockReset()
    window.history.replaceState(null, '', '/movie-types')
  })

  it('steps through all ten types on the real card', () => {
    const { container } = render(<MovieTypeTest />)
    for (const id of [...PERSONA_IDS.slice(1), PERSONA_IDS[0]]) {
      fireEvent.click(screen.getByLabelText('Next type'))
      expect(container.querySelector('.wr-type .name')).toHaveTextContent(wrapCopy('en').personas[id].name)
    }
  })

  it('switches the card to Turkish', () => {
    const { container } = render(<MovieTypeTest />)
    fireEvent.click(screen.getByLabelText('Switch language'))
    expect(container.querySelector('.wr-type .name')).toHaveTextContent('Eski Toprak')
  })

  it('tells which type a person really gets', async () => {
    fetchYearWrapped.mockResolvedValue(storyFixture('heavy')!.payload)
    render(<MovieTypeTest />)
    fireEvent.click(screen.getByText('Rules'))
    fireEvent.change(screen.getByLabelText('Which type does this person get?'), { target: { value: '@Someone' } })
    fireEvent.click(screen.getByText('Check'))
    expect(await screen.findByText(/’s own type$/)).toBeInTheDocument()
    expect(fetchYearWrapped).toHaveBeenCalledWith('someone')
  })
})
