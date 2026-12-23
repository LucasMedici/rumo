import type { Metadata } from 'next'
import { ResumeList } from '@/features/resumes/components/resume-list'

export const metadata: Metadata = { title: 'Currículos · Rumo' }

export default function ResumesPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <ResumeList />
    </div>
  )
}
