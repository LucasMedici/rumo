'use client'

import type { Resume } from '@rumo/contracts'
import { CircleCheck, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { FormMessage } from '@/components/form/form-message'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { useFinalizeResume, useResumeCheck } from '../api'
import { CHECK_LIMITS, resumeErrorMessage, WARNING_SECTION_LABELS, warningReason } from '../format'

/** "Finalizar": shows what the profile doesn't confirm (a warning, never a block) and finalizes. */
export function FinalizeDialog({ resume, onEdit }: { resume: Resume; onEdit: () => void }) {
  const [open, setOpen] = useState(false)
  const check = useResumeCheck(resume.id, open)
  const finalize = useFinalizeResume()
  const warnings = check.data?.warnings ?? []

  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <CircleCheck aria-hidden="true" />
        Finalizar
      </Button>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (next) finalize.reset()
          setOpen(next)
        }}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Finalizar o currículo?</DialogTitle>
            <DialogDescription>
              Depois disso você pode baixar o PDF. Se quiser mudar algo, é só editar e finalizar de
              novo.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3" aria-live="polite">
            {check.isFetching ? (
              <Skeleton className="h-16 w-full" />
            ) : check.isError ? (
              <div className="grid gap-2">
                <FormMessage error="Não foi possível conferir o texto agora. Dá para finalizar mesmo assim, mas releia antes." />
                <Button
                  variant="outline"
                  size="sm"
                  className="w-fit"
                  onClick={() => check.refetch()}
                >
                  Conferir de novo
                </Button>
              </div>
            ) : warnings.length > 0 ? (
              <>
                <p className="flex items-center gap-2 font-medium">
                  <TriangleAlert className="size-4 shrink-0 text-warning" aria-hidden="true" />
                  {warnings.length === 1
                    ? '1 ponto que o seu Perfil não confirma'
                    : `${warnings.length} pontos que o seu Perfil não confirma`}
                </p>
                <ul className="grid gap-3">
                  {warnings.map((warning) => (
                    <li
                      key={`${warning.section}-${warning.reason}-${warning.term}-${warning.text}`}
                      className="grid gap-1 border-l-2 pl-3"
                    >
                      <span className="text-muted-foreground text-xs">
                        {WARNING_SECTION_LABELS[warning.section]}: {warningReason(warning)}
                      </span>
                      <span className="text-pretty">{warning.text}</span>
                    </li>
                  ))}
                </ul>
                <p className="text-pretty text-muted-foreground">
                  Se está certo, pode finalizar. Na entrevista, vão perguntar sobre o que está aqui.
                </p>
              </>
            ) : (
              <p className="text-pretty text-muted-foreground">
                {resume.edited
                  ? 'Nada do que você mudou parece diferente do seu Perfil.'
                  : 'O texto é o que o Rumo já conferiu ao gerar.'}
              </p>
            )}
            <p className="text-pretty text-muted-foreground text-xs">{CHECK_LIMITS}</p>
            {finalize.error ? <FormMessage error={resumeErrorMessage(finalize.error)} /> : null}
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setOpen(false)
                onEdit()
              }}
            >
              Voltar a editar
            </Button>
            <Button
              disabled={finalize.isPending || check.isFetching}
              onClick={() => finalize.mutate(resume.id, { onSuccess: () => setOpen(false) })}
            >
              {finalize.isPending ? 'Finalizando…' : 'Finalizar currículo'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
