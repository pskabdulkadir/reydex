import { useEffect, useState, useCallback, useRef } from 'react';
import { listenToUserSubscription, Subscription, logActivity, msToHoursMinutes } from '@/lib/firestore-service';
import { toast } from 'sonner';

interface SubscriptionStatus {
  isActive: boolean;
  msRemaining: number;
  hoursRemaining: number;
  daysRemaining: number;
  timeLabel: string;
  plan: string;
  amount: number;
  endDate: number;
  startDate: number;
  isExpiringSoon: boolean;
  hasAccess: boolean;
  pendingPayments: number;
  subscription: Subscription | null;
}

/**
 * Kullanıcının Firestore aboneliğini gerçek zamanlı kontrol eder
 */
export function useSubscriptionStatus(userId?: string) {
  const [status, setStatus] = useState<SubscriptionStatus>({
    isActive: false,
    msRemaining: 0,
    hoursRemaining: 0,
    daysRemaining: 0,
    timeLabel: '',
    plan: 'free',
    amount: 0,
    endDate: 0,
    startDate: 0,
    isExpiringSoon: false,
    hasAccess: false,
    pendingPayments: 0,
    subscription: null,
  });
  const [loading, setLoading] = useState(true);
  const warnedRef = useRef({ hour: false, halfHour: false });

  useEffect(() => {
    if (!userId) {
      setLoading(false);
      return;
    }

    const unsubscribe = listenToUserSubscription(userId, (sub) => {
      setLoading(false);

      if (!sub) {
        setStatus(prev => ({
          ...prev,
          isActive: false,
          msRemaining: 0,
          hoursRemaining: 0,
          daysRemaining: 0,
          timeLabel: '',
          plan: 'free',
          amount: 0,
          endDate: 0,
          startDate: 0,
          isExpiringSoon: false,
          hasAccess: false,
          subscription: null,
        }));
        return;
      }

      const now = Date.now();
      const msRemaining = Math.max(0, sub.end_date - now);
      const hoursRemaining = msRemaining / (1000 * 60 * 60);
      const daysRemaining = Math.floor(msRemaining / (1000 * 60 * 60 * 24));
      const isExpiringSoon = msRemaining > 0 && msRemaining < 2 * 60 * 60 * 1000; // 2 saatten az
      const timeLabel = msToHoursMinutes(msRemaining);

      setStatus({
        isActive: msRemaining > 0,
        msRemaining,
        hoursRemaining,
        daysRemaining,
        timeLabel,
        plan: sub.plan,
        amount: sub.amount || 0,
        endDate: sub.end_date,
        startDate: sub.start_date,
        isExpiringSoon,
        hasAccess: msRemaining > 0,
        pendingPayments: 0,
        subscription: sub,
      });

      // Uyarılar - 1 saatten az kaldıysa
      if (msRemaining < 60 * 60 * 1000 && msRemaining > 0 && !warnedRef.current.hour) {
        warnedRef.current.hour = true;
        toast.warning(`⏰ Aboneliğinizin bitmesine ${timeLabel} kaldı!`, { duration: 6000 });
      }
      // 30 dakikadan az kaldıysa
      if (msRemaining < 30 * 60 * 1000 && msRemaining > 0 && !warnedRef.current.halfHour) {
        warnedRef.current.halfHour = true;
        toast.error(`❌ Aboneliğinizin bitmesine 30 dakikadan az kaldı!`, { duration: 8000 });
      }
    });

    return () => unsubscribe();
  }, [userId]);

  // Süre kontrolü - her dakika
  useEffect(() => {
    if (!status.isActive || !status.endDate) return;

    const interval = setInterval(() => {
      const now = Date.now();
      const msRemaining = Math.max(0, status.endDate - now);
      const hoursRemaining = msRemaining / (1000 * 60 * 60);
      const daysRemaining = Math.floor(msRemaining / (1000 * 60 * 60 * 24));
      const timeLabel = msToHoursMinutes(msRemaining);
      const isExpiringSoon = msRemaining > 0 && msRemaining < 2 * 60 * 60 * 1000;

      setStatus(prev => ({
        ...prev,
        msRemaining,
        hoursRemaining,
        daysRemaining,
        timeLabel,
        isExpiringSoon,
        isActive: msRemaining > 0,
        hasAccess: msRemaining > 0,
      }));
    }, 30000); // 30 saniyede bir güncelle

    return () => clearInterval(interval);
  }, [status.endDate, status.isActive]);

  return {
    ...status,
    loading,
    refresh: () => {},
  };
}

/**
 * Subscription otomatik açılış
 */
export function useAutoOpenOnSubscription(onSubscriptionActive?: () => void) {
  const { isActive, hasAccess } = useSubscriptionStatus();

  useEffect(() => {
    if (isActive && hasAccess && onSubscriptionActive) {
      const timeout = setTimeout(() => {
        onSubscriptionActive();
        toast.success('🚀 Uygulama açılıyor...');
      }, 2000);
      return () => clearTimeout(timeout);
    }
  }, [isActive, hasAccess, onSubscriptionActive]);
}

/**
 * Subscription bitiş uyarısı
 */
export function useSubscriptionExpiryWarning() {
  const { isExpiringSoon, timeLabel } = useSubscriptionStatus();

  useEffect(() => {
    if (isExpiringSoon && timeLabel) {
      toast.warning(`⏰ Aboneliğiniz bitiyor: ${timeLabel} kaldı`, { duration: 5000 });
    }
  }, [isExpiringSoon]);
}
