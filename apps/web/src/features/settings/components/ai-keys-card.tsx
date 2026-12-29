'use client'

import type { AiConnection, AiProvider } from '@rumo/contracts'
import { ExternalLink, KeyRound } from 'lucide-react'
import { useState } from 'react'
import { ConfirmDelete } from '@/components/confirm-delete'
import { FormField } from '@/components/form/form-field'
import { FormMessage } from '@/components/form/form-message'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
import {
  aiErrorMessage,
  formatPriceInput,
  keyHintMessage,
  PRICING_PAGES,
  PROVIDER_LABELS,
  parsePrice,
} from '../ai-format'
import { useAiConnections, useAiModels, useConnectAi, useRemoveAi, useUpdateAi } from '../api'

const PROVIDER: AiProvider = 'openai'
const KEYS_PAGE = 'https://platform.openai.com/api-keys'

const dateTime = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' })

/**
 * "Chaves de API": the user's own key for an AI platform, used to generate the resumes. Only
 * OpenAI for now.
 */
export function AiKeysCard() {
  const { data, isPending, isError, refetch } = useAiConnections()
  const connection = data?.connections.find((entry) => entry.provider === PROVIDER)

  return (
    <Card>
      <CardContent className="grid gap-5">
        <div className="flex items-start gap-3">
          <KeyRound className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
          <div className="grid gap-1">
            <h3 className="font-medium">Chaves de API de IA</h3>
            <p className="text-pretty text-muted-foreground text-sm">
              Os currículos são gerados com a sua própria chave: o custo de cada geração é cobrado
              na sua conta da plataforma. A chave fica criptografada no Rumo e nunca é mostrada de
              novo.
            </p>
          </div>
        </div>

        {isPending ? (
          <Skeleton className="h-24 w-full" />
        ) : isError ? (
          <div className="flex items-center justify-between gap-3 rounded-lg border border-dashed p-4">
            <p className="text-muted-foreground text-sm">Não foi possível carregar as conexões.</p>
            <Button variant="outline" size="sm" onClick={() => refetch()}>
              Tentar de novo
            </Button>
          </div>
        ) : !data.available ? (
          <Alert>
            <AlertDescription>
              O servidor do Rumo ainda não tem a chave que protege as chaves de IA
              (AI_KEYS_ENCRYPTION_KEY). Sem ela não dá para conectar.
            </AlertDescription>
          </Alert>
        ) : (
          <ProviderRow connection={connection} />
        )}
      </CardContent>
    </Card>
  )
}

function ProviderRow({ connection }: { connection: AiConnection | undefined }) {
  const [replacing, setReplacing] = useState(false)
  const label = PROVIDER_LABELS[PROVIDER]

  return (
    <div className="grid gap-4 rounded-lg border p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="font-medium">{label}</span>
          {connection ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-accent px-2 py-0.5 text-accent-foreground text-xs">
              <span className="size-1.5 rounded-full bg-ring" aria-hidden="true" />
              Conectada
            </span>
          ) : (
            <span className="text-muted-foreground text-xs">Não conectada</span>
          )}
        </div>
        {connection ? (
          <span className="font-mono text-muted-foreground text-xs">{connection.keyHint}</span>
        ) : null}
      </div>

      {connection && !replacing ? (
        <ConnectedDetails connection={connection} onReplace={() => setReplacing(true)} />
      ) : (
        <KeyForm
          onDone={() => setReplacing(false)}
          onCancel={connection ? () => setReplacing(false) : undefined}
        />
      )}
    </div>
  )
}

function KeyForm({
  onDone,
  onCancel,
}: {
  onDone: () => void
  onCancel?: (() => void) | undefined
}) {
  const connect = useConnectAi(PROVIDER)
  const [key, setKey] = useState('')
  const hint = keyHintMessage(key)

  return (
    <form
      className="grid gap-3"
      noValidate
      onSubmit={async (event) => {
        event.preventDefault()
        try {
          await connect.mutateAsync(key.trim())
          setKey('')
          onDone()
        } catch {
          // shown below from connect.error
        }
      }}
    >
      {connect.isError ? <FormMessage error={aiErrorMessage(connect.error)} /> : null}
      <FormField
        name="apiKey"
        label="Chave de API"
        type="password"
        autoComplete="off"
        spellCheck={false}
        placeholder="sk-proj-…"
        value={key}
        onChange={(event) => setKey(event.target.value)}
        hint={hint?.text ?? 'Cole aqui a chave criada na sua conta da OpenAI.'}
        errors={hint && !hint.supported ? [hint.text] : undefined}
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <a
          href={KEYS_PAGE}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-ring text-sm hover:underline"
        >
          Onde criar a chave
          <ExternalLink className="size-3.5" aria-hidden="true" />
        </a>
        <div className="flex gap-2">
          {onCancel ? (
            <Button type="button" variant="outline" onClick={onCancel}>
              Cancelar
            </Button>
          ) : null}
          <Button
            type="submit"
            disabled={connect.isPending || key.trim().length < 20 || hint?.supported === false}
          >
            {connect.isPending ? 'Testando a chave…' : 'Testar e salvar'}
          </Button>
        </div>
      </div>
    </form>
  )
}

function ConnectedDetails({
  connection,
  onReplace,
}: {
  connection: AiConnection
  onReplace: () => void
}) {
  const models = useAiModels(PROVIDER, true)
  const setModel = useUpdateAi(PROVIDER)
  const remove = useRemoveAi(PROVIDER)
  const error = models.error ?? setModel.error

  return (
    <div className="grid gap-4">
      {error ? <FormMessage error={aiErrorMessage(error)} /> : null}
      <p className="text-muted-foreground text-sm">
        Chave aceita pela OpenAI em {dateTime.format(new Date(connection.verifiedAt))}.
      </p>

      <div className="grid gap-2">
        <label htmlFor="ai-model" className="font-medium text-sm">
          Modelo para os currículos
        </label>
        {models.isPending ? (
          <Skeleton className="h-8 w-full" />
        ) : (
          <select
            id="ai-model"
            value={connection.model ?? ''}
            disabled={setModel.isPending || !models.data}
            onChange={(event) => setModel.mutate({ model: event.target.value })}
            aria-describedby="ai-model-hint"
            className={cn(
              'h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50 dark:bg-input/30',
            )}
          >
            {connection.model === null ? <option value="">Escolha um modelo</option> : null}
            {(models.data?.models ?? []).map((model) => (
              <option key={model.id} value={model.id}>
                {model.id}
              </option>
            ))}
          </select>
        )}
        <p id="ai-model-hint" className="text-pretty text-muted-foreground text-sm">
          {connection.model === null
            ? 'Escolha um modelo para poder gerar currículos. '
            : 'Os modelos que a sua chave alcança, dos mais novos para os mais antigos. '}
          O preço muda bastante de um para outro: confira na{' '}
          <a
            href={PRICING_PAGES[PROVIDER]}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-ring hover:underline"
          >
            página de preços da OpenAI
            <ExternalLink className="size-3.5" aria-hidden="true" />
          </a>
          .
        </p>
      </div>

      {connection.model ? (
        // Keyed by model: each model has its own prices (a new one starts empty).
        <PricesForm key={connection.model} connection={connection} />
      ) : null}

      <div className="flex flex-wrap justify-end gap-2">
        <ConfirmDelete
          label="Remover chave"
          title="Remover a chave da OpenAI?"
          description="O Rumo apaga a chave, o modelo escolhido e os preços. Para gerar currículos de novo, você vai precisar da chave completa. Os currículos prontos continuam aqui."
          confirmLabel="Remover"
          pendingLabel="Removendo…"
          pending={remove.isPending}
          error={remove.error ? aiErrorMessage(remove.error) : undefined}
          onConfirm={() =>
            remove.mutateAsync().then(
              () => true,
              () => false,
            )
          }
        />
        <Button variant="outline" onClick={onReplace}>
          Trocar chave
        </Button>
      </div>
    </div>
  )
}

/**
 * The chosen model's prices, typed by the user from the platform's pricing page (the APIs don't
 * return them). With both, each resume shows what it cost.
 */
function PricesForm({ connection }: { connection: AiConnection }) {
  const update = useUpdateAi(PROVIDER)
  const [input, setInput] = useState(formatPriceInput(connection.inputPrice))
  const [output, setOutput] = useState(formatPriceInput(connection.outputPrice))
  const inputPrice = parsePrice(input)
  const outputPrice = parsePrice(output)
  const invalid = 'Use só números, como 0,10.'
  const unchanged = inputPrice === connection.inputPrice && outputPrice === connection.outputPrice

  return (
    <form
      className="grid gap-3 rounded-lg bg-muted/40 p-3"
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        if (inputPrice === undefined || outputPrice === undefined) return
        update.mutate({ inputPrice, outputPrice })
      }}
    >
      <div className="grid gap-1">
        <p className="font-medium text-sm">Preço do {connection.model}</p>
        <p className="text-pretty text-muted-foreground text-sm">
          Em dólares por 1 milhão de tokens, como aparece na página de preços. Com os dois, cada
          currículo mostra quanto custou.
        </p>
      </div>
      {update.isError ? <FormMessage error={aiErrorMessage(update.error)} /> : null}
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField
          name="inputPrice"
          label="Entrada (input)"
          inputMode="decimal"
          placeholder="0,10"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          errors={inputPrice === undefined ? [invalid] : undefined}
        />
        <FormField
          name="outputPrice"
          label="Saída (output)"
          inputMode="decimal"
          placeholder="0,50"
          value={output}
          onChange={(event) => setOutput(event.target.value)}
          errors={outputPrice === undefined ? [invalid] : undefined}
        />
      </div>
      <div className="flex items-center justify-end gap-3">
        {unchanged && connection.inputPrice !== null && connection.outputPrice !== null ? (
          <span className="text-muted-foreground text-sm">Preços salvos</span>
        ) : null}
        <Button
          type="submit"
          variant="outline"
          disabled={
            update.isPending || unchanged || inputPrice === undefined || outputPrice === undefined
          }
        >
          {update.isPending ? 'Salvando…' : 'Salvar preços'}
        </Button>
      </div>
    </form>
  )
}
