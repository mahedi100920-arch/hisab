import type { Timestamp } from 'firebase/firestore';

export type TransactionType = 'income' | 'expense';

export type AppView = 'dashboard' | 'ledger' | 'annual' | 'categories';

// Synchronized verbatim with firebase-blueprint.json
export const SCHEMA_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  COLOR_PATTERN: /^#[0-9a-fA-F]{6}$/,
  DATE_PATTERN: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
  MONTH_KEY_PATTERN: /^[0-9]{4}-[0-9]{2}$/,
  DISPLAY_NAME_MAX: 120,
  CATEGORY_NAME_MAX: 60,
  TX_TITLE_MAX: 120,
  TX_NOTE_MAX: 300,
  TX_AMOUNT_MAX: 1000000000,
  YEAR_MIN: 2000,
  YEAR_MAX: 2100,
} as const;

export interface UserProfile {
  ownerId: string;
  displayName: string;
  email?: string;
  photoURL?: string;
  currencySymbol: string;
  defaultCategoriesSeeded: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface Category {
  id: string;
  ownerId: string;
  name: string;
  type: TransactionType;
  color: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Transaction {
  id: string;
  ownerId: string;
  title: string;
  amount: number;
  type: TransactionType;
  categoryId: string;
  categoryName: string;
  date: string; // YYYY-MM-DD
  monthKey: string; // YYYY-MM
  year: number;
  note?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface TransactionDraft {
  title: string;
  amount: number;
  type: TransactionType;
  categoryId: string;
  categoryName: string;
  date: string;
  note?: string;
}

export interface CategoryDraft {
  name: string;
  type: TransactionType;
  color: string;
}
