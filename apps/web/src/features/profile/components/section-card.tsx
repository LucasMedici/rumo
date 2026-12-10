import { Pencil, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'

type Props = {
  title: string
  description?: string
  /** "+" in the header (lists). */
  onAdd?: () => void
  addLabel?: string
  /** Pencil in the header (single-value sections, or editing the whole list). */
  onEdit?: () => void
  editLabel?: string
  children: React.ReactNode
}

/** One section of the profile (like LinkedIn's): title, quick actions and the content. */
export function SectionCard({
  title,
  description,
  onAdd,
  addLabel,
  onEdit,
  editLabel,
  children,
}: Props) {
  return (
    <Card>
      <CardContent className="grid gap-4">
        <div className="flex items-start justify-between gap-3">
          <div className="grid gap-1">
            <h2 className="font-semibold text-lg tracking-tight">{title}</h2>
            {description ? (
              <p className="text-pretty text-muted-foreground text-sm">{description}</p>
            ) : null}
          </div>
          <div className="-mt-1 -mr-2 flex shrink-0 gap-1">
            {onAdd ? (
              <Button variant="ghost" size="icon" onClick={onAdd} aria-label={addLabel}>
                <Plus aria-hidden="true" />
              </Button>
            ) : null}
            {onEdit ? (
              <Button variant="ghost" size="icon" onClick={onEdit} aria-label={editLabel}>
                <Pencil aria-hidden="true" />
              </Button>
            ) : null}
          </div>
        </div>
        {children}
      </CardContent>
    </Card>
  )
}

/** What a section shows while empty, with the button that fills it. */
export function EmptySection({
  text,
  actionLabel,
  onAction,
}: {
  text: string
  actionLabel: string
  onAction: () => void
}) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-lg border border-dashed p-4">
      <p className="text-pretty text-muted-foreground text-sm">{text}</p>
      <Button variant="outline" size="sm" onClick={onAction}>
        <Plus aria-hidden="true" />
        {actionLabel}
      </Button>
    </div>
  )
}

/** An item of a list section (experience, education…) with its own edit button. */
export function SectionItem({
  editLabel,
  onEdit,
  children,
}: {
  editLabel: string
  onEdit: () => void
  children: React.ReactNode
}) {
  return (
    <li className="flex items-start gap-3 border-t pt-4 first:border-t-0 first:pt-0">
      <div className="grid min-w-0 flex-1 gap-1.5">{children}</div>
      <Button
        variant="ghost"
        size="icon-sm"
        className="-mr-1 shrink-0"
        onClick={onEdit}
        aria-label={editLabel}
      >
        <Pencil aria-hidden="true" />
      </Button>
    </li>
  )
}
