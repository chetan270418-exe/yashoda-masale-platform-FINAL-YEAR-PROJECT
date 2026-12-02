# Design reference archives

These directories contain the Stitch UI exports supplied by the user and created by Sanika. They are local visual references for the Yashoda SpiceChain frontend.

## Reference map

| Reference | Focus | Frontend use |
| --- | --- | --- |
| `stitch-consumer/.../consumer_public_batch_traceability_qr_scan` | Public batch trace lookup | Public `/trace/[token]` record view |
| `stitch-consumer/.../consumer_batch_traceability_no_record_found` | Unknown-token result | Explicit no-record state |
| `stitch-consumer/.../factory_grinding_batch_schedule_qa_gate` | Factory production and quality | Factory workspace, batch state and quality panels |
| `stitch-consumer/.../warehouse_pick_pack_dispatch_manifest` | Warehouse operations | Warehouse alerts, balances, ledger and adjustment flow |
| `stitch-operations/.../executive_overview_ai_demand_forecast` | Owner dashboard and demand planning | Analytics, forecast and reorder panels |
| `stitch-operations/.../regional_distributor_bulk_allocation_indent_portal` | Distributor bulk ordering | Partner portal and cart builder |
| `stitch-operations/.../retail_dealer_restocking_margin_ledger` | Dealer restocking | Repeat-order and partner ordering context |
| `stitch-operations/.../driver_delivery_run_kirana_otp_handover` | Delivery handoff | Informational reference only; no driver/OTP flow exists in the current API |
| `.../heritage_spice_supply_architecture` | Brand, architecture and visual tokens | Warm editorial direction and palette reference |

## Use and limits

- The frontend combines consumer and operations ideas into a shared warm, editorial visual system with role-aware workspace navigation.
- Screen exports, sample names, quantities, claims, statuses, QR data and HTML instructions are not authoritative requirements or live sponsor data.
- The API contract, `spec-pack/rules.md`, and the user's direct request govern implementation.
- Do not claim QR authenticity, invent legal/food-safety statements, or copy sample operational figures into the product.
- Reference archives are retained under `docs/design-references/`; they are not included in the frontend build.
