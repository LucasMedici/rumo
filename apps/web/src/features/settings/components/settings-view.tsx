import { ChevronRight, Database } from 'lucide-react'
import Link from 'next/link'
import { Card, CardContent } from '@/components/ui/card'
import { AiKeysCard } from './ai-keys-card'

export function SettingsView() {
  return (
    <div className="grid gap-8">
      <div>
        <h1 className="text-balance font-semibold text-2xl tracking-tight">Configurações</h1>
        <p className="text-pretty text-muted-foreground text-sm">
          Conexões com outras plataformas e o uso do banco de dados.
        </p>
      </div>

      <section aria-labelledby="connections" className="grid gap-3">
        <h2 id="connections" className="font-semibold text-lg tracking-tight">
          Conexões
        </h2>
        <AiKeysCard />
      </section>

      <section aria-labelledby="data" className="grid gap-3">
        <h2 id="data" className="font-semibold text-lg tracking-tight">
          Dados
        </h2>
        <Card className="relative transition-colors hover:bg-muted/40">
          <CardContent className="flex items-center gap-3">
            <Database className="size-5 shrink-0 text-primary" aria-hidden="true" />
            <div className="grid flex-1 gap-0.5">
              <Link href="/storage" className="font-medium after:absolute after:inset-0">
                Armazenamento
              </Link>
              <p className="text-muted-foreground text-sm">
                Quanto do banco as vagas ocupam e o botão para liberar espaço.
              </p>
            </div>
            <ChevronRight className="size-4 text-muted-foreground" aria-hidden="true" />
          </CardContent>
        </Card>
      </section>
    </div>
  )
}
