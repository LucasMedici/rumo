import type { Metadata } from 'next'
import { StorageView } from '@/features/storage/components/storage-view'

export const metadata: Metadata = { title: 'Armazenamento · Rumo' }

export default function StoragePage() {
  return (
    <div className="mx-auto max-w-3xl">
      <StorageView />
    </div>
  )
}
