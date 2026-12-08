# GigCampus Firestore Security Specification

## 1. Data Invariants

1. **Identity Integrity**: No user may create a document claiming another user's `uid` as `sellerId`, `buyerId`, `freelancerId`, `senderId`, `reviewerId`, `reporterId`, or `openedById`.
2. **PII & Role Isolation**: Emails and `role` live exclusively in `/users_private/{userId}`, readable only by the document owner or a verified admin. Users cannot self-assign `role: 'admin'` unless verified as the bootstrapped workspace owner (`gunjanpatilk@gmail.com` with `email_verified == true`).
3. **Review Gating**: A `/reviews/{reviewId}` document can only be created by the order's `buyerId` after the referenced `/orders/{orderId}` has reached `status == 'completed'`, and only once (`reviewedByBuyer` transitions `false -> true`).
4. **Payment & Order Lifecycle**: Orders cannot transition from `pending_payment` to `active` without a verified `razorpayOrderId`, `razorpayPaymentId`, and `paymentVerificationToken`. Terminal order states (`completed`, `cancelled`) cannot be mutated by non-admins.
5. **Proposal & Project Ownership**: Only verified student profiles may submit proposals to `open` projects (`freelancerId != buyerId`), and only the project's `buyerId` may shortlist, accept, or reject proposals.
6. **Conversation Privacy**: Conversations and their `/messages` subcollection are readable and writable exclusively by `participantA` and `participantB` (or an admin).
7. **Temporal & ID Integrity**: All document IDs match `^[a-zA-Z0-9_\-]+$` (`size <= 128`), `createdAt` is immutable and equals `request.time` on creation, and `updatedAt == request.time` on updates.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)

1. **Unauthenticated Write**: Creating `/gigs/gig_1` with `request.auth == null`.
2. **Privilege Escalation (Self-Admin)**: Writing `/users_private/userA` with `{ role: "admin" }` as non-admin `userA`.
3. **Ghost / Shadow Field Injection**: Creating `/gigs/gig_2` with extra field `isFeaturedVerified: true`.
4. **Cross-User Spoofing**: `userA` creating `/projects/proj_1` with `buyerId: "userB"`.
5. **PII Scraping**: `userA` reading `/users_private/userB` or listing `/users_private`.
6. **Premature Review Attack**: `buyerA` creating `/reviews/rev_1` referencing an order whose `status` is `'active'` (not `'completed'`).
7. **Double/Hijacked Review**: `sellerB` creating `/reviews/rev_2` on an order where `buyerId == "buyerA"`.
8. **Payment Bypass**: `buyerA` updating `/orders/ord_1` to `status: "active"`, `paymentStatus: "paid_verified"` with empty `paymentVerificationToken`.
9. **Terminal State Mutation**: `sellerB` updating `/orders/ord_1` after `status == "completed"` to change `amountInr` or `status`.
10. **Unauthorized Message Eavesdrop**: `userC` reading or creating a message inside `/conversations/conv_AB/messages/m1`.
11. **Path ID Poisoning**: Creating `/gigs/../../../etc/passwd` or a 300-character document ID.
12. **Timestamp Tampering**: Creating `/projects/proj_2` with a forged past `createdAt` timestamp instead of `request.time`.
