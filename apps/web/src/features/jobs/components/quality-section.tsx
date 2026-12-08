import type { Quality, QualityTone } from '@rumo/contracts'
import { CircleCheck, CircleMinus, TriangleAlert } from 'lucide-react'
import { cn } from '@/lib/utils'
import { describeQualitySignal } from '../quality'

const ICONS: Record<QualityTone, { icon: typeof CircleCheck; className: string; label: string }> = {
  positive: { icon: CircleCheck, className: 'text-primary', label: 'Ponto a favor' },
  warning: { icon: TriangleAlert, className: 'text-warning', label: 'Atenção' },
  neutral: { icon: CircleMinus, className: 'text-muted-foreground', label: 'Informação' },
}

/** "Sobre a vaga": the quality signals explained (independent from the Match Score). */
export function QualitySection({ jobId, quality }: { jobId: string; quality: Quality }) {
  if (quality.signals.length === 0) return null
  const headingId = `job-quality-${jobId}`
  return (
    <section aria-labelledby={headingId} className="grid gap-3 rounded-xl border bg-card p-4">
      <div>
        <h2 id={headingId} className="font-medium">
          Sobre a vaga
        </h2>
        <p className="text-muted-foreground text-sm">
          Sinais do anúncio em si, iguais para qualquer pessoa.
        </p>
      </div>
      <ul className="grid gap-2.5">
        {quality.signals.map((signal) => {
          const { icon: Icon, className, label } = ICONS[signal.tone]
          return (
            <li key={signal.key} className="flex items-start gap-2.5 text-sm">
              <Icon className={cn('mt-0.5 size-4 shrink-0', className)} aria-hidden="true" />
              <p className="text-pretty">
                <span className="sr-only">{label}: </span>
                {describeQualitySignal(signal)}
              </p>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
