# Security Specification — TorvixStore Firestore Rules

## 1. Data Invariants
1. **Identity Integrity**: Every order in `/orders/{orderId}` MUST carry `userId == request.auth.uid` on creation, and `userId` and `createdAt` are strictly immutable on update.
2. **Verified Email Gate**: Customer order creation and updates require `request.auth.token.email_verified == true`.
3. **Referential Integrity**: Every order MUST reference an existing `/catalog/{productId}` document verified via `exists()`.
4. **Initial & Terminal State Locking**: New orders MUST start with `status == 'pending'` and `deliveryNote == ''`. Once an order reaches `'completed'` or `'rejected'`, customers cannot modify it; only `isAdmin()` can transition statuses or write `deliveryNote`.
5. **PII Isolation**: Orders contain `userEmail`, `senderPhone`, and `playerIdentifier`. Both `get` and `list` on `/orders` enforce `resource.data.userId == request.auth.uid || isAdmin()`.
6. **Admin RBAC & Anti-Spoofing**: `isAdmin()` validates `email_verified == true` for the bootstrapped owner email or existence in `/admins/{uid}`. Clients cannot self-register into `/admins`.
7. **Temporal Integrity**: All `createdAt` and `updatedAt` fields must equal `request.time`.

## 2. Dirty Dozen Adversarial Payloads
1. **Shadow Admin Injection**: Unprivileged user attempts `create` on `/admins/{uid}` with `{ role: "admin" }` -> `PERMISSION_DENIED`.
2. **Email Spoofing**: Unverified token claiming admin email attempts `update` on `/settings/storeConfig` -> `PERMISSION_DENIED`.
3. **Order Identity Spoofing**: Authenticated user creates order with `userId: "other_user_uid"` -> `PERMISSION_DENIED`.
4. **Pre-Approved Order Bypass**: Customer creates order directly with `status: "completed"` -> `PERMISSION_DENIED`.
5. **Client Delivery Note Injection**: Customer creates order with `deliveryNote: "FREE_PIN"` -> `PERMISSION_DENIED`.
6. **Ghost Field Shadow Update**: Customer updates pending order injecting `amountBs: 1` or `isPaid: true` -> `PERMISSION_DENIED`.
7. **Orphaned Catalog Reference**: Customer creates order with nonexistent `productId: "fake_game_999"` -> `PERMISSION_DENIED`.
8. **Blanket Order List Scraping**: Customer calls `list` on `/orders` without `where('userId', '==', uid)` -> `PERMISSION_DENIED`.
9. **Cross-User Order Read**: Customer A attempts `get` on Customer B's order -> `PERMISSION_DENIED`.
10. **Terminal State Tampering**: Customer updates a `completed` order to alter `referenceNumber` -> `PERMISSION_DENIED`.
11. **ID Poisoning / Oversized Payload**: Attacker writes a 1.5KB document ID or 10KB `referenceNumber` -> `PERMISSION_DENIED`.
12. **Client Timestamp Forgery**: Customer sends custom past `createdAt` timestamp instead of server `request.time` -> `PERMISSION_DENIED`.
