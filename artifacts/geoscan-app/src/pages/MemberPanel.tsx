import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { LogOut, User, Clock, Package, CreditCard, Zap, Settings, Globe, AlertCircle, Play, CheckCircle } from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { toast } from 'sonner';
import { useDemo } from '@/lib/hooks/useDemo';
import { PACKAGES } from '@shared/packages';
import { logPurchase, logReceiptUpload, logDemoStarted, logSubscriptionCancelled, logSubscriptionCreated, logSettingsChanged } from '@/lib/activity-tracker';
import {
  startPaymentVerificationPolling,
  getActiveSubscription,
  cleanupOldPaymentRecords
} from '@/lib/payment-verification';
import { useSubscriptionStatus, useSubscriptionExpiryWarning } from '@/lib/hooks/useSubscriptionStatus';
import {
  uploadReceiptFile,
  listenToUserReceipts,
  listenToUserSubscription,
  cancelSubscription,
  saveUserToFirestore,
  logActivity,
  updateLastLogin,
  getPlanDisplayName,
  getPlanDurationLabel,
  msToHoursMinutes,
} from '@/lib/firestore-service';
import { MemberOverview } from '@/components/member/MemberOverview';
import { MemberPackages } from '@/components/member/MemberPackages';
import { MemberReceipts } from '@/components/member/MemberReceipts';
import { MemberSettings } from '@/components/member/MemberSettings';
import { MemberWebsite } from '@/components/member/MemberWebsite';
import { UseApp } from '@/components/UseApp';

export default function MemberPanel() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout, subscription, loading: authLoading, token } = useAuth();
  const { startDemo } = useDemo();
  const [justPurchased, setJustPurchased] = useState(false);

  const handleGoBack = () => {
    // Üyelik panelinden önceki sayfaya veya ana sayfaya git
    const referrer = location.state?.from || localStorage.getItem('memberPanelReferrer') || '/';
    navigate(referrer);
    localStorage.removeItem('memberPanelReferrer');
  };

  // Navigation helper - navigation tracking için
  const handleNavigateTo = (path: string) => {
    localStorage.setItem('memberPanelReferrer', '/member-panel');
    navigate(path);
  };
  const subscriptionStatus = useSubscriptionStatus(user?.uid);
  useSubscriptionExpiryWarning();

  // Pending subscription varsa receipts tab'ını aç, yoksa overview'a koy
  const [activeTab, setActiveTab] = useState<'overview' | 'packages' | 'receipts' | 'settings' | 'website'>(() => {
    const pendingSub = localStorage.getItem('pendingSubscription');
    return pendingSub ? 'receipts' : 'overview';
  });
  const [receipts, setReceipts] = useState<any[]>([]);
  const [uploadingReceipt, setUploadingReceipt] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [localSubscription, setLocalSubscription] = useState<any>(null);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [hasApprovedReceipt, setHasApprovedReceipt] = useState(false);
  const [preferences, setPreferences] = useState({
    notifications: user?.preferences?.notifications ?? true,
    language: user?.preferences?.language ?? 'tr'
  });
  const adminPhone = (import.meta.env.VITE_ADMIN_WHATSAPP || '905425783748').replace(/\D/g, '');

  // Dosya validasyonu
  const validateFile = (file: File): boolean => {
    setFileError(null);

    // Maksimum dosya boyutu: 10 MB
    const maxSize = 10 * 1024 * 1024; // 10 MB
    if (file.size > maxSize) {
      setFileError(`Dosya çok büyük. Maksimum 10 MB olabilir. (${(file.size / 1024 / 1024).toFixed(2)} MB)`);
      return false;
    }

    // İzin verilen dosya türleri
    const allowedTypes = ['application/pdf', 'image/jpeg', 'image/png', 'image/jpg'];
    if (!allowedTypes.includes(file.type)) {
      setFileError('Dosya türü desteklenmiyor. Lütfen PDF, JPG veya PNG yükleyiniz.');
      return false;
    }

    // Dosya adı kontrolü (boş olmamalı)
    if (!file.name || file.name.trim() === '') {
      setFileError('Dosya adı geçerli değil.');
      return false;
    }

    return true;
  };

  // Eğer kullanıcı giriş yapmamışsa redirect et (ama auth loading'i bekle)
  useEffect(() => {
    if (!authLoading && !user && !token) {
      navigate('/member-login');
      return;
    }

    // ==========================================
    // SÜRÜ KONTROL: Subscription vs Demo
    // ==========================================
    const demoMode = localStorage.getItem('demoMode');
    const savedSub = localStorage.getItem('subscription');
    const pendingSub = localStorage.getItem('pendingSubscription');

    // Pending subscription varsa, dekont yükleme formu gösterilecek
    if (pendingSub) {
      console.log('⏳ Pending subscription var - Dekont yükleme formu gösterilecek');
      try {
        const pending = JSON.parse(pendingSub);
        setLocalSubscription(pending);
        setJustPurchased(true);
      } catch (e) {
        console.error('Pending subscription parse hatası:', e);
      }
      return;
    }

    // Demo süresi aktif ise - Subscription kontrolünü atla (UseApp gösterilecek)
    if (demoMode === 'true') {
      console.log('✅ Demo mode aktif - Subscription kontrol atlanıyor');
      setIsDemoMode(true);
      return;
    }

    setIsDemoMode(false);

    // Demo değilse subscription kontrol et
    if (savedSub) {
      try {
        const sub = JSON.parse(savedSub);
        const daysRemaining = Math.max(0, Math.ceil((sub.endDate - Date.now()) / (1000 * 60 * 60 * 24)));

        if (daysRemaining <= 0) {
          // Subscription süresi bitmiş - pricing sayfasına yönlendir
          console.warn('⏰ Subscription süresi bitmiş - pricing sayfasına yönlendiriliyor');
          localStorage.removeItem('subscription');
          navigate('/pricing', { replace: true });
          return;
        }

        console.log(`✅ Subscription aktif, kalan gün: ${daysRemaining}`);
      } catch (e) {
        console.error('Subscription parse hatası:', e);
      }
    }
  }, [user, navigate, authLoading, token]);


  // Ödeme doğrulama polling başlat
  useEffect(() => {
    if (!user?.uid) return;

    console.log('🔄 Ödeme doğrulama polling başlatılıyor...');

    // Ödeme durumunu kontrol etmeye başla
    const stopPolling = startPaymentVerificationPolling(user?.uid, (subscription) => {
      console.log('✅ Ödeme başarıyla doğrulandı!', subscription);

      // Subscription'ı state'e yükle
      setLocalSubscription({
        ...subscription,
        daysRemaining: Math.ceil((subscription.endDate - Date.now()) / (1000 * 60 * 60 * 24))
      });

      toast.success('✅ Ödemeniz başarıyla doğrulanmıştır!');
      toast.info('🚀 Uygulama açılmaya hazırdır. "Uygulamayı Kullan" butonunu tıklayabilirsiniz.');
    });

    // Eski ödeme kayıtlarını temizle
    cleanupOldPaymentRecords(90);

    return () => {
      stopPolling();
    };
  }, [user]);

  // Subscription'ı load et
  useEffect(() => {
    const savedSub = localStorage.getItem('subscription');
    if (savedSub) {
      try {
        const sub = JSON.parse(savedSub);
        // Kalan günleri hesapla
        const daysRemaining = Math.max(0, Math.ceil((sub.endDate - Date.now()) / (1000 * 60 * 60 * 24)));
        setLocalSubscription({
          ...sub,
          daysRemaining
        });
      } catch (e) {
        console.warn('Subscription parse hatası:', e);
      }
    }
  }, []);

  // Firestore'dan dekonları gerçek zamanlı dinle
  useEffect(() => {
    if (!user?.uid) return;

    const unsubscribe = listenToUserReceipts(user.uid, (firestoreReceipts) => {
      setReceipts(firestoreReceipts);
      const approved = firestoreReceipts.filter(r => r.status === 'approved');
      setHasApprovedReceipt(approved.length > 0);

      // Onaylanmış dekont var ise pending subscription'ı temizle
      if (approved.length > 0) {
        const pendingSub = localStorage.getItem('pendingSubscription');
        if (pendingSub) {
          localStorage.removeItem('pendingSubscription');
          setJustPurchased(false);
          setActiveTab('overview');
          toast.success('✅ Dekontu onaylandı! Uygulamaya erişim açıldı.');
        }
      }
    });

    return () => unsubscribe();
  }, [user?.uid]);

  // Firestore'dan aboneliği gerçek zamanlı dinle ve son girişi kaydet
  useEffect(() => {
    if (!user?.uid) return;

    // Kullanıcıyı Firestore'a kaydet/güncelle
    saveUserToFirestore(user.uid, {
      uid: user.uid,
      username: user.username || user.email || '',
      email: user.email || '',
      phone: user.phone || '',
      role: 'user',
      status: 'active',
      createdAt: user.createdAt ? new Date(user.createdAt).getTime() : Date.now(),
    }).catch(() => {});
    updateLastLogin(user.uid).catch(() => {});
    logActivity(user.uid, 'member_panel_open', 'Üye paneli açıldı').catch(() => {});

    const unsubscribe = listenToUserSubscription(user.uid, (sub) => {
      if (sub) {
        const msRemaining = Math.max(0, sub.end_date - Date.now());
        const daysRemaining = msRemaining > 0 ? Math.max(1, Math.ceil(msRemaining / (1000 * 60 * 60 * 24))) : 0;
        setLocalSubscription({
          id: sub.id,
          plan: sub.plan,
          amount: sub.amount,
          endDate: sub.end_date,
          startDate: sub.start_date,
          status: sub.status,
          timeLabel: msToHoursMinutes(msRemaining),
          msRemaining,
          daysRemaining,
          // Uyumluluk için eski alanlar
          subscription_id: sub.id,
          price: sub.amount,
        });
      } else {
        setLocalSubscription(null);
      }
    });

    return () => unsubscribe();
  }, [user?.uid]);

  // Sayfa yüklendiğinde eski polling başlat (fallback)
  useEffect(() => {
    if (!user) return;

    // Pending subscription varsa, tab'ı receipts'e al
    const pendingSub = localStorage.getItem('pendingSubscription');
    if (pendingSub) {
      setActiveTab('receipts');
    }

    return () => {
    };
  }, [user]);

  // Subscription durumu değiştiğinde güncelle
  useEffect(() => {
    if (subscriptionStatus.isActive) {
      setLocalSubscription({
        plan: subscriptionStatus.plan,
        amount: subscriptionStatus.amount,
        endDate: subscriptionStatus.endDate,
        daysRemaining: subscriptionStatus.daysRemaining
      });
    }
  }, [subscriptionStatus.isActive, subscriptionStatus.plan, subscriptionStatus.daysRemaining]);

  const handleLogout = async () => {
    try {
      await logout();
      toast.success('Çıkış yapıldı');
      navigate('/member-login');
    } catch (error) {
      toast.error('Çıkış sırasında hata oluştu');
    }
  };

  const handleExtendSubscription = async (packageId: string) => {
    setLoading(true);
    try {
      // Paket sayfasına yönlendir
      navigate('/pricing', { state: { packageId } });
      toast.success('Paket satın alma sayfasına yönlendiriliyorsunuz...');
    } catch (error) {
      toast.error('Bir hata oluştu');
    } finally {
      setLoading(false);
    }
  };

  const handleSavePreferences = async () => {
    try {
      const oldPreferences = user?.preferences || { notifications: true, language: 'tr' };

      const changes: Record<string, { oldValue?: any; newValue: any }> = {};

      if (preferences.notifications !== oldPreferences.notifications) {
        changes.notifications = {
          oldValue: oldPreferences.notifications ? 'Açık' : 'Kapalı',
          newValue: preferences.notifications ? 'Açık' : 'Kapalı'
        };
      }

      if (preferences.language !== oldPreferences.language) {
        changes.language = {
          oldValue: oldPreferences.language === 'tr' ? 'Türkçe' : 'English',
          newValue: preferences.language === 'tr' ? 'Türkçe' : 'English'
        };
      }

      // Eğer değişiklik varsa log kaydı yap
      if (Object.keys(changes).length > 0) {
        logSettingsChanged(
          user.uid,
          user.username || 'Bilinmeyen Kullanıcı',
          user.email || '',
          changes
        );

        toast.success('✅ Tercihler kaydedildi');
      } else {
        toast.info('ℹ️ Herhangi bir değişiklik yapılmadı');
      }
    } catch (error) {
      toast.error('Tercihler kaydedilirken hata oluştu');
      console.error('Preference save error:', error);
    }
  };

  const handleCancelMembership = async () => {
    // Onay dialog göster
    const confirmed = window.confirm(
      `⚠️ Dikkat!\n\n${subscriptionPlan.toUpperCase()} paketiniz iptal edilecektir.\n\nEmin misiniz?`
    );

    if (!confirmed) {
      return;
    }

    setLoading(true);
    try {
      const subId = localSubscription?.id || localSubscription?.subscription_id;
      if (subId) {
        await cancelSubscription(subId, user.uid);
      }

      logSubscriptionCancelled(
        user.uid,
        user.username || 'Bilinmeyen Kullanıcı',
        user.email || '',
        subscriptionPlan
      );

      localStorage.removeItem('subscription');
      setLocalSubscription(null);
      toast.success('✅ Üyeliğiniz başarıyla iptal edilmiştir');

      setTimeout(() => {
        navigate('/pricing');
      }, 1500);
    } catch (error) {
      console.error('Üyelik iptali hatası:', error);
      toast.error('Üyelik iptali sırasında hata oluştu');
    } finally {
      setLoading(false);
    }
  };

  const handlePurchasePackage = (packageId: string) => {
    // Paketi seç ve direkt subscription oluştur (ödeme bypass)
    const pkg = PACKAGES[packageId as keyof typeof PACKAGES];
    if (!pkg) {
      toast.error('Paket bulunamadı');
      return;
    }

    // Subscription oluştur
    const startDate = Date.now();
    // Paket süresini günlere çevir (örneğin "30 gün" → 30, "3 ay" → 90)
    let daysInMs = 30 * 24 * 60 * 60 * 1000; // Varsayılan 30 gün

    if (pkg.duration.includes('3 ay') || pkg.duration.includes('3ay')) {
      daysInMs = 90 * 24 * 60 * 60 * 1000;
    } else if (pkg.duration.includes('1 ay') || pkg.duration.includes('1ay')) {
      daysInMs = 30 * 24 * 60 * 60 * 1000;
    } else if (pkg.duration.includes('7 gün') || pkg.duration.includes('7gün')) {
      daysInMs = 7 * 24 * 60 * 60 * 1000;
    }

    const endDate = startDate + daysInMs;
    const daysRemaining = Math.ceil(daysInMs / (24 * 60 * 60 * 1000));

    const subscription = {
      id: `sub_${Date.now()}`,
      plan: packageId,
      amount: pkg.price,
      currency: 'TRY',
      startDate,
      endDate,
      daysRemaining,
      status: 'active'
    };

    // localStorage'a kaydet
    localStorage.setItem('subscription', JSON.stringify(subscription));

    // Aktivite kaydı
    logPurchase(
      user.uid,
      user.username || 'Bilinmeyen Kullanıcı',
      user.email || '',
      pkg.name,
      pkg.price
    );

    toast.success(`✅ ${pkg.name} paketi aktif edildi! ${daysRemaining} gün kullanabilirsiniz.`);
    console.log('✅ Paket satın alındı:', subscription);

    // Başarı sayfasına yönlendir
    setTimeout(() => {
      navigate('/dashboard', { replace: true });
    }, 1500);
  };

  const handleOpenPackagesModal = () => {
    // Pricing sayfasına yönlendir (modal yerine)
    navigate('/pricing');
  };

  if (!user) {
    return null;
  }

  // Kullanıcının aktif subscription'ı (localStorage'dan veya auth context'ten)
  const activeSub = localSubscription || subscription;
  const hasActiveSubscription = activeSub ? activeSub.daysRemaining > 0 : false;
  const daysRemaining = activeSub?.daysRemaining ?? 0;
  const subscriptionPlan = activeSub?.plan ?? 'free';
  const endDate = activeSub?.endDate ? new Date(activeSub.endDate) : null;

  // Kalan süre yüzdesini hesapla
  const subscriptionEndDate = user.subscription?.endDate || 0;
  const remainingPercentage = subscriptionEndDate > Date.now()
    ? Math.min(100, Math.max(0, (daysRemaining / 30) * 100))
    : 0;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 p-6">
      {/* Header */}
      <div className="max-w-7xl mx-auto mb-8">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-4xl font-bold text-white mb-2">Üye Paneli</h1>
            <p className="text-slate-400">Hoş geldiniz, {user?.username || 'Kullanıcı'}</p>
          </div>
          <div className="flex items-center gap-3">
            <Button
              onClick={handleGoBack}
              className="bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white font-bold"
            >
              ◀ Geri Dön
            </Button>
            <Button
              onClick={handleLogout}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              <LogOut className="w-4 h-4 mr-2" />
              Çıkış Yap
            </Button>
          </div>
        </div>

        {/* Desktop Quick Action Buttons */}
        <div className="hidden md:flex flex-wrap gap-3">
          <Button
            onClick={() => setActiveTab('packages')}
            className={`font-semibold flex items-center gap-2 transition-all ${
              activeTab === 'packages'
                ? 'bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-lg shadow-orange-500/30'
                : 'bg-amber-600 hover:bg-amber-700 text-white'
            }`}
          >
            📦 Paketler
          </Button>
          <Button
            onClick={() => setActiveTab('receipts')}
            className={`font-semibold flex items-center gap-2 transition-all ${
              activeTab === 'receipts'
                ? 'bg-gradient-to-r from-blue-600 to-cyan-600 text-white shadow-lg shadow-blue-500/30'
                : 'bg-blue-600 hover:bg-blue-700 text-white'
            }`}
          >
            🧾 Dekonts
          </Button>
          <Button
            onClick={() => setActiveTab('settings')}
            className={`font-semibold flex items-center gap-2 transition-all ${
              activeTab === 'settings'
                ? 'bg-gradient-to-r from-purple-600 to-pink-600 text-white shadow-lg shadow-purple-500/30'
                : 'bg-purple-600 hover:bg-purple-700 text-white'
            }`}
          >
            ⚙️ Ayarlar
          </Button>
        </div>
      </div>

      <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Sidebar - Kullanıcı Bilgileri */}
        <div className="lg:col-span-1">
          <Card className="p-6 bg-slate-800/50 border border-slate-700/50 h-fit">
            <div className="flex items-center justify-center mb-4">
              <div className="p-4 bg-blue-500/20 rounded-full">
                <User className="w-8 h-8 text-blue-400" />
              </div>
            </div>
            <h2 className="text-white font-bold text-center text-lg mb-4">{user?.username || 'Kullanıcı'}</h2>

            <div className="space-y-3 border-t border-slate-700/50 pt-4">
              <div>
                <p className="text-xs text-slate-500 uppercase font-semibold">Telefon</p>
                <p className="text-slate-300 text-sm">{user?.phone || '-'}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500 uppercase font-semibold">Üye Tarihi</p>
                <p className="text-slate-300 text-sm">
                  {user?.createdAt ? new Date(user.createdAt).toLocaleDateString('tr-TR') : '-'}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 uppercase font-semibold">Son Giriş</p>
                <p className="text-slate-300 text-sm">
                  {user?.lastLogin
                    ? new Date(user.lastLogin).toLocaleDateString('tr-TR')
                    : 'İlk girişiniz'}
                </p>
              </div>
            </div>

            {/* Navigation Buttons */}
            <div className="mt-6 space-y-2 pb-4 border-b border-slate-700/50">
              <button
                onClick={handleGoBack}
                className="w-full px-4 py-2 bg-green-600/20 hover:bg-green-600/30 border border-green-500/30 text-green-400 rounded-lg text-sm font-semibold transition-all text-left flex items-center gap-2"
              >
                ◀ Geri Dön
              </button>
            </div>

            {/* Tab Navigation Buttons - Daha kompakt */}
            <div className="mt-4 space-y-1.5">
              {[
                { id: 'overview', icon: Zap, label: 'Genel Bakış' },
                { id: 'packages', icon: Package, label: 'Paketler' },
                { id: 'receipts', icon: CreditCard, label: 'Dekonts' },
                { id: 'settings', icon: Settings, label: 'Ayarlar' },
                { id: 'website', icon: Globe, label: 'Web Sayfası' },
              ].map(({ id, icon: Icon, label }) => (
                <Button
                  key={id}
                  onClick={() => setActiveTab(id as any)}
                  variant={activeTab === id ? 'default' : 'outline'}
                  className={`w-full justify-start text-sm py-2 h-9 transition-all ${
                    activeTab === id
                      ? 'bg-blue-600 hover:bg-blue-700 text-white border-blue-600'
                      : 'border-slate-700 text-slate-300 hover:bg-slate-700/50'
                  }`}
                >
                  <Icon className="w-4 h-4 mr-2" />
                  {label}
                </Button>
              ))}
            </div>
          </Card>
        </div>

        {/* Main Content */}
        <div className="lg:col-span-3 space-y-6">
          {/* Overview Tab - Refactored Component */}
          {activeTab === 'overview' && !justPurchased && (
            <MemberOverview
              user={user}
              hasActiveSubscription={hasActiveSubscription}
              daysRemaining={daysRemaining}
              subscriptionPlan={subscriptionPlan}
              endDate={endDate}
              isDemoMode={isDemoMode}
              onLogout={handleLogout}
              onCancelMembership={handleCancelMembership}
              onExtendSubscription={handleExtendSubscription}
              onNavigate={navigate}
            />
          )}

          {/* Pending Subscription Alert - Refactored */}
          {activeTab === 'overview' && justPurchased && !hasApprovedReceipt && (
            <div className="space-y-6">
              {/* Pending Subscription Uyarısı - Dekont onayı bekleniyor */}
              {justPurchased && !hasApprovedReceipt && (
                <Card className="p-6 bg-amber-500/10 border border-amber-500/30">
                  <div className="flex items-start gap-4">
                    <div className="p-3 bg-amber-500/20 rounded-lg flex-shrink-0">
                      <AlertCircle className="w-6 h-6 text-amber-400" />
                    </div>
                    <div className="flex-1">
                      <h3 className="text-lg font-bold text-amber-300 mb-2">⏳ Dekont Onayı Bekleniyor</h3>
                      <p className="text-amber-200 text-sm mb-3">
                        Ödemeniz başarıyla kaydedildi. Uygulamayı kullanabilmek için dekontunuzu yükleyip onaylatmanız gerekmektedir.
                      </p>
                      <div className="space-y-2 text-sm text-amber-100 mb-4">
                        <div className="flex items-center gap-2">
                          <span className="text-amber-400">①</span>
                          <span>"Dekonts" sekmesine gidin</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-amber-400">②</span>
                          <span>Ödeme belgenizi yükleyin (PDF, JPG, PNG)</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-amber-400">③</span>
                          <span>Admin onayını bekleyin (genellikle 1-2 saat)</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-amber-400">④</span>
                          <span>Onay sonrası uygulamaya erişim açılacak</span>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          onClick={() => setActiveTab('receipts')}
                          className="bg-amber-600 hover:bg-amber-700 text-white font-semibold"
                        >
                          📤 Dekont Yükle
                        </Button>
                        <Button
                          onClick={() => {
                            setJustPurchased(false);
                          }}
                          variant="outline"
                          className="border-amber-500/30 text-amber-300 hover:bg-amber-500/10"
                        >
                          Kapat
                        </Button>
                      </div>
                    </div>
                  </div>
                </Card>
              )}

              {/* UseApp Component - Demo aktif VEYA (Subscription varsa VE dekont onaylandıysa) göster */}
              {(isDemoMode || (hasActiveSubscription && hasApprovedReceipt)) && (
                <UseApp userId={user?.uid} showExtendButton={true} compact={false} />
              )}

              {/* Demo Butonu - Subscription yoksa ve demo mode de aktif değilse göster */}
              {!hasActiveSubscription && !isDemoMode && (
                <Card className="p-6 bg-gradient-to-br from-green-600/20 to-emerald-600/20 border border-green-500/30">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <h3 className="text-xl font-bold text-white mb-2">🎮 Ücretsiz Demo Deneyin</h3>
                      <p className="text-slate-300 mb-4">
                        Paket satın almadan önce, yazılımı 3 dakika boyunca ücretsiz deneyebilirsiniz.
                      </p>
                      <ul className="space-y-2 text-sm text-slate-300 mb-6">
                        <li className="flex items-center gap-2">
                          <span className="text-green-400">✓</span>
                          Tüm özelliklere tam erişim
                        </li>
                        <li className="flex items-center gap-2">
                          <span className="text-green-400">✓</span>
                          Gerçek tarama yapabilirsiniz
                        </li>
                        <li className="flex items-center gap-2">
                          <span className="text-green-400">✓</span>
                          Hiç kredi kartı gerekmez
                        </li>
                      </ul>
                      <Button
                        onClick={() => {
                          // Demo verilerini temizle
                          localStorage.removeItem('demoMode');
                          localStorage.removeItem('demoStartTime');
                          localStorage.removeItem('demoExpireTime');

                          // Demo başlat (2 dakika)
                          startDemo(2);

                          // Aktivite kaydı
                          logDemoStarted(user.uid, user.username || 'Bilinmeyen Kullanıcı', 2);

                          // Uygulamaya git
                          localStorage.setItem('systemInitialized', 'true');
                          setTimeout(() => {
                            navigate('/app', {
                              state: { from: '/member-panel' }
                            });
                          }, 300);

                          toast.success('🎮 Demo başlatıldı! 2 dakikanız var.');
                        }}
                        className="bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white font-bold px-6 py-3"
                      >
                        <Play className="w-5 h-5 mr-2" />
                        Demo Başlat
                      </Button>
                    </div>
                  </div>
                </Card>
              )}

              {/* Subscription Status */}
              <Card className="p-6 bg-gradient-to-br from-slate-800/50 to-slate-800/30 border border-slate-700/50">
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <h3 className="text-xl font-bold text-white mb-1">Abonelik Durumu</h3>
                    <p className="text-slate-400 text-sm">
                      {isDemoMode
                        ? '🎮 Demo Modu Aktif - 2 Dakika Ücretsiz Deneme'
                        : hasActiveSubscription
                        ? `Aktif - ${subscriptionPlan.toUpperCase()} Planı`
                        : 'Hiçbir aktif paket bulunmamaktadır'}
                    </p>
                  </div>
                  <div
                    className={`p-3 rounded-full ${
                      isDemoMode
                        ? 'bg-purple-500/20'
                        : hasActiveSubscription
                        ? 'bg-green-500/20'
                        : 'bg-yellow-500/20'
                    }`}
                  >
                    {isDemoMode ? (
                      <AlertCircle className="w-6 h-6 text-purple-400" />
                    ) : hasActiveSubscription ? (
                      <CheckCircle className="w-6 h-6 text-green-400" />
                    ) : (
                      <AlertCircle className="w-6 h-6 text-yellow-400" />
                    )}
                  </div>
                </div>

                {isDemoMode && (
                  <div className="space-y-4 border-t border-slate-700/50 pt-4">
                    <div className="bg-purple-900/30 rounded-lg p-4 border border-purple-500/20">
                      <p className="text-purple-200 text-sm">
                        <span className="font-semibold">🎮 Demo Modunda Eksik İşlemler:</span>
                      </p>
                      <ul className="mt-2 space-y-1 text-xs text-purple-300">
                        <li>• Tarama sonuçları kaydedilmez</li>
                        <li>• Export/İndirme özelliği devre dışı</li>
                        <li>• Bulut senkronizasyonu yapılmaz</li>
                      </ul>
                    </div>
                    <p className="text-slate-300 text-sm">
                      Demo süresi bitince paket satın alabilir veya yazılımı kullanmaya devam edebilirsiniz.
                    </p>
                    <div className="grid grid-cols-1 gap-2">
                      <Button
                        onClick={() => {
                          // Uygulamaya erişimi aç
                          localStorage.setItem('systemInitialized', 'true');

                          // Aktivite kaydı
                          logDemoStarted(user.uid, user.username || 'Bilinmeyen Kullanıcı', 2);

                          navigate('/app', { state: { from: '/member-panel' } });
                          toast.success('🎮 Uygulamaya 2 dakika erişim izni verildi');
                        }}
                        className="w-full bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white"
                      >
                        <Play className="w-4 h-4 mr-2" />
                        Uygulamayı Kullan (2 Dakika)
                      </Button>
                      <Button
                        onClick={() => navigate('/pricing')}
                        className="w-full bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-700 hover:to-cyan-700 text-white"
                      >
                        <Package className="w-4 h-4 mr-2" />
                        Paket Satın Al
                      </Button>
                    </div>
                  </div>
                )}

                {hasActiveSubscription && !isDemoMode && (
                  <div className="space-y-4 border-t border-slate-700/50 pt-4">
                    {/* Kalan Gün */}
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <Clock className="w-4 h-4 text-blue-400" />
                          <span className="text-slate-300">Kalan Süre</span>
                        </div>
                        <span className="text-white font-bold">{daysRemaining} gün</span>
                      </div>
                      <div className="w-full bg-slate-700/30 rounded-full h-2">
                        <div
                          className="bg-gradient-to-r from-blue-500 to-cyan-500 h-2 rounded-full transition-all duration-300"
                          style={{ width: `${remainingPercentage}%` }}
                        />
                      </div>
                      {endDate && (
                        <p className="text-xs text-slate-400 mt-2">
                          Son tarih: {endDate.toLocaleDateString('tr-TR')}
                        </p>
                      )}
                    </div>

                    {/* Satın Alınan Paket Özellikleri */}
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

                    {/* Extend Button + Demo Button */}
                    <div className="grid grid-cols-1 gap-2">
                      <Button
                        onClick={() => handleExtendSubscription(subscriptionPlan)}
                        disabled={loading}
                        className="w-full bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white"
                      >
                        <CreditCard className="w-4 h-4 mr-2" />
                        Süre Uzat
                      </Button>
                      <Button
                        onClick={() => {
                          // Demo başlat (2 dakika)
                          startDemo(2);

                          // Uygulamaya git
                          localStorage.setItem('systemInitialized', 'true');
                          navigate('/app', { state: { from: '/member-panel' } });
                          toast.success('🎮 Demo başlatıldı! 2 dakikanız var.');
                        }}
                        disabled={loading}
                        className="w-full bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white"
                      >
                        <Play className="w-4 h-4 mr-2" />
                        Demo Dene (2 Dakika)
                      </Button>
                      <Button
                        onClick={handleCancelMembership}
                        disabled={loading}
                        className="w-full bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 text-white"
                      >
                        <LogOut className="w-4 h-4 mr-2" />
                        Üyeliğimi İptal Et
                      </Button>
                    </div>
                  </div>
                )}

                {!hasActiveSubscription && !isDemoMode && (
                  <div className="space-y-2 mt-4 border-t border-slate-700/50 pt-4">
                    <Button
                      onClick={() => {
                        // Demo başlat (2 dakika)
                        startDemo(2);

                        // Uygulamaya git
                        localStorage.setItem('systemInitialized', 'true');
                        navigate('/app', { state: { from: '/member-panel' } });
                        toast.success('🎮 Demo başlatıldı! 2 dakikanız var.');
                      }}
                      disabled={loading}
                      className="w-full bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white"
                    >
                      <Play className="w-4 h-4 mr-2" />
                      Demo Dene (2 Dakika)
                    </Button>
                    <Button
                      onClick={handleOpenPackagesModal}
                      className="w-full bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-700 hover:to-cyan-700 text-white"
                    >
                      <Package className="w-4 h-4 mr-2" />
                      Paket Satın Al
                    </Button>
                  </div>
                )}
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
          )}

          {/* Packages Tab - Refactored Component */}
          {activeTab === 'packages' && (
            <MemberPackages
              subscriptionPlan={subscriptionPlan}
              onPurchase={handlePurchasePackage}
              isLoading={loading}
            />
          )}

          {/* Receipts Tab */}
          {activeTab === 'receipts' && (
            <div className="space-y-6">
              {/* Dekont Yükleme Alanı */}
              <Card className="p-6 bg-slate-800/50 border border-slate-700/50">
                <h3 className="text-xl font-bold text-white mb-2 flex items-center gap-2">
                  <CreditCard className="w-5 h-5 text-blue-400" />
                  Dekont Yükle
                </h3>
                <p className="text-slate-400 text-sm mb-4">
                  Ödemenizi kanıtlamak için dekont (fatura, banka ekstres, ödeme belgesi) yükleyiniz.
                </p>

                {/* Paket Bilgisi - Kritik */}
                {!activeSub ? (
                  <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-4 mb-4">
                    <p className="text-red-400 text-sm font-semibold">⚠️ Aktif Paket Bulunamadı</p>
                    <p className="text-slate-300 text-sm mt-1">
                      Dekont yüklemeden önce bir paket satın alınız.
                    </p>
                  </div>
                ) : (
                  <div className="bg-slate-900/50 rounded-lg p-4 mb-4 border border-green-500/30 bg-green-500/5">
                    <p className="text-slate-300 text-sm">
                      <span className="font-semibold">Aktif Paket:</span>
                      <span className="text-green-400 ml-2 font-bold">{activeSub?.plan?.toUpperCase()}</span>
                    </p>
                    <p className="text-slate-300 text-sm mt-2">
                      <span className="font-semibold">Ödeme Miktarı:</span>
                      <span className="text-yellow-400 ml-2 font-bold">{activeSub?.amount?.toLocaleString('tr-TR') || '-'} ₺</span>
                    </p>
                  </div>
                )}

                {/* Dosya Yükleme Alanı - Drag & Drop */}
                <div
                  className={`border-2 border-dashed rounded-lg p-8 text-center mb-4 transition-all ${
                    selectedFile
                      ? 'border-green-500/50 bg-green-500/5'
                      : 'border-slate-700/50 hover:border-slate-600 cursor-pointer'
                  }`}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.currentTarget.classList.add('border-blue-500/50', 'bg-blue-500/5');
                  }}
                  onDragLeave={(e) => {
                    e.preventDefault();
                    e.currentTarget.classList.remove('border-blue-500/50', 'bg-blue-500/5');
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    e.currentTarget.classList.remove('border-blue-500/50', 'bg-blue-500/5');
                    const file = e.dataTransfer.files?.[0];
                    if (file && validateFile(file)) {
                      setSelectedFile(file);
                    }
                  }}
                >
                  <input
                    type="file"
                    id="receipt-file"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file && validateFile(file)) {
                        setSelectedFile(file);
                      }
                    }}
                    accept=".pdf,.jpg,.jpeg,.png"
                  />
                  <label htmlFor="receipt-file" className="cursor-pointer block">
                    <div className="p-4 bg-blue-500/10 rounded-full inline-block mb-3">
                      <CreditCard className="w-8 h-8 text-blue-400" />
                    </div>
                    <p className="text-slate-300 font-semibold mb-1">Dosya seç veya sürükle</p>
                    <p className="text-slate-400 text-sm">PDF, JPG, PNG (Maks 10 MB)</p>
                  </label>
                </div>

                {/* Seçili Dosya Gösterimi */}
                {selectedFile && (
                  <div className="mb-4 p-3 bg-green-500/10 border border-green-500/30 rounded">
                    <p className="text-green-400 text-sm font-semibold flex items-center gap-2">
                      <CheckCircle className="w-4 h-4" />
                      {selectedFile.name}
                    </p>
                    <p className="text-green-400 text-xs mt-1">
                      Boyut: {(selectedFile.size / 1024 / 1024).toFixed(2)} MB
                    </p>
                  </div>
                )}

                {/* Hata Mesajı */}
                {fileError && (
                  <div className="mb-4 p-3 bg-red-500/10 border border-red-500/30 rounded flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0 mt-0.5" />
                    <p className="text-red-400 text-sm">{fileError}</p>
                  </div>
                )}

                {/* Upload Button */}
                <div className="flex gap-2">
                  <Button
                    onClick={async () => {
                      if (!selectedFile) {
                        setFileError('Lütfen bir dosya seçiniz');
                        toast.error('Lütfen bir dosya seçiniz');
                        return;
                      }
                      if (!activeSub) {
                        toast.error('Aktif paket bulunamadı. Lütfen bir paket satın alınız.');
                        return;
                      }
                      if (!validateFile(selectedFile)) return;

                      setUploadingReceipt(true);
                      setFileError(null);
                      try {
                        console.log('📤 Firebase Storage\'a dekont yükleniyor...');
                        const receipt = await uploadReceiptFile(
                          user.uid,
                          user.username || user.email || user.uid,
                          activeSub?.plan || 'free',
                          activeSub?.amount || activeSub?.price || 0,
                          selectedFile
                        );

                        logReceiptUpload(
                          user.uid,
                          user.username || 'Bilinmeyen Kullanıcı',
                          user.email || '',
                          selectedFile.name,
                          activeSub?.amount || 0
                        );

                        toast.success('📤 Dekont başarıyla yüklendi! Admin onayını bekliyorsunuz.');
                        setSelectedFile(null);
                        setFileError(null);
                        // Firestore listener otomatik güncelleyecek
                      } catch (error: any) {
                        const errorMsg = error.message || 'Dekont yükleme sırasında hata oluştu';
                        setFileError(errorMsg);
                        toast.error(errorMsg);
                        console.error('Upload error:', error);
                      } finally {
                        setUploadingReceipt(false);
                      }
                    }}
                    disabled={!selectedFile || uploadingReceipt || !activeSub}
                    className="flex-1 bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-700 hover:to-cyan-700 disabled:from-slate-600 disabled:to-slate-600 text-white font-semibold"
                  >
                    {uploadingReceipt ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2 inline-block" />
                        Yükleniyor...
                      </>
                    ) : (
                      <>📤 Dekont Yükle</>
                    )}
                  </Button>
                  {selectedFile && (
                    <Button
                      onClick={() => {
                        setSelectedFile(null);
                        setFileError(null);
                      }}
                      variant="outline"
                      className="border-slate-600 hover:bg-slate-700"
                      disabled={uploadingReceipt}
                    >
                      ✕ Temizle
                    </Button>
                  )}
                </div>

                {/* WhatsApp ile Gönder Butonu */}
                <Button
                  onClick={() => {
                    const userName = user?.username || localStorage.getItem('userName') || 'Kullanıcı';
                    const packageName = activeSub?.plan || 'Belirtilmedi';
                    const amount = activeSub?.amount ? `${activeSub.amount.toLocaleString('tr-TR')} TL` : 'Belirtilmedi';
                    const message = `Merhaba, dekontumu WhatsApp ile iletiyorum.%0AAd: ${userName}%0APaket: ${packageName}%0ATutar: ${amount}`;
                    const whatsappUrl = `https://wa.me/${adminPhone}?text=${message}`;
                    window.open(whatsappUrl, '_blank');
                  }}
                  className="w-full mt-3 bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white font-semibold"
                >
                  💬 Dekontu WhatsApp ile Gönder
                </Button>

                {/* Bilgi Mesajı */}
                {!activeSub && (
                  <div className="mt-4 p-3 bg-yellow-500/10 border border-yellow-500/30 rounded flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-yellow-400 flex-shrink-0 mt-0.5" />
                    <p className="text-yellow-300 text-sm">
                      Dekont yüklemek için önce paket satın alınız.
                    </p>
                  </div>
                )}
              </Card>

              {/* Yüklenmiş Dekonlar */}
              <Card className="p-6 bg-slate-800/50 border border-slate-700/50">
                <h3 className="text-xl font-bold text-white mb-4">Dekont Geçmişi</h3>

                {receipts.length === 0 ? (
                  <div className="text-center py-8">
                    <CreditCard className="w-12 h-12 text-slate-600 mx-auto mb-3" />
                    <p className="text-slate-400">Henüz dekont yüklenmemiş</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {receipts.map((receipt) => (
                      <div
                        key={receipt.id}
                        className="p-4 bg-slate-900/50 rounded-lg border border-slate-700/30 hover:border-slate-600 transition-all"
                      >
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-2">
                              <p className="text-white font-semibold">{receipt.file_name}</p>
                              <span
                                className={`text-xs px-2 py-1 rounded font-semibold ${
                                  receipt.status === 'approved'
                                    ? 'bg-green-500/20 text-green-400'
                                    : receipt.status === 'rejected'
                                    ? 'bg-red-500/20 text-red-400'
                                    : 'bg-yellow-500/20 text-yellow-400'
                                }`}
                              >
                                {receipt.status === 'approved'
                                  ? '✓ Onaylandı'
                                  : receipt.status === 'rejected'
                                  ? '✗ Reddedildi'
                                  : '⏳ Onay Bekleniyor'}
                              </span>
                            </div>
                            <p className="text-slate-400 text-sm">
                              Yükleme: {new Date(receipt.uploaded_at).toLocaleDateString('tr-TR')}
                            </p>
                            {receipt.approved_at && (
                              <p className="text-slate-400 text-sm">
                                Onay: {new Date(receipt.approved_at).toLocaleDateString('tr-TR')}
                              </p>
                            )}
                            {receipt.approval_notes && (
                              <p className="text-slate-300 text-sm mt-2 bg-slate-800/50 p-2 rounded">
                                {receipt.approval_notes}
                              </p>
                            )}
                          </div>
                          <div className="text-right ml-4">
                            <p className="text-yellow-400 font-semibold text-lg">
                              {receipt.amount.toLocaleString('tr-TR')} ₺
                            </p>
                            {receipt.file_url && (
                              <Button
                                onClick={() => window.open(receipt.file_url, '_blank')}
                                size="sm"
                                variant="outline"
                                className="mt-2 text-xs border-slate-600 hover:bg-slate-700"
                              >
                                Dosyayı Aç
                              </Button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>
          )}

          {/* Settings Tab */}
          {activeTab === 'settings' && (
            <div className="space-y-6">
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
                      <p className="text-slate-400 text-sm">{user.phone}</p>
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
                </div>

                <div className="mt-6 pt-6 border-t border-slate-700/30">
                  <h4 className="text-white font-semibold mb-3">Tercihler</h4>
                  <div className="space-y-3 mb-4">
                    <label className="flex items-center gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={preferences.notifications}
                        onChange={(e) => setPreferences({...preferences, notifications: e.target.checked})}
                        className="w-4 h-4 accent-blue-500"
                      />
                      <span className="text-slate-300 text-sm">Bildirimleri Aç</span>
                    </label>
                    <label className="flex items-center gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={preferences.language === 'tr'}
                        onChange={(e) => setPreferences({...preferences, language: e.target.checked ? 'tr' : 'en'})}
                        className="w-4 h-4 accent-blue-500"
                      />
                      <span className="text-slate-300 text-sm">Türkçe Dilini Kullan</span>
                    </label>
                  </div>
                  <Button
                    onClick={handleSavePreferences}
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
                          <span className="font-semibold">⚠️ Dikkat:</span> Üyeliğinizi iptal ederseniz, aktif paketiniz sona erecektir.
                        </p>
                      </div>
                      <Button
                        onClick={handleCancelMembership}
                        disabled={loading}
                        className="w-full bg-red-600 hover:bg-red-700 text-white"
                      >
                        <LogOut className="w-4 h-4 mr-2" />
                        Üyeliğimi İptal Et
                      </Button>
                    </>
                  )}
                  <Button
                    onClick={handleLogout}
                    className="w-full bg-red-600 hover:bg-red-700 text-white"
                  >
                    <LogOut className="w-4 h-4 mr-2" />
                    Oturumu Kapat
                  </Button>
                </div>
              </Card>
            </div>
          )}

          {/* Website Tab */}
          {activeTab === 'website' && (
            <div className="space-y-6">
              <Card className="p-6 bg-slate-800/50 border border-slate-700/50">
                <h3 className="text-xl font-bold text-white mb-4">
                  <Globe className="w-5 h-5 inline mr-2" />
                  Rydex Ana Sayfası
                </h3>
                <p className="text-slate-400 text-sm mb-4">
                  Web sitemizi aşağıdan ziyaret edebilirsiniz. Yeni paketler ve özellikler hakkında bilgi alabilirsiniz.
                </p>
              </Card>

              <Card className="p-0 bg-slate-800/50 border border-slate-700/50 overflow-hidden">
                <iframe
                  src="/"
                  title="Rydex Ana Sayfası"
                  className="w-full h-[800px] border-0"
                  sandbox="allow-same-origin allow-scripts allow-popups allow-forms"
                />
              </Card>

              <div className="text-center py-4 text-slate-400 text-sm">
                <p>Ana sayfaya tam ekranla erişmek için:</p>
                <Button
                  onClick={() => window.open('/', '_blank')}
                  variant="outline"
                  className="mt-2 border-slate-600 text-blue-400 hover:bg-slate-700"
                >
                  <Globe className="w-4 h-4 mr-2" />
                  Yeni Sekmede Aç
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>

    </div>
  );
}
