# Backend integration and contract notes

## Frontend connection

`frontend/lib/api.ts` sends requests to `NEXT_PUBLIC_API_BASE_URL`, defaulting to `http://localhost:8000/api/v1`. Set it in `frontend/.env.local`. Protected calls use the bearer token issued by `/auth/login`; the token is held in `sessionStorage` for the current browser tab. The API remains responsible for authorization and price selection.

## Connected endpoints

| Frontend feature | Method and endpoint | Role / notes |
| --- | --- | --- |
| Catalogue | `GET /categories`, `GET /products`, `GET /products/{id}` | Public; price is resolved by the API for the caller |
| Register | `POST /auth/register` | Public; creates consumer only |
| Login/profile | `POST /auth/login`, `GET /auth/me` | Bearer token |
| Place/list orders | `POST /orders`, `GET /orders?limit=50`, `GET /orders/{id}/shipments` | Authenticated; server snapshots prices and enforces order ownership; shipment events are displayed as recorded |
| Invoices | `GET /orders/invoices/all?limit=50` | Authenticated and role-scoped |
| Production | `GET/POST /production/plans`, `GET/POST /production/batches` | Role-checked by API |
| Procurement | `GET/POST /procurement/suppliers`, `GET/POST /procurement/raw-materials`, `GET/POST /procurement/receipts`, `GET /procurement/lots` | Owner/factory write; owner/factory/warehouse read; a receipt creates lots transactionally |
| Quality | `GET /production/quality-parameters`, `GET /production/batches/{id}/quality-status`, `POST /production/batches/{id}/quality-checks`, `POST /production/batches/{id}/quality-decisions`, `GET /production/state-machine`, `POST /production/batches/{id}/transition` | Never invent quality bounds; API decides whether release is allowed |
| Inventory balances and actions | `GET /inventory`, `GET /inventory/warehouses`, `GET /inventory/adjustment-options`, `GET /inventory/movements`, expiry/low-stock alerts, `POST /inventory/adjustments` | Reads: owner/factory/warehouse; adjustments: owner/warehouse; writes validated and audited by API |
| Public trace | `GET /traceability/{token}` | No auth; only public allow-list fields |
| Staff trace | `POST /traceability/batches/{id}/token`, `GET /traceability/scans?limit=50` | Token issue is owner/factory; scan list is owner-only |
| Owner analytics | `GET /analytics/sales-summary`, `GET /analytics/sales-summary.csv`, `GET /analytics/slow-movers` | Owner only; CSV request adds bearer header |
| AI | `POST /ai/chat`, `POST /ai/agent/query`, `POST /ai/drafts/{id}/approve`, `GET /ai/forecasts`, `GET /ai/recommendations/reorder` | RAG citations shown; agent tools remain permission checked; drafts require explicit approval |

## API gaps to resolve before expanding screens

1. **Checkout details:** document shipping address, delivery method, taxes and payment status before adding those fields. The current order API only accepts items, order type, idempotency key and optional warehouse.
2. **Company/legal content:** provide approved contact and legal/policy copy; do not derive it from Stitch sample content.

## Security and data rules

- Never put backend secrets or LLM API keys in frontend environment variables.
- Never treat a hidden nav link as authorization.
- Public trace view renders only `product_name`, `batch_code`, `manufactured_on`, `expires_on`, `release_status`, and public event fields.
- QR is a link to a record, not proof that a pack is genuine.
- UI must not label synthetic forecast history as live sales. The forecast endpoint can create synthetic history when no evaluation exists; recommendation inputs are backend estimates.
- Payment endpoint is simulated; this frontend does not claim to process real payment.
