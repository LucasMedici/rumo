'use client'

import { Trash2 } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'

type Props = {
  /** Text of the button that opens the confirmation ("Apagar"). */
  label: string
  /** The question ("Apagar este currículo?"). */
  title: string
  /** What is lost. */
  description: string
  /** Text of the button that deletes. */
  confirmLabel: string
  pendingLabel: string
  pending: boolean
  /** Deletes; resolves to false when it failed (the dialog stays open, with the error). */
  onConfirm: () => Promise<boolean>
  error?: string | undefined
  /** Instead of the bin, when nothing is deleted for good. */
  icon?: ReactNode
}

/** Delete button that says what will be lost and asks before deleting. */
export function ConfirmDelete({
  label,
  title,
  description,
  confirmLabel,
  pendingLabel,
  pending,
  onConfirm,
  error,
  icon = <Trash2 aria-hidden="true" />,
}: Props) {
  const [open, setOpen] = useState(false)

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger render={<Button type="button" variant="ghost" disabled={pending} />}>
        {icon}
        {label}
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        {error ? <p className="text-destructive text-sm">{error}</p> : null}
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            type="button"
            variant="destructive"
            disabled={pending}
            onClick={async () => {
              if (await onConfirm()) setOpen(false)
            }}
          >
            {pending ? pendingLabel : confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
