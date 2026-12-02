# Website information architecture

```text
Yashoda Masale
├── Storefront
│   ├── Home
│   │   ├── Collection preview
│   │   ├── Brand story section
│   │   └── Batch trace CTA
│   ├── Shop
│   │   ├── Category filter
│   │   └── Product detail
│   ├── Bag
│   │   └── Sign in → Place order → Order confirmation
├── Account
│   ├── Sign in
│   └── Consumer registration
├── Public traceability
│   ├── Enter QR link/token
│   ├── Public batch record
│   └── No public record
└── SpiceChain workspace (role-filtered)
    ├── Owner: overview, analytics, materials, factory, warehouse, forecasts, reorder,
    │          orders, invoices, assistant, QR, scan log
    ├── Factory: overview, materials, production/quality, forecasts, reorder, orders,
    │            assistant, QR
    ├── Warehouse: overview, balances/ledger/adjustments, expiry and low-stock,
    │             reorder, orders, invoices, forecasts
    └── Consumer/dealer/distributor: overview, orders, invoices, assistant,
                                     build an order
```

Navigation never grants authority. The API checks the bearer token and role on every protected call. A route absent from a role menu is also redirected in the frontend, but that is only a usability layer.
