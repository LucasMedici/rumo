/**
 * Fills the technologies of every stored job (run after the skill catalog changes):
 *   pnpm --filter @rumo/api jobs:extract-skills
 */
import { loadEnv } from '../src/config/env.js'
import { createContainer } from '../src/container.js'

const container = createContainer(loadEnv())
try {
  const updated = await container.jobsService.refreshSkills((done) =>
    console.info(`${done} vagas analisadas…`),
  )
  console.info(`Pronto: ${updated} vagas com tecnologias atualizadas.`)
} finally {
  await container.dispose()
}
