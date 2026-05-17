import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { LogOut } from 'lucide-react';
import { UserProfile } from '@shared/api';

interface Preferences {
  notifications: boolean;
  language: 'tr' | 'en';
}

interface MemberSettingsProps {
  user: UserProfile | null;
  hasActiveSubscription: boolean;
  preferences: Preferences;
  isLoading: boolean;
  onPreferencesChange: (preferences: Preferences) => void;
  onSavePreferences: () => void;
  onLogout: () => void;
  onCancelMembership: () => void;
}

export function MemberSettings({
  user,
  hasActiveSubscription,
  preferences,
  isLoading,
  onPreferencesChange,
  onSavePreferences,
  onLogout,
  onCancelMembership,
}: MemberSettingsProps) {
  if (!user) {
    return null;
  }

  return (
    <div className="space-y-6">
      {/* Hesap Ayarları */}
      <Card className="p-6 bg-slate-800/50 border border-slate-700/50">
        <h3 className="text-xl font-bold text-white mb-4">Hesap Ayarları</h3>
        <div className="space-y-4">
          <div className="flex items-center justify-between pb-4 border-b border-slate-700/30">
            <div>
              <p className="text-white font-semibold">Kullanıcı Adı</p>
              <p className="text-slate-400 text-sm">{user.username}</p>
            </div>
          </div>
          <div className="flex items-center justify-between pb-4 border-b border-slate-700/30">
            <div>
              <p className="text-white font-semibold">Telefon</p>
              <p className="text-slate-400 text-sm">{user.phone || '-'}</p>
            </div>
          </div>
          <div className="flex items-center justify-between pb-4 border-b border-slate-700/30">
            <div>
              <p className="text-white font-semibold">Üyelik Tarihi</p>
              <p className="text-slate-400 text-sm">
                {new Date(user.createdAt).toLocaleDateString('tr-TR')}
              </p>
            </div>
          </div>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-white font-semibold">Email</p>
              <p className="text-slate-400 text-sm">{user.email || '-'}</p>
            </div>
          </div>
        </div>

        <div className="mt-6 pt-6 border-t border-slate-700/30">
          <h4 className="text-white font-semibold mb-3">Tercihler</h4>
          <div className="space-y-3 mb-4">
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={preferences.notifications}
                onChange={(e) =>
                  onPreferencesChange({
                    ...preferences,
                    notifications: e.target.checked,
                  })
                }
                className="w-4 h-4 accent-blue-500"
              />
              <span className="text-slate-300 text-sm">Bildirimleri Aç</span>
            </label>
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={preferences.language === 'tr'}
                onChange={(e) =>
                  onPreferencesChange({
                    ...preferences,
                    language: e.target.checked ? 'tr' : 'en',
                  })
                }
                className="w-4 h-4 accent-blue-500"
              />
              <span className="text-slate-300 text-sm">Türkçe Dilini Kullan</span>
            </label>
          </div>
          <Button
            onClick={onSavePreferences}
            disabled={isLoading}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold"
          >
            💾 Tercihler Kaydet
          </Button>
        </div>
      </Card>

      {/* Danger Zone */}
      <Card className="p-6 bg-red-500/5 border border-red-500/20">
        <h3 className="text-xl font-bold text-red-400 mb-4">Tehlikeli İşlemler</h3>
        <div className="space-y-3">
          {hasActiveSubscription && (
            <>
              <div className="bg-red-900/20 rounded-lg p-4 border border-red-500/20">
                <p className="text-red-300 text-sm">
                  <span className="font-semibold">⚠️ Dikkat:</span> Üyeliğinizi iptal ederseniz,
                  aktif paketiniz sona erecektir.
                </p>
              </div>
              <Button
                onClick={onCancelMembership}
                disabled={isLoading}
                className="w-full bg-red-600 hover:bg-red-700 text-white"
              >
                <LogOut className="w-4 h-4 mr-2" />
                Üyeliğimi İptal Et
              </Button>
            </>
          )}
          <Button
            onClick={onLogout}
            disabled={isLoading}
            className="w-full bg-red-600 hover:bg-red-700 text-white"
          >
            <LogOut className="w-4 h-4 mr-2" />
            Oturumu Kapat
          </Button>
        </div>
      </Card>
    </div>
  );
}
