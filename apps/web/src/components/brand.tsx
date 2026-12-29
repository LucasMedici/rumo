import Link from 'next/link'
import type { HOME_ROUTE } from '@/lib/routes'

export function Brand({ href = '/' }: { href?: '/' | typeof HOME_ROUTE }) {
  return (
    <Link href={href} className="font-semibold text-xl tracking-tight">
      Rumo
    </Link>
  )
}
