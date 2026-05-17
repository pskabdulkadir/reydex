import { useState, useEffect, useCallback } from 'react';
import { Activity, ActivityType, getAllActivities, getRecentActivities, getActivityStats } from '@/lib/activity-tracker';

export function useActivityTracking() {
  const [activities, setActivities] = useState<Activity[]>([]);
  const [recentActivities, setRecentActivities] = useState<Activity[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Aktiviteleri yükle
  const loadActivities = useCallback(() => {
    try {
      const all = getAllActivities();
      const recent = getRecentActivities(100);
      const activityStats = getActivityStats();

      setActivities(all);
      setRecentActivities(recent);
      setStats(activityStats);
    } catch (error) {
      console.error('Aktivite yükleme hatası:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadActivities();

    // localStorage değişikliklerini dinle
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'admin_activity_logs') {
        loadActivities();
      }
    };

    window.addEventListener('storage', handleStorageChange);

    // Periyodik olarak kontrol et (3 saniye)
    const interval = setInterval(() => {
      loadActivities();
    }, 3000);

    return () => {
      window.removeEventListener('storage', handleStorageChange);
      clearInterval(interval);
    };
  }, [loadActivities]);

  return {
    activities,
    recentActivities,
    stats,
    loading,
    refresh: loadActivities
  };
}

/**
 * Belirli bir aktivite tipini filtrelemek için hook
 */
export function useActivitiesByType(type: ActivityType) {
  const { activities } = useActivityTracking();
  const filtered = activities.filter(a => a.activityType === type);
  return filtered;
}

/**
 * Belirli bir kullanıcının aktivitelerini filtrelemek için hook
 */
export function useUserActivities(userId: string) {
  const { activities } = useActivityTracking();
  const filtered = activities.filter(a => a.userId === userId);
  return filtered;
}

/**
 * Gerçek zamanlı bildirimler için hook
 */
export function useActivityNotifications(limit: number = 5) {
  const { recentActivities } = useActivityTracking();
  return recentActivities.slice(0, limit);
}
