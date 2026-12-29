# Security Specification — হিসাব খাতা (HisabKhata)

## 1. Data Invariants & Master Source of Truth
- **Owner Isolation**: Every document lives under `/users/{userId}`. Only the authenticated, email-verified user whose `request.auth.uid == userId` can read, list, create, update, or delete records under their subtree.
- **PII Isolation**: User profile documents (`/users/{userId}`) contain optional `email` and `photoURL`. Access is strictly restricted to `isOwner(userId)` — never blanket `isSignedIn()`.
- **Global Consistency**: Creating a `Transaction` requires `categoryId` to exist inside `/users/{userId}/categories/{categoryId}` and match the transaction's `type` (`income` or `expense`).
- **Temporal Integrity**: `createdAt` and `updatedAt` must equal `request.time`. On update, `ownerId` and `createdAt` are immutable.
- **Date Consistency**: On a `Transaction`, `date` matches `YYYY-MM-DD`, `monthKey` equals `date[0:7]`, and `year` is an integer between `2000` and `2100` matching `date[0:4]`.
- **Volumetric Bounds**: Every string and document ID has strict `.size()` and regex bounds (`^[a-zA-Z0-9_\-]+$`). `amount` must be a positive number `> 0` and `<= 1000000000`.
- **Zero Shadow Fields**: `create` enforces `hasAll` and `hasOnly`. `update` enforces `isValid[Entity](incoming())` and named action `affectedKeys().hasOnly(...)`.

## 2. The "Dirty Dozen" Malicious Payloads
1. **Cross-User Read/Write (Identity Spoofing)**: User A writes `/users/userB/transactions/tx1` with `ownerId: "userA"`. -> `PERMISSION_DENIED`
2. **Unverified Email Write**: Authenticated user with `email_verified: false` creates a transaction. -> `PERMISSION_DENIED`
3. **Shadow Field Injection**: Create category with extra ghost field `isAdmin: true`. -> `PERMISSION_DENIED`
4. **Negative Amount Poisoning**: Create transaction with `amount: -500`. -> `PERMISSION_DENIED`
5. **Client Timestamp Forgery**: Create transaction with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`. -> `PERMISSION_DENIED`
6. **Orphan Category Reference**: Create transaction referencing non-existent `categoryId: "missing-cat"`. -> `PERMISSION_DENIED`
7. **Category Type Mismatch**: Create `income` transaction linked to an `expense` category. -> `PERMISSION_DENIED`
8. **ID Poisoning Attack**: Create document at `/users/u1/categories/` with 500-character or space-containing ID. -> `PERMISSION_DENIED`
9. **Immutable Field Tampering**: Update transaction changing `ownerId` or `createdAt`. -> `PERMISSION_DENIED`
10. **Date / MonthKey Desync**: Create transaction with `date: "2026-05-12"`, `monthKey: "2026-01"`, `year: 2025`. -> `PERMISSION_DENIED`
11. **Oversized Note (DoW Attack)**: Create transaction with 5,000-character `note`. -> `PERMISSION_DENIED`
12. **Blanket List Query Scrape**: User A queries `/users/userB/transactions` without ownership. -> `PERMISSION_DENIED`
