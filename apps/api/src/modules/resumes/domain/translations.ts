import type { ResumeLanguage } from '@rumo/contracts'

// Degrees, fields of study and spoken languages are facts: they come from the profile and are
// translated by these tables, never by the AI (which turned a bachelor's into a master's). What
// isn't here goes to the resume exactly as the user wrote it.

/** One term: how it is written in each language (the first form is the one used), plus synonyms. */
type Term = Record<ResumeLanguage, [string, ...string[]]>

const term = (pt: string | [string, ...string[]], en: string | [string, ...string[]]): Term => ({
  pt: typeof pt === 'string' ? [pt] : pt,
  en: typeof en === 'string' ? [en] : en,
})

const DEGREES: Term[] = [
  term('Ensino médio', ['High school', 'High school diploma']),
  term(['Curso técnico', 'Técnico', 'Ensino técnico'], ['Technical course', 'Technical diploma']),
  term(['Tecnólogo', 'Tecnóloga', 'Superior de tecnologia'], 'Technologist degree'),
  term(
    ['Bacharelado', 'Bacharel'],
    ["Bachelor's degree", "Bachelor's", 'Bachelor', 'Bachelor degree', 'Bachelors degree'],
  ),
  term(['Bacharelado', 'Bacharelado em ciências'], ['Bachelor of Science', 'BSc', 'B.Sc.']),
  term('Licenciatura', 'Teaching degree'),
  term(['Graduação', 'Ensino superior'], 'Undergraduate degree'),
  term(['Pós-graduação', 'Pós-graduação lato sensu'], 'Postgraduate program'),
  term('Especialização', 'Specialization'),
  term('MBA', 'MBA'),
  term('Mestrado', ["Master's degree", "Master's", 'Master', 'Master degree', 'Masters degree']),
  term('Mestrado', ['Master of Science', 'MSc', 'M.Sc.']),
  term('Mestrado profissional', "Professional master's degree"),
  term('Doutorado', ['Doctorate', 'PhD', 'Ph.D.', 'Doctoral degree']),
  term(['Pós-doutorado', 'Pós-doc'], ['Postdoctorate', 'Postdoc']),
]

const FIELDS: Term[] = [
  // Computing
  term(['Ciência da Computação', 'Ciências da Computação'], 'Computer Science'),
  term(['Engenharia de Software'], 'Software Engineering'),
  term(['Engenharia da Computação', 'Engenharia de Computação'], 'Computer Engineering'),
  term('Sistemas de Informação', 'Information Systems'),
  term('Análise e Desenvolvimento de Sistemas', 'Systems Analysis and Development'),
  term('Desenvolvimento de Sistemas', 'Systems Development'),
  term('Desenvolvimento de Software', 'Software Development'),
  term('Desenvolvimento Web', 'Web Development'),
  term('Sistemas para Internet', 'Internet Systems'),
  term('Tecnologia da Informação', 'Information Technology'),
  term('Gestão da Tecnologia da Informação', 'Information Technology Management'),
  term('Processamento de Dados', 'Data Processing'),
  term('Informática', 'Computing'),
  term(['Redes de Computadores', 'Redes'], 'Computer Networks'),
  term('Segurança da Informação', 'Information Security'),
  term(['Banco de Dados', 'Bancos de Dados'], 'Databases'),
  term('Ciência de Dados', 'Data Science'),
  term('Engenharia de Dados', 'Data Engineering'),
  term('Inteligência Artificial', 'Artificial Intelligence'),
  term('Aprendizado de Máquina', 'Machine Learning'),
  term('Arquitetura de Software', 'Software Architecture'),
  term('Computação em Nuvem', 'Cloud Computing'),
  term('Jogos Digitais', 'Digital Games'),
  // Engineering and sciences
  term('Engenharia Elétrica', 'Electrical Engineering'),
  term('Engenharia Eletrônica', 'Electronic Engineering'),
  term('Engenharia Mecânica', 'Mechanical Engineering'),
  term('Engenharia Mecatrônica', 'Mechatronics Engineering'),
  term('Engenharia Civil', 'Civil Engineering'),
  term('Engenharia Química', 'Chemical Engineering'),
  term('Engenharia Ambiental', 'Environmental Engineering'),
  term('Engenharia de Produção', 'Production Engineering'),
  term('Engenharia de Telecomunicações', 'Telecommunications Engineering'),
  term('Engenharia de Controle e Automação', 'Control and Automation Engineering'),
  term('Eletrônica', 'Electronics'),
  term('Eletrotécnica', 'Electrical Technology'),
  term('Mecatrônica', 'Mechatronics'),
  term('Automação Industrial', 'Industrial Automation'),
  term('Matemática', 'Mathematics'),
  term('Matemática Aplicada', 'Applied Mathematics'),
  term('Estatística', 'Statistics'),
  term('Física', 'Physics'),
  term('Química', 'Chemistry'),
  term(['Biologia', 'Ciências Biológicas'], 'Biology'),
  term('Geografia', 'Geography'),
  term('Geologia', 'Geology'),
  // Business, humanities and design
  term(['Administração', 'Administração de Empresas'], 'Business Administration'),
  term('Gestão de Projetos', 'Project Management'),
  term('Gestão de Negócios', 'Business Management'),
  term(['Economia', 'Ciências Econômicas'], 'Economics'),
  term(['Ciências Contábeis', 'Contabilidade'], 'Accounting'),
  term('Logística', 'Logistics'),
  term('Recursos Humanos', 'Human Resources'),
  term('Marketing', 'Marketing'),
  term('Publicidade e Propaganda', 'Advertising'),
  term('Jornalismo', 'Journalism'),
  term('Direito', 'Law'),
  term('Psicologia', 'Psychology'),
  term('Pedagogia', 'Pedagogy'),
  term('Filosofia', 'Philosophy'),
  term('História', 'History'),
  term('Design', 'Design'),
  term('Design Gráfico', 'Graphic Design'),
  term('Design de Interação', 'Interaction Design'),
  term('Arquitetura e Urbanismo', 'Architecture and Urban Planning'),
]

const LANGUAGES: Term[] = [
  term('Português', 'Portuguese'),
  term(
    ['Português (Brasil)', 'Português brasileiro', 'Português do Brasil'],
    ['Portuguese (Brazil)', 'Brazilian Portuguese'],
  ),
  term('Inglês', 'English'),
  term(['Espanhol', 'Castelhano'], 'Spanish'),
  term('Francês', 'French'),
  term('Alemão', 'German'),
  term('Italiano', 'Italian'),
  term('Holandês', 'Dutch'),
  term('Sueco', 'Swedish'),
  term('Norueguês', 'Norwegian'),
  term('Dinamarquês', 'Danish'),
  term('Finlandês', 'Finnish'),
  term('Polonês', 'Polish'),
  term('Tcheco', 'Czech'),
  term('Húngaro', 'Hungarian'),
  term('Romeno', 'Romanian'),
  term('Ucraniano', 'Ukrainian'),
  term('Russo', 'Russian'),
  term('Grego', 'Greek'),
  term('Turco', 'Turkish'),
  term('Hebraico', 'Hebrew'),
  term('Árabe', 'Arabic'),
  term('Hindi', 'Hindi'),
  term('Japonês', 'Japanese'),
  term('Coreano', 'Korean'),
  term('Chinês', 'Chinese'),
  term('Mandarim', ['Mandarin', 'Mandarin Chinese']),
  term('Catalão', 'Catalan'),
  term('Esperanto', 'Esperanto'),
  term(['Libras', 'Língua Brasileira de Sinais'], 'Brazilian Sign Language (Libras)'),
]

/** Case, accents, spacing and the kind of apostrophe don't matter when looking a term up. */
const lookupKey = (text: string) =>
  text
    .normalize('NFKD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[’`´]/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()

type Table = Map<string, Term>

/** Every written form → its term; the first term listed wins a repeated form. */
function tableOf(terms: Term[]): Table {
  const table: Table = new Map()
  for (const entry of terms) {
    for (const form of [...entry.pt, ...entry.en]) {
      const key = lookupKey(form)
      if (!table.has(key)) table.set(key, entry)
    }
  }
  return table
}

const degrees = tableOf(DEGREES)
const fields = tableOf(FIELDS)
const languages = tableOf(LANGUAGES)

/** A text of the profile in the resume's language; `known` is false when it went as written. */
export type Translation = { text: string; known: boolean }

function lookUp(table: Table, text: string, language: ResumeLanguage): Translation {
  const entry = table.get(lookupKey(text))
  if (!entry) return { text, known: false }
  // Already in the resume's language: the user's own wording stays.
  const own = entry[language].some((form) => lookupKey(form) === lookupKey(text))
  return { text: own ? text : entry[language][0], known: true }
}

/** "Bacharelado" → "Bachelor's degree", also with the field: "Bacharelado em Ciência da Computação". */
export function translateDegree(text: string, language: ResumeLanguage): Translation {
  const whole = lookUp(degrees, text, language)
  if (whole.known) return whole
  const parts = text.match(/^(.+?)\s+(?:em|in)\s+(.+)$/i)
  if (!parts?.[1] || !parts[2]) return whole
  const degree = lookUp(degrees, parts[1], language)
  const field = lookUp(fields, parts[2], language)
  // Half a translation reads worse than the original.
  if (!degree.known || !field.known) return whole
  return { text: `${degree.text} ${language === 'pt' ? 'em' : 'in'} ${field.text}`, known: true }
}

export function translateField(text: string, language: ResumeLanguage): Translation {
  return lookUp(fields, text, language)
}

export function translateSpokenLanguage(text: string, language: ResumeLanguage): Translation {
  return lookUp(languages, text, language)
}
