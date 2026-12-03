/**
 * Extracts the technologies of every stored job again. Run it after the skill catalog changes:
 *   pnpm --filter @rumo/api jobs:reprocess
 */
import { loadEnv } from '../src/config/env.js'
import { createContainer } from '../src/container.js'

const container = createContainer(loadEnv())
try {
  const updated = await container.jobsService.reprocessDerivedFields((done) =>
    console.info(`${done} vagas analisadas…`),
  )
  console.info(`Pronto: ${updated} vagas atualizadas.`)
} finally {
  await container.dispose()
}
