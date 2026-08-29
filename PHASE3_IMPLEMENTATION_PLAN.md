# PHASE 3: Implementation Plan

## 1. CURRENT SYSTEM STATUS

### What is genuinely working

1. Multi-tenant auth and session infrastructure
   - JWT issuance, refresh rotation, secure cookie handling, and protected-route verification are present in [src/lib/auth.ts](src/lib/auth.ts) and [src/lib/middleware/auth.ts](src/lib/middleware/auth.ts).
   - The login/signup flows are rate-limited in [src/app/api/auth/login/route.ts](src/app/api/auth/login/route.ts), [src/app/api/auth/signup/route.ts](src/app/api/auth/signup/route.ts), and [src/lib/rate-limit.ts](src/lib/rate-limit.ts).
   - The session flow is operational in [src/app/api/auth/session/route.ts](src/app/api/auth/session/route.ts) and [src/app/api/auth/refresh/route.ts](src/app/api/auth/refresh/route.ts).

2. Core CRM capabilities
   - Contacts, pipelines, deals, campaign dashboards, and automation UIs are present in [src/app/(dashboard)](src/app/(dashboard)).
   - Real data models for these domains exist in [prisma/schema.prisma](prisma/schema.prisma): `Contact`, `Conversation`, `Message`, `Pipeline`, `PipelineStage`, `Deal`, `Broadcast`, `Automation`, etc.
   - Dashboard aggregation is implemented in [src/app/api/dashboard/route.ts](src/app/api/dashboard/route.ts).

3. WhatsApp operations are real
   - Meta configuration, webhook verification, inbound processing, outbound sends, and broadcast execution are implemented in [src/app/api/whatsapp/config/route.ts](src/app/api/whatsapp/config/route.ts), [src/app/api/whatsapp/webhook/route.ts](src/app/api/whatsapp/webhook/route.ts), and [src/app/api/whatsapp/broadcast/route.ts](src/app/api/whatsapp/broadcast/route.ts).
   - Template sync and management exist in [src/app/api/whatsapp/templates/route.ts](src/app/api/whatsapp/templates/route.ts) and [src/app/api/whatsapp/templates/sync/route.ts](src/app/api/whatsapp/templates/sync/route.ts).

4. Automation and AI infrastructure
   - The no-code engine is present in [src/lib/automations/engine.ts](src/lib/automations/engine.ts).
   - Business and healthcare AI services are present in [src/services/ai-business.service.ts](src/services/ai-business.service.ts) and [src/services/ai-healthcare.service.ts](src/services/ai-healthcare.service.ts).
   - Message/trigger dispatch is tied to real DB models and not merely mocked.

5. E-commerce foundation exists in the schema
   - `Category`, `Product`, `Warehouse`, `InventoryTransaction`, `Coupon`, `Order`, `OrderItem`, `Shipment`, and `Invoice` are already modeled in [prisma/schema.prisma](prisma/schema.prisma).
   - Dashboard summaries already read order and inventory data in [src/app/api/dashboard/route.ts](src/app/api/dashboard/route.ts).

### What is partially implemented

1. Data access is in a hybrid state
   - Some pages still use Supabase-style clients directly, for example [src/app/(dashboard)/contacts/page.tsx](src/app/(dashboard)/contacts/page.tsx).
   - The repo contains both Prisma-first auth and older Supabase-flavored UI calls, which indicates a partial migration rather than one clean architecture.

2. Membership lifecycle
   - The user model includes `subscriptionExpiresAt`, `selectedPlan`, `paymentProofAttached`, `paymentProofUrl`, `isVerified`, and `isEmailVerified` in [prisma/schema.prisma](prisma/schema.prisma).
   - Activation logic is implemented in [src/app/api/super-admin/approve/route.ts](src/app/api/super-admin/approve/route.ts) and checks in [src/app/api/auth/login/route.ts](src/app/api/auth/login/route.ts).
   - This is a manual activation flow, not a full recurring billing engine.

3. E-commerce is data-ready but not product-complete
   - The schema is ready, but the user-facing e-commerce product is not yet consolidated into a real Bangladesh-focused operations interface.
   - The product is closer to a domain template than a final commerce app.

4. Healthcare is active but not aligned to the final product
   - Healthcare-specific models and APIs exist, but they are not part of the final target product. They must be isolated and eventually removed or replaced.

### What is broken

1. Product architecture is fragmented
   - The app mixes CRM, WhatsApp, healthcare, and commerce domains in the same codebase.
   - This is not a defect by itself, but it is a major product risk because the final app direction is unclear.

2. Legacy Supabase assumptions remain in UI
   - The direct client pattern still exists in some pages; it is not uniformly replaced by the tenant-aware Prisma flow.
   - This creates reliability and consistency issues during product conversion.

3. The membership model is not aligned with the final business requirement
   - Final requirement is manual admin activation for a one-time annual plan at ৳6,000/year.
   - Current code assigns selected plan, manual approval, and expiration dates but still includes more generic “plan” and payment proof concepts than the final product needs.

4. The repo is still multi-domain rather than final-domain
   - This is the biggest platform deficiency: the business scope is not yet narrowed to Bangladesh e-commerce WhatsApp CRM.

### What is mock/UI-only

The following were not found as full end-to-end implementations in the current codebase:

- full e-commerce storefront experience
- a complete order workflow UI beyond database models and summary routes
- complete recurring payment gateway integration
- finished Bangladesh-specific financial logic across product, refund, and shipment flows
- a final UI that cleanly replaces all healthcare and generic business language with commerce-only interfaces

These are not necessarily “fake,” but they are not complete product surfaces yet.

### What is legacy healthcare functionality

This is the set of features that must eventually be removed or replaced:

- Clinic setup and configuration in [src/app/api/healthcare/setup/route.ts](src/app/api/healthcare/setup/route.ts)
- Clinic / doctor / service / FAQ management under [src/app/api/healthcare](src/app/api/healthcare)
- Healthcare AI flows in [src/services/ai-healthcare.service.ts](src/services/ai-healthcare.service.ts)
- Healthcare fast-path and clinic cache in [src/lib/healthcare/clinic-cache.ts](src/lib/healthcare/clinic-cache.ts) and [src/lib/healthcare/fast-path-responder.ts](src/lib/healthcare/fast-path-responder.ts)
- Healthcare models in [prisma/schema.prisma](prisma/schema.prisma): `Clinic`, `ClinicTiming`, `Doctor`, `ClinicService`, `ClinicFAQ`, `AISettings`, `Appointment`, `PatientIntake`, `PatientFeedback`, `AiChatLog`

These are not to be deleted now, but they are explicitly outside the final product target.

---

## 2. REUSABLE ARCHITECTURE

These modules are reusable without rebuilding from scratch.

### Authentication

Reusable:
- [src/lib/auth.ts](src/lib/auth.ts)
- [src/lib/middleware/auth.ts](src/lib/middleware/auth.ts)
- [src/app/api/auth/session/route.ts](src/app/api/auth/session/route.ts)
- [src/app/api/auth/refresh/route.ts](src/app/api/auth/refresh/route.ts)
- [src/app/api/auth/login/route.ts](src/app/api/auth/login/route.ts)

Why reusable:
- Already centralized for access/refresh tokens and protected routes.
- Only the membership rules and account lifecycle need to change to match the Bangladesh e-commerce flow.

### Tenant / workspace

Reusable:
- [prisma/schema.prisma](prisma/schema.prisma): `Tenant`, `Workspace`, `WorkspaceMember`, `Role`, `Profile`
- [src/app/api/auth/signup/route.ts](src/app/api/auth/signup/route.ts)

Why reusable:
- This is the correct base for reseller or brand-owned multi-store operations.
- It can be retained with simplified membership and business settings.

### Roles / team

Reusable:
- [prisma/schema.prisma](prisma/schema.prisma): `Role`, `WorkspaceMember`
- role seeding in [src/app/api/auth/signup/route.ts](src/app/api/auth/signup/route.ts)

Why reusable:
- Team roles are already modeled and fit e-commerce operations (owner, admin, manager, agent, support, etc.).
- This can be slotted into a Bangladesh commerce team model without redesign.

### Contacts

Reusable:
- [prisma/schema.prisma](prisma/schema.prisma): `Contact`
- [src/app/(dashboard)/contacts/page.tsx](src/app/(dashboard)/contacts/page.tsx)

Why reusable:
- Customers are the same core domain object needed for ecommerce customer records.
- This module aligns well with final customer management requirements.

### Conversations

Reusable:
- [prisma/schema.prisma](prisma/schema.prisma): `Conversation`, `Message`, `MessageReaction`
- inbound/outbound messaging flow in [src/app/api/whatsapp/webhook/route.ts](src/app/api/whatsapp/webhook/route.ts)

Why reusable:
- The inbox/chat model is one of the strongest reusable blocks.
- This is directly required by WhatsApp order support and customer assistance.

### WhatsApp

Reusable:
- [src/app/api/whatsapp/config/route.ts](src/app/api/whatsapp/config/route.ts)
- [src/app/api/whatsapp/webhook/route.ts](src/app/api/whatsapp/webhook/route.ts)
- [src/app/api/whatsapp/broadcast/route.ts](src/app/api/whatsapp/broadcast/route.ts)
- [src/app/api/whatsapp/templates/route.ts](src/app/api/whatsapp/templates/route.ts)

Why reusable:
- This is the operational backbone for order notifications, inquiries, shipping updates, and marketing campaigns.

### Inbox

Reusable:
- [src/app/(dashboard)/inbox](src/app/(dashboard)/inbox)
- [src/components/inbox](src/components/inbox)
- conversation records in [prisma/schema.prisma](prisma/schema.prisma)

Why reusable:
- This is already aligned to WhatsApp ordering and customer support workflows.

### Broadcasts

Reusable:
- [src/app/(dashboard)/campaigns/page.tsx](src/app/(dashboard)/campaigns/page.tsx)
- [src/app/api/whatsapp/broadcast/route.ts](src/app/api/whatsapp/broadcast/route.ts)
- [prisma/schema.prisma](prisma/schema.prisma): `Broadcast`, `BroadcastRecipient`

Why reusable:
- This maps directly to order updates, campaign offers, abandoned-cart reminders, and promo messaging.

### Automations

Reusable:
- [src/lib/automations/engine.ts](src/lib/automations/engine.ts)
- [src/lib/automations/templates.ts](src/lib/automations/templates.ts)
- [src/app/(dashboard)/automations/page.tsx](src/app/(dashboard)/automations/page.tsx)

Why reusable:
- The no-code workflow engine is already robust enough for order-status triggers, shipping updates, and customer reminders.

### AI

Reusable:
- [src/services/ai-business.service.ts](src/services/ai-business.service.ts)
- [src/lib/ai](src/lib/ai)
- [src/app/api/whatsapp/webhook/route.ts](src/app/api/whatsapp/webhook/route.ts)

Why reusable:
- AI can be repurposed for product suggestions, customer support, and order status summaries, but should be re-scoped away from healthcare prompts.

### Pipelines

Reusable:
- [src/app/(dashboard)/pipelines/page.tsx](src/app/(dashboard)/pipelines/page.tsx)
- [prisma/schema.prisma](prisma/schema.prisma): `Pipeline`, `PipelineStage`, `Deal`

Why reusable:
- This is useful for sales and customer lifecycle tracking, but it is not the same as order management.
- It can be retained as a sales/lead support layer beside the commerce operations.

### Notifications

Reusable:
- [server.js](server.js) Socket.IO setup
- realtime hooks in [src/hooks](src/hooks)
- status-driven messaging patterns in [src/app/api/whatsapp](src/app/api/whatsapp)

Why reusable:
- Real-time event broadcasting can support order updates, shipment changes, and staff notifications.

### Membership

Reusable:
- [src/app/api/auth/login/route.ts](src/app/api/auth/login/route.ts)
- [src/app/api/auth/signup/route.ts](src/app/api/auth/signup/route.ts)
- [src/app/api/super-admin/approve/route.ts](src/app/api/super-admin/approve/route.ts)
- [prisma/schema.prisma](prisma/schema.prisma): `User`, `Profile`

Why reusable:
- The lifecycle and admin-approval model are still useful, but the plan and duration must be narrowed to the Bangladesh e-commerce requirement.

---

## 3. HEALTHCARE REMOVAL PLAN

This section lists the modules that must eventually be removed or replaced. They are not to be deleted yet, but they must be explicitly scheduled for removal from the final product.

### Healthcare models to remove or replace

From [prisma/schema.prisma](prisma/schema.prisma):
- `Clinic`
- `ClinicTiming`
- `Doctor`
- `ClinicService`
- `ClinicFAQ`
- `AISettings`
- `Appointment`
- `PatientIntake`
- `PatientFeedback`
- `AiChatLog`

Also remove or replace related healthcare business models:
- `BusinessProfile` is a generic business profile model, but in the final target it should either be simplified or transformed into a commerce profile model.
- `BusinessAISettings` and `BusinessAILog` remain only if they are repurposed away from healthcare patterns.

### Healthcare API routes to remove or replace

- [src/app/api/healthcare/setup/route.ts](src/app/api/healthcare/setup/route.ts)
- [src/app/api/healthcare/appointments/reminders/route.ts](src/app/api/healthcare/appointments/reminders/route.ts)
- [src/app/api/healthcare/appointments/status-notify/route.ts](src/app/api/healthcare/appointments/status-notify/route.ts)
- [src/app/api/healthcare/campaigns/route.ts](src/app/api/healthcare/campaigns/route.ts)
- [src/app/api/healthcare/follow-ups/route.ts](src/app/api/healthcare/follow-ups/route.ts)
- [src/app/api/healthcare/import-faqs/route.ts](src/app/api/healthcare/import-faqs/route.ts)
- [src/app/api/healthcare/import-services/route.ts](src/app/api/healthcare/import-services/route.ts)
- [src/app/api/healthcare/invalidate-cache/route.ts](src/app/api/healthcare/invalidate-cache/route.ts)
- [src/app/api/healthcare/symptom-triage/route.ts](src/app/api/healthcare/symptom-triage/route.ts)

### Healthcare-specific components and files to isolate

- [src/services/ai-healthcare.service.ts](src/services/ai-healthcare.service.ts)
- [src/lib/healthcare/clinic-cache.ts](src/lib/healthcare/clinic-cache.ts)
- [src/lib/healthcare/fast-path-responder.ts](src/lib/healthcare/fast-path-responder.ts)
- [src/lib/business/terminology.ts](src/lib/business/terminology.ts) must be narrowed to commerce-oriented labels and should no longer carry healthcare references.

### Healthcare-specific product behavior to replace

- medical clinic booking flows
- doctor scheduling and calendar logic
- patient messaging and triage
- appointment reminders and follow-up messaging
- medical FAQ and service import flows

These should be replaced by:
- storefront and customer inquiry flows
- order lifecycle communication
- catalog and stock notifications
- shipping and courier updates
- promotions and broadcast automation

### Removal strategy

This must be done in a staged sequence:
1. isolate and disable healthcare UI routes;
2. stop healthcare AI from being invoked in inbound WhatsApp routing;
3. remove healthcare-specific models only after associated API dependencies are removed;
4. clean the generic business terminology layer so it no longer includes medical segments.

This is intentionally not a code deletion task in this phase. It is a plan to do later after the commerce foundation is stable.

---

## 4. E-COMMERCE GAP

Final product target: Bangladesh-focused e-commerce WhatsApp CRM.

Required modules:
- Dashboard
- Customers
- Orders
- Products
- Inventory
- Warehouses
- Courier
- Invoices
- Expenses
- Coupons
- Campaigns
- Reports/Analytics
- WhatsApp Inbox
- Broadcasts
- Automations
- AI Assistant
- Team & Roles
- Settings
- Membership

### Module classification

| Module | Status | Why | References |
| --- | --- | --- | --- |
| Dashboard | READY | Summary route and metrics already exist and aggregate orders, customers, shipments, and stock. | [src/app/api/dashboard/route.ts](src/app/api/dashboard/route.ts), [src/app/(dashboard)](src/app/(dashboard)) |
| Customers | READY | Contact model and contact management UI are already present. | [prisma/schema.prisma](prisma/schema.prisma), [src/app/(dashboard)/contacts/page.tsx](src/app/(dashboard)/contacts/page.tsx) |
| Orders | ADAPT | Core model exists with many order fields but needs a Bangladesh commerce lifecycle and status alignment. | [prisma/schema.prisma](prisma/schema.prisma), [src/app/api/ecommerce/route.ts](src/app/api/ecommerce/route.ts) |
| Products | ADAPT | Product model exists but needs variants, SKU discipline, pricing, and Bangladesh-specific catalog rules. | [prisma/schema.prisma](prisma/schema.prisma), [src/app/api/ecommerce/route.ts](src/app/api/ecommerce/route.ts) |
| Inventory | ADAPT | Stock model exists, but stock movement and purchase receiving are incomplete or unstandardized. | [prisma/schema.prisma](prisma/schema.prisma): `Product`, `Warehouse`, `InventoryTransaction` |
| Warehouses | READY | Warehouse model exists and is usable for fulfillment centers. | [prisma/schema.prisma](prisma/schema.prisma): `Warehouse` |
| Courier | ADAPT | Shipment model is present, but a final courier workflow still needs explicit delivery management and tracking states. | [prisma/schema.prisma](prisma/schema.prisma): `CourierProvider`, `Shipment` |
| Invoices | ADAPT | Invoice model is present but likely needs stronger Bangladesh billing/checkout workflow alignment. | [prisma/schema.prisma](prisma/schema.prisma): `Invoice` |
| Expenses | BUILD | No final expense model or UI is clearly present. | None yet in current schema. |
| Coupons | READY | Coupon model already exists. | [prisma/schema.prisma](prisma/schema.prisma): `Coupon` |
| Campaigns | READY | Broadcast/campaign UIs exist and are aligned to WhatsApp promotions. | [src/app/(dashboard)/campaigns/page.tsx](src/app/(dashboard)/campaigns/page.tsx), [src/app/api/whatsapp/broadcast/route.ts](src/app/api/whatsapp/broadcast/route.ts) |
| Reports/Analytics | READY | Dashboard and metrics routes already provide sales and customer analytics. | [src/app/api/dashboard/route.ts](src/app/api/dashboard/route.ts) |
| WhatsApp Inbox | READY | Conversation + message layers are already built. | [prisma/schema.prisma](prisma/schema.prisma), [src/app/(dashboard)/inbox](src/app/(dashboard)/inbox) |
| Broadcasts | READY | Broadcast model is already in the schema and API. | [prisma/schema.prisma](prisma/schema.prisma): `Broadcast` |
| Automations | READY | Workflow engine and automation templates exist. | [src/lib/automations/engine.ts](src/lib/automations/engine.ts) |
| AI Assistant | ADAPT | AI is already present but must be repurposed from healthcare/business prompts to commerce support. | [src/services/ai-business.service.ts](src/services/ai-business.service.ts) |
| Team & Roles | READY | Tenant/workspace/roles are already present and reusable. | [prisma/schema.prisma](prisma/schema.prisma), [src/app/api/auth/signup/route.ts](src/app/api/auth/signup/route.ts) |
| Settings | ADAPT | Tenant configuration exists, but commerce-specific settings need to replace medical/business labels. | [prisma/schema.prisma](prisma/schema.prisma): `TenantConfiguration` |
| Membership | REPAIR | Final annual membership logic differs materially from existing manual approval flow. | [src/app/api/auth/login/route.ts](src/app/api/auth/login/route.ts), [src/app/api/super-admin/approve/route.ts](src/app/api/super-admin/approve/route.ts) |

### Modules to remove

- healthcare clinics/doctor booking flows
- healthcare AI assistant logic
- healthcare reminder/follow-up automation
- healthcare campaign templates
- any medical appointment setup

These should be removed as part of the product narrowing from a multi-domain template to a Bangladesh ecommerce WhatsApp CRM.

---

## 5. ORDER MANAGEMENT ARCHITECTURE

### Required final lifecycle

The current code already has a generic order model with statuses; before implementation, we should use the most compatible subset of those rather than inventing incompatible lifecycle names.

The existing model in [prisma/schema.prisma](prisma/schema.prisma) exposes fields like `status`, `paymentStatus`, `courierStatus`, `codCollected`, `shipment`, and `invoice`, which makes it a strong base for the commerce lifecycle.

Recommended lifecycle mapping:

- `new` → new order just created
- `pending_confirmation` → waiting for admin confirmation
- `confirmed` → accepted by business
- `processing` → packaging / preparation
- `ready_to_ship` → packed and handed to courier
- `shipped` → courier assigned / shipment created
- `delivered` → successfully received by customer
- `cancelled` → order cancelled before fulfillment
- `returned` → customer returned item
- `refunded` → refund completed

Important note:
- The current repo also has status values such as `pending`, `confirmed`, `packed`, `shipped`, `delivered`, `cancelled`, `returned` in dashboard logic and order summary code.
- Because the existing architecture is already using some of these names, the implementation should align with the existing DB semantics rather than introduce a completely different naming scheme.
- The safest model is to normalize the final lifecycle into a small set of canonical statuses while preserving compatibility with current names in query and reporting code.

### Required order capabilities

1. Manual order creation
   - create from admin side with customer + product selection
   - this fits current `Contact` + `Order` + `OrderItem` patterns

2. Customer information
   - name, phone, address, note, any customer metadata from `Contact`

3. Products / variants
   - current `Product` model supports `name`, `sku`, `stock`, `retailPrice`, `costPrice` and `category`
   - final implementation will need variant support beyond the current base schema

4. Quantity
   - already supported in `OrderItem.quantity`

5. Pricing
   - supported via `quantity`, `unitPrice`, `totalPrice`, `discountAmount`, `currency`

6. Discount
   - support in `Order.discountAmount` and `Coupon` model

7. Delivery charge
   - final order model needs explicit shipping / delivery fee field

8. COD
   - `Order.codCollected` exists already and is a strong fit

9. Order total
   - present as `totalAmount`

10. Courier
   - `CourierProvider` and `Shipment` are already designed for this

11. Tracking / consignment
   - `Shipment` model supports `trackingNumber`, `status`, `courierProviderId`, `pickupDate`, etc.

12. Order notes
   - `Order.notes` exists already

13. Status history
   - not yet fully formalized; must be added as a secondary history model or via JSON timeline events
   - `OrderTimelineEvent` already exists and is a strong reuse candidate

14. Return / exchange / refund support
   - the current schema does not appear to have a dedicated refund/exchange model, so this must be planned as an addition in the final commerce phase, not immediate code changes

### Recommended order architecture for final implementation

Reuse existing data model pieces and add missing canonical lifecycle concepts:
- `Order` remains the core entity
- `OrderItem` remains the line-item source
- `Shipment` remains the fulfillment carrier record
- `OrderTimelineEvent` remains the status event history source
- add/normalize status fields to match the intended lifecycle
- add explicit delivery fee / shipping fee field if not already represented clearly enough
- add dedicated return and refund records as a later model extension

---

## 6. PRODUCT + INVENTORY GAP

### Required for products

Current state:
- `Product` exists in [prisma/schema.prisma](prisma/schema.prisma)
- fields include `name`, `sku`, `barcode`, `description`, `costPrice`, `retailPrice`, `currency`, `stock`, `lowStockThreshold`, `images`, `isActive`

Required final additions:
- product categories and taxonomy must be finalized for Bangladesh commerce
- brand and supplier fields may be needed
- product status should be normalized for active / draft / discontinued
- variants and option combinations needed for sizing and color-specific SKUs

### Required for SKU

Existing baseline:
- `sku` exists
- `barcode` exists

Final requirement:
- standardized SKU generation and unique validation per tenant
- SKU should be required for active products and inventory-tracked items

### Required for variants

Current gap:
- no dedicated `ProductVariant` model is visible in the current schema
- the current system is single-SKU oriented

Plan:
- add product variant support or a variant model later, not in this planning phase
- keep product-level stock for now while selecting a variant-ready schema later

### Required for stock

Current state:
- `Product.stock` exists
- `InventoryTransaction` exists

Needed final behavior:
- stock should be decoupled from marketing data and tied to warehouse movement
- any sale or refund must generate stock movement ledger entries
- low stock threshold should trigger alerts in dashboard/WhatsApp messaging

### Required for low stock

Current state:
- `Product.lowStockThreshold` exists
- analytics route checks low stock in [src/app/api/dashboard/route.ts](src/app/api/dashboard/route.ts)

Needed final behavior:
- low stock warnings should be tied to real stock movement and warehouse-level inventory
- low stock threshold should be configurable per product and warehouse

### Required for stock movement

Current state:
- `InventoryTransaction` exists and is the correct base model

Needed final behavior:
- record the source and target warehouse for each movement
- track reason codes such as stock-in, stock-out, return, damage, adjustment, transfer
- maintain auditability for internal operations

### Required for warehouse

Current state:
- `Warehouse` exists and is correct for fulfillment centers or storage locations

Needed final behavior:
- warehouse-specific stock balances
- warehouse assignment for orders and pickups
- stock transfer flows between warehouses

### Required for purchase/stock receiving

Current state:
- there is no obvious purchase-order model or supplier receiving workflow in the current schema

Plan:
- this is a later e-commerce foundation addition
- if the architecture is kept minimal, a purchase-receipt model can be added later, but not as a prerequisite for the initial product conversion

---

## 7. BANGLADESH WORKFLOW

The final CRM must support Bangladesh e-commerce workflows, including local pricing and order handling.

### Required currency

- Use `৳` everywhere for pricing, totals, reports, and UI labels.
- The codebase currently includes several status/summary calculations and model defaults that appear to default to USD or generic `currency` values in [prisma/schema.prisma](prisma/schema.prisma).
- This must be normalized to Bangladeshi e-commerce behavior and prevented from using legacy USD/INR/healthcare logic.

### Required business rules

- local financial calculations in BDT/Taka
- COD is valid and important in Bangladesh e-commerce workflows
- courier and shipment sequencing should support local delivery and parcel flows
- order totals should include product price, discount, delivery charge, and COD handling
- customer phone and address handling should reflect Bangladesh local order flows

### Required exclusions

- no USD pricing defaults for the final commerce product
- no INR or healthcare-centric financial logic
- no patient/doctor/clinic financial conceptual model in the commerce app

---

## 8. MEMBERSHIP

Final requirement:
- ৳6,000/year
- manual admin activation only
- lifecycle: `Pending Activation`, `Active`, `Suspended`, `Renewed`, `Expired`
- duration: 365 days
- no Stripe, Razorpay, SSLCommerz, online subscription checkout, or recurring payment gateway

### Audit of current membership architecture

Current implementation evidence:
- [prisma/schema.prisma](prisma/schema.prisma): `User.subscriptionExpiresAt`, `User.selectedPlan`, `User.paymentProofAttached`, `User.paymentProofUrl`
- [src/app/api/auth/signup/route.ts](src/app/api/auth/signup/route.ts): signup stores a plan, creates a tenant, and sends OTP verification
- [src/app/api/auth/login/route.ts](src/app/api/auth/login/route.ts): checks `isVerified`, email verification, and subscription expiry
- [src/app/api/super-admin/approve/route.ts](src/app/api/super-admin/approve/route.ts): sets account activation and subscription expiry date
- [src/app/(auth)/signup/page.tsx](src/app/(auth)/signup/page.tsx): plan selection UI exists

### What matches the final requirement

- manual admin activation model exists
- expiration is already part of the user lifecycle
- the repo already has the right approval direction for a one-time annual membership

### What does not match final requirement

1. It is still too generic for a single annual Bangladesh commerce plan.
   - the code still speaks in terms of “selected plan,” “payment proof,” and generic SaaS tiers.

2. The final lifecycle needs to be explicit and normalized.
   - current code uses `isVerified`, `isEmailVerified`, and `subscriptionExpiresAt` as the main gates, which is not the same as a status-driven lifecycle model.

3. The required final field model should not include Stripe or payment gateway references.
   - those should be absent from the final plan.

4. The plan amount is not yet fixed to ৳6,000/year.
   - the UI and backend still feel “tiered SaaS” rather than one annual manual membership.

### Exact change required

The future implementation must:
- standardize membership status on the user or account model to one explicit lifecycle field
- set the annual duration to 365 days
- store the membership fee and the yearly amount as ৳6,000
- enforce admin activation only
- remove or ignore online payment gateway logic
- ensure expired users are blocked via login logic without introducing recurring subscription checkout

---

## 9. IMPLEMENTATION ORDER

The requested order is the correct default order, and the current codebase supports it without major contradiction.

### Final priority ordering

P0 — Critical blockers
- unify the architecture around Prisma-first tenant-aware flows
- remove the last major mixed-data-access patterns
- decide the final product target explicitly as Bangladesh commerce WhatsApp CRM

P1 — Core CRM stability
- stabilize auth/session
- stabilize tenant/workspace/role model
- stabilize contacts + conversations + message processing
- ensure dashboard and inbox data are consistent

P2 — E-commerce foundation
- finalize commerce product domain and business rules
- standardize product + catalog + coupon + basic dashboard paths
- remove any healthcare-specific product assumptions from the main UI

P3 — Order management
- finalize order lifecycle
- create order creation flow and status history
- connect customer, product, coupon, courier, and invoice flow

P4 — Inventory/products
- finalize product variants / SKU discipline
- implement warehouse stock and stock movement model
- connect low-stock warnings and movement audits

P5 — Courier/invoices
- finalize shipment lifecycle
- finalize invoice generation and status tracking
- integrate courier assignment and tracking events

P6 — Campaigns/broadcast/automation
- leverage existing WhatsApp broadcast model and automation engine
- turn it into order + promotion workflows rather than generic CRM automations

P7 — AI
- repurpose AI from healthcare/business to commerce support and support agents
- route AI to order assistance, warehouse alerts, and customer communication

P8 — Membership
- finalize ৳6,000/year, admin activation, 365-day expiry lifecycle
- remove generic plan logic and align login gates to final membership status

P9 — Healthcare removal
- remove/replace healthcare modules after the commerce foundation is stable
- disable all healthcare routes and AI integrations

P10 — UI/UX polish
- unify dashboard and app language to Bangladesh e-commerce flow
- remove healthcare or generic business terminology from UI

P11 — Production hardening
- environment validation, rate-limiting, monitoring, deployment, observability, and security checks

### Dependency note

The current codebase strongly suggests the dependency chain should be:

- architecture & product scope
- CRM stability
- account membership rules
- commerce data model
- orders
- inventory
- courier/invoices
- campaigns and automations
- AI
- healthcare removal
- final polish

This ordering is consistent with the actual code: CRM + WhatsApp + auth are the strongest components; e-commerce and membership need the most cleanup.

---

## 10. NO CODE CHANGES YET

This phase is planning only.

No code changes are being made in this phase.

The following are explicitly not part of this phase:
- no Prisma schema changes
- no healthcare deletion
- no redesign of the UI
- no new dependencies
- no new modules
- no API behavior changes

---

## Concise implementation roadmap

### Exact files likely to change

1. Core platform and product scope
   - [prisma/schema.prisma](prisma/schema.prisma)
   - [src/lib/auth.ts](src/lib/auth.ts)
   - [src/lib/middleware/auth.ts](src/lib/middleware/auth.ts)
   - [src/lib/rate-limit.ts](src/lib/rate-limit.ts)
   - [server.js](server.js)

2. Commerce foundation
   - [src/app/api/ecommerce/route.ts](src/app/api/ecommerce/route.ts)
   - [src/app/api/dashboard/route.ts](src/app/api/dashboard/route.ts)
   - [src/app/(dashboard)](src/app/(dashboard))
   - [src/components](src/components)

3. Orders and inventory
   - [prisma/schema.prisma](prisma/schema.prisma) order and product-related models
   - [src/app/api/whatsapp](src/app/api/whatsapp)
   - [src/app/(dashboard)/campaigns/page.tsx](src/app/(dashboard)/campaigns/page.tsx)

4. Membership and auth lifecycle
   - [src/app/api/auth/login/route.ts](src/app/api/auth/login/route.ts)
   - [src/app/api/auth/signup/route.ts](src/app/api/auth/signup/route.ts)
   - [src/app/api/auth/account/route.ts](src/app/api/auth/account/route.ts)
   - [src/app/api/super-admin/approve/route.ts](src/app/api/super-admin/approve/route.ts)
   - [src/app/(auth)](src/app/(auth))

5. Healthcare removal and suppression
   - [src/app/api/healthcare](src/app/api/healthcare)
   - [src/services/ai-healthcare.service.ts](src/services/ai-healthcare.service.ts)
   - [src/lib/healthcare](src/lib/healthcare)
   - [src/lib/business/terminology.ts](src/lib/business/terminology.ts)

### Exact Prisma models likely to change

- `User`
- `Tenant`
- `Role`
- `WorkspaceMember`
- `Profile`
- `Product`
- `Warehouse`
- `InventoryTransaction`
- `Order`
- `OrderItem`
- `Shipment`
- `Invoice`
- `Coupon`
- `Broadcast`
- `Conversation`
- `Message`
- `Automation`
- `BusinessProfile`
- `Clinic`
- `Doctor`
- `Appointment`
- `PatientIntake`
- `PatientFeedback`

### Dependencies between tasks

1. Product scope definition must come first.
2. Auth/session stability depends on product scope clarity.
3. Commerce data model is dependent on final scope and membership rules.
4. Order management depends on product, customer, and payment/membership rules.
5. Inventory depends on product and warehouse model definitions.
6. Courier/invoices depend on order + shipment + status lifecycle.
7. Campaigns/automation depend on product/order lifecycle and messaging events.
8. Membership and healthcare removal depend on final business model clarity.

### Highest-risk areas

- mixed legacy data access patterns
- healthcare model entanglement in the main app
- generic SaaS plan logic conflicting with fixed annual membership requirement
- product and inventory model gaps for variant/stock semantics
- order lifecycle naming mismatches with current DB conventions
- the repo’s broad multi-domain architecture meaning the product direction is still ambiguous

### Recommended first implementation task

The recommended first implementation task is:

1. Lock the target product architecture and data-access pattern.
2. Standardize the final product scope as Bangladesh e-commerce WhatsApp CRM.
3. Then implement the first stability pass in auth, tenant access, and the core CRM data layer.

This is the safest first move because the codebase already has the strongest foundations in CRM + WhatsApp + auth, and those components should be hardened before the commerce and membership conversion begins.

---

This plan intentionally does not make code changes. It is a planning document only and is ready for approval before implementation begins.
