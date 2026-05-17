/**
 * Aktivite Takibi Sistemi
 * Üyelerin tüm işlemlerini (tarama, satın alma, dekont yükleme vb.) kaydetmek için
 */

export type ActivityType =
  | 'scan'
  | 'purchase'
  | 'receipt_upload'
  | 'receipt_approval'
  | 'login'
  | 'logout'
  | 'subscription_created'
  | 'subscription_cancelled'
  | 'demo_started'
  | 'demo_ended'
  | 'settings_changed';

export interface Activity {
  id: string;
  userId: string;
  userName: string;
  userEmail?: string;
  activityType: ActivityType;
  description: string;
  timestamp: number;
  details?: Record<string, any>;
  location?: {
    latitude: number;
    longitude: number;
    address?: string;
  };
}

const ACTIVITIES_STORAGE_KEY = 'admin_activity_logs';
const MAX_ACTIVITIES = 10000; // Max kayıt sayısı

/**
 * Aktivite kaydı ekle
 */
export function logActivity(
  userId: string,
  userName: string,
  activityType: ActivityType,
  description: string,
  details?: Record<string, any>,
  userEmail?: string,
  location?: { latitude: number; longitude: number; address?: string }
): Activity {
  const activity: Activity = {
    id: `activity_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    userId,
    userName,
    userEmail,
    activityType,
    description,
    timestamp: Date.now(),
    details,
    location
  };

  try {
    // localStorage'dan mevcut aktiviteleri al
    const stored = localStorage.getItem(ACTIVITIES_STORAGE_KEY);
    let activities: Activity[] = stored ? JSON.parse(stored) : [];

    // Yeni aktiviteyi ekle
    activities.push(activity);

    // Max boyutu aşarsa, en eski aktiviteleri sil
    if (activities.length > MAX_ACTIVITIES) {
      activities = activities.slice(-MAX_ACTIVITIES);
    }

    // localStorage'a kaydet
    localStorage.setItem(ACTIVITIES_STORAGE_KEY, JSON.stringify(activities));

    console.log(`📝 Aktivite kaydedildi: ${activityType} - ${userName}`);
  } catch (error) {
    console.error('Aktivite kaydetme hatası:', error);
  }

  return activity;
}

/**
 * Tüm aktiviteleri getir
 */
export function getAllActivities(): Activity[] {
  try {
    const stored = localStorage.getItem(ACTIVITIES_STORAGE_KEY);
    return stored ? JSON.parse(stored) : [];
  } catch (error) {
    console.error('Aktivite okuma hatası:', error);
    return [];
  }
}

/**
 * Kullanıcının aktivitelerini getir
 */
export function getUserActivities(userId: string): Activity[] {
  const all = getAllActivities();
  return all.filter(a => a.userId === userId);
}

/**
 * Belirli tipte aktiviteleri getir
 */
export function getActivitiesByType(type: ActivityType): Activity[] {
  const all = getAllActivities();
  return all.filter(a => a.activityType === type);
}

/**
 * Zaman aralığında aktiviteleri getir
 */
export function getActivitiesByDateRange(startTime: number, endTime: number): Activity[] {
  const all = getAllActivities();
  return all.filter(a => a.timestamp >= startTime && a.timestamp <= endTime);
}

/**
 * Son N aktiviteyi getir
 */
export function getRecentActivities(limit: number = 100): Activity[] {
  const all = getAllActivities();
  return all.slice(-limit).reverse();
}

/**
 * Aktivite istatistikleri
 */
export function getActivityStats() {
  const activities = getAllActivities();

  const stats = {
    total: activities.length,
    byType: {} as Record<ActivityType, number>,
    byUser: {} as Record<string, number>,
    lastActivity: activities.length > 0 ? activities[activities.length - 1].timestamp : null
  };

  activities.forEach(activity => {
    // Tür istatistikleri
    stats.byType[activity.activityType] = (stats.byType[activity.activityType] || 0) + 1;

    // Kullanıcı istatistikleri
    stats.byUser[activity.userId] = (stats.byUser[activity.userId] || 0) + 1;
  });

  return stats;
}

/**
 * Aktiviteleri temizle (son N günü tut)
 */
export function cleanupOldActivities(daysToKeep: number = 30) {
  try {
    const cutoffTime = Date.now() - (daysToKeep * 24 * 60 * 60 * 1000);
    const activities = getAllActivities();
    const filtered = activities.filter(a => a.timestamp >= cutoffTime);

    localStorage.setItem(ACTIVITIES_STORAGE_KEY, JSON.stringify(filtered));
    console.log(`🧹 ${activities.length - filtered.length} eski aktivite silindi`);
  } catch (error) {
    console.error('Aktivite temizleme hatası:', error);
  }
}

/**
 * Tarama aktivitesi kaydı
 */
export function logScan(
  userId: string,
  userName: string,
  scanTitle: string,
  location?: { latitude: number; longitude: number; address?: string }
) {
  return logActivity(
    userId,
    userName,
    'scan',
    `"${scanTitle}" alanında tarama yapıldı`,
    { scanTitle },
    undefined,
    location
  );
}

/**
 * Paket satın alma aktivitesi kaydı
 */
export function logPurchase(
  userId: string,
  userName: string,
  userEmail: string,
  packageName: string,
  price: number
) {
  return logActivity(
    userId,
    userName,
    'purchase',
    `${packageName} paketini satın aldı (${price} ₺)`,
    { packageName, price },
    userEmail
  );
}

/**
 * Dekont yükleme aktivitesi kaydı
 */
export function logReceiptUpload(
  userId: string,
  userName: string,
  userEmail: string,
  fileName: string,
  amount: number
) {
  return logActivity(
    userId,
    userName,
    'receipt_upload',
    `${fileName} dosyasını yükledim (${amount} ₺ dekont)`,
    { fileName, amount },
    userEmail
  );
}

/**
 * Dekont onayı aktivitesi kaydı
 */
export function logReceiptApproval(
  userId: string,
  userName: string,
  receiptId: string,
  status: 'approved' | 'rejected',
  adminName: string
) {
  return logActivity(
    userId,
    userName,
    'receipt_approval',
    `Dekont ${status === 'approved' ? 'onaylandı' : 'reddedildi'} (Admin: ${adminName})`,
    { receiptId, status, approvedBy: adminName }
  );
}

/**
 * Giriş aktivitesi kaydı
 */
export function logLogin(userId: string, userName: string) {
  return logActivity(
    userId,
    userName,
    'login',
    'Siteye giriş yaptı'
  );
}

/**
 * Çıkış aktivitesi kaydı
 */
export function logLogout(userId: string, userName: string) {
  return logActivity(
    userId,
    userName,
    'logout',
    'Siteden çıkış yaptı'
  );
}

/**
 * Subscription oluşturma aktivitesi kaydı
 */
export function logSubscriptionCreated(
  userId: string,
  userName: string,
  userEmail: string,
  plan: string,
  price: number
) {
  return logActivity(
    userId,
    userName,
    'subscription_created',
    `${plan} paketinin subscription'ı oluşturuldu (${price} ₺)`,
    { plan, price },
    userEmail
  );
}

/**
 * Subscription iptal aktivitesi kaydı
 */
export function logSubscriptionCancelled(
  userId: string,
  userName: string,
  userEmail: string,
  plan: string
) {
  return logActivity(
    userId,
    userName,
    'subscription_cancelled',
    `${plan} paketinin subscription'ı iptal edildi`,
    { plan },
    userEmail
  );
}

/**
 * Demo başlat aktivitesi kaydı
 */
export function logDemoStarted(userId: string, userName: string, durationMinutes: number) {
  return logActivity(
    userId,
    userName,
    'demo_started',
    `Demo modunu başlattı (${durationMinutes} dakika)`,
    { durationMinutes }
  );
}

/**
 * Demo bitir aktivitesi kaydı
 */
export function logDemoEnded(userId: string, userName: string) {
  return logActivity(
    userId,
    userName,
    'demo_ended',
    'Demo modu tamamlandı'
  );
}

/**
 * Ayarlar değişiklikleri aktivitesi kaydı
 */
export function logSettingsChanged(
  userId: string,
  userName: string,
  userEmail: string,
  changes: Record<string, { oldValue?: any; newValue: any }>
) {
  const changesList = Object.entries(changes)
    .map(([key, value]) => `${key}: ${JSON.stringify(value.oldValue)} → ${JSON.stringify(value.newValue)}`)
    .join('; ');

  return logActivity(
    userId,
    userName,
    'settings_changed',
    `Ayarlar güncellendi: ${changesList}`,
    { changes },
    userEmail
  );
}
