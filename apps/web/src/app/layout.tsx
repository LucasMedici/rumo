import type { Metadata, Viewport } from 'next'
import './globals.css'
import { Geist } from 'next/font/google'
import { cn } from '@/lib/utils'
import { Providers } from './providers'

const geist = Geist({ subsets: ['latin'], variable: '--font-sans' })

export const metadata: Metadata = {
  title: 'Rumo',
  description: 'Rumo à sua próxima vaga.',
}

export const viewport: Viewport = {
  themeColor: '#161618',
  colorScheme: 'dark',
}

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    // Single dark theme for now: `dark` keeps the shadcn `dark:` variants on.
    <html lang="pt-BR" className={cn('dark font-sans', geist.variable)}>
      <body className="bg-background text-foreground antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
