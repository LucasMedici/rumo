import { z } from 'zod'

/**
 * Technologies Rumo recognizes in jobs (and, later, in profiles, resumes and interviews): one
 * shared taxonomy. Curated in code (tested); a user-defined skill may come later.
 *
 * Matching (apps/api jobs/domain/skills.ts) is by whole words, ignoring case and accents, with
 * "node js" = "node.js" = "nodejs". Aliases must be unambiguous in job texts:
 * - `aliases`: searched in the title and the description;
 * - `titleAliases`: too common as plain words, only trusted in the title ("Desenvolvedor Go",
 *   ".NET Developer"), and never followed by "to" ("Go-to-market").
 */
export const skillCategories = [
  'language',
  'backend',
  'frontend',
  'mobile',
  'database',
  'cloud',
  'devops',
  'messaging',
  'ai',
  'data',
  'testing',
  'practice',
] as const
export type SkillCategory = (typeof skillCategories)[number]

type SkillDefinition = {
  slug: string
  name: string
  category: SkillCategory
  aliases: readonly string[]
  titleAliases?: readonly string[]
}

export const skillCatalog = [
  // Languages
  {
    slug: 'javascript',
    name: 'JavaScript',
    category: 'language',
    aliases: ['javascript', 'ecmascript'],
  },
  { slug: 'typescript', name: 'TypeScript', category: 'language', aliases: ['typescript'] },
  { slug: 'java', name: 'Java', category: 'language', aliases: ['java', 'jdk', 'jvm'] },
  { slug: 'kotlin', name: 'Kotlin', category: 'language', aliases: ['kotlin'] },
  {
    slug: 'go',
    name: 'Go',
    category: 'language',
    aliases: ['golang', 'go lang'],
    titleAliases: ['go'],
  },
  { slug: 'python', name: 'Python', category: 'language', aliases: ['python'] },
  { slug: 'csharp', name: 'C#', category: 'language', aliases: ['c#', 'csharp', 'c sharp'] },
  { slug: 'php', name: 'PHP', category: 'language', aliases: ['php'] },
  { slug: 'ruby', name: 'Ruby', category: 'language', aliases: ['ruby'] },
  { slug: 'rust', name: 'Rust', category: 'language', aliases: ['rust', 'rustlang'] },
  { slug: 'scala', name: 'Scala', category: 'language', aliases: ['scala'] },
  { slug: 'elixir', name: 'Elixir', category: 'language', aliases: ['elixir'] },
  { slug: 'cpp', name: 'C++', category: 'language', aliases: ['c++', 'cpp'] },
  { slug: 'sql', name: 'SQL', category: 'language', aliases: ['sql'] },

  // Back end
  { slug: 'nodejs', name: 'Node.js', category: 'backend', aliases: ['node.js', 'nodejs', 'node'] },
  { slug: 'nestjs', name: 'NestJS', category: 'backend', aliases: ['nestjs', 'nest.js'] },
  { slug: 'express', name: 'Express', category: 'backend', aliases: ['express.js', 'expressjs'] },
  { slug: 'fastify', name: 'Fastify', category: 'backend', aliases: ['fastify'] },
  {
    slug: 'spring',
    name: 'Spring / Spring Boot',
    category: 'backend',
    aliases: ['spring boot', 'springboot', 'spring framework', 'spring'],
  },
  { slug: 'quarkus', name: 'Quarkus', category: 'backend', aliases: ['quarkus'] },
  {
    slug: 'hibernate',
    name: 'Hibernate / JPA',
    category: 'backend',
    aliases: ['hibernate', 'jpa'],
  },
  {
    slug: 'dotnet',
    name: '.NET',
    category: 'backend',
    aliases: ['dotnet', 'net core', 'asp net', 'net framework', 'entity framework'],
    titleAliases: ['net'],
  },
  { slug: 'django', name: 'Django', category: 'backend', aliases: ['django'] },
  { slug: 'fastapi', name: 'FastAPI', category: 'backend', aliases: ['fastapi'] },
  { slug: 'flask', name: 'Flask', category: 'backend', aliases: ['flask'] },
  { slug: 'laravel', name: 'Laravel', category: 'backend', aliases: ['laravel'] },
  {
    slug: 'rails',
    name: 'Ruby on Rails',
    category: 'backend',
    aliases: ['ruby on rails', 'rails'],
  },
  { slug: 'graphql', name: 'GraphQL', category: 'backend', aliases: ['graphql'] },
  {
    slug: 'rest',
    name: 'APIs REST',
    category: 'backend',
    aliases: ['rest api', 'rest apis', 'restful', 'api rest', 'apis rest', 'apis restful'],
  },
  { slug: 'grpc', name: 'gRPC', category: 'backend', aliases: ['grpc'] },
  { slug: 'prisma', name: 'Prisma', category: 'backend', aliases: ['prisma orm', 'prisma'] },
  { slug: 'typeorm', name: 'TypeORM', category: 'backend', aliases: ['typeorm'] },

  // Front end
  { slug: 'react', name: 'React', category: 'frontend', aliases: ['react', 'reactjs', 'react.js'] },
  { slug: 'nextjs', name: 'Next.js', category: 'frontend', aliases: ['next.js', 'nextjs'] },
  { slug: 'angular', name: 'Angular', category: 'frontend', aliases: ['angular', 'angularjs'] },
  {
    slug: 'vue',
    name: 'Vue.js',
    category: 'frontend',
    aliases: ['vue', 'vue.js', 'vuejs', 'nuxt'],
  },
  {
    slug: 'tailwind',
    name: 'Tailwind CSS',
    category: 'frontend',
    aliases: ['tailwind', 'tailwindcss'],
  },
  {
    slug: 'html-css',
    name: 'HTML/CSS',
    category: 'frontend',
    aliases: ['html', 'css', 'html5', 'css3'],
  },

  // Mobile
  { slug: 'react-native', name: 'React Native', category: 'mobile', aliases: ['react native'] },
  { slug: 'flutter', name: 'Flutter', category: 'mobile', aliases: ['flutter', 'dart'] },
  { slug: 'android', name: 'Android', category: 'mobile', aliases: ['android'] },
  { slug: 'ios', name: 'iOS / Swift', category: 'mobile', aliases: ['ios', 'swiftui'] },

  // Databases
  {
    slug: 'postgresql',
    name: 'PostgreSQL',
    category: 'database',
    aliases: ['postgresql', 'postgres', 'pgsql'],
  },
  { slug: 'mysql', name: 'MySQL', category: 'database', aliases: ['mysql', 'mariadb'] },
  {
    slug: 'sql-server',
    name: 'SQL Server',
    category: 'database',
    aliases: ['sql server', 'sqlserver', 'mssql'],
  },
  {
    slug: 'oracle-db',
    name: 'Oracle Database',
    category: 'database',
    aliases: ['oracle database', 'oracle db', 'pl sql', 'plsql'],
  },
  { slug: 'mongodb', name: 'MongoDB', category: 'database', aliases: ['mongodb', 'mongo'] },
  { slug: 'redis', name: 'Redis', category: 'database', aliases: ['redis'] },
  { slug: 'dynamodb', name: 'DynamoDB', category: 'database', aliases: ['dynamodb', 'dynamo db'] },
  { slug: 'cassandra', name: 'Cassandra', category: 'database', aliases: ['cassandra'] },
  {
    slug: 'elasticsearch',
    name: 'Elasticsearch',
    category: 'database',
    aliases: ['elasticsearch', 'elastic search', 'opensearch'],
  },

  // Cloud
  { slug: 'aws', name: 'AWS', category: 'cloud', aliases: ['aws', 'amazon web services'] },
  { slug: 'gcp', name: 'Google Cloud', category: 'cloud', aliases: ['gcp', 'google cloud'] },
  { slug: 'azure', name: 'Azure', category: 'cloud', aliases: ['azure'] },
  {
    slug: 'serverless',
    name: 'Serverless',
    category: 'cloud',
    aliases: ['serverless', 'aws lambda', 'lambda functions', 'cloud functions'],
  },

  // DevOps
  {
    slug: 'docker',
    name: 'Docker',
    category: 'devops',
    aliases: ['docker', 'containers', 'containerization'],
  },
  {
    slug: 'kubernetes',
    name: 'Kubernetes',
    category: 'devops',
    aliases: ['kubernetes', 'k8s', 'eks', 'gke', 'aks'],
  },
  { slug: 'terraform', name: 'Terraform', category: 'devops', aliases: ['terraform', 'opentofu'] },
  {
    slug: 'ci-cd',
    name: 'CI/CD',
    category: 'devops',
    aliases: [
      'ci/cd',
      'ci cd',
      'continuous integration',
      'continuous delivery',
      'continuous deployment',
    ],
  },
  {
    slug: 'github-actions',
    name: 'GitHub Actions',
    category: 'devops',
    aliases: ['github actions'],
  },
  { slug: 'linux', name: 'Linux', category: 'devops', aliases: ['linux'] },
  {
    slug: 'observability',
    name: 'Observabilidade',
    category: 'devops',
    aliases: [
      'observability',
      'observabilidade',
      'datadog',
      'grafana',
      'prometheus',
      'opentelemetry',
      'new relic',
    ],
  },
  { slug: 'git', name: 'Git', category: 'devops', aliases: ['git'] },

  // Messaging
  { slug: 'kafka', name: 'Kafka', category: 'messaging', aliases: ['kafka'] },
  { slug: 'rabbitmq', name: 'RabbitMQ', category: 'messaging', aliases: ['rabbitmq', 'rabbit mq'] },
  {
    slug: 'sqs-sns',
    name: 'SQS/SNS',
    category: 'messaging',
    aliases: ['sqs', 'sns', 'eventbridge'],
  },
  { slug: 'pubsub', name: 'Pub/Sub', category: 'messaging', aliases: ['pub/sub', 'pubsub'] },

  // AI
  {
    slug: 'llm',
    name: 'LLMs',
    category: 'ai',
    aliases: [
      'llm',
      'llms',
      'large language models',
      'large language model',
      'genai',
      'gen ai',
      'generative ai',
      'ia generativa',
    ],
  },
  {
    slug: 'rag',
    name: 'RAG',
    category: 'ai',
    aliases: ['rag', 'retrieval augmented generation', 'retrieval-augmented generation'],
  },
  {
    slug: 'ai-agents',
    name: 'Agentes de IA',
    category: 'ai',
    aliases: [
      'ai agents',
      'ai agent',
      'agentic',
      'agentes de ia',
      'agentes de inteligencia artificial',
      'multi agent',
      'multi-agent',
    ],
  },
  {
    slug: 'langchain',
    name: 'LangChain / LangGraph',
    category: 'ai',
    aliases: ['langchain', 'langgraph', 'llamaindex'],
  },
  {
    slug: 'llm-apis',
    name: 'APIs de LLM (OpenAI, Anthropic…)',
    category: 'ai',
    aliases: [
      'openai api',
      'openai sdk',
      'anthropic api',
      'claude api',
      'gpt-4',
      'gpt 4',
      'gemini api',
    ],
  },
  {
    slug: 'prompt-engineering',
    name: 'Prompt engineering',
    category: 'ai',
    aliases: ['prompt engineering', 'engenharia de prompt', 'prompting'],
  },
  {
    slug: 'vector-db',
    name: 'Bancos vetoriais',
    category: 'ai',
    aliases: [
      'vector database',
      'vector databases',
      'vector db',
      'pgvector',
      'pinecone',
      'weaviate',
      'qdrant',
      'chroma',
      'embeddings',
    ],
  },
  {
    slug: 'mcp',
    name: 'MCP',
    category: 'ai',
    aliases: ['model context protocol', 'mcp servers', 'mcp server'],
  },
  {
    slug: 'machine-learning',
    name: 'Machine learning',
    category: 'ai',
    aliases: ['machine learning', 'aprendizado de maquina', 'deep learning', 'mlops'],
  },
  {
    slug: 'pytorch',
    name: 'PyTorch / TensorFlow',
    category: 'ai',
    aliases: ['pytorch', 'tensorflow', 'keras'],
  },

  // Data
  { slug: 'spark', name: 'Spark', category: 'data', aliases: ['spark', 'pyspark', 'apache spark'] },
  { slug: 'airflow', name: 'Airflow', category: 'data', aliases: ['airflow'] },
  { slug: 'dbt', name: 'dbt', category: 'data', aliases: ['dbt'] },
  {
    slug: 'data-warehouse',
    name: 'Data warehouse',
    category: 'data',
    aliases: ['bigquery', 'snowflake', 'redshift', 'data warehouse', 'data lake'],
  },
  { slug: 'pandas', name: 'Pandas', category: 'data', aliases: ['pandas', 'numpy'] },

  // Testing
  { slug: 'jest-vitest', name: 'Jest / Vitest', category: 'testing', aliases: ['jest', 'vitest'] },
  { slug: 'junit', name: 'JUnit', category: 'testing', aliases: ['junit', 'mockito'] },
  {
    slug: 'e2e-testing',
    name: 'Testes E2E',
    category: 'testing',
    aliases: ['cypress', 'playwright', 'selenium', 'e2e tests', 'end to end tests', 'testes e2e'],
  },
  {
    slug: 'automated-testing',
    name: 'Testes automatizados',
    category: 'testing',
    aliases: [
      'unit tests',
      'unit testing',
      'testes unitarios',
      'testes automatizados',
      'automated tests',
      'automated testing',
      'integration tests',
      'testes de integracao',
    ],
  },

  // Practices
  {
    slug: 'microservices',
    name: 'Microsserviços',
    category: 'practice',
    aliases: [
      'microservices',
      'microservice',
      'micro services',
      'microsservicos',
      'microsservico',
      'microservicos',
    ],
  },
  {
    slug: 'event-driven',
    name: 'Arquitetura orientada a eventos',
    category: 'practice',
    aliases: [
      'event driven',
      'event-driven',
      'orientada a eventos',
      'orientado a eventos',
      'event sourcing',
      'cqrs',
    ],
  },
  {
    slug: 'ddd',
    name: 'DDD',
    category: 'practice',
    aliases: ['ddd', 'domain driven design', 'domain-driven design'],
  },
  {
    slug: 'tdd',
    name: 'TDD',
    category: 'practice',
    aliases: ['tdd', 'test driven development', 'test-driven development'],
  },
  {
    slug: 'clean-architecture',
    name: 'Clean Architecture / SOLID',
    category: 'practice',
    aliases: [
      'clean architecture',
      'arquitetura limpa',
      'clean code',
      'solid principles',
      'principios solid',
      'hexagonal architecture',
      'arquitetura hexagonal',
    ],
  },
  {
    slug: 'design-patterns',
    name: 'Design patterns',
    category: 'practice',
    aliases: ['design patterns', 'padroes de projeto'],
  },
  {
    slug: 'system-design',
    name: 'System design',
    category: 'practice',
    aliases: ['system design', 'distributed systems', 'sistemas distribuidos'],
  },
  {
    slug: 'security',
    name: 'Segurança (AppSec)',
    category: 'practice',
    aliases: [
      'owasp',
      'appsec',
      'application security',
      'oauth',
      'oauth2',
      'oidc',
      'openid connect',
    ],
  },
  {
    slug: 'agile',
    name: 'Métodos ágeis',
    category: 'practice',
    aliases: ['scrum', 'kanban', 'agile', 'metodologias ageis', 'metodos ageis'],
  },
] as const satisfies readonly SkillDefinition[]

export type SkillSlug = (typeof skillCatalog)[number]['slug']
export const skillSlugs = skillCatalog.map((skill) => skill.slug) as [SkillSlug, ...SkillSlug[]]
export const skillSlugSchema = z.enum(skillSlugs)

/** slug → name ("nodejs" → "Node.js"); unknown slugs (an old catalog) fall back to the slug. */
export function skillName(slug: string): string {
  return skillCatalog.find((skill) => skill.slug === slug)?.name ?? slug
}
