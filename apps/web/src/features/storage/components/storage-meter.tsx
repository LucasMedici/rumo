'use client'

import { Database } from 'lucide-react'
import Link from 'next/link'
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '@/components/ui/sidebar'
import { useStorage } from '../api'
import { formatBytes, formatPercent, usagePercent } from '../format'
import { UsageBar } from './usage-bar'

/** Sidebar footer: how full the database is. Opens the storage page. */
export function StorageMeter() {
  const { data } = useStorage()
  const used = data ? formatBytes(data.database.usedBytes) : '…'
  const limit = data ? formatBytes(data.database.limitBytes) : '…'
  const percent = data ? usagePercent(data.database.usedBytes, data.database.limitBytes) : 0
  const summary = data ? `Banco: ${used} de ${limit} (${formatPercent(percent)})` : 'Banco'

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <SidebarMenuButton
          size="lg"
          tooltip={summary}
          render={<Link href="/storage" aria-label={`Armazenamento. ${summary}`} />}
        >
          <Database aria-hidden="true" />
          <span className="grid min-w-0 flex-1 gap-1.5">
            <span className="flex items-baseline justify-between gap-2 text-xs">
              <span>Banco</span>
              <span className="text-muted-foreground tabular-nums">
                {used} / {limit}
              </span>
            </span>
            <UsageBar percent={percent} level={data?.level ?? 'ok'} label="Uso do banco" />
          </span>
        </SidebarMenuButton>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}
