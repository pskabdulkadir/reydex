import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from './auth-context';

interface ProtectedRouteProps {
  children: React.ReactNode;
}

/**
 * ProtectedRoute: Tüm dashboard ve imaging sayfalarını koruyan bileşen
 */
export function ProtectedRoute({ children }: ProtectedRouteProps) {
  const { user, loading } = useAuth();

  // Yükleniyor
  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600" />
          <p className="mt-4 text-slate-600">Doğrulama işlemi yapılıyor...</p>
        </div>
      </div>
    );
  }

  // Kullanıcı giriş yapmamış
  if (!user) {
    return <Navigate to="/admin-login" replace />;
  }

  // Tüm kontroller geçti
  return <>{children}</>;
}

export default ProtectedRoute;
