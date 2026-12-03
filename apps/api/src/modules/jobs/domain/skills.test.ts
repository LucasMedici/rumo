import { describe, expect, it } from 'vitest'
import { extractSkills } from './skills.js'

describe('extractSkills (texts from real postings)', () => {
  it('finds the technologies of a Node.js back-end job, title first', () => {
    const skills = extractSkills(
      'Desenvolvedor(a) Back-end Pleno - Node.js',
      `Requisitos: experiência com NodeJS e TypeScript, APIs RESTful, PostgreSQL e Redis.
       Diferenciais: Docker, Kubernetes (EKS), mensageria com RabbitMQ ou Kafka, testes unitários.`,
    )
    expect(skills[0]).toBe('nodejs')
    expect(skills).toEqual(
      expect.arrayContaining([
        'typescript',
        'rest',
        'postgresql',
        'redis',
        'docker',
        'kubernetes',
        'rabbitmq',
        'kafka',
        'automated-testing',
      ]),
    )
  })

  it('orders the description technologies by how often they are mentioned', () => {
    expect(
      extractSkills('Backend Engineer', 'Java and Spring Boot. More Spring. Some Kafka.').slice(
        0,
        3,
      ),
    ).toEqual(['spring', 'java', 'kafka'])
  })

  it('never confuses java with JavaScript, or rest/express/solid with plain words', () => {
    expect(extractSkills('Frontend Developer', 'JavaScript and React.')).not.toContain('java')
    const plain = extractSkills(
      'Engineer',
      'The rest of the team will express ideas with solid communication.',
    )
    expect(plain).toEqual([])
  })

  it('trusts "Go" and ".NET" only in the title, never as "Go-to-market"', () => {
    expect(extractSkills('SOFTWARE ENGINEER GO PLENO', 'Microsserviços em Go.')).toContain('go')
    expect(extractSkills('.NET Developer', 'C# e Entity Framework.')).toEqual(
      expect.arrayContaining(['dotnet', 'csharp']),
    )
    expect(extractSkills('Go-To-Market Engineer', 'We go fast.')).not.toContain('go')
    expect(extractSkills('Backend Engineer', 'You will go to the office; net income.')).toEqual([])
    expect(extractSkills('Backend Engineer', 'Services written in Golang.')).toContain('go')
  })

  it('finds AI technologies of an FDE job', () => {
    const skills = extractSkills(
      'Forward Deployed Engineer',
      'Build AI agents and RAG pipelines with LLMs, LangChain and pgvector; Python and TypeScript.',
    )
    expect(skills).toEqual(
      expect.arrayContaining(['ai-agents', 'rag', 'llm', 'langchain', 'vector-db', 'python']),
    )
  })

  it('handles symbols and spacing variants (C#, C++, CI/CD, "node js")', () => {
    expect(
      extractSkills('Dev', 'C#, C++ e pipelines de CI/CD. Também node js e microsserviços.'),
    ).toEqual(expect.arrayContaining(['csharp', 'cpp', 'ci-cd', 'nodejs', 'microservices']))
  })
})
