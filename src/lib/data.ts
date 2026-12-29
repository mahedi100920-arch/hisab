import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  SCHEMA_LIMITS,
  type CategoryDraft,
  type TransactionDraft,
  type UserProfile,
} from '../types';
import { db, handleFirestoreError, OperationType } from './firebase';
import { DEFAULT_CATEGORIES } from './format';

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }

    const displayName = (user.displayName || user.email?.split('@')[0] || 'ব্যবহারকারী')
      .trim()
      .slice(0, SCHEMA_LIMITS.DISPLAY_NAME_MAX);

    const payload: Record<string, unknown> = {
      ownerId: user.uid,
      displayName,
      currencySymbol: '৳',
      defaultCategoriesSeeded: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (user.email) {
      payload.email = user.email.slice(0, 200);
    }
    if (user.photoURL) {
      payload.photoURL = user.photoURL.slice(0, 500);
    }

    await setDoc(ref, payload);
    const created = await getDoc(ref);
    return created.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function seedDefaultCategories(uid: string): Promise<void> {
  const path = `users/${uid}/categories`;
  try {
    const batch = writeBatch(db);
    DEFAULT_CATEGORIES.forEach((cat, idx) => {
      const id = `default_${cat.type}_${idx + 1}`;
      const catRef = doc(db, 'users', uid, 'categories', id);
      batch.set(catRef, {
        ownerId: uid,
        name: cat.name.slice(0, SCHEMA_LIMITS.CATEGORY_NAME_MAX),
        type: cat.type,
        color: cat.color,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    const userRef = doc(db, 'users', uid);
    batch.update(userRef, {
      defaultCategoriesSeeded: true,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

function validateCategoryDraft(draft: CategoryDraft): {
  name: string;
  type: 'income' | 'expense';
  color: string;
} {
  const name = draft.name.trim().slice(0, SCHEMA_LIMITS.CATEGORY_NAME_MAX);
  if (!name) {
    throw new Error('ক্যাটাগরির নাম লিখুন।');
  }
  if (!SCHEMA_LIMITS.COLOR_PATTERN.test(draft.color)) {
    throw new Error('সঠিক রঙ নির্বাচন করুন।');
  }
  return { name, type: draft.type, color: draft.color };
}

export async function addCategory(uid: string, draft: CategoryDraft): Promise<string> {
  const valid = validateCategoryDraft(draft);
  const newRef = doc(collection(db, 'users', uid, 'categories'));
  const path = `users/${uid}/categories/${newRef.id}`;
  try {
    await setDoc(newRef, {
      ownerId: uid,
      name: valid.name,
      type: valid.type,
      color: valid.color,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return newRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCategory(
  uid: string,
  categoryId: string,
  patch: { name: string; color: string },
): Promise<void> {
  const name = patch.name.trim().slice(0, SCHEMA_LIMITS.CATEGORY_NAME_MAX);
  if (!name) {
    throw new Error('ক্যাটাগরির নাম লিখুন।');
  }
  if (!SCHEMA_LIMITS.COLOR_PATTERN.test(patch.color)) {
    throw new Error('সঠিক রঙ নির্বাচন করুন।');
  }
  const path = `users/${uid}/categories/${categoryId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'categories', categoryId), {
      name,
      color: patch.color,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCategory(uid: string, categoryId: string): Promise<void> {
  const path = `users/${uid}/categories/${categoryId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'categories', categoryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

function validateTransactionDraft(draft: TransactionDraft) {
  const title = draft.title.trim().slice(0, SCHEMA_LIMITS.TX_TITLE_MAX);
  if (!title) {
    throw new Error('হিসাবের নাম লিখুন।');
  }
  const amount = Number(draft.amount);
  if (!Number.isFinite(amount) || amount <= 0 || amount > SCHEMA_LIMITS.TX_AMOUNT_MAX) {
    throw new Error('সঠিক টাকার পরিমাণ লিখুন।');
  }
  if (!SCHEMA_LIMITS.ID_PATTERN.test(draft.categoryId)) {
    throw new Error('একটি ক্যাটাগরি নির্বাচন করুন।');
  }
  const categoryName = draft.categoryName.trim().slice(0, SCHEMA_LIMITS.CATEGORY_NAME_MAX);
  if (!categoryName) {
    throw new Error('একটি ক্যাটাগরি নির্বাচন করুন।');
  }
  if (!SCHEMA_LIMITS.DATE_PATTERN.test(draft.date)) {
    throw new Error('সঠিক তারিখ নির্বাচন করুন।');
  }
  const monthKey = draft.date.slice(0, 7);
  const year = parseInt(draft.date.slice(0, 4), 10);
  if (year < SCHEMA_LIMITS.YEAR_MIN || year > SCHEMA_LIMITS.YEAR_MAX) {
    throw new Error('তারিখটি ২০০০ থেকে ২১০০ সালের মধ্যে হতে হবে।');
  }
  const note = (draft.note || '').trim().slice(0, SCHEMA_LIMITS.TX_NOTE_MAX);

  return {
    title,
    amount: Math.round(amount * 100) / 100,
    type: draft.type,
    categoryId: draft.categoryId,
    categoryName,
    date: draft.date,
    monthKey,
    year,
    note,
  };
}

export async function addTransaction(uid: string, draft: TransactionDraft): Promise<string> {
  const valid = validateTransactionDraft(draft);
  const newRef = doc(collection(db, 'users', uid, 'transactions'));
  const path = `users/${uid}/transactions/${newRef.id}`;
  try {
    const payload: Record<string, unknown> = {
      ownerId: uid,
      title: valid.title,
      amount: valid.amount,
      type: valid.type,
      categoryId: valid.categoryId,
      categoryName: valid.categoryName,
      date: valid.date,
      monthKey: valid.monthKey,
      year: valid.year,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (valid.note) {
      payload.note = valid.note;
    }
    await setDoc(newRef, payload);
    return newRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateTransaction(
  uid: string,
  transactionId: string,
  draft: TransactionDraft,
): Promise<void> {
  const valid = validateTransactionDraft(draft);
  const path = `users/${uid}/transactions/${transactionId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'transactions', transactionId), {
      title: valid.title,
      amount: valid.amount,
      type: valid.type,
      categoryId: valid.categoryId,
      categoryName: valid.categoryName,
      date: valid.date,
      monthKey: valid.monthKey,
      year: valid.year,
      note: valid.note,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTransaction(uid: string, transactionId: string): Promise<void> {
  const path = `users/${uid}/transactions/${transactionId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'transactions', transactionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
