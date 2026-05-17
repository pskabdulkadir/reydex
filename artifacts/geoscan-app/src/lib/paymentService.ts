import { db } from './firebase';
import { doc, updateDoc } from 'firebase/firestore';

/**
 * Kullanıcı için paket satın alma işlemini gerçekleştirir
 */
export const purchasePackage = async (userId: string, packageName: string, days: number) => {
  const expiryDate = Date.now() + (days * 24 * 60 * 60 * 1000);
  const userRef = doc(db, 'users', userId);

  try {
    await updateDoc(userRef, {
      package: {
        name: packageName,
        purchasedAt: Date.now(),
        expiresAt: expiryDate,
        status: 'active'
      }
    });
    alert(`${packageName} başarıyla aktif edildi! Süre: ${days} gün.`);
  } catch (error) {
    console.error("Paket güncelleme hatası:", error);
    throw error;
  }
};