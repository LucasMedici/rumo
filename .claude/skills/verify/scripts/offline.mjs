/**
 * Loaded in the API process before its code (`--import`), only by the verify skill. Nothing leaves
 * the machine: job sources and OpenAI answer with made-up data, any other host is an error.
 */
const realFetch = globalThis.fetch
const LOCAL = new Set(['localhost', '127.0.0.1'])

const daysAgo = (days) => new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 19)
const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

const remotiveJob = (id, title, company, days, description) => ({
  id,
  url: `https://remotive.com/remote-jobs/software-dev/verify-${id}`,
  title,
  company_name: company,
  job_type: 'full_time',
  publication_date: daysAgo(days),
  candidate_required_location: 'Worldwide',
  salary: '$80k - $100k',
  description: `<p>${description}</p><script>window.__xss = true</script>`,
})

const REMOTIVE_JOBS = [
  remotiveJob(
    900001,
    'Senior Backend Engineer (Node.js)',
    'Acme Verify',
    1,
    'We are looking for an engineer with Node.js, TypeScript and PostgreSQL. You will build the APIs of our platform with the team.',
  ),
  remotiveJob(
    900002,
    'Backend Developer Python',
    'Beta Verify',
    2,
    'You will work with Python, Django and AWS on our data products.',
  ),
  // Must not be saved: matches no search / published too long ago.
  remotiveJob(900003, 'Registered Nurse', 'Clinic Verify', 1, 'Care for patients.'),
  remotiveJob(900004, 'Backend Engineer Legacy', 'Old Verify', 60, 'Node.js and MySQL.'),
]

const GITHUB_ISSUE = {
  number: 900010,
  html_url: 'https://github.com/backend-br/vagas/issues/900010',
  title: '[Remoto] Desenvolvedor Backend Node.js Pleno na Gama Verify',
  body: '## Descrição da vaga\n\nBuscamos uma pessoa com Node.js, NestJS e PostgreSQL para o nosso time.',
  created_at: `${daysAgo(1)}Z`,
  labels: [{ name: 'Pleno' }, { name: 'Remoto' }],
}

/** First "experiences" list anywhere in the prompt's data. */
function findExperiences(value) {
  if (!value || typeof value !== 'object') return null
  if (Array.isArray(value.experiences)) return value.experiences
  for (const child of Object.values(value)) {
    const found = findExperiences(child)
    if (found) return found
  }
  return null
}

/** Rewrites the profile, plus one sentence with a number that is not there (must be discarded). */
function resumeAnswer(request) {
  const input = typeof request.input === 'string' ? request.input : JSON.stringify(request.input)
  const experiences = findExperiences(JSON.parse(input.slice(input.indexOf('{')))) ?? []
  const text = JSON.stringify({
    headline: '',
    summary: 'Backend engineer focused on APIs. Increased revenue by 987% in one year.',
    experiences: experiences.map((experience) => ({
      id: experience.id,
      title: experience.title,
      highlights: experience.sources.map((source) => ({ source: source.index, text: source.text })),
    })),
    projects: [],
    notes: ['Nota de teste da IA simulada.'],
  })
  return {
    status: 'completed',
    output: [{ type: 'message', content: [{ type: 'output_text', text }] }],
    usage: { input_tokens: 1000, output_tokens: 500 },
  }
}

function answer(url, init) {
  const authorization = new Headers(init?.headers).get('authorization') ?? ''
  switch (url.hostname) {
    case 'remotive.com':
      return json({ jobs: REMOTIVE_JOBS })
    case 'himalayas.app':
    case 'jobicy.com':
    case 'boards-api.greenhouse.io':
    case 'api.ashbyhq.com':
      return json({ jobs: [] })
    case 'api.lever.co':
      return json([])
    case 'hn.algolia.com':
      return json({ hits: [], children: [] })
    case 'api.github.com':
      return json(url.pathname === '/repos/backend-br/vagas/issues' ? [GITHUB_ISSUE] : [])
    case 'api.openai.com':
      if (!authorization.endsWith('verify-valid-key-0001')) {
        return json({ error: { code: 'invalid_api_key' } }, 401)
      }
      return url.pathname === '/v1/models'
        ? json({ data: [{ id: 'gpt-9-verify' }] })
        : json(resumeAnswer(JSON.parse(init.body)))
    default:
      return null
  }
}

globalThis.fetch = async (input, init) => {
  const url = new URL(typeof input === 'string' || input instanceof URL ? input : input.url)
  if (LOCAL.has(url.hostname)) return realFetch(input, init)
  const response = answer(url, init)
  if (response) return response
  console.error(`VERIFY-BLOCKED ${url.hostname}`)
  throw new TypeError(`verify: no internet access (${url.hostname})`)
}
