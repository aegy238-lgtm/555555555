# AuraVoice Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Default Deny**: Every unmatched path is denied (`match /{document=**} { allow read, write: if false; }`).
2. **Path ID Hardening**: Every single-document operation (`get`, `create`, `update`, `delete`) validates its path ID against `^[a-zA-Z0-9_-]{1,128}$`.
3. **Admin Catalog Authority**: Only verified admins (`admins/{uid}` or verified admin email) can create, update, or delete `gifts`, `storeItems`, `roomBackgrounds`, `agencies`, `agents`, and `appSettings/luckyConfig` or `appSettings/agoraConfig`.
4. **Private Inventory Isolation**: `users/{userId}/private/{docId}` is strictly isolated to the owner (`request.auth.uid == userId`) or verified admin.
5. **Relational Room Subcollections (Master Gate)**: Writes to `rooms/{roomId}/messages/{messageId}` and `rooms/{roomId}/liveEvents/{eventId}` verify the parent room exists and `senderId == request.auth.uid` (unless system/admin).
6. **Immutable Ownership & Temporal Integrity**: `rooms/{roomId}.ownerId` cannot be stolen on update; `serverUpdatedAt` / `serverCreatedAt` must equal `request.time`.
7. **Volumetric Bounds & No Ghost Fields**: Every string has an explicit `.size()` limit, every list has a `.size()` cap, and every write validates allowed keys via `hasOnly()`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Shadow Field Injection on Gift**: Create `/gifts/g1` with an extra ghost key `isSuperHack: true`.
2. **Unverified Admin Email Spoof**: Attempt to write `/gifts/g2` with `email == 'aegy238@gmail.com'` and `email_verified == false`.
3. **ID Poisoning**: Write `/gifts/<200-char-junk-id>` or `/rooms/../../evil`.
4. **Non-Owner Private Inventory Read**: User B reads `/users/userA/private/inventory`.
5. **Room Ownership Hijack**: Non-owner updates `ownerId` on `/rooms/room1`.
6. **Orphaned Room Message**: Write `/rooms/nonexistent_room/messages/m1`.
7. **Message Sender Spoofing**: User A creates `/rooms/room1/messages/m2` with `senderId: "userB"`.
8. **Transaction Identity Spoofing**: User A creates `/transactions/tx1` with `userId: "userB"`.
9. **Client Timestamp Forgery**: Create `/transactions/tx2` with `serverCreatedAt` != `request.time`.
10. **Oversized Payload (DoW)**: Update `/users/userA` with a 5000-char `bio` (> 400 limit).
11. **Self-Privilege Escalation**: Non-admin attempts to create `/admins/{uid}`.
12. **Terminal Transaction Mutation**: Non-admin attempts to modify an already `completed` transaction `/transactions/tx1`.
