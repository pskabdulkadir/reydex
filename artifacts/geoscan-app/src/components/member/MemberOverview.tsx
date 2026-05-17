import React from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { LogOut, CreditCard, Play } from 'lucide-react';
import { UseApp } from '@/components/UseApp';
import { useDemo } from '@/lib/hooks/useDemo';
import { UserProfile } from '@shared/api';
import { toast } from 'sonner';

interface MemberOverviewProps {
  user: UserProfile | null;
  hasActiveSubscription: boolean;
  daysRemaining: number;
  subscriptionPlan: string;
  endDate: Date | null;
  isDemoMode: boolean;
  onLogout: () => void;
  onCancelMembership: () => void;
  onExtendSubscription: (plan: string) => void;
  onNavigate: (path: string) => void;
}

export function MemberOverview({
  user,
  hasActiveSubscription,
  daysRemaining,
  subscriptionPlan,
  endDate,
  isDemoMode,
  onLogout,
  onCancelMembership,
  onExtendSubscription,
  onNavigate,
}: MemberOverviewProps) {
  const { startDemo } = useDemo();

  if (!user) {
    return null;
  }

  const handleDemoStart = () => {
    startDemo(2);
    localStorage.setItem('systemInitialized', 'true');
    onNavigate('/app');
    toast.success('🎮 Demo başlatıldı! 2 dakikanız var.');
  };

  const handleExtendClick = () => {
    onExtendSubscription(subscriptionPlan);
  };

  return (
    <div className="space-y-6">
      {/* Subscription Status Card */}
      <Card className="p-6 bg-gradient-to-br from-slate-800 to-slate-900 border border-slate-700/50 shadow-lg">
        <div className="flex items-start justify-between mb-4">
          <div>
            <h3 className="text-2xl font-bold text-white mb-2">Abonelik Durumu</h3>
            {hasActiveSubscription && (
              <p className="text-slate-400 text-sm">
                Paketiniz sona ermek üzere {daysRemaining} gün kaldı
              </p>
            )}
          </div>
          <div className="text-right">
            {hasActiveSubscription && endDate && (
              <div>
                <p className="text-sm text-slate-400">Bitiş Tarihi</p>
                <p className="text-lg font-bold text-white">
                  {endDate.toLocaleDateString('tr-TR')}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Progress Bar */}
        {hasActiveSubscription && (
          <div className="mb-6">
            <div className="w-full bg-slate-700/50 rounded-full h-2 overflow-hidden">
              <div
                className="bg-gradient-to-r from-blue-500 to-cyan-500 h-full transition-all"
                style={{ width: `${Math.max(0, (daysRemaining / 30) * 100)}%` }}
              />
            </div>
            <p className="text-xs text-slate-400 mt-2">
              {daysRemaining} / 30 gün kullanıldı
            </p>
          </div>
        )}

        {/* Application Access or Purchase */}
        {(hasActiveSubscription || isDemoMode) && (
          <div className="mb-4">
            <UseApp />
          </div>
        )}

        {/* Package Features */}
        {subscriptionPlan !== 'free' && (
          <div className="bg-slate-900/50 rounded-lg p-4 mt-4 border border-slate-700/30">
            <h4 className="text-white font-semibold mb-3 text-sm">Paket Özellikleri</h4>
            <ul className="space-y-2 text-sm text-slate-300">
              <li className="flex items-center gap-2">
                <span className="text-green-400">✓</span>
                Sınırsız Tarama
              </li>
              <li className="flex items-center gap-2">
                <span className="text-green-400">✓</span>
                Premium Analitikler
              </li>
              <li className="flex items-center gap-2">
                <span className="text-green-400">✓</span>
                Öncelikli Destek
              </li>
              <li className="flex items-center gap-2">
                <span className="text-green-400">✓</span>
                İleri Raporlar
              </li>
            </ul>
          </div>
        )}

        {/* Action Buttons */}
        <div className="grid grid-cols-1 gap-2 mt-4">
          {hasActiveSubscription && (
            <>
              <Button
                onClick={handleExtendClick}
                className="w-full bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white"
              >
                <CreditCard className="w-4 h-4 mr-2" />
                Süre Uzat
              </Button>
              <Button
                onClick={handleDemoStart}
                className="w-full bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white"
              >
                <Play className="w-4 h-4 mr-2" />
                Demo Dene (2 Dakika)
              </Button>
              <Button
                onClick={onCancelMembership}
                className="w-full bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 text-white"
              >
                <LogOut className="w-4 h-4 mr-2" />
                Üyeliğimi İptal Et
              </Button>
            </>
          )}

          {!hasActiveSubscription && !isDemoMode && (
            <>
              <Button
                onClick={handleDemoStart}
                className="w-full bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white"
              >
                <Play className="w-4 h-4 mr-2" />
                Demo Dene (2 Dakika)
              </Button>
              <Button
                onClick={() => onNavigate('/pricing')}
                className="w-full bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-700 hover:to-cyan-700 text-white"
              >
                📦 Paket Satın Al
              </Button>
            </>
          )}
        </div>
      </Card>

      {/* Statistics */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="p-4 bg-slate-800/50 border border-slate-700/50">
          <p className="text-slate-400 text-sm mb-2">Toplam Tarama</p>
          <p className="text-3xl font-bold text-white">
            {user?.statistics?.totalScans ?? 0}
          </p>
        </Card>
        <Card className="p-4 bg-slate-800/50 border border-slate-700/50">
          <p className="text-slate-400 text-sm mb-2">Tarama Süresi</p>
          <p className="text-3xl font-bold text-white">
            {Math.round((user?.statistics?.totalScanTime ?? 0) / 1000 / 60)}m
          </p>
        </Card>
        <Card className="p-4 bg-slate-800/50 border border-slate-700/50">
          <p className="text-slate-400 text-sm mb-2">Keşfedilen Alanlar</p>
          <p className="text-3xl font-bold text-white">
            {user?.statistics?.areasExplored ?? 0}
          </p>
        </Card>
      </div>
    </div>
  );
}
