/** Rumo's main flow, clicked like a user would. Each step says what the user should see. */
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { stripVTControlCharacters } from 'node:util'

const PAGES = [
  ['/discover', 'Descobrir'],
  ['/jobs', 'Minhas vagas'],
  ['/searches', 'Filtros de busca'],
  ['/resumes', 'Currículos'],
  ['/profile', 'Perfil'],
  ['/settings', 'Configurações'],
  ['/storage', 'Armazenamento'],
]
const PRIVATE_API = [
  '/me',
  '/jobs',
  '/discover',
  '/searches',
  '/searches/runs/latest',
  '/company-boards',
  '/profile',
  '/resumes',
  '/ai/connections',
  '/storage',
  '/storage/cleanup',
]
const VALID_KEY = 'sk-proj-verify-valid-key-0001'
const NODE_JOB = 'Senior Backend Engineer (Node.js)'
const PYTHON_JOB = 'Backend Developer Python'
const NODE_COMPANY = 'Acme Verify'
const OTHER_JOB = 'Desenvolvedor Backend Node.js Pleno'

/** Reads the exported resume like a tracking system does (a test dependency of the API). */
const pdfReader = createRequire(
  new URL('../../../../apps/api/package.json', import.meta.url),
).resolve('pdfjs-dist/legacy/build/pdf.mjs')

export async function runFlow({ chromium, web, api, users, password, out, apiLog }) {
  const browser = await chromium.launch()
  const problems = []
  let passed = 0
  let failed = 0

  /** A browser of its own (cookies included). Other sites get a blank page: no internet. */
  async function openBrowser(options = {}) {
    const context = await browser.newContext({
      baseURL: web,
      locale: 'pt-BR',
      timezoneId: 'America/Sao_Paulo',
      viewport: { width: 1440, height: 900 },
      ...options,
    })
    await context.route(
      (target) => target.hostname !== 'localhost',
      (route) => route.fulfill({ contentType: 'text/html', body: '<h1>site externo</h1>' }),
    )
    context.setDefaultTimeout(5_000)
    context.setDefaultNavigationTimeout(30_000) // the first visit to a page compiles it
    // Next's own dev badge sits on top of the user menu.
    await context.addInitScript(() => {
      const hide = () => {
        const style = document.createElement('style')
        style.textContent = 'nextjs-portal { display: none }'
        document.head.append(style)
      }
      document.addEventListener('DOMContentLoaded', hide)
    })
    const page = await context.newPage()
    page.on('pageerror', (error) =>
      problems.push(`erro na página ${page.url()}: ${error.message.split('\n')[0]}`),
    )
    page.on('console', (message) => {
      // Failed requests are reported below, with the address.
      if (message.type() !== 'error' || message.text().startsWith('Failed to load')) return
      problems.push(`console em ${page.url()}: ${message.text().slice(0, 400)}`)
    })
    page.on('response', (response) => {
      if (response.status() >= 500) problems.push(`HTTP ${response.status()} em ${response.url()}`)
    })
    return page
  }

  const page = await openBrowser()

  async function step(name, action, target = page) {
    try {
      await action()
      passed++
      console.log(`ok      ${name}`)
    } catch (error) {
      failed++
      const shot = join(out, `falha-${failed}.png`)
      await target.screenshot({ path: shot, fullPage: true }).catch(() => undefined)
      const reason = stripVTControlCharacters(error instanceof Error ? error.message : `${error}`)
      console.log(`FALHOU  ${name}\n        ${reason.split('\n').slice(0, 4).join('\n        ')}`)
      console.log(`        tela: ${shot}`)
      // An open dialog would block every following step.
      await target.keyboard.press('Escape').catch(() => undefined)
    }
  }

  // Next keeps the previous pages in the document, hidden: only what is on screen counts.
  const shown = (locator) => locator.filter({ visible: true })
  const visible = (locator) => shown(locator).first().waitFor()
  const gone = (locator) => shown(locator).first().waitFor({ state: 'hidden' })
  const field = (name, scope = page) => shown(scope.locator(`#field-${name}`))
  const heading = (name, scope = page) => scope.getByRole('heading', { name, exact: true })
  const button = (name, scope = page) => scope.getByRole('button', { name, exact: true })
  const item = (title) => page.getByRole('link', { name: title, exact: true })

  async function signIn(target, user, next = '') {
    await target.goto(`/login${next ? `?next=${encodeURIComponent(next)}` : ''}`)
    await target.locator('#field-email').fill(user.email)
    await target.locator('#field-password').fill(password)
    await button('Entrar', target).click()
  }

  console.log('Sem login')
  await step('a página inicial abre e mostra a API online', async () => {
    await page.goto('/')
    await visible(heading('Rumo'))
    await visible(page.getByText('API online · banco conectado'))
  })
  await step('as páginas internas mandam para o login', async () => {
    for (const [path] of PAGES) {
      await page.goto(path)
      assert.equal(new URL(page.url()).pathname, '/login', `${path} abriu sem login`)
    }
  })
  await step('a API recusa quem não tem token ou tem um falso', async () => {
    for (const path of PRIVATE_API) {
      for (const headers of [{}, { Authorization: 'Bearer falso.falso.falso' }]) {
        const { status } = await fetch(`${api}${path}`, { headers })
        assert.equal(status, 401, `${path} respondeu ${status}`)
      }
    }
  })
  await step('o cadastro aponta senha curta', async () => {
    await page.goto('/signup')
    await page.locator('#field-name').fill('Teste')
    await page.locator('#field-email').fill('teste.verify@example.com')
    await page.locator('#field-password').fill('123')
    await page.locator('#field-confirmPassword').fill('123')
    await button('Criar conta').click()
    await visible(page.locator('#field-password-error'))
  })
  await step('senha errada é recusada com mensagem em português', async () => {
    await page.goto('/login')
    await page.locator('#field-email').fill(users.ana.email)
    await page.locator('#field-password').fill('senha-errada-123')
    await button('Entrar').click()
    await visible(page.getByText('E-mail ou senha incorretos.'))
  })

  console.log('\nEntrar e montar o Perfil')
  await step('entra e volta para a página que tinha pedido', async () => {
    await signIn(page, users.ana, '/profile')
    await page.waitForURL('**/profile')
    await visible(heading('Perfil'))
  })
  await step('adiciona uma experiência', async () => {
    await page.getByRole('button', { name: 'Adicionar experiência' }).first().click()
    const dialog = page.getByRole('dialog')
    await dialog.locator('#field-title').fill('Desenvolvedora Backend')
    await dialog.locator('#field-company').fill('Empresa Verify')
    await dialog.locator('#field-startDate').fill('2022-03')
    await dialog.getByLabel('Trabalho aqui atualmente').check()
    await dialog.locator('#field-highlights').fill('Criei APIs de pagamento em Node.js')
    await dialog.getByLabel('Tecnologias usadas').fill('Node')
    await dialog.getByRole('button', { name: 'Node.js', exact: true }).click()
    await button('Salvar', dialog).click()
    await gone(dialog)
    await visible(page.getByText('Criei APIs de pagamento em Node.js'))
  })
  await step('marca as competências', async () => {
    await button('Adicionar competências').click()
    const dialog = page.getByRole('dialog')
    for (const skill of ['Node.js', 'TypeScript', 'PostgreSQL']) {
      await dialog.getByLabel('Buscar tecnologia para adicionar').fill(skill)
      await dialog.getByRole('button', { name: skill, exact: true }).click()
    }
    await button('Salvar', dialog).click()
    await gone(dialog)
    await page.reload()
    await visible(page.getByText('PostgreSQL'))
  })

  console.log('\nBuscar vagas')
  await step('cria uma busca', async () => {
    await page.goto('/searches')
    await button('Criar primeira busca').click()
    const dialog = page.getByRole('dialog')
    await dialog.locator('#field-name').fill('Backend Verify')
    await dialog.locator('#field-includeTerms').fill('backend, node')
    await button('Criar busca', dialog).click()
    await gone(dialog)
    await visible(heading('Backend Verify'))
  })
  await step('"Buscar vagas" traz só o que combina com a busca', async () => {
    await page.goto('/discover')
    await button('Buscar vagas').click()
    await page.getByText('3 vagas novas').waitFor({ timeout: 45_000 })
    await visible(page.getByText('5 de 5 fontes'))
    await visible(item(NODE_JOB))
    await visible(item(PYTHON_JOB))
    assert.equal(await item('Registered Nurse').count(), 0, 'gravou vaga fora da busca')
    assert.equal(await item('Backend Engineer Legacy').count(), 0, 'gravou vaga de 60 dias')
  })
  await step('a vaga aberta mostra descrição, compatibilidade e fonte', async () => {
    await item(NODE_JOB).click()
    const panel = page.getByRole('region', { name: 'Vaga selecionada' })
    await visible(heading(NODE_JOB, panel))
    await visible(panel.getByText('You will build the APIs of our platform'))
    await visible(panel.getByRole('heading', { name: /^Compatibilidade/ }))
    await visible(panel.getByRole('link', { name: /Remotive/ }))
    const skills = (scope) => shown(scope.getByRole('list', { name: 'Tecnologias' }))
    await visible(skills(panel))
    const cards = page.getByRole('list', { name: 'Vagas encontradas' })
    assert.equal(await skills(cards).count(), 0, 'o cartão mostra as tecnologias')
    assert.equal(await page.evaluate('window.__xss'), undefined, 'script da vaga executou')
  })
  await step('o filtro por texto reduz a lista e fica na URL', async () => {
    await page.getByLabel('Buscar por cargo ou empresa').fill('python')
    await gone(item(NODE_JOB))
    await visible(item(PYTHON_JOB))
    await page.reload()
    await visible(item(PYTHON_JOB))
    assert.equal(await item(NODE_JOB).count(), 0, 'o filtro se perdeu ao recarregar')
    await button('Limpar').click()
    await visible(item(NODE_JOB))
  })
  await step('ordena por compatibilidade', async () => {
    await page.getByRole('button', { name: /Ordenar por/ }).click()
    await page.getByRole('menuitemradio', { name: 'Mais compatíveis' }).click()
    await page.waitForURL(/ordem=compatibilidade/)
    await gone(page.getByRole('menu')) // closes by itself
    await visible(page.getByRole('list', { name: 'Vagas encontradas' }).locator('h2'))
    const titles = await page
      .getByRole('list', { name: 'Vagas encontradas' })
      .locator('h2')
      .allTextContents()
    assert.equal(titles.at(-1), PYTHON_JOB, `ordem: ${titles.join(' | ')}`)
  })
  await step('descarta, desfaz e descarta de vez', async () => {
    const dismiss = page.getByRole('button', { name: `Descartar “${PYTHON_JOB}”` })
    await dismiss.click()
    await gone(item(PYTHON_JOB))
    await button('Desfazer').click()
    await visible(item(PYTHON_JOB))
    await dismiss.click()
    await gone(item(PYTHON_JOB))
    await page.reload()
    await visible(item(NODE_JOB))
    assert.equal(await item(PYTHON_JOB).count(), 0, 'a vaga descartada voltou')
  })

  console.log('\nCandidatar-se e acompanhar')
  await step('salva a vaga', async () => {
    await item(NODE_JOB).click()
    await page.getByRole('button', { name: `Salvar “${NODE_JOB}”` }).click()
    await visible(page.getByText('Acompanhamento', { exact: true }))
  })
  await step('"Candidatar-se" abre o site e, na volta, pergunta', async () => {
    const popup = page.waitForEvent('popup')
    await page.getByRole('link', { name: 'Candidatar-se' }).or(button('Candidatar-se')).click()
    const site = await popup
    assert.match(site.url(), /^https:\/\/remotive\.com\//)
    await page.waitForTimeout(600) // the app only listens for the return after 0.5 s
    await site.close()
    await page.bringToFront()
    // A headless browser has no window to focus: this is the event a real return fires.
    await page.evaluate(() => window.dispatchEvent(new Event('focus')))
    await button('Sim, candidatei').click()
    await visible(page.getByText('Marcada como “Candidatei”'))
    await page.screenshot({ path: join(out, 'tela-candidatei.png') })
  })
  await step('anotação não salva continua lá ao trocar de vaga, e o navegador avisa', async () => {
    const notes = shown(page.getByLabel('Anotações'))
    await notes.fill('Rascunho de teste')
    await visible(page.getByText('Ainda não salvo'))
    await item(OTHER_JOB).click()
    await gone(page.getByLabel('Anotações'))
    await item(NODE_JOB).click()
    await notes.waitFor()
    assert.equal(await notes.inputValue(), 'Rascunho de teste')
    await page.screenshot({ path: join(out, 'tela-rascunho.png') })
    const question = page.waitForEvent('dialog')
    page.evaluate(() => window.location.reload()).catch(() => undefined)
    const dialog = await question
    assert.equal(dialog.type(), 'beforeunload')
    await dialog.dismiss()
    assert.equal(await notes.inputValue(), 'Rascunho de teste')
  })
  await step('a anotação continua lá depois de recarregar', async () => {
    await page.getByLabel('Anotações').fill('Entrevista de teste na quinta')
    await button('Salvar anotações').click()
    await visible(page.getByText('Salvo', { exact: true }))
    await page.reload()
    await visible(page.getByLabel('Anotações'))
    assert.equal(await page.getByLabel('Anotações').inputValue(), 'Entrevista de teste na quinta')
  })
  let jobPath = ''
  await step('Minhas vagas mostra a candidatura', async () => {
    await page.goto('/jobs')
    await page.getByRole('button', { name: /^Candidatei/ }).click()
    await page.getByRole('link', { name: NODE_JOB }).click()
    await page.waitForURL(/\/jobs\/[0-9a-f-]{36}/)
    jobPath = new URL(page.url()).pathname
    await visible(heading(NODE_JOB))
  })

  console.log('\nImportar uma vaga à mão')
  await step('importar vazio aponta os campos obrigatórios', async () => {
    await page.goto('/jobs/new')
    await button('Importar vaga').click()
    for (const field of ['title', 'companyName', 'description']) {
      await visible(page.locator(`#field-${field}-error`))
    }
  })
  await step('recusa link que não é http(s)', async () => {
    await page.locator('#field-applyUrl').fill('javascript:alert(1)')
    await button('Importar vaga').click()
    await visible(page.locator('#field-applyUrl-error'))
  })
  await step('importa a vaga', async () => {
    await field('title').fill('Vaga Importada Verify')
    await field('companyName').fill('Delta Verify')
    await field('applyUrl').fill('https://example.com/vaga')
    await field('description').fill('Vaga de teste com Node.js e React.')
    await field('salaryMin').fill('8.000')
    await button('Importar vaga').click()
    await visible(heading('Vaga Importada Verify'))
    await visible(page.getByText(/R\$\s8\.000/))
  })
  await step('na edição, clicar no nome do campo leva ao campo', async () => {
    await shown(page.getByText('Editar', { exact: true })).click()
    await visible(heading('Editar vaga'))
    await field('title').waitFor()
    await shown(page.locator('label', { hasText: 'Cargo' })).click()
    const focused = await field('title').evaluate((input) => input === document.activeElement)
    assert.ok(focused, 'o clique em "Cargo" não leva ao campo')
  })
  await step('salva a edição e remove a vaga', async () => {
    await field('title').fill('Vaga Editada Verify')
    await shown(button('Salvar alterações')).click()
    await visible(heading('Vaga Editada Verify'))
    await shown(button('Remover da lista')).click()
    await button('Remover', page.getByRole('alertdialog')).click()
    await page.waitForURL('**/jobs')
    await visible(page.getByRole('link', { name: NODE_JOB }))
    await gone(page.getByText('Vaga Editada Verify'))
  })

  console.log('\nGerar currículo (IA simulada)')
  await step('sem chave de IA, explica o que falta', async () => {
    await page.goto(jobPath)
    await button('Gerar currículo').click()
    await visible(page.getByRole('link', { name: 'Ir para as Configurações' }))
  })
  await step('chave recusada pela OpenAI não é salva', async () => {
    await page.goto('/settings')
    await page.locator('#field-apiKey').fill('sk-proj-verify-wrong-key-0000')
    await button('Testar e salvar').click()
    await visible(page.getByRole('alert'))
    await visible(page.getByText('Não conectada'))
  })
  await step('conecta a chave, escolhe o modelo e informa o preço', async () => {
    await page.locator('#field-apiKey').fill(VALID_KEY)
    await button('Testar e salvar').click()
    await visible(page.getByText('Conectada', { exact: true }))
    assert.ok(!(await page.content()).includes(VALID_KEY), 'a chave inteira aparece na página')
    await page.getByLabel('Modelo para os currículos').selectOption('gpt-9-verify')
    await page.locator('#field-inputPrice').fill('1')
    await page.locator('#field-outputPrice').fill('2')
    await button('Salvar preços').click()
    await visible(page.getByText('Preços salvos'))
  })
  let resumePath = ''
  await step('gera o currículo e descarta o número inventado', async () => {
    await page.goto(jobPath)
    await button('Gerar currículo').click()
    await page.waitForURL(/\/resumes\/[0-9a-f-]{36}/)
    resumePath = new URL(page.url()).pathname
    await visible(heading(`Currículo para ${NODE_JOB}`))
    await visible(page.getByText('Criei APIs de pagamento em Node.js'))
    await visible(page.getByText('O Rumo descartou 1 trecho'))
    // Once: struck out in the check, never in the document.
    assert.equal(await page.getByText('987%').count(), 1, 'o número inventado está no currículo')
    await visible(page.getByText(/US\$\s0,002/))
  })

  await step('o currículo sai com o nome que o Perfil mostra', async () => {
    await visible(page.locator('main').getByText('Ana Verify'))
  })

  console.log('\nEditar, finalizar e baixar o currículo')
  const main = page.locator('main')
  /** Calls the API as the account signed in on `target`; the token comes from the page's own call. */
  async function callAs(target, method, path, body) {
    const request = target.waitForRequest((sent) => sent.url().startsWith(`${api}/resumes`))
    await target.goto('/resumes')
    const { authorization } = await (await request).allHeaders()
    return fetch(`${api}${path}`, {
      method,
      headers: { authorization, ...(body && { 'content-type': 'application/json' }) },
      ...(body && { body: JSON.stringify(body) }),
    })
  }
  await step('nasce rascunho e o PDF só libera depois de finalizar', async () => {
    await visible(main.getByText('Rascunho', { exact: true }))
    assert.ok(await button('Baixar PDF').isDisabled(), 'baixou sem finalizar')
    assert.equal((await callAs(page, 'GET', `${resumePath}/pdf`)).status, 409)
    await page.goto(resumePath)
  })
  await step('erro na edição aparece no campo e nada é salvo', async () => {
    await button('Editar').click()
    await field('fullName').fill('')
    await button('Salvar').click()
    await visible(page.getByText('Informe o nome.'))
    await page.screenshot({ path: join(out, 'tela-curriculo-editar.png'), fullPage: true })
    await field('fullName').fill('Ana Verify')
  })
  await step('edita textos, tópicos e competências', async () => {
    await field('summary').fill('Integração de sistemas, eficiência e 45% menos filas.')
    await button('Adicionar tópico').click()
    const topics = page.locator('textarea[name^="experiences.0.highlights."]')
    const last = (await topics.count()) - 1
    await topics.nth(last).fill('Tópico novo da Ana')
    for (let index = last; index > 0; index--) await button(`Subir tópico ${index + 1}`).click()
    assert.equal(await topics.first().inputValue(), 'Tópico novo da Ana')
    await page.getByLabel('Nova competência').fill('Comunicação')
    await page.getByLabel('Nova competência').press('Enter')
    await visible(main.getByText('Comunicação', { exact: true }))
  })
  await step('sair da página e voltar mantém a edição; recarregar avisa', async () => {
    await shown(page.getByRole('link', { name: 'Currículos', exact: true }))
      .first()
      .click()
    await visible(heading('Currículos'))
    await shown(page.locator(`a[href="${resumePath}"]`))
      .first()
      .click()
    await visible(field('summary'))
    assert.match(await field('summary').inputValue(), /45% menos filas/)
    const asked = page.waitForEvent('dialog')
    const reload = page.reload().catch(() => {})
    const dialog = await asked
    assert.equal(dialog.type(), 'beforeunload')
    await dialog.dismiss()
    await reload
    await visible(field('summary'))
  })
  await step('salva a edição', async () => {
    await button('Salvar').click()
    await visible(main.getByText(/Editado por você/))
    await visible(main.getByText('Tópico novo da Ana'))
    await page.reload()
    await visible(main.getByText('Tópico novo da Ana'))
  })
  await step('finalizar avisa do número que não está no Perfil, sem bloquear', async () => {
    await button('Finalizar').click()
    const dialog = page.getByRole('dialog')
    await visible(dialog.getByText(/o número 45 não está no seu Perfil/))
    await page.waitForTimeout(300) // opening animation
    await page.screenshot({ path: join(out, 'tela-curriculo-finalizar.png') })
    await button('Finalizar currículo', dialog).click()
    await gone(dialog)
    await visible(main.getByText('Finalizado', { exact: true }))
    await page.waitForTimeout(300) // the buttons fade in
    await page.screenshot({ path: join(out, 'tela-curriculo-finalizado.png'), fullPage: true })
  })
  await step('baixa o PDF, com nome certo e texto legível por máquina', async () => {
    const started = page.waitForEvent('download')
    await button('Baixar PDF').click()
    const download = await started
    const file = join(out, 'curriculo.pdf')
    await download.saveAs(file)
    assert.equal(download.suggestedFilename(), `Ana Verify - ${NODE_JOB} - ${NODE_COMPANY}.pdf`)
    const { getDocument } = await import(pdfReader)
    const pdf = await getDocument({ data: new Uint8Array(await readFile(file)), verbosity: 0 })
      .promise
    let text = ''
    for (let number = 1; number <= pdf.numPages; number++) {
      const { items } = await (await pdf.getPage(number)).getTextContent()
      text += items.map((item) => item.str + (item.hasEOL ? ' ' : '')).join('')
    }
    const order = [
      'Ana Verify',
      'eficiência e 45% menos filas',
      'Tópico novo da Ana',
      'Comunicação',
    ]
    const found = order.map((part) => text.indexOf(part))
    assert.ok(
      found.every((at, index) => at > (found[index - 1] ?? -1)),
      `ordem no PDF: ${found}`,
    )
  })
  await step('editar um finalizado volta a rascunho, e "Voltar ao original" desfaz', async () => {
    await button('Editar').click()
    await field('headline').fill('Outro título')
    await button('Salvar').click()
    await visible(main.getByText('Rascunho', { exact: true }))
    await button('Voltar ao original').click()
    await button('Voltar ao original', page.getByRole('alertdialog')).click()
    await gone(page.getByRole('alertdialog'))
    await gone(main.getByText('Tópico novo da Ana'))
    await gone(main.getByText(/Editado por você/))
  })
  await step('"Descartar alterações" pede confirmação e não salva', async () => {
    await button('Editar').click()
    await field('headline').fill('Título descartado')
    await button('Descartar alterações').click()
    await button('Descartar', page.getByRole('alertdialog')).click()
    await visible(button('Editar'))
    await gone(page.getByText('Título descartado'))
  })
  await step('no celular, o editor cabe na tela', async () => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.screenshot({ path: join(out, 'celular-curriculo.png'), fullPage: true })
    await button('Editar').click()
    await visible(field('fullName'))
    await page.screenshot({ path: join(out, 'celular-curriculo-editar.png'), fullPage: true })
    const extra = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    assert.ok(extra <= 0, `sobra ${extra}px na largura`)
    await button('Cancelar').click()
    await page.setViewportSize({ width: 1440, height: 900 })
  })

  console.log('\nTelas e celular')
  await step('todas as páginas do menu abrem sem erro', async () => {
    for (const [path, title] of PAGES) {
      await page.goto(path)
      await visible(heading(title))
      await page.waitForLoadState('networkidle')
      assert.equal(await page.getByText('Não foi possível').count(), 0, `${path} mostra erro`)
      await page.screenshot({ path: join(out, `tela${path.replaceAll('/', '-')}.png`) })
    }
  })
  await step('o logo leva a Descobrir, no computador e no celular', async () => {
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 844 })
      await page.goto('/jobs')
      await shown(page.getByRole('link', { name: 'Rumo', exact: true }))
        .first()
        .click()
      await page.waitForURL('**/discover')
    }
    await page.setViewportSize({ width: 1440, height: 900 })
  })
  await step('escolher o status fecha o menu', async () => {
    await page.goto(jobPath)
    await page.getByRole('button', { name: /Status da candidatura/ }).click()
    await page.getByRole('menuitemradio', { name: 'Em entrevista' }).click()
    await gone(page.getByRole('menu'))
    await visible(page.getByText('Em entrevista', { exact: true }))
  })
  await step('"Liberar espaço" pede confirmação', async () => {
    await page.goto('/storage')
    await button('Liberar espaço agora').click()
    await visible(page.getByRole('alertdialog').getByText('Nada para limpar'))
    await button('Cancelar').click()
  })
  await step('no celular nada passa da largura da tela', async () => {
    const wide = []
    await page.setViewportSize({ width: 390, height: 844 })
    for (const path of [...PAGES.map(([path]) => path), jobPath, resumePath, '/jobs/new']) {
      await page.goto(path)
      await page.waitForLoadState('networkidle')
      const extra = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      const name = path
        .slice(1)
        .replace(/\/[0-9a-f-]{36}/, '-detalhe')
        .replace('/', '-')
      await page.screenshot({ path: join(out, `celular-${name}.png`) })
      if (extra > 0) wide.push(`${name} passa ${extra}px`)
    }
    await page.setViewportSize({ width: 1440, height: 900 })
    assert.ok(wide.length === 0, wide.join(', '))
  })

  console.log('\nApagar pede confirmação')
  /** Opens the confirmation, cancels it, opens again and confirms. */
  async function confirmDelete(open, confirm) {
    const dialog = page.getByRole('alertdialog')
    await shown(button(open)).click()
    await page.waitForTimeout(300) // opening animation
    await page.screenshot({
      path: join(out, `tela-${open.toLowerCase().replaceAll(' ', '-')}.png`),
    })
    await button('Cancelar', dialog).click()
    await gone(dialog)
    await shown(button(open)).click()
    await button(confirm, dialog).click()
    await gone(dialog)
  }
  await step('experiência do Perfil', async () => {
    await page.goto('/profile')
    await page.getByRole('button', { name: /^Editar Desenvolvedora Backend/ }).click()
    await visible(page.getByRole('dialog').getByRole('button', { name: 'Fechar' }))
    await confirmDelete('Excluir experiência', 'Excluir')
    await gone(page.getByRole('dialog'))
    await gone(page.getByText('Criei APIs de pagamento em Node.js'))
  })
  await step('chave da OpenAI', async () => {
    await page.goto('/settings')
    await confirmDelete('Remover chave', 'Remover')
    await visible(page.getByText('Não conectada'))
  })

  console.log('\nOutra conta')
  const other = await openBrowser()
  await step(
    'não vê vaga, currículo, busca nem chave da primeira',
    async () => {
      await signIn(other, users.bia)
      await other.waitForURL('**/discover')
      await visible(heading('Nenhuma vaga encontrada ainda', other))
      await other.goto('/jobs')
      await visible(heading('Nenhuma vaga por aqui ainda', other))
      await other.goto('/searches')
      await visible(heading('Nenhuma busca ainda', other))
      await other.goto('/settings')
      await visible(other.getByText('Não conectada'))
      await other.goto(resumePath)
      await visible(heading('Currículo não encontrado', other))
      const answer = other.waitForResponse((response) => response.url() === `${api}${jobPath}`)
      await other.goto(jobPath)
      assert.equal((await answer).status(), 404, 'a vaga de outra conta abriu')
    },
    other,
  )
  await step(
    'não edita, finaliza nem baixa o currículo da primeira',
    async () => {
      const own = await callAs(page, 'GET', resumePath)
      assert.equal(own.status, 200)
      const { content } = await own.json()
      assert.equal((await callAs(page, 'POST', `${resumePath}/finalize`)).status, 200)
      for (const [method, path, body] of [
        ['PATCH', resumePath, { content }],
        ['POST', `${resumePath}/restore`],
        ['POST', `${resumePath}/finalize`],
        ['GET', `${resumePath}/check`],
        ['GET', `${resumePath}/pdf`],
      ]) {
        const { status } = await callAs(other, method, path, body)
        assert.equal(status, 404, `${method} ${path} respondeu ${status}`)
      }
      assert.equal((await callAs(page, 'GET', `${resumePath}/pdf`)).status, 200)
    },
    other,
  )
  await step('apaga o currículo, com confirmação', async () => {
    await page.goto(resumePath)
    await confirmDelete('Apagar', 'Apagar')
    await page.waitForURL('**/resumes')
    await visible(heading('Nenhum currículo ainda'))
  })
  await step('sair volta ao login e fecha as páginas internas', async () => {
    await page.goto('/jobs')
    await page.getByRole('button', { name: /Ana Verify/ }).click()
    await page.getByRole('menuitem', { name: 'Sair' }).click()
    await page.waitForURL('**/login')
    // The sign-in page reloads itself once to drop the previous account's data.
    await page.waitForEvent('load')
    await page.goto('/jobs')
    assert.equal(new URL(page.url()).pathname, '/login')
  })

  await browser.close()

  for (const line of apiLog().split('\n')) {
    if (/"level":(50|60)/.test(line) || line.startsWith('VERIFY-BLOCKED')) {
      problems.push(`log da API: ${line.slice(0, 400)}`)
    }
  }
  const unique = [...new Set(problems)]
  if (unique.length > 0) {
    console.log('\nErros que o usuário talvez não veja (console, HTTP 5xx, log da API)')
    for (const problem of unique) console.log(`-  ${problem}`)
  }
  console.log(`\n${passed} passos ok, ${failed} com falha, ${unique.length} erros escondidos`)
  console.log(`Telas e logs: ${out}`)
  return failed + unique.length
}
