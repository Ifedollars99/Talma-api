import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import HomeContent from './HomeContent'
import type { HomeContent as HomeContentData } from '../../types'

const homeData: HomeContentData = {
  educators: [
    {
      id: 'educator-1',
      username: 'Doctor vbnm',
      role: 'creator',
      creatorStatus: 'approved',
      region: 'Nigeria',
      state: 'Lagos',
      bio: 'Maths teacher',
      avatarUrl: '/api/uploads/avatars/64b7f0c2a1b2c3d4e5f60718',
      whatsappUrl: 'https://chat.whatsapp.com/TestGroup',
      followerCount: 3,
      followingCount: 1,
      isFollowing: false,
    },
  ],
  schoolAds: [],
  teachingAds: [],
}

vi.mock('../../hooks/useHome', () => ({
  useHomeContent: () => ({
    data: homeData,
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
}))

function renderHome(section: 'overview' | 'educators' = 'overview') {
  return render(
    <MemoryRouter>
      <HomeContent section={section} onNavigate={() => undefined} />
    </MemoryRouter>,
  )
}

describe('HomeContent', () => {
  it('shows verified educator profiles directly on the Home overview', () => {
    renderHome()
    expect(screen.getByText('Featured educators')).toBeInTheDocument()
    expect(screen.getByText('Doctor vbnm')).toBeInTheDocument()
    expect(screen.getByText('WhatsApp group')).toBeInTheDocument()
    expect(screen.getByAltText("Doctor vbnm's profile photo")).toHaveAttribute(
      'src',
      '/api/uploads/avatars/64b7f0c2a1b2c3d4e5f60718',
    )
  })

  it('lists every educator on the Educators page', () => {
    renderHome('educators')
    expect(screen.getByText('People you can learn from')).toBeInTheDocument()
    expect(screen.getByText('Doctor vbnm')).toBeInTheDocument()
  })
})
