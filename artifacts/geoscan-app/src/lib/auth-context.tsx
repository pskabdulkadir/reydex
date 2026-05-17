import React, { createContext, useContext, useEffect, useState } from 'react';
import { UserProfile, LoginRequest, RegisterRequest, Subscription } from '@shared/api';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  User as FirebaseUser,
  updateProfile,
  sendPasswordResetEmail
} from 'firebase/auth';
import { doc, setDoc, getDoc, updateDoc, Timestamp } from 'firebase/firestore';
import { auth, db } from './firebase';
import { getUserSubscription, migrateUserDataToFirestore } from './firestore-user';

interface AuthContextType {
  user: UserProfile | null;
  activePackage: any | null;
  subscription: (Subscription & { daysRemaining: number }) | null;
  token: string | null;
  loading: boolean;
  error: string | null;

  // Auth methods
  login: (credentials: LoginRequest) => Promise<void>;
  register: (data: RegisterRequest) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;

  // Subscription methods
  checkSubscription: () => Promise<void>;
  isSubscriptionActive: () => boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [activePackage, setActivePackage] = useState<any>(null);
  const [subscription, setSubscription] = useState<(Subscription & { daysRemaining: number }) | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);



  // Session'ı aktif tutmak için interval ID'si
  const sessionRefreshIntervalRef = React.useRef<NodeJS.Timeout | null>(null);

  // Session refresh fonksiyonu - Token'ı sürekli refresh et
  const refreshSessionToken = React.useCallback(async () => {
    try {
      if (auth.currentUser) {
        // Firebase token'ı force refresh yap
        const newToken = await auth.currentUser.getIdToken(true);
        setToken(newToken);
        localStorage.setItem('auth_token', newToken);
        console.log('🔄 Session token yenilendi - oturum aktif kalıyor');
      }
    } catch (err) {
      console.warn('Token refresh hatası:', err);
    }
  }, []);

  // Token refresh interval'ı başlat ve durdur
  const startSessionRefresh = React.useCallback(() => {
    // Zaten varsa eski interval'ı iptal et
    if (sessionRefreshIntervalRef.current) {
      clearInterval(sessionRefreshIntervalRef.current);
    }

    // Token'ı her 10 dakikada bir refresh et (session alive tutmak için)
    sessionRefreshIntervalRef.current = setInterval(() => {
      refreshSessionToken();
    }, 10 * 60 * 1000); // 10 dakika

    console.log('✅ Session refresh başlatıldı (her 10 dakikada)');
  }, [refreshSessionToken]);

  const stopSessionRefresh = React.useCallback(() => {
    if (sessionRefreshIntervalRef.current) {
      clearInterval(sessionRefreshIntervalRef.current);
      sessionRefreshIntervalRef.current = null;
    }
  }, []);

  // Firebase Authentication State listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser: FirebaseUser | null) => {
      try {
        if (firebaseUser) {
          // Kullanıcı giriş yapmış
          const idToken = await firebaseUser.getIdToken();
          setToken(idToken);

          // Session refresh'i başlat
          startSessionRefresh();

          // Firestore'dan user profile'ı çek
          const userDocRef = doc(db, 'users', firebaseUser.uid);
          const userDocSnap = await getDoc(userDocRef);

          if (userDocSnap.exists()) {
            const userData = userDocSnap.data();
            const now = Date.now();

            // SÜRE KONTROLÜ: Paket süresi dolmuş mu?
            if (userData.package && userData.package.expiresAt > now) {
              setActivePackage(userData.package);
            } else if (userData.package) {
              // Süre dolmuşsa Firestore'da durumu pasife çek
              await updateDoc(userDocRef, {
                'package.status': 'expired'
              });
              setActivePackage(null);
            }

            const userProfile: UserProfile = {
              uid: firebaseUser.uid,
              email: firebaseUser.email || '',
              username: userData.username || firebaseUser.displayName || 'Kullanıcı',
              phone: userData.phone || '',
              createdAt: userData.createdAt || Date.now(),
              updatedAt: userData.updatedAt || Date.now(),
            };
            setUser(userProfile);
            localStorage.setItem('auth_token', idToken);
            localStorage.setItem('userId', firebaseUser.uid);
            localStorage.setItem('userName', userProfile.username);
            if (firebaseUser.email) {
              localStorage.setItem('userEmail', firebaseUser.email);
            }
          } else {
            // localStorage'dan migration kontrol et
            const savedUserProfile = localStorage.getItem('user_profile');
            if (savedUserProfile) {
              try {
                // localStorage'dan migration yap
                console.log('📦 localStorage\'dan Firestore\'a migration başlatılıyor...');
                await migrateUserDataToFirestore(firebaseUser.uid);

                const migratedData = JSON.parse(savedUserProfile);
                const userProfile: UserProfile = {
                  uid: firebaseUser.uid,
                  email: firebaseUser.email || migratedData.email || '',
                  username: firebaseUser.displayName || migratedData.username || 'Kullanıcı',
                  phone: migratedData.phone || '',
                  createdAt: migratedData.createdAt || Date.now(),
                  updatedAt: migratedData.updatedAt || Date.now(),
                };

                // Firestore'da profili oluştur
                await setDoc(doc(db, 'users', firebaseUser.uid), userProfile);
                setUser(userProfile);
                console.log('✅ Migration başarılı');
              } catch (migrationErr) {
                console.warn('⚠️ Migration sırasında hata:', migrationErr);
                // Migration başarısız olsa da kullanıcıya giriş yaptırmaya devam et
                const userProfile: UserProfile = {
                  uid: firebaseUser.uid,
                  email: firebaseUser.email || '',
                  username: firebaseUser.displayName || 'Kullanıcı',
                  phone: '',
                  createdAt: Date.now(),
                  updatedAt: Date.now(),
                };
                await setDoc(doc(db, 'users', firebaseUser.uid), userProfile);
                setUser(userProfile);
              }
            } else {
              // Yeni kullanıcı, profil oluştur
              const userProfile: UserProfile = {
                uid: firebaseUser.uid,
                email: firebaseUser.email || '',
                username: firebaseUser.displayName || 'Kullanıcı',
                phone: '',
                createdAt: Date.now(),
                updatedAt: Date.now(),
              };
              await setDoc(doc(db, 'users', firebaseUser.uid), userProfile);
              setUser(userProfile);
            }
          }
        } else {
          // Kullanıcı giriş yapmamış
          setToken(null);
          setUser(null);
          setActivePackage(null);
          setSubscription(null);
          localStorage.removeItem('auth_token');
          localStorage.removeItem('userId');
          localStorage.removeItem('userName');
          localStorage.removeItem('userEmail');

          // Session refresh'i durdur
          stopSessionRefresh();
        }
      } catch (err) {
        console.error('Auth state change error:', err);
        setError(err instanceof Error ? err.message : 'Yetkilendirme hatası');
      } finally {
        setLoading(false);
      }
    });

    return () => {
      unsubscribe();
      // Cleanup: interval'ı durdur
      stopSessionRefresh();
    };
  }, [startSessionRefresh, stopSessionRefresh]);

  // Subscription kontrol'ü devre dışı - oturum sonlandırılmayacak
  // useEffect(() => {
  //   if (token && user) {
  //     checkSubscriptionValidity();
  //     const interval = setInterval(checkSubscriptionValidity, 30 * 1000); // 30 saniye
  //     return () => clearInterval(interval);
  //   }
  // }, [token, user]);

  const login = async (credentials: LoginRequest) => {
    setLoading(true);
    setError(null);

    try {
      // Firebase Authentication ile giriş yap
      const userCredential = await signInWithEmailAndPassword(
        auth,
        credentials.email,
        credentials.password
      );

      const firebaseUser = userCredential.user;
      const idToken = await firebaseUser.getIdToken();

      // Firestore'dan kullanıcı profilini çek
      const userDocRef = doc(db, 'users', firebaseUser.uid);
      const userDocSnap = await getDoc(userDocRef);

      if (userDocSnap.exists()) {
        const userData = userDocSnap.data();
        const now = Date.now();

        // SÜRE KONTROLÜ: Paket süresi dolmuş mu?
        if (userData.package && userData.package.expiresAt > now) {
          setActivePackage(userData.package);
        } else if (userData.package) {
          // Süre dolmuşsa Firestore'da durumu pasife çek
          await updateDoc(userDocRef, {
            'package.status': 'expired'
          });
          setActivePackage(null);
        }

        const userProfile: UserProfile = {
          uid: firebaseUser.uid,
          email: firebaseUser.email || '',
          username: userData.username || firebaseUser.displayName || 'Kullanıcı',
          phone: userData.phone || '',
          createdAt: userData.createdAt || Date.now(),
          updatedAt: userData.updatedAt || Date.now(),
        };
        setUser(userProfile);
        setToken(idToken);
        localStorage.setItem('auth_token', idToken);
        localStorage.setItem('userId', firebaseUser.uid);
        localStorage.setItem('userName', userProfile.username);
        if (firebaseUser.email) {
          localStorage.setItem('userEmail', firebaseUser.email);
        }

        // Session refresh'i başlat
        startSessionRefresh();
      }

      // Subscription'ı kontrol etme - session devam ediyor
    } catch (err) {
      let message = 'Giriş hatası';
      if (err instanceof Error) {
        if (err.message.includes('user-not-found')) {
          message = 'Kullanıcı bulunamadı';
        } else if (err.message.includes('wrong-password')) {
          message = 'Yanlış şifre';
        } else if (err.message.includes('too-many-requests')) {
          message = 'Çok fazla başarısız deneme. Lütfen daha sonra tekrar deneyin.';
        } else {
          message = err.message;
        }
      }
      setError(message);
      throw new Error(message);
    } finally {
      setLoading(false);
    }
  };

  const register = async (data: RegisterRequest) => {
    setLoading(true);
    setError(null);

    try {
      // Firebase Authentication'da yeni kullanıcı oluştur
      const userCredential = await createUserWithEmailAndPassword(
        auth,
        data.email,
        data.password
      );

      const firebaseUser = userCredential.user;

      // Display name'i güncelle
      if (data.username) {
        await updateProfile(firebaseUser, {
          displayName: data.username,
        });
      }

      // Firestore'da kullanıcı profilini oluştur
      const userProfile: UserProfile = {
        uid: firebaseUser.uid,
        email: data.email,
        username: data.username || 'Kullanıcı',
        phone: data.phone || '',
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };

      await setDoc(doc(db, 'users', firebaseUser.uid), userProfile);

      // Token'ı al
      const idToken = await firebaseUser.getIdToken();

      setToken(idToken);
      setUser(userProfile);
      localStorage.setItem('auth_token', idToken);
      localStorage.setItem('userId', firebaseUser.uid);
      localStorage.setItem('userName', userProfile.username);
      localStorage.setItem('userEmail', data.email);

      // Session refresh'i başlat
      startSessionRefresh();
    } catch (err) {
      let message = 'Kayıt hatası';

      if (err instanceof Error) {
        if (err.message.includes('email-already-in-use')) {
          message = 'Bu e-posta zaten kullanılıyor';
        } else if (err.message.includes('weak-password')) {
          message = 'Şifre en az 6 karakter olmalıdır';
        } else if (err.message.includes('invalid-email')) {
          message = 'Geçersiz e-posta adresi';
        } else if (err.message === 'Failed to fetch') {
          message = 'Bağlantı hatası. İnternet bağlantınızı kontrol edin ve tekrar deneyin.';
        } else {
          message = err.message;
        }
      }

      setError(message);
      throw new Error(message);
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    try {
      await signOut(auth);
      setToken(null);
      setUser(null);
      setActivePackage(null);
      setSubscription(null);
      localStorage.removeItem('auth_token');
      localStorage.removeItem('userId');
      localStorage.removeItem('userName');
      localStorage.removeItem('userEmail');

      // Session refresh'i durdur
      stopSessionRefresh();

      console.log('✅ Oturum kapatıldı');
    } catch (err) {
      console.error('Logout error:', err);
    }
  };

  const refreshProfile = async () => {
    if (auth.currentUser) {
      try {
        const userDocRef = doc(db, 'users', auth.currentUser.uid);
        const userDocSnap = await getDoc(userDocRef);

        if (userDocSnap.exists()) {
          const userData = userDocSnap.data();
          const userProfile: UserProfile = {
            uid: auth.currentUser.uid,
            email: auth.currentUser.email || '',
            username: userData.username || auth.currentUser.displayName || 'Kullanıcı',
            phone: userData.phone || '',
            createdAt: userData.createdAt || new Date().toISOString(),
            updatedAt: userData.updatedAt || new Date().toISOString(),
          };
          setUser(userProfile);
        }
      } catch (err) {
        console.error('Refresh profile error:', err);
      }
    }
  };

  const checkSubscriptionValidity = async () => {
    // NOT: Subscription süresi dolmuş olsa bile logout yapmıyoruz
    // Oturum devam ediyor, sadece subscription durumu gösterilir
    try {
      if (!auth.currentUser) return;

      // Firestore'dan subscription kontrol et (sadece bilgi için)
      try {
        const sub = await getUserSubscription(auth.currentUser.uid);
        if (sub) {
          setSubscription(sub);
          // Logout yapmıyoruz - session devam ediyor
          return;
        }
      } catch (firestoreErr) {
        console.warn('⚠ Firestore subscription kontrol hatası:', firestoreErr);
      }

      // localStorage'dan kontrol et
      const savedSubscription = localStorage.getItem('subscription');
      if (savedSubscription) {
        try {
          const sub = JSON.parse(savedSubscription);
          const daysRemaining = Math.max(0, Math.floor((sub.endDate - now) / (1000 * 60 * 60 * 24)));

          // Subscription bilgisini güncelle (ama logout yapma)
          setSubscription({
            ...sub,
            daysRemaining,
            status: daysRemaining > 0 ? 'active' : 'expired'
          });
          return;
        } catch (e) {
          console.warn('⚠ localStorage subscription parse hatası:', e);
        }
      }
    } catch (err) {
      console.error('Subscription check error:', err);
    }
  };

  const checkSubscription = checkSubscriptionValidity;

  const isSubscriptionActive = (): boolean => {
    if (!subscription) return false;
    return subscription.status === 'active' && subscription.daysRemaining > 0;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        activePackage,
        subscription,
        token,
        loading,
        error,
        login,
        register,
        logout,
        refreshProfile,
        checkSubscription,
        isSubscriptionActive,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}
