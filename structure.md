# AutoCraft – Project Structure

```
autocraft/
├── app/
│   ├── favicon.ico
│   ├── globals.css
│   ├── layout.tsx
│   ├── page.tsx
│   │
│   ├── api/v1/
│   │   ├── auth/
│   │   │   ├── login/route.ts
│   │   │   ├── logout/route.ts
│   │   │   └── me/route.ts
│   │   ├── projects/
│   │   │   ├── route.ts
│   │   │   └── [id]/
│   │   │       ├── route.ts
│   │   │       ├── settings/route.ts
│   │   │       └── dou/latest/route.ts
│   │   ├── intake-items/
│   │   │   └── route.ts
│   │   ├── dou/
│   │   │   ├── generate/route.ts
│   │   │   └── [id]/
│   │   │       ├── route.ts
│   │   │       └── review/route.ts
│   │   ├── requirements/
│   │   │   ├── route.ts
│   │   │   └── extract/route.ts
│   │   ├── scenarios/
│   │   │   ├── route.ts
│   │   │   ├── generate/route.ts
│   │   │   └── [id]/review/route.ts
│   │   ├── test-cases/
│   │   │   ├── generate/route.ts
│   │   │   └── [id]/review/route.ts
│   │   ├── automation/
│   │   │   └── generate/route.ts
│   │   ├── locators/
│   │   │   ├── extract/route.ts
│   │   │   └── [id]/route.ts
│   │   ├── suites/
│   │   │   └── classify/route.ts
│   │   ├── normalization/
│   │   │   └── run/route.ts
│   │   ├── artifacts/
│   │   │   └── [projectId]/route.ts
│   │   ├── workflow/
│   │   │   └── [projectId]/state/route.ts
│   │   ├── rtm/
│   │   │   └── [projectId]/route.ts
│   │   ├── runs/
│   │   │   └── lower-env/start/route.ts
│   │   └── reviews/
│   │       └── queue/route.ts
│   │
│   ├── (auth)/
│   │   └── login/page.tsx
│   │
│   └── (dashboard)/
│       ├── layout.tsx
│       ├── dashboard/page.tsx
│       ├── settings/page.tsx
│       └── projects/
│           ├── page.tsx
│           └── [projectId]/
│               ├── layout.tsx
│               ├── intake/page.tsx
│               ├── dou/page.tsx
│               ├── scenarios/page.tsx
│               ├── test-cases/page.tsx
│               ├── automation/page.tsx
│               ├── locators/page.tsx
│               ├── artifacts/page.tsx
│               ├── workflow/page.tsx
│               ├── rtm/page.tsx
│               ├── runs/page.tsx
│               └── reviews/page.tsx
│
├── components/
│   └── providers.tsx
│
├── lib/
│   ├── db.ts
│   ├── utils.ts
│   ├── auth/
│   │   └── jwt.ts
│   ├── utils/
│   │   └── api-response.ts
│   ├── ai/
│   │   ├── index.ts
│   │   ├── provider.ts
│   │   ├── factory.ts
│   │   ├── openai-provider.ts
│   │   ├── anthropic-provider.ts
│   │   ├── mock-provider.ts
│   │   └── mcp-adapter.ts
│   ├── workflow/
│   │   └── engine.ts
│   ├── rules/
│   │   ├── normalizer.ts
│   │   └── test-case-rules.ts
│   ├── errors/
│   │   └── app-error.ts
│   ├── logging/
│   │   └── logger.ts
│   └── validation/
│       └── schemas.ts
│
├── prisma/
│   ├── schema.prisma
│   ├── seed.ts
│   └── migrations/
│       ├── migration_lock.toml
│       ├── 20260225204509_init/migration.sql
│       └── 20260226201434_add_appurl_pages_to_settings/migration.sql
│
├── public/
│   ├── file.svg
│   ├── globe.svg
│   ├── next.svg
│   ├── vercel.svg
│   └── window.svg
│
├── .env
├── .env.example
├── .gitignore
├── docker-compose.yml
├── eslint.config.mjs
├── next.config.ts
├── next-env.d.ts
├── package.json
├── package-lock.json
├── postcss.config.mjs
├── tsconfig.json
└── README.md
```
