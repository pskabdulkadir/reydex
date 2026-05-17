import { useState, useEffect } from 'react';
import { db } from '../lib/firebase';
import { collection, getDocs, updateDoc, doc, deleteDoc } from 'firebase/firestore';

interface User {
  id: string;
  email: string;
  name: string;
  createdAt: number;
  package?: {
    name: string;
    expiresAt: number;
    status: string;
  };
}

type TabType = 'dashboard' | 'pending' | 'members' | 'all' | 'users' | 'coupons' | 'audit-logs' | 'checkout' | 'receipts' | 'payments' | 'user-activities' | 'location-tracking' | 'user-statistics' | 'realtime-monitoring';

interface DashboardStats {
  totalUsers: number;
  activeSubscriptions: number;
  pendingApprovals: number;
  totalRevenue: number;
}

export default function AdminPanel() {
  const [selectedTab, setSelectedTab] = useState<TabType>('dashboard');
  const [pendingReceipts, setPendingReceipts] = useState<any[]>([]);
  const [approvingReceipt, setApprovingReceipt] = useState<string | null>(null);
  const [approvalNotes, setApprovalNotes] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(false);
  const [users, setUsers] = useState<User[]>([]);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [dashboardStats, setDashboardStats] = useState<DashboardStats>({
    totalUsers: 0,
    activeSubscriptions: 0,
    pendingApprovals: 0,
    totalRevenue: 0
  });

  useEffect(() => {
    loadDashboardStats();
    loadUsers();
  }, []);

  const loadDashboardStats = () => {
    try {
      const usersData = JSON.parse(localStorage.getItem('users') || '[]');
      const receipts = JSON.parse(localStorage.getItem('receipts') || '[]');
      
      const totalUsers = usersData.length;
      const activeSubscriptions = usersData.filter((u: any) => u.package?.status === 'active').length;
      const pendingApprovals = receipts.filter((r: any) => r.status === 'pending').length;
      const totalRevenue = receipts
        .filter((r: any) => r.status === 'approved')
        .reduce((sum: number, r: any) => sum + (r.amount || 0), 0);

      setDashboardStats({
        totalUsers,
        activeSubscriptions,
        pendingApprovals,
        totalRevenue
      });
    } catch (error) {
      console.error('Dashboard stats yükleme hatası:', error);
    }
  };

  const loadUsers = async () => {
    try {
      setIsLoading(true);
      const usersRef = collection(db, 'users');
      const querySnapshot = await getDocs(usersRef);
      const loadedUsers: User[] = [];
      
      querySnapshot.forEach((docSnapshot) => {
        loadedUsers.push({
          id: docSnapshot.id,
          ...docSnapshot.data()
        } as User);
      });
      
      setUsers(loadedUsers);
    } catch (error) {
      console.error('Kullanıcılar yükleme hatası:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleUpdateUser = async (user: User) => {
    try {
      const userRef = doc(db, 'users', user.id);
      await updateDoc(userRef, user);
      setEditingUser(null);
      await loadUsers();
    } catch (error) {
      console.error('Kullanıcı güncelleme hatası:', error);
    }
  };

  const handleDeleteUser = async (userId: string) => {
    try {
      await deleteDoc(doc(db, 'users', userId));
      await loadUsers();
    } catch (error) {
      console.error('Kullanıcı silme hatası:', error);
    }
  };

  const tabOptions: TabType[] = [
    'dashboard',
    'pending',
    'members',
    'users',
    'coupons',
    'audit-logs',
    'payments'
  ];

  return (
    <div className="p-8">
      <h1 className="text-3xl font-bold mb-6">Admin Paneli</h1>
      
      <div className="mb-6 flex gap-2 flex-wrap">
        {tabOptions.map(tab => (
          <button
            key={tab}
            onClick={() => setSelectedTab(tab)}
            className={`px-4 py-2 rounded transition-colors ${
              selectedTab === tab
                ? 'bg-blue-600 text-white'
                : 'bg-gray-200 text-gray-800 hover:bg-gray-300'
            }`}
          >
            {tab.charAt(0).toUpperCase() + tab.slice(1).replace(/-/g, ' ')}
          </button>
        ))}
      </div>

      {selectedTab === 'dashboard' && (
        <div className="grid grid-cols-4 gap-4">
          <div className="bg-white p-6 rounded-lg shadow hover:shadow-lg transition-shadow">
            <h3 className="text-gray-600 text-sm font-medium mb-2">Toplam Kullanıcı</h3>
            <p className="text-3xl font-bold text-gray-900">{dashboardStats.totalUsers}</p>
          </div>
          <div className="bg-white p-6 rounded-lg shadow hover:shadow-lg transition-shadow">
            <h3 className="text-gray-600 text-sm font-medium mb-2">Aktif Abonelikler</h3>
            <p className="text-3xl font-bold text-green-600">{dashboardStats.activeSubscriptions}</p>
          </div>
          <div className="bg-white p-6 rounded-lg shadow hover:shadow-lg transition-shadow">
            <h3 className="text-gray-600 text-sm font-medium mb-2">Onay Bekleyenler</h3>
            <p className="text-3xl font-bold text-yellow-600">{dashboardStats.pendingApprovals}</p>
          </div>
          <div className="bg-white p-6 rounded-lg shadow hover:shadow-lg transition-shadow">
            <h3 className="text-gray-600 text-sm font-medium mb-2">Toplam Gelir</h3>
            <p className="text-3xl font-bold text-blue-600">${dashboardStats.totalRevenue.toFixed(2)}</p>
          </div>
        </div>
      )}

      {selectedTab === 'users' && (
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-2xl font-bold mb-4">Kullanıcı Yönetimi</h2>
          {isLoading ? (
            <div className="flex justify-center items-center py-12">
              <p className="text-gray-500">Yükleniyor...</p>
            </div>
          ) : users.length === 0 ? (
            <div className="flex justify-center items-center py-12">
              <p className="text-gray-500">Kullanıcı bulunamadı</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b bg-gray-50">
                    <th className="text-left p-3 font-semibold text-gray-700">Email</th>
                    <th className="text-left p-3 font-semibold text-gray-700">Ad</th>
                    <th className="text-left p-3 font-semibold text-gray-700">Paket</th>
                    <th className="text-left p-3 font-semibold text-gray-700">İşlemler</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map(user => (
                    <tr key={user.id} className="border-b hover:bg-gray-50 transition-colors">
                      <td className="p-3 text-gray-800">{user.email}</td>
                      <td className="p-3 text-gray-800">{user.name}</td>
                      <td className="p-3 text-gray-600">{user.package?.name || 'Yok'}</td>
                      <td className="p-3 space-x-2">
                        <button
                          onClick={() => setEditingUser(user)}
                          className="bg-blue-500 hover:bg-blue-600 text-white px-3 py-1 rounded text-sm transition-colors"
                        >
                          Düzenle
                        </button>
                        <button
                          onClick={() => handleDeleteUser(user.id)}
                          className="bg-red-500 hover:bg-red-600 text-white px-3 py-1 rounded text-sm transition-colors"
                        >
                          Sil
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}