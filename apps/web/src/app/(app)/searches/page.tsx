import type { Metadata } from 'next'
import { SearchesView } from '@/features/searches/components/searches-view'

export const metadata: Metadata = { title: 'Filtros de busca · Rumo' }

export default function SearchesPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <SearchesView />
    </div>
  )
}
