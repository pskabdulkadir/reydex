/**
 * Firestore Service - Tüm veri operasyonları
 * Dekontlar, abonelikler, kullanıcılar, aktiviteler
 */

import {
  collection,
  doc,
  addDoc,
  updateDoc,
  getDoc,
  getDocs,
  query,
  where,
  orderBy,
  onSnapshot,
  serverTimestamp,
  Timestamp,
  limit,
  setDoc,
} from 'firebase/firestore';
import {
  ref,
  uploadBytes,
  getDownloadURL,
} from 'firebase/storage';
import { db, storage } from './firebase';
import { PACKAGES } from '@shared/packages';

// ===================== TİPLER =====================

export type ReceiptStatus = 'pending' | 'approved' | 'rejected';
export type SubscriptionStatus = 'active' | 'expired' | 'cancelled';
export type UserRole = 'user' | 'admin' | 'manager';

export interface Receipt {
  id: string;
  userId: string;
  username?: string;
  plan: string;
  amount: number;
  status: ReceiptStatus;
  file_url: string;
  file_name: string;
  file_size: number;
  mime_type: string;
  uploaded_at: number;
  approved_at?: number;
  approved_by?: string;
  approval_notes?: string;
  subscription_id?: string;
}

export interface Subscription {
  id: string;
  userId: string;
  username?: string;
  plan: string;
  status: SubscriptionStatus;
  start_date: number;
  end_date: number;
  hours_total: number;
  created_at: number;
  created_by?: string;
  receipt_id?: string;
  amount?: number;
}

export interface FirestoreUser {
  uid: string;
  username: string;
  email?: string;
  phone?: string;
  role: UserRole;
  status: 'active' | 'inactive' | 'banned';
  createdAt: number;
  lastLogin?: number;
  package?: string;
}

export interface Activity {
  id: string;
  userId: string;
  username: string;
  action: string;
  details?: string;
  page?: string;
  timestamp: number;
}

// ===================== PAKET SÜRELERİ =====================

export function getPlanDurationMs(plan: string): number {
  const pkg = PACKAGES[plan as keyof typeof PACKAGES];
  if (pkg) return pkg.durationMs;
  // fallback
  const hours: Record<string, number> = {
    starter: 1,
    pro: 3,
    deep: 12,
    ultimate: 24,
    monthly: 30 * 24,
    master: 365 * 100 * 24,
  };
  return (hours[plan] || 1) * 60 * 60 * 1000;
}

export function getPlanDisplayName(plan: string): string {
  const pkg = PACKAGES[plan as keyof typeof PACKAGES];
  if (pkg) return pkg.name;
  return plan;
}

export function getPlanDurationLabel(plan: string): string {
  const pkg = PACKAGES[plan as keyof typeof PACKAGES];
  if (pkg) return pkg.duration;
  return '?';
}

// ===================== DEKONTİŞLEMLERİ =====================

/**
 * Dosyayı Firebase Storage'a yükle ve Firestore'a kaydet
 */
export async function uploadReceiptFile(
  userId: string,
  username: string,
  plan: string,
  amount: number,
  file: File
): Promise<Receipt> {
  // 1. Dosyayı Storage'a yükle
  const timestamp = Date.now();
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const storageRef = ref(storage, `receipts/${userId}/${timestamp}_${safeName}`);

  const snapshot = await uploadBytes(storageRef, file, {
    contentType: file.type,
  });
  const downloadUrl = await getDownloadURL(snapshot.ref);

  // 2. Firestore'a kaydet
  const receiptData = {
    userId,
    username,
    plan,
    amount,
    status: 'pending' as ReceiptStatus,
    file_url: downloadUrl,
    file_name: file.name,
    file_size: file.size,
    mime_type: file.type,
    uploaded_at: timestamp,
    created_at: serverTimestamp(),
  };

  const docRef = await addDoc(collection(db, 'receipts'), receiptData);

  // 3. Kullanıcıya pending subscription işaretle
  await updateDoc(doc(db, 'users', userId), {
    pendingPlan: plan,
    pendingReceiptId: docRef.id,
    updatedAt: serverTimestamp(),
  }).catch(() => {
    // user doc yoksa oluştur
    return setDoc(doc(db, 'users', userId), {
      uid: userId,
      username,
      pendingPlan: plan,
      pendingReceiptId: docRef.id,
      role: 'user',
      status: 'active',
      createdAt: timestamp,
      updatedAt: timestamp,
    }, { merge: true });
  });

  return {
    id: docRef.id,
    ...receiptData,
  };
}

/**
 * Kullanıcının dekontlarını getir (tek seferlik)
 */
export async function getUserReceipts(userId: string): Promise<Receipt[]> {
  const q = query(
    collection(db, 'receipts'),
    where('userId', '==', userId),
    orderBy('uploaded_at', 'desc')
  );
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...d.data() } as Receipt));
}

/**
 * Kullanıcının dekontlarını gerçek zamanlı dinle
 */
export function listenToUserReceipts(
  userId: string,
  callback: (receipts: Receipt[]) => void
): () => void {
  const q = query(
    collection(db, 'receipts'),
    where('userId', '==', userId),
    orderBy('uploaded_at', 'desc')
  );
  return onSnapshot(q, snap => {
    const receipts = snap.docs.map(d => ({ id: d.id, ...d.data() } as Receipt));
    callback(receipts);
  });
}

/**
 * Bekleyen (pending) tüm dekontları gerçek zamanlı dinle (admin)
 */
export function listenToPendingReceipts(
  callback: (receipts: Receipt[]) => void
): () => void {
  const q = query(
    collection(db, 'receipts'),
    where('status', '==', 'pending'),
    orderBy('uploaded_at', 'desc')
  );
  return onSnapshot(q, snap => {
    const receipts = snap.docs.map(d => ({ id: d.id, ...d.data() } as Receipt));
    callback(receipts);
  });
}

/**
 * Tüm dekontları gerçek zamanlı dinle (admin)
 */
export function listenToAllReceipts(
  callback: (receipts: Receipt[]) => void
): () => void {
  const q = query(
    collection(db, 'receipts'),
    orderBy('uploaded_at', 'desc'),
    limit(200)
  );
  return onSnapshot(q, snap => {
    const receipts = snap.docs.map(d => ({ id: d.id, ...d.data() } as Receipt));
    callback(receipts);
  });
}

/**
 * Dekontu onayla → abonelik oluştur
 */
export async function approveReceipt(
  receiptId: string,
  adminId: string,
  notes: string = 'Onaylandı'
): Promise<Subscription> {
  const receiptRef = doc(db, 'receipts', receiptId);
  const receiptSnap = await getDoc(receiptRef);

  if (!receiptSnap.exists()) {
    throw new Error('Dekont bulunamadı');
  }

  const receipt = { id: receiptId, ...receiptSnap.data() } as Receipt;
  const now = Date.now();
  const durationMs = getPlanDurationMs(receipt.plan);
  const endDate = now + durationMs;

  // 1. Abonelik oluştur
  const subData = {
    userId: receipt.userId,
    username: receipt.username || '',
    plan: receipt.plan,
    status: 'active' as SubscriptionStatus,
    start_date: now,
    end_date: endDate,
    hours_total: durationMs / (1000 * 60 * 60),
    amount: receipt.amount,
    created_at: now,
    created_by: adminId,
    receipt_id: receiptId,
  };

  const subRef = await addDoc(collection(db, 'subscriptions'), subData);

  // 2. Dekontu güncelle
  await updateDoc(receiptRef, {
    status: 'approved',
    approved_at: now,
    approved_by: adminId,
    approval_notes: notes,
    subscription_id: subRef.id,
  });

  // 3. Kullanıcı belgesini güncelle
  await setDoc(doc(db, 'users', receipt.userId), {
    activeSubscriptionId: subRef.id,
    subscriptionPlan: receipt.plan,
    subscriptionEndDate: endDate,
    subscriptionStatus: 'active',
    pendingPlan: null,
    pendingReceiptId: null,
    updatedAt: now,
  }, { merge: true });

  // 4. Aktivite logla
  await logActivity(adminId, 'admin_approve_receipt', `Dekont onaylandı: ${receipt.plan} planı - Kullanıcı: ${receipt.username || receipt.userId}`);
  await logActivity(receipt.userId, 'subscription_activated', `${getPlanDisplayName(receipt.plan)} paketi aktif edildi`);

  return { id: subRef.id, ...subData };
}

/**
 * Dekontu reddet
 */
export async function rejectReceipt(
  receiptId: string,
  adminId: string,
  notes: string = 'Reddedildi'
): Promise<void> {
  const receiptRef = doc(db, 'receipts', receiptId);
  const receiptSnap = await getDoc(receiptRef);

  if (!receiptSnap.exists()) {
    throw new Error('Dekont bulunamadı');
  }

  const receipt = receiptSnap.data() as Receipt;
  const now = Date.now();

  await updateDoc(receiptRef, {
    status: 'rejected',
    approved_at: now,
    approved_by: adminId,
    approval_notes: notes,
  });

  // Kullanıcı pending durumunu temizle
  await setDoc(doc(db, 'users', receipt.userId), {
    pendingPlan: null,
    pendingReceiptId: null,
    updatedAt: now,
  }, { merge: true });

  await logActivity(adminId, 'admin_reject_receipt', `Dekont reddedildi: ${receipt.plan} planı - Kullanıcı: ${receipt.username || receipt.userId} - Sebep: ${notes}`);
}

// ===================== ABONELİK İŞLEMLERİ =====================

/**
 * Kullanıcının aktif aboneliğini getir
 */
export async function getUserActiveSubscription(userId: string): Promise<Subscription | null> {
  const now = Date.now();
  const q = query(
    collection(db, 'subscriptions'),
    where('userId', '==', userId),
    where('status', '==', 'active'),
    orderBy('created_at', 'desc'),
    limit(1)
  );
  const snap = await getDocs(q);
  if (snap.empty) return null;

  const sub = { id: snap.docs[0].id, ...snap.docs[0].data() } as Subscription;

  // Süresi dolmuşsa güncelle
  if (sub.end_date <= now) {
    await updateDoc(doc(db, 'subscriptions', sub.id), { status: 'expired' });
    await setDoc(doc(db, 'users', userId), {
      subscriptionStatus: 'expired',
      activeSubscriptionId: null,
      updatedAt: now,
    }, { merge: true });
    return null;
  }

  return sub;
}

/**
 * Kullanıcının aboneliğini gerçek zamanlı dinle
 */
export function listenToUserSubscription(
  userId: string,
  callback: (sub: Subscription | null) => void
): () => void {
  const q = query(
    collection(db, 'subscriptions'),
    where('userId', '==', userId),
    where('status', '==', 'active'),
    orderBy('created_at', 'desc'),
    limit(1)
  );

  return onSnapshot(q, async snap => {
    if (snap.empty) {
      callback(null);
      return;
    }

    const sub = { id: snap.docs[0].id, ...snap.docs[0].data() } as Subscription;
    const now = Date.now();

    if (sub.end_date <= now) {
      // Süresi dolmuş - güncelle
      await updateDoc(doc(db, 'subscriptions', sub.id), { status: 'expired' });
      callback(null);
    } else {
      callback(sub);
    }
  });
}

/**
 * Tüm abonelikleri getir (admin)
 */
export async function getAllSubscriptions(): Promise<Subscription[]> {
  const q = query(
    collection(db, 'subscriptions'),
    orderBy('created_at', 'desc'),
    limit(500)
  );
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...d.data() } as Subscription));
}

/**
 * Aboneliği iptal et
 */
export async function cancelSubscription(subscriptionId: string, userId: string): Promise<void> {
  const now = Date.now();
  await updateDoc(doc(db, 'subscriptions', subscriptionId), {
    status: 'cancelled',
    cancelled_at: now,
  });
  await setDoc(doc(db, 'users', userId), {
    subscriptionStatus: 'cancelled',
    activeSubscriptionId: null,
    updatedAt: now,
  }, { merge: true });

  await logActivity(userId, 'subscription_cancelled', 'Abonelik iptal edildi');
}

// ===================== KULLANICI İŞLEMLERİ =====================

/**
 * Kullanıcıyı Firestore'a kaydet veya güncelle
 */
export async function saveUserToFirestore(uid: string, data: Partial<FirestoreUser>): Promise<void> {
  await setDoc(doc(db, 'users', uid), {
    ...data,
    uid,
    updatedAt: Date.now(),
  }, { merge: true });
}

/**
 * Tüm kullanıcıları getir (admin)
 */
export async function getAllUsers(): Promise<FirestoreUser[]> {
  const snap = await getDocs(collection(db, 'users'));
  return snap.docs.map(d => ({ uid: d.id, ...d.data() } as FirestoreUser));
}

/**
 * Tüm kullanıcıları gerçek zamanlı dinle (admin)
 */
export function listenToAllUsers(
  callback: (users: FirestoreUser[]) => void
): () => void {
  return onSnapshot(collection(db, 'users'), snap => {
    const users = snap.docs.map(d => ({ uid: d.id, ...d.data() } as FirestoreUser));
    callback(users);
  });
}

/**
 * Kullanıcı durumunu güncelle (admin)
 */
export async function updateUserStatus(
  userId: string,
  status: 'active' | 'inactive' | 'banned'
): Promise<void> {
  await setDoc(doc(db, 'users', userId), { status, updatedAt: Date.now() }, { merge: true });
}

/**
 * Kullanıcı rolünü güncelle (admin)
 */
export async function updateUserRole(userId: string, role: UserRole): Promise<void> {
  await setDoc(doc(db, 'users', userId), { role, updatedAt: Date.now() }, { merge: true });
}

/**
 * Son girişi kaydet
 */
export async function updateLastLogin(userId: string): Promise<void> {
  await setDoc(doc(db, 'users', userId), { lastLogin: Date.now() }, { merge: true });
}

// ===================== AKTİVİTE İŞLEMLERİ =====================

/**
 * Aktivite logla
 */
export async function logActivity(
  userId: string,
  action: string,
  details?: string,
  page?: string
): Promise<void> {
  try {
    await addDoc(collection(db, 'activities'), {
      userId,
      action,
      details: details || '',
      page: page || '',
      timestamp: Date.now(),
      created_at: serverTimestamp(),
    });
  } catch (e) {
    console.warn('Aktivite log hatası:', e);
  }
}

/**
 * Tüm aktiviteleri gerçek zamanlı dinle (admin)
 */
export function listenToAllActivities(
  callback: (activities: Activity[]) => void,
  maxCount = 100
): () => void {
  const q = query(
    collection(db, 'activities'),
    orderBy('timestamp', 'desc'),
    limit(maxCount)
  );
  return onSnapshot(q, snap => {
    const activities = snap.docs.map(d => ({ id: d.id, ...d.data() } as Activity));
    callback(activities);
  });
}

/**
 * Kullanıcının aktivitelerini getir
 */
export async function getUserActivities(userId: string): Promise<Activity[]> {
  const q = query(
    collection(db, 'activities'),
    where('userId', '==', userId),
    orderBy('timestamp', 'desc'),
    limit(50)
  );
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...d.data() } as Activity));
}

// ===================== YARDIMCI FONKSİYONLAR =====================

export function msToHoursMinutes(ms: number): string {
  if (ms <= 0) return '0 saat';
  const totalMinutes = Math.floor(ms / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours > 24 * 30) {
    const days = Math.floor(hours / 24);
    return `${days} gün`;
  }
  if (hours === 0) return `${minutes} dakika`;
  if (minutes === 0) return `${hours} saat`;
  return `${hours} saat ${minutes} dakika`;
}

export function getSubscriptionBadgeColor(status: SubscriptionStatus): string {
  switch (status) {
    case 'active': return 'bg-green-500/20 text-green-400';
    case 'expired': return 'bg-red-500/20 text-red-400';
    case 'cancelled': return 'bg-slate-500/20 text-slate-400';
  }
}

export function getReceiptBadgeColor(status: ReceiptStatus): string {
  switch (status) {
    case 'pending': return 'bg-yellow-500/20 text-yellow-400';
    case 'approved': return 'bg-green-500/20 text-green-400';
    case 'rejected': return 'bg-red-500/20 text-red-400';
  }
}
