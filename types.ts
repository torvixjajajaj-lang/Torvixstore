export type ProductCategory = 'game' | 'streaming';

export type PaymentMethod = 'pago_movil' | 'transferencia';

export type OrderStatus = 'pending' | 'verifying' | 'completed' | 'rejected';

export interface ProductPackage {
  id: string;
  label: string;
  priceUsd: number;
  bonusText?: string;
}

export interface CatalogProduct {
  id: string;
  name: string;
  slug: string;
  category: ProductCategory;
  currencyUnit: string;
  identifierLabel: string;
  identifierPlaceholder: string;
  requiresServer?: boolean;
  serverLabel?: string;
  description: string;
  imageKey: string;
  imageUrl?: string;
  accentHex: string;
  active: boolean;
  packages: ProductPackage[];
  updatedAt?: unknown;
}

export type RateMode = 'auto' | 'manual';

export type RateSource = 'paralelo' | 'oficial';

export interface StoreSettings {
  exchangeRateBs: number;
  rateLabel: string;
  rateMode?: RateMode;
  rateSource?: RateSource;
  lastRateSyncAt?: string;
  whatsappNumber: string;
  pagoMovilBank: string;
  pagoMovilId: string;
  pagoMovilPhone: string;
  transferBank: string;
  transferAccount: string;
  transferHolder: string;
  transferId: string;
  deliveryEstimate?: string;
  businessHours?: string;
  updatedAt?: unknown;
}

export interface TopUpOrder {
  id: string;
  userId: string;
  userEmail: string;
  userName: string;
  productId: string;
  productName: string;
  category: ProductCategory;
  packageId: string;
  packageLabel: string;
  playerIdentifier: string;
  accountServer?: string;
  amountUsd: number;
  exchangeRateUsed: number;
  amountBs: number;
  paymentMethod: PaymentMethod;
  referenceNumber: string;
  senderBank: string;
  senderPhone: string;
  whatsappContact?: string;
  status: OrderStatus;
  deliveryNote: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

/**
 * Synchronized validation limits matching firebase-blueprint.json and firestore.rules
 */
export const FIELD_LIMITS = {
  idPattern: /^[a-zA-Z0-9_-]+$/,
  slugPattern: /^[a-z0-9-]+$/,
  referencePattern: /^[A-Z0-9-]+$/,
  whatsappPattern: /^[0-9+]+$/,
  pinPattern: /^[0-9]{4,12}$/,
  playerIdentifier: { min: 2, max: 120 },
  accountServer: { max: 40 },
  referenceNumber: { min: 4, max: 30 },
  senderBank: { min: 2, max: 60 },
  senderPhone: { min: 7, max: 25 },
  whatsappContact: { min: 7, max: 25 },
  deliveryNote: { max: 300 },
  rateLabel: { min: 2, max: 60 },
  lastRateSyncAt: { max: 60 },
  bankName: { min: 2, max: 80 },
  docId: { min: 4, max: 25 },
  accountNumber: { min: 10, max: 35 },
  holderName: { min: 2, max: 100 },
  imageUrl: { max: 500 },
  deliveryEstimate: { min: 2, max: 80 },
  businessHours: { min: 2, max: 100 },
} as const;
