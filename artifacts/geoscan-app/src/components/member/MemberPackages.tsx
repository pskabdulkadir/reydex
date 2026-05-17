import React from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { PACKAGES } from '@shared/packages';

interface MemberPackagesProps {
  subscriptionPlan: string;
  onPurchase: (packageId: string) => void;
  isLoading: boolean;
}

export function MemberPackages({
  subscriptionPlan,
  onPurchase,
  isLoading,
}: MemberPackagesProps) {
  return (
    <div className="space-y-6">
      <Card className="p-6 bg-slate-800/50 border border-slate-700/50">
        <h3 className="text-xl font-bold text-white mb-6">Mevcut Paketler</h3>
        <div className="grid grid-cols-1 gap-4">
          {Object.entries(PACKAGES).map(([key, pkg]) => (
            <div
              key={key}
              className={`p-4 rounded-lg border transition-all ${
                subscriptionPlan === key
                  ? 'bg-blue-500/10 border-blue-500/30'
                  : 'bg-slate-900/50 border-slate-700/30 hover:border-slate-600'
              }`}
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <h4 className="text-white font-bold">{pkg.name}</h4>
                    {subscriptionPlan === key && (
                      <span className="text-xs bg-green-500/20 text-green-400 px-2 py-1 rounded">
                        Aktif
                      </span>
                    )}
                  </div>
                  <p className="text-slate-400 text-sm mb-3">{pkg.duration}</p>
                  <ul className="space-y-1 text-sm">
                    {pkg.features.slice(0, 3).map((feature, idx) => (
                      <li key={idx} className="text-slate-300 flex items-center gap-2">
                        <span className="text-green-400 text-xs">✓</span> {feature}
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="text-right ml-4">
                  <div className="text-2xl font-bold text-yellow-400 mb-3">
                    {pkg.price.toLocaleString('tr-TR')} ₺
                  </div>
                  <Button
                    onClick={() => onPurchase(key)}
                    disabled={subscriptionPlan === key || isLoading}
                    size="sm"
                    className={
                      subscriptionPlan === key
                        ? 'bg-slate-700 text-slate-400'
                        : 'bg-blue-600 hover:bg-blue-700'
                    }
                  >
                    {subscriptionPlan === key ? 'Aktif' : 'Seç'}
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
