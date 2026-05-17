import React, { useState, useEffect } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Activity, Zap, CreditCard, Download, Loader, RefreshCw, LogIn, LogOut, Play, Square, TrendingUp } from 'lucide-react';
import { useActivityTracking } from '@/lib/hooks/useActivityTracking';

export default function UserActivities() {
  const { activities, stats, loading, refresh } = useActivityTracking();
  const [filteredActivities, setFilteredActivities] = useState(activities);
  const [selectedType, setSelectedType] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [dateRange, setDateRange] = useState<'all' | '7' | '30' | '90'>('all');

  useEffect(() => {
    filterActivities();
  }, [activities, selectedType, searchTerm, dateRange]);

  const filterActivities = () => {
    let filtered = activities;

    // Tarih aralığı filtresi
    if (dateRange !== 'all') {
      const daysAgo = parseInt(dateRange);
      const cutoffTime = Date.now() - (daysAgo * 24 * 60 * 60 * 1000);
      filtered = filtered.filter(a => a.timestamp >= cutoffTime);
    }

    // Tip filtresi
    if (selectedType !== 'all') {
      filtered = filtered.filter(a => a.activityType === selectedType);
    }

    // Arama filtresi
    if (searchTerm) {
      filtered = filtered.filter(a =>
        a.userName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        a.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (a.userEmail && a.userEmail.toLowerCase().includes(searchTerm.toLowerCase()))
      );
    }

    setFilteredActivities(filtered.sort((a, b) => b.timestamp - a.timestamp));
  };

  const getActivityIcon = (type: string) => {
    switch (type) {
      case 'scan':
        return <Zap className="w-4 h-4 text-blue-400" />;
      case 'purchase':
        return <CreditCard className="w-4 h-4 text-green-400" />;
      case 'receipt_upload':
        return <Download className="w-4 h-4 text-yellow-400" />;
      case 'receipt_approval':
        return <CreditCard className="w-4 h-4 text-purple-400" />;
      case 'login':
        return <LogIn className="w-4 h-4 text-cyan-400" />;
      case 'logout':
        return <LogOut className="w-4 h-4 text-red-400" />;
      case 'demo_started':
        return <Play className="w-4 h-4 text-pink-400" />;
      case 'demo_ended':
        return <Square className="w-4 h-4 text-orange-400" />;
      case 'subscription_created':
        return <TrendingUp className="w-4 h-4 text-emerald-400" />;
      case 'subscription_cancelled':
        return <TrendingUp className="w-4 h-4 text-red-400" />;
      default:
        return <Activity className="w-4 h-4 text-slate-400" />;
    }
  };

  const getActivityLabel = (type: string) => {
    const labels: Record<string, string> = {
      scan: 'Tarama',
      purchase: 'Paket Satın Alma',
      receipt_upload: 'Dekont Yükleme',
      receipt_approval: 'Dekont Onayı',
      login: 'Giriş',
      logout: 'Çıkış',
      demo_started: 'Demo Başlatıldı',
      demo_ended: 'Demo Tamamlandı',
      subscription_created: 'Subscription Oluşturuldu',
      subscription_cancelled: 'Subscription İptal Edildi'
    };
    return labels[type] || type;
  };

  const getActivityColor = (type: string): string => {
    switch (type) {
      case 'scan':
        return 'bg-blue-500/10 border-blue-500/30';
      case 'purchase':
        return 'bg-green-500/10 border-green-500/30';
      case 'receipt_upload':
        return 'bg-yellow-500/10 border-yellow-500/30';
      case 'receipt_approval':
        return 'bg-purple-500/10 border-purple-500/30';
      case 'login':
        return 'bg-cyan-500/10 border-cyan-500/30';
      case 'logout':
        return 'bg-red-500/10 border-red-500/30';
      case 'demo_started':
        return 'bg-pink-500/10 border-pink-500/30';
      case 'demo_ended':
        return 'bg-orange-500/10 border-orange-500/30';
      case 'subscription_created':
        return 'bg-emerald-500/10 border-emerald-500/30';
      case 'subscription_cancelled':
        return 'bg-red-500/10 border-red-500/30';
      default:
        return 'bg-slate-500/10 border-slate-500/30';
    }
  };

  return (
    <div className="space-y-6">
      {/* Başlık */}
      <div>
        <h2 className="text-2xl font-bold text-white flex items-center gap-3 mb-2">
          <Activity className="w-6 h-6 text-blue-400" />
          Kullanıcı Aktiviteleri
        </h2>
        <p className="text-slate-400">
          Üyelerin yaptıkları tüm işlemleri gerçek zamanlı takip et
        </p>
      </div>

      {/* Filtreler */}
      <Card className="p-6 bg-slate-800/50 border border-slate-700/50">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
          {/* Arama */}
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-2">
              🔍 Ara (Kullanıcı, E-posta veya Açıklama)
            </label>
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Kullanıcı adı, e-posta, tarama..."
              className="w-full px-4 py-2 bg-slate-900/50 border border-slate-700/50 rounded-lg text-white placeholder-slate-500 focus:border-blue-500 outline-none transition-colors"
            />
          </div>

          {/* Tip Filtresi */}
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-2">
              📌 Aktivite Tipi
            </label>
            <select
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value)}
              className="w-full px-4 py-2 bg-slate-900/50 border border-slate-700/50 rounded-lg text-white focus:border-blue-500 outline-none transition-colors"
            >
              <option value="all">Tümü</option>
              <option value="scan">📡 Tarama</option>
              <option value="purchase">💳 Paket Satın Alma</option>
              <option value="subscription_created">✨ Subscription Oluşturuldu</option>
              <option value="subscription_cancelled">❌ Subscription İptal</option>
              <option value="receipt_upload">📤 Dekont Yükleme</option>
              <option value="receipt_approval">✓ Dekont Onayı</option>
              <option value="demo_started">🎮 Demo Başlatıldı</option>
              <option value="demo_ended">⏸ Demo Tamamlandı</option>
              <option value="login">🔓 Giriş</option>
              <option value="logout">🔒 Çıkış</option>
            </select>
          </div>

          {/* Tarih Aralığı Filtresi */}
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-2">
              📅 Zaman Aralığı
            </label>
            <select
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value as any)}
              className="w-full px-4 py-2 bg-slate-900/50 border border-slate-700/50 rounded-lg text-white focus:border-blue-500 outline-none transition-colors"
            >
              <option value="all">Tümü</option>
              <option value="7">Son 7 gün</option>
              <option value="30">Son 30 gün</option>
              <option value="90">Son 90 gün</option>
            </select>
          </div>
        </div>

        {/* İstatistikler */}
        <div className="mt-4 grid grid-cols-2 md:grid-cols-5 gap-3">
          <div className="px-3 py-2 bg-slate-900/50 rounded-lg border border-slate-700/30">
            <p className="text-xs text-slate-400">Toplam</p>
            <p className="text-lg font-bold text-white">{stats?.total || 0}</p>
          </div>
          <div className="px-3 py-2 bg-slate-900/50 rounded-lg border border-slate-700/30">
            <p className="text-xs text-slate-400">📡 Taramalar</p>
            <p className="text-lg font-bold text-blue-400">
              {stats?.byType?.scan || 0}
            </p>
          </div>
          <div className="px-3 py-2 bg-slate-900/50 rounded-lg border border-slate-700/30">
            <p className="text-xs text-slate-400">💳 Satın Almalar</p>
            <p className="text-lg font-bold text-green-400">
              {(stats?.byType?.purchase || 0) + (stats?.byType?.subscription_created || 0)}
            </p>
          </div>
          <div className="px-3 py-2 bg-slate-900/50 rounded-lg border border-slate-700/30">
            <p className="text-xs text-slate-400">📤 Dekontlar</p>
            <p className="text-lg font-bold text-yellow-400">
              {stats?.byType?.receipt_upload || 0}
            </p>
          </div>
          <div className="px-3 py-2 bg-slate-900/50 rounded-lg border border-slate-700/30">
            <p className="text-xs text-slate-400">🎮 Demo</p>
            <p className="text-lg font-bold text-pink-400">
              {(stats?.byType?.demo_started || 0)}
            </p>
          </div>
        </div>

        {/* Yenile Butonu */}
        <button
          onClick={refresh}
          className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/30 text-blue-400 rounded-lg transition-colors text-sm font-semibold"
        >
          <RefreshCw className="w-4 h-4" />
          Aktiviteleri Yenile
        </button>
      </Card>

      {/* Aktiviteler Listesi */}
      <div className="space-y-3">
        {loading ? (
          <Card className="p-12 bg-slate-800/50 border border-slate-700/50 flex items-center justify-center">
            <Loader className="w-6 h-6 text-blue-400 animate-spin" />
          </Card>
        ) : filteredActivities.length === 0 ? (
          <Card className="p-12 bg-slate-800/50 border border-slate-700/50 text-center">
            <Activity className="w-12 h-12 text-slate-600 mx-auto mb-3" />
            <p className="text-slate-400">Aktivite bulunamadı</p>
          </Card>
        ) : (
          filteredActivities.map((activity) => (
            <Card
              key={activity.id}
              className={`p-4 border transition-all hover:border-opacity-100 ${getActivityColor(activity.activityType)}`}
            >
              <div className="flex items-start gap-4">
                {/* İkon */}
                <div className="p-2 bg-slate-900/50 rounded-lg flex-shrink-0 mt-1">
                  {getActivityIcon(activity.activityType)}
                </div>

                {/* İçerik */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-2 flex-wrap gap-2">
                    <div className="flex-1">
                      <p className="text-white font-semibold">{activity.userName}</p>
                      <p className="text-slate-400 text-xs">
                        {activity.userEmail}
                      </p>
                      <p className="text-slate-400 text-sm">
                        {getActivityLabel(activity.activityType)}
                      </p>
                    </div>
                    <span className="text-xs text-slate-400 whitespace-nowrap">
                      {new Date(activity.timestamp).toLocaleString('tr-TR')}
                    </span>
                  </div>

                  <p className="text-slate-300 text-sm mb-2">{activity.description}</p>

                  {/* Detaylar */}
                  {activity.details && Object.keys(activity.details).length > 0 && (
                    <div className="mt-2 p-3 bg-slate-900/50 rounded text-xs text-slate-400 space-y-1">
                      {Object.entries(activity.details).map(([key, value]) => (
                        <div key={key} className="flex justify-between">
                          <span className="capitalize">{key.replace(/_/g, ' ')}:</span>
                          <span className="text-slate-300 font-semibold">
                            {typeof value === 'object' ? JSON.stringify(value) : String(value)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Konum Bilgisi */}
                  {activity.location && (
                    <div className="mt-2 p-2 bg-slate-900/50 rounded text-xs">
                      <p className="text-slate-400">
                        📍 Konum: <span className="text-slate-300">{activity.location.address || `${activity.location.latitude}, ${activity.location.longitude}`}</span>
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
