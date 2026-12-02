/**
 * Firestore Security Rules TDD Spec (Dirty Dozen Adversarial Payloads)
 * Designed for verification against firestore.rules using @firebase/rules-unit-testing.
 */
export interface SecurityTestCase {
  id: number;
  name: string;
  collectionPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expectedResult: 'PERMISSION_DENIED';
  payload?: Record<string, unknown>;
}

export const DIRTY_DOZEN_TESTS: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Shadow Field Injection on Gift',
    collectionPath: 'gifts/gift_shadow_1',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    payload: { id: 'gift_shadow_1', name: 'Shadow', nameAr: 'ظل', isSuperHack: true },
  },
  {
    id: 2,
    name: 'Unverified Admin Email Spoof',
    collectionPath: 'gifts/gift_spoof_2',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    payload: { id: 'gift_spoof_2', name: 'Spoof', nameAr: 'مزور' },
  },
  {
    id: 3,
    name: 'Path ID Poisoning (>128 chars)',
    collectionPath: `gifts/${'a'.repeat(160)}`,
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Cross-User Private Inventory Read (PII/Inventory Isolation)',
    collectionPath: 'users/user_victim/private/inventory',
    operation: 'get',
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Room Ownership Hijack',
    collectionPath: 'rooms/room_main_1',
    operation: 'update',
    expectedResult: 'PERMISSION_DENIED',
    payload: { ownerId: 'attacker_uid' },
  },
  {
    id: 6,
    name: 'Orphaned Room Message Create',
    collectionPath: 'rooms/missing_room_999/messages/msg_1',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Room Message Sender Spoofing',
    collectionPath: 'rooms/room_main_1/messages/msg_spoof',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    payload: { senderId: 'someone_else', text: 'spoofed' },
  },
  {
    id: 8,
    name: 'Transaction UserId Spoofing',
    collectionPath: 'transactions/tx_spoof',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    payload: { userId: 'victim_uid', coinsDelta: 9999999 },
  },
  {
    id: 9,
    name: 'Forged Client ServerTimestamp',
    collectionPath: 'transactions/tx_time_spoof',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    payload: { serverCreatedAt: '2020-01-01T00:00:00Z' },
  },
  {
    id: 10,
    name: 'Oversized Bio Payload (Denial of Wallet)',
    collectionPath: 'users/user_attacker',
    operation: 'update',
    expectedResult: 'PERMISSION_DENIED',
    payload: { bio: 'x'.repeat(2000) },
  },
  {
    id: 11,
    name: 'Self-Assigned Admin Escalation',
    collectionPath: 'admins/user_attacker',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    payload: { role: 'superadmin' },
  },
  {
    id: 12,
    name: 'Terminal Completed Transaction Tampering',
    collectionPath: 'transactions/tx_completed_1',
    operation: 'update',
    expectedResult: 'PERMISSION_DENIED',
    payload: { status: 'pending', coinsDelta: 500000 },
  },
];
