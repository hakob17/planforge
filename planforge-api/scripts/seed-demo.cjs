// Seeds a realistic demo plan for local development without an OpenAI key.
// Usage: node scripts/seed-demo.cjs
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const PHASES = [
  {
    label: 'Week 1: Foundations',
    objective: 'Get comfortable with TypeScript syntax and tooling.',
    gate: 'You can write, compile, and debug a small typed CLI program without help.',
    items: [
      { type: 'read', title: 'Read the TypeScript handbook basics', detail: 'Types, interfaces, functions, narrowing.', resources: [{ label: 'TypeScript Handbook', query: 'TypeScript handbook official basics' }] },
      { type: 'task', title: 'Set up a Node + TS project from scratch', detail: 'tsconfig, ts-node, strict mode on.', resources: [{ label: 'tsconfig reference', query: 'tsconfig strict mode recommended settings' }] },
      { type: 'task', title: 'Build a typed CLI todo app', detail: 'Practice generics and union types on real code.', resources: [] },
      { type: 'milestone', title: 'Ship the CLI and explain its types to a friend', detail: 'Demonstrates the gate criteria.', resources: [] }
    ]
  },
  {
    label: 'Week 2: The Backend',
    objective: 'Build and test a typed REST API.',
    gate: 'You have a running Express API with typed routes and at least five passing tests.',
    items: [
      { type: 'read', title: 'Study Express + TypeScript patterns', detail: 'Typed request/response, middleware typing.', resources: [{ label: 'Express TS guide', query: 'Express TypeScript best practices typed middleware' }] },
      { type: 'task', title: 'Build a CRUD API with Prisma', detail: 'Model a small domain, wire up Postgres.', resources: [{ label: 'Prisma quickstart', query: 'Prisma TypeScript postgres quickstart' }] },
      { type: 'task', title: 'Add integration tests with Vitest + Supertest', detail: 'Cover the happy path and one failure per route.', resources: [{ label: 'Supertest examples', query: 'supertest vitest express integration test example' }] },
      { type: 'milestone', title: 'Green test suite on a fresh clone', detail: 'Demonstrates the gate criteria.', resources: [] }
    ]
  },
  {
    label: 'Week 3: The Frontend',
    objective: 'Build a typed React client against your API.',
    gate: 'The React app performs full CRUD against your API with no `any` types.',
    items: [
      { type: 'read', title: 'React + TypeScript cheatsheet', detail: 'Props, hooks, events, context typing.', resources: [{ label: 'React TS cheatsheet', query: 'react typescript cheatsheet hooks props' }] },
      { type: 'task', title: 'Build the client with Vite', detail: 'Shared types with the backend, fetch wrapper.', resources: [] },
      { type: 'milestone', title: 'Demo end-to-end CRUD flow', detail: 'Demonstrates the gate criteria.', resources: [] }
    ]
  },
  {
    label: 'Week 4: Ship It',
    objective: 'Deploy, monitor, and write it up.',
    gate: 'The app is live on a public URL with logs you can read.',
    items: [
      { type: 'task', title: 'Deploy API + UI to Railway', detail: 'Env vars, build commands, database.', resources: [{ label: 'Railway docs', query: 'railway deploy node vite monorepo' }] },
      { type: 'task', title: 'Add basic logging and a health check', detail: 'Know when it breaks.', resources: [] },
      { type: 'milestone', title: 'Share the live URL and a short write-up', detail: 'Demonstrates the gate criteria.', resources: [] }
    ]
  }
];

async function main() {
  const user = await prisma.user.upsert({
    where: { externalAuthId: 'dev-user-123' },
    update: {},
    create: { externalAuthId: 'dev-user-123', email: 'dev-user@example.com' }
  });

  const plan = await prisma.plan.create({
    data: {
      userId: user.id,
      prompt: 'Learn TypeScript well enough to build and ship a full-stack app',
      title: 'Full-Stack TypeScript in Four Weeks',
      summary: 'A four-phase roadmap from TypeScript fundamentals to a deployed full-stack application, with a verifiable gate at the end of each week.',
      durationLabel: '4 weeks',
      status: 'ACTIVE',
      model: 'seed-demo',
      rawPlan: {}
    }
  });

  for (let p = 0; p < PHASES.length; p++) {
    const phase = PHASES[p];
    await prisma.planPhase.create({
      data: {
        planId: plan.id,
        ordinal: p + 1,
        label: phase.label,
        objective: phase.objective,
        gate: phase.gate,
        status: p === 0 ? 'ACTIVE' : 'LOCKED',
        items: {
          create: phase.items.map((item, i) => ({
            ordinal: i + 1,
            type: item.type,
            title: item.title,
            detail: item.detail,
            resources: item.resources,
            status: 'TODO'
          }))
        }
      }
    });
  }

  await prisma.planEvent.create({
    data: { planId: plan.id, type: 'PLAN_CREATED', message: `Plan forged: ${plan.title} (4 phases, gate-sequenced).` }
  });

  console.log(`Seeded plan ${plan.id} for user dev-user-123`);
}

main().finally(() => prisma.$disconnect());
