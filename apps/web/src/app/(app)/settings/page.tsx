import type { Metadata } from 'next'
import { SettingsView } from '@/features/settings/components/settings-view'

export const metadata: Metadata = { title: 'Configurações · Rumo' }

export default function SettingsPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <SettingsView />
    </div>
  )
}
