'use client'

import type { UpdateProfileInput } from '@rumo/contracts'
import { useState } from 'react'
import { ConfirmDelete } from '@/components/confirm-delete'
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
import { cn } from '@/lib/utils'
import { useUpdateProfile } from '../api'

/**
 * Saves one section of the profile from a dialog. `save` resolves to true when it worked (the
 * dialog closes); the error message is shown inside the dialog.
 */
export function useSaveSection() {
  const update = useUpdateProfile()
  const [error, setError] = useState<string>()
  async function save(input: UpdateProfileInput): Promise<boolean> {
    setError(undefined)
    try {
      await update.mutateAsync(input)
      return true
    } catch {
      setError('Não foi possível salvar agora. Tente novamente.')
      return false
    }
  }
  return { save, pending: update.isPending, error, setError }
}

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  /** Validates and saves; returns true to close the dialog. */
  onSubmit: (data: FormData) => Promise<boolean>
  pending: boolean
  error?: string | undefined
  /** Shown for existing items: asks once more before deleting. */
  onDelete?: (() => Promise<boolean>) | undefined
  deleteLabel?: string
  wide?: boolean
  children: React.ReactNode
}

/** The dialog every profile section edits in: form, "Excluir" (asks first), Cancelar/Salvar. */
export function SectionDialog({
  open,
  onOpenChange,
  title,
  description,
  onSubmit,
  pending,
  error,
  onDelete,
  deleteLabel = 'Excluir',
  wide,
  children,
}: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn('max-h-[90dvh] overflow-y-auto', wide ? 'sm:max-w-2xl' : 'sm:max-w-xl')}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description ? <DialogDescription>{description}</DialogDescription> : null}
        </DialogHeader>
        <form
          className="grid gap-5"
          noValidate
          onSubmit={async (event) => {
            event.preventDefault()
            if (await onSubmit(new FormData(event.currentTarget))) onOpenChange(false)
          }}
        >
          <FormMessage error={error} />
          {children}
          <DialogFooter className="sm:justify-between">
            {onDelete ? (
              <ConfirmDelete
                label={deleteLabel}
                title={`${deleteLabel}?`}
                description="Sai do seu Perfil e não entra nos próximos currículos. Os que você já gerou não mudam."
                confirmLabel="Excluir"
                pendingLabel="Excluindo…"
                pending={pending}
                error={error}
                onConfirm={async () => {
                  const deleted = await onDelete()
                  if (deleted) onOpenChange(false)
                  return deleted
                }}
              />
            ) : (
              <span />
            )}
            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={pending}>
                {pending ? 'Salvando…' : 'Salvar'}
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
