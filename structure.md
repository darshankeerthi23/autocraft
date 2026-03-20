# AutoCraft – Project Structure

```
autocraft/
├── app/
│   ├── (auth)/
│   │   └── login/
│   │       └── page.tsx
│   ├── (dashboard)/
│   │   ├── dashboard/
│   │   │   └── page.tsx
│   │   ├── layout.tsx
│   │   ├── projects/
│   │   │   ├── [projectId]/
│   │   │   │   ├── artifacts/
│   │   │   │   │   └── page.tsx
│   │   │   │   ├── automation/
│   │   │   │   │   └── page.tsx
│   │   │   │   ├── dou/
│   │   │   │   │   └── page.tsx
│   │   │   │   ├── intake/
│   │   │   │   │   └── page.tsx
│   │   │   │   ├── layout.tsx
│   │   │   │   ├── locators/
│   │   │   │   │   └── page.tsx
│   │   │   │   ├── reviews/
│   │   │   │   │   └── page.tsx
│   │   │   │   ├── rtm/
│   │   │   │   │   └── page.tsx
│   │   │   │   ├── runs/
│   │   │   │   │   └── page.tsx
│   │   │   │   ├── scenarios/
│   │   │   │   │   └── page.tsx
│   │   │   │   ├── test-cases/
│   │   │   │   │   └── page.tsx
│   │   │   │   └── workflow/
│   │   │   │       └── page.tsx
│   │   │   └── page.tsx
│   │   └── settings/
│   │       └── page.tsx
│   ├── api/
│   │   └── v1/
│   │       ├── artifacts/
│   │       │   └── [projectId]/
│   │       │       └── route.ts
│   │       ├── auth/
│   │       │   ├── login/
│   │       │   │   └── route.ts
│   │       │   ├── logout/
│   │       │   │   └── route.ts
│   │       │   └── me/
│   │       │       └── route.ts
│   │       ├── automation/
│   │       │   └── generate/
│   │       │       └── route.ts
│   │       ├── dou/
│   │       │   ├── [id]/
│   │       │   │   ├── review/
│   │       │   │   │   └── route.ts
│   │       │   │   ├── rework/
│   │       │   │   │   └── route.ts
│   │       │   │   └── route.ts
│   │       │   └── generate/
│   │       │       └── route.ts
│   │       ├── intake-items/
│   │       │   └── route.ts
│   │       ├── locators/
│   │       │   ├── [id]/
│   │       │   │   └── route.ts
│   │       │   └── extract/
│   │       │       └── route.ts
│   │       ├── normalization/
│   │       │   └── run/
│   │       │       └── route.ts
│   │       ├── projects/
│   │       │   ├── [id]/
│   │       │   │   ├── dou/
│   │       │   │   │   └── latest/
│   │       │   │   │       └── route.ts
│   │       │   │   ├── route.ts
│   │       │   │   └── settings/
│   │       │   │       └── route.ts
│   │       │   └── route.ts
│   │       ├── requirements/
│   │       │   ├── extract/
│   │       │   │   └── route.ts
│   │       │   └── route.ts
│   │       ├── reviews/
│   │       │   └── queue/
│   │       │       └── route.ts
│   │       ├── rtm/
│   │       │   └── [projectId]/
│   │       │       └── route.ts
│   │       ├── runs/
│   │       │   └── lower-env/
│   │       │       └── start/
│   │       │           └── route.ts
│   │       ├── scenarios/
│   │       │   ├── [id]/
│   │       │   │   ├── review/
│   │       │   │   │   └── route.ts
│   │       │   │   ├── rework/
│   │       │   │   │   └── route.ts
│   │       │   │   └── snapshot/
│   │       │   │       └── route.ts
│   │       │   ├── cleanup/
│   │       │   │   └── route.ts
│   │       │   ├── generate/
│   │       │   │   └── route.ts
│   │       │   ├── generate-nfr/
│   │       │   │   └── route.ts
│   │       │   └── route.ts
│   │       ├── suites/
│   │       │   └── classify/
│   │       │       └── route.ts
│   │       ├── test-cases/
│   │       │   ├── [id]/
│   │       │   │   ├── review/
│   │       │   │   │   └── route.ts
│   │       │   │   ├── rework/
│   │       │   │   │   └── route.ts
│   │       │   │   └── route.ts
│   │       │   ├── generate/
│   │       │   │   └── route.ts
│   │       │   └── route.ts
│   │       └── workflow/
│   │           └── [projectId]/
│   │               └── state/
│   │                   └── route.ts
│   ├── favicon.ico
│   ├── globals.css
│   ├── layout.tsx
│   └── page.tsx
├── components/
│   └── providers.tsx
├── lib/
│   ├── ai/
│   │   ├── anthropic-provider.ts
│   │   ├── factory.ts
│   │   ├── index.ts
│   │   ├── mcp-adapter.ts
│   │   ├── mock-provider.ts
│   │   ├── openai-provider.test.ts
│   │   ├── openai-provider.ts
│   │   └── provider.ts
│   ├── auth/
│   │   └── jwt.ts
│   ├── db.ts
│   ├── errors/
│   │   └── app-error.ts
│   ├── logging/
│   │   └── logger.ts
│   ├── rules/
│   │   ├── normalizer.ts
│   │   └── test-case-rules.ts
│   ├── utils/
│   │   └── api-response.ts
│   ├── utils.ts
│   ├── validation/
│   │   └── schemas.ts
│   └── workflow/
│       └── engine.ts
├── prisma/
│   ├── migrations/
│   │   ├── 20260225204509_init/
│   │   │   └── migration.sql
│   │   ├── 20260226201434_add_appurl_pages_to_settings/
│   │   │   └── migration.sql
│   │   ├── 20260311221219_req_code_unique/
│   │   │   └── migration.sql
│   │   ├── 20260312082144_scn_code_unique/
│   │   │   └── migration.sql
│   │   └── migration_lock.toml
│   ├── schema.prisma
│   └── seed.ts
├── public/
│   ├── file.svg
│   ├── globe.svg
│   ├── next.svg
│   ├── vercel.svg
│   └── window.svg
├── .gitignore
├── README.md
├── cleanup.ts
├── docker-compose.yml
├── eslint.config.mjs
├── next-env.d.ts
├── next.config.ts
├── package-lock.json
├── package.json
├── postcss.config.mjs
├── structure.md
├── test-plan-scenario-mapping.md
├── tsconfig.json
└── tsconfig.tsbuildinfo
```
