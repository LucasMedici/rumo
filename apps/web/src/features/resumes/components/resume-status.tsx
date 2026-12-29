import type { ResumeSummary } from '@rumo/contracts'
import { Badge } from '@/components/ui/badge'

/** "Rascunho" or "Finalizado". */
export function ResumeStatus({ resume }: { resume: Pick<ResumeSummary, 'finalizedAt'> }) {
  return resume.finalizedAt ? <Badge>Finalizado</Badge> : <Badge variant="outline">Rascunho</Badge>
}
