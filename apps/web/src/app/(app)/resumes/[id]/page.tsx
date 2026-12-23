import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ResumeView } from '@/features/resumes/components/resume-view'

export const metadata: Metadata = { title: 'Currículo · Rumo' }

export default function ResumePage() {
  return (
    <div className="mx-auto max-w-6xl">
      {/* ResumeView reads the resume id from the URL (request-time data). */}
      <Suspense>
        <ResumeView />
      </Suspense>
    </div>
  )
}
