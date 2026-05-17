import React, { useState, useEffect } from 'react';
import { Card } from '@/components/ui/card';
import { Activity, AlertCircle, TrendingUp, Users, Zap, Clock, RefreshCw } from 'lucide-react';
import { getAllActivities, Activity as ActivityType } from '@/lib/activity-tracker';

export default function RealtimeMonitoring() {
  const [activities, setActivities] = useState<ActivityType[]>([]);
  const [loading, setLoading] = useState(true);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [lastUpdate, setLastUpdate] = useState<Date>(new Date());
  const [activeUsers, setActiveUsers] = useState(0);
  const [totalUsers, setTotalUsers] = useState(0);

  // Otomatik yenileme
  useEffect(() => {
    if (!autoRefresh) return;

    const interval = setInterval(() => {
      refreshActivities();
    }, 2000); // Her 2 saniyede bir yenile

    return () => clearInterval(interval);
  }, [autoRefresh]);

  useEffect(() => {
    refreshActivities();
  }, []);

  const refreshActivities = () => {
    try {
      const allActivities = getAllActivities();
      setActivities(allActivities.slice(-50).reverse()); // Son 50 aktivite
      setLastUpdate(new Date());
      setLoading(false);

      // Aktif kullanıcı sayısını hesapla (son 1 saatte aktif olanlar)
      const oneHourAgo = Date.now() - (60 * 60 * 1000);
      const activeUserIds = new Set(
        allActivities
          .filter(a => a.timestamp >= oneHourAgo)
          .map(a => a.userId)
      );
      setActiveUsers(activeUserIds.size);

      // Toplam kullanıcı sayısı
      const totalUserIds = new Set(allActivities.map(a => a.userId));
      setTotalUsers(totalUserIds.size);
    } catch (error) {
      console.error('Aktiviteleri yenileme hatası:', error);
    }
  };

  const getActivityIcon = (type: string) => {
    switch (type) {
      case 'scan':
        return <Zap className="w-4 h-4 text-blue-400 animate-pulse" />;
      case 'purchase':
      case 'subscription_created':
        return <TrendingUp className="w-4 h-4 text-green-400" />;
      case 'receipt_upload':
        return <AlertCircle className="w-4 h-4 text-yellow-400" />;
      case 'login':
        return <Activity className="w-4 h-4 text-cyan-400" />;
      case 'demo_started':
        return <Zap className="w-4 h-4 text-pink-400 animate-pulse" />;
      default:
        return <Activity className="w-4 h-4 text-slate-400" />;
    }
  };

  const getActivityColor = (type: string): string => {
    switch (type) {
      case 'scan':
        return 'bg-blue-500/10 border-l-4 border-blue-500';
      case 'purchase':
      case 'subscription_created':
        return 'bg-green-500/10 border-l-4 border-green-500';
      case 'receipt_upload':
        return 'bg-yellow-500/10 border-l-4 border-yellow-500';
      case 'login':
        return 'bg-cyan-500/10 border-l-4 border-cyan-500';
      case 'demo_started':
        return 'bg-pink-500/10 border-l-4 border-pink-500';
      default:
        return 'bg-slate-500/10 border-l-4 border-slate-500';
    }
  };

  const getActivityLabel = (type: string): string => {
    const labels: Record<string, string> = {
      scan: '📡 Tarama',
      purchase: '💳 Satın Alma',
      subscription_created: '✨ Subscription Oluşturuldu',
      subscription_cancelled: '❌ Subscription İptal',
      receipt_upload: '📤 Dekont Yükleme',
      receipt_approval: '✓ Dekont Onayı',
      login: '🔓 Giriş',
      logout: '🔒 Çıkış',
      demo_started: '🎮 Demo Başlatıldı',
      demo_ended: '⏸ Demo Tamamlandı'
    };
    return labels[type] || type;
  };

  const formatTime = (timestamp: number): string => {
    const now = Date.now();
    const diffMs = now - timestamp;
    const diffSeconds = Math.floor(diffMs / 1000);
    const diffMinutes = Math.floor(diffSeconds / 60);
    const diffHours = Math.floor(diffMinutes / 60);

    if (diffSeconds < 60) {
      return `${diffSeconds}s önce`;
    } else if (diffMinutes < 60) {
      return `${diffMinutes}d önce`;
    } else if (diffHours < 24) {
      return `${diffHours}s önce`;
    } else {
      return new Date(timestamp).toLocaleString('tr-TR');
    }
  };

  return (
    <div className="space-y-6">
      {/* Başlık ve Kontroller */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-white flex items-center gap-3 mb-2">
            <Activity className="w-6 h-6 text-green-400 animate-pulse" />
            Gerçek Zamanlı İzleme
          </h2>
          <p className="text-slate-400">
            Üyelerin canlı aktivitelerini izle - Son güncelleme: {lastUpdate.toLocaleTimeString('tr-TR')}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 text-white cursor-pointer">
            <input
              type="checkbox"
              checked={autoRefresh}
              onChange={(e) => setAutoRefresh(e.target.checked)}
              className="w-4 h-4 accent-blue-500"
            />
            <span className="text-sm font-semibold">Otomatik Yenile</span>
          </label>
          <button
            onClick={refreshActivities}
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/30 text-blue-400 rounded-lg transition-colors text-sm font-semibold"
          >
            <RefreshCw className="w-4 h-4" />
            Şimdi Yenile
          </button>
        </div>
      </div>

      {/* İstatistikler */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="p-4 bg-gradient-to-br from-green-500/20 to-green-500/5 border border-green-500/30">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-green-500/20 rounded-lg">
              <Activity className="w-6 h-6 text-green-400 animate-pulse" />
            </div>
            <div>
              <p className="text-xs text-slate-400 mb-1">Son Aktivite</p>
              <p className="text-2xl font-bold text-white">
                {activities.length > 0 ? formatTime(activities[0].timestamp) : '-'}
              </p>
            </div>
          </div>
        </Card>

        <Card className="p-4 bg-gradient-to-br from-blue-500/20 to-blue-500/5 border border-blue-500/30">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-blue-500/20 rounded-lg">
              <Clock className="w-6 h-6 text-blue-400" />
            </div>
            <div>
              <p className="text-xs text-slate-400 mb-1">Aktif Kullanıcı (1h)</p>
              <p className="text-2xl font-bold text-white">{activeUsers}</p>
            </div>
          </div>
        </Card>

        <Card className="p-4 bg-gradient-to-br from-cyan-500/20 to-cyan-500/5 border border-cyan-500/30">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-cyan-500/20 rounded-lg">
              <Users className="w-6 h-6 text-cyan-400" />
            </div>
            <div>
              <p className="text-xs text-slate-400 mb-1">Toplam Kullanıcı</p>
              <p className="text-2xl font-bold text-white">{totalUsers}</p>
            </div>
          </div>
        </Card>

        <Card className="p-4 bg-gradient-to-br from-purple-500/20 to-purple-500/5 border border-purple-500/30">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-purple-500/20 rounded-lg">
              <TrendingUp className="w-6 h-6 text-purple-400" />
            </div>
            <div>
              <p className="text-xs text-slate-400 mb-1">Toplam Aktivite</p>
              <p className="text-2xl font-bold text-white">{activities.length}</p>
            </div>
          </div>
        </Card>
      </div>

      {/* Canlı Aktiviteler */}
      <Card className="p-6 bg-slate-800/50 border border-slate-700/50">
        <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
          <Activity className="w-5 h-5 text-green-400 animate-pulse" />
          Canlı Aktivite Akışı
        </h3>

        <div className="space-y-2 max-h-[600px] overflow-y-auto">
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin">
                <Activity className="w-6 h-6 text-blue-400" />
              </div>
            </div>
          ) : activities.length === 0 ? (
            <div className="text-center py-8 text-slate-400">
              <Activity className="w-12 h-12 text-slate-600 mx-auto mb-3" />
              <p>Aktivite bulunamadı</p>
            </div>
          ) : (
            activities.map((activity) => (
              <div
                key={activity.id}
                className={`p-4 rounded-lg border border-slate-700/30 transition-all hover:border-slate-600 ${getActivityColor(activity.activityType)}`}
              >
                <div className="flex items-start gap-3">
                  {/* İkon */}
                  <div className="p-2 bg-slate-900/50 rounded-lg flex-shrink-0 mt-0.5">
                    {getActivityIcon(activity.activityType)}
                  </div>

                  {/* İçerik */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div>
                        <p className="text-white font-semibold text-sm">
                          {activity.userName}
                        </p>
                        <p className="text-slate-400 text-xs">
                          {activity.userEmail}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs text-slate-400">
                          {getActivityLabel(activity.activityType)}
                        </p>
                        <p className="text-xs text-slate-500 font-semibold">
                          {formatTime(activity.timestamp)}
                        </p>
                      </div>
                    </div>

                    {/* Açıklama */}
                    <p className="text-slate-300 text-sm mt-2">
                      {activity.description}
                    </p>

                    {/* Detaylar */}
                    {activity.details && Object.keys(activity.details).length > 0 && (
                      <div className="mt-2 text-xs text-slate-400 space-y-1">
                        {Object.entries(activity.details).map(([key, value]) => (
                          <div key={key} className="flex justify-between">
                            <span>{key}:</span>
                            <span className="text-slate-300 font-semibold">
                              {typeof value === 'object' ? JSON.stringify(value) : String(value)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Konum */}
                    {activity.location && (
                      <p className="mt-2 text-xs text-slate-400">
                        📍 {activity.location.address || `${activity.location.latitude}, ${activity.location.longitude}`}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </Card>

      {/* Bilgi */}
      <Card className="p-4 bg-blue-500/10 border border-blue-500/30">
        <div className="flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-blue-400 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-blue-300 text-sm font-semibold mb-1">💡 Canlı İzleme Hakkında</p>
            <p className="text-blue-200 text-xs">
              Bu bölüm üyelerin gerçek zamanlı aktivitelerini gösterir. Otomatik yenileme etkinse her 2 saniyede bir güncellenir.
              Son 50 aktivite görüntülenir.
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
}
