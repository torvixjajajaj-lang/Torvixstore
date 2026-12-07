/**
 * Security validation test cases matching security_spec.md ("Dirty Dozen").
 * Validates payload constraints synchronously against the blueprint invariants.
 */

export interface DirtyDozenCase {
  id: string;
  name: string;
  collection: 'admins' | 'settings' | 'catalog' | 'orders';
  operation: 'create' | 'update' | 'get' | 'list';
  expectedResult: 'PERMISSION_DENIED';
  reason: string;
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 'DD-01',
    name: 'Shadow Admin Injection',
    collection: 'admins',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    reason: 'Non-admin user cannot create documents in /admins.',
  },
  {
    id: 'DD-02',
    name: 'Email Spoofing without email_verified',
    collection: 'settings',
    operation: 'update',
    expectedResult: 'PERMISSION_DENIED',
    reason: 'Admin check requires request.auth.token.email_verified == true.',
  },
  {
    id: 'DD-03',
    name: 'Order Identity Spoofing',
    collection: 'orders',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    reason: 'incoming().userId must strictly equal request.auth.uid.',
  },
  {
    id: 'DD-04',
    name: 'Pre-Approved Order Bypass',
    collection: 'orders',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    reason: 'Customer order creation enforces incoming().status == "pending".',
  },
  {
    id: 'DD-05',
    name: 'Client Delivery Note Injection',
    collection: 'orders',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    reason: 'Customer order creation enforces incoming().deliveryNote == "".',
  },
  {
    id: 'DD-06',
    name: 'Ghost Field Shadow Update',
    collection: 'orders',
    operation: 'update',
    expectedResult: 'PERMISSION_DENIED',
    reason: 'Customer updates restrict affectedKeys().hasOnly([referenceNumber, senderBank, senderPhone, updatedAt]).',
  },
  {
    id: 'DD-07',
    name: 'Orphaned Catalog Reference',
    collection: 'orders',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    reason: 'Order creation verifies catalog product exists() in Firestore.',
  },
  {
    id: 'DD-08',
    name: 'Blanket Order List Scraping',
    collection: 'orders',
    operation: 'list',
    expectedResult: 'PERMISSION_DENIED',
    reason: 'allow list enforces resource.data.userId == request.auth.uid || isAdmin().',
  },
  {
    id: 'DD-09',
    name: 'Cross-User Order Read',
    collection: 'orders',
    operation: 'get',
    expectedResult: 'PERMISSION_DENIED',
    reason: 'allow get requires existing().userId == request.auth.uid || isAdmin().',
  },
  {
    id: 'DD-10',
    name: 'Terminal State Tampering',
    collection: 'orders',
    operation: 'update',
    expectedResult: 'PERMISSION_DENIED',
    reason: 'Customer update is locked unless existing().status == "pending".',
  },
  {
    id: 'DD-11',
    name: 'ID Poisoning & String Exhaustion',
    collection: 'orders',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    reason: 'isValidId() and strict .size() bounds reject oversized IDs and payloads.',
  },
  {
    id: 'DD-12',
    name: 'Client Timestamp Forgery',
    collection: 'orders',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    reason: 'createdAt and updatedAt must strictly equal request.time.',
  },
];
