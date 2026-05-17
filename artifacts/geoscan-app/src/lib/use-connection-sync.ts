import { useEffect, useCallback } from 'react';
import { useNetwork } from '@/lib/network-context';
import { useQueryClient } from '@tanstack/react-query';
import { syncOfflineData } from '@/lib/sync-manager';
import { clearSyncQueue } from '@/lib/local-db';
import { clearAllCache, checkCachedDataAvailability } from '@/lib/mock-data-manager';
import { toast } from 'sonner';

/**
 * Bağlantı durumu değiştiğinde:
 * - Online: React Query cache'i geçersiz kıl ve verileri senkronize et
 * - Offline: sadece cache durumu bilgisi ver
 */
export function useConnectionSync() {
  const { isOnline, connectionChanged, wasOnline } = useNetwork();
  const queryClient = useQueryClient();

  const handleConnectionChange = useCallback(async () => {
    console.log(`📡 Bağlantı Durumu Değişti: ${wasOnline ? 'Online' : 'Offline'} → ${isOnline ? 'Online' : 'Offline'}`);

    if (isOnline && !wasOnline) {
      // Offline'dan Online'a geçiş
      console.log('✅ Çevrimdışı → Çevrimiçi geçişi başlıyor...');

      try {
        // React Query cache'i geçersiz kıl (tüm istekleri yenile)
        await queryClient.invalidateQueries();

        // Bekleyen offline verileri senkronize et
        await syncOfflineData();

        // Cache temizle
        clearAllCache();
        deactivateOfflineMode();

        toast.success('Veriler güncelleniyor...', {
          description: 'İnternet bağlantısı sağlandı, gerçek veriler yükleniyor.',
        });
      } catch (error) {
        console.error('Senkronizasyon hatası:', error);
        toast.error('Senkronizasyon başarısız oldu');
      }
    } else if (!isOnline && wasOnline) {
      // Online'dan Offline'a geçiş
      console.log('❌ Çevrimiçi → Çevrimdışı geçişi başlıyor...');

      // Çevrimdışı cache durumunu kontrol et
      const offlineData = checkCachedDataAvailability();

      if (offlineData.availableKeys.length > 0) {
        toast.warning('Çevrimdışı mod', {
          description: `${offlineData.availableKeys.length} veri kaynağı yerel olarak kullanılabilir.`,
        });
      } else {
        toast.warning('Çevrimdışı mod', {
          description: 'Bağlantı gelince veriler senkronize edilecek.',
        });
      }
    }
  }, [isOnline, wasOnline, queryClient]);

  useEffect(() => {
    if (connectionChanged) {
      handleConnectionChange();
    }
  }, [connectionChanged, handleConnectionChange]);
}

/**
 * Offline modu kontrolü
 */
export function isOfflineModeActive(): boolean {
  return !navigator.onLine;
}

/**
 * Offline modu deaktivatı
 */
export function deactivateOfflineMode() {
  // No-op: mock mode kaldırıldı
}
