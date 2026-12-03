import type { Metadata } from 'next'
import { ProfileView } from '@/features/profile/components/profile-view'

export const metadata: Metadata = { title: 'Perfil · Rumo' }

export default function ProfilePage() {
  return (
    <div className="mx-auto max-w-3xl">
      <ProfileView />
    </div>
  )
}
