# Existing file structure

## Repository map

```text
.
├── ai-services/             Standalone Python AI prototype and documentation
├── backend/                 FastAPI application, migrations, scripts and tests
│   ├── app/                  Auth, audit, catalogue, orders, procurement,
│   │                         production, inventory, traceability, analytics, AI
│   ├── alembic/              Database migrations
│   ├── scripts/              Seed and maintenance scripts
│   └── tests/                Backend regression and invariant tests
├── docs/                    Project, deployment, testing and reference material
├── frontend/                Next.js App Router application added in this branch
├── spec-pack/                Business rules, architecture, design, tasks and memory
├── docker-compose.yml        Local PostgreSQL and API services
├── .env.example              Local configuration template; no secrets
└── README.md                 Project overview and setup entry point
```

## New frontend organization

```text
frontend/
├── app/                      Route segments and global stylesheet
│   ├── account/              Login and consumer registration
│   ├── cart/                 Cart and order placement
│   ├── portal/               Optional catch-all for the role workspace
│   ├── products/[id]/        Product detail
│   ├── shop/                 Catalogue
│   └── trace/[token]/        Public traceability result
├── components/               Shared storefront, auth, cart, trace and portal UI
├── lib/                      API client, response types and formatters
├── public/images/            User-supplied prototype hero image
├── .env.example              Frontend API base URL
├── next.config.ts            Next.js configuration
├── package.json              Frontend scripts and dependencies
└── tsconfig.json             Strict TypeScript configuration
```

Root-level backend files and code are unchanged by the frontend work. See [BACKEND_INTEGRATION_REQUIREMENTS.md](BACKEND_INTEGRATION_REQUIREMENTS.md) for API wiring and gaps.
