import React, { useState, useEffect } from 'react';
import { Card } from '@/components/ui/card';
import { BarChart3, TrendingUp, Users, DollarSign, Zap, Calendar, Loader } from 'lucide-react';

interface UserStats {
  userId: string;
  userName: string;
  email: string;
  scanCount: number;
  totalScanTime: number;
  subscriptionStatus: 'active' | 'inactive' | 'pending';
  subscriptionPlan: string;
  totalSpent: number;
  lastActivity: number;
  joinDate: number;
  areasExplored: number;
}

interface ReportData {
  totalUsers: number;
  activeUsers: number;
  totalScans: number;
  totalRevenue: number;
  averageScanTime: number;
  conversionRate: number;
  monthlyData: Array<{
    month: string;
    scans: number;
    revenue: number;
    newUsers: number;
  }>;
}

export default function UserStatistics() {
  const [userStats, setUserStats] = useState<UserStats[]>([]);
  const [reportData, setReportData] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [sortBy, setSortBy] = useState<'scans' | 'revenue' | 'lastActivity'>('scans');
  const [filterStatus, setFilterStatus] = useState<'all' | 'active' | 'inactive'>('all');

  useEffect(() => {
    fetchStatistics();
  }, []);

  const fetchStatistics = async () => {
    try {
      setLoading(true);
      
      // localStorage'dan verileri al (mock)
      const mockUsers: UserStats[] = [
        {
          userId: 'user_1',
          userName: 'Ahmet Yılmaz',
          email: 'ahmet@example.com',
          scanCount: 45,
          totalScanTime: 12600000,
          subscriptionStatus: 'active',
          subscriptionPlan: 'premium',
          totalSpent: 499,
          lastActivity: Date.now() - 3600000,
          joinDate: Date.now() - 2592000000,
          areasExplored: 12
        },
        {
          userId: 'user_2',
          userName: 'Fatma Demir',
          email: 'fatma@example.com',
          scanCount: 28,
          totalScanTime: 8400000,
          subscriptionStatus: 'active',
          subscriptionPlan: 'standard',
          totalSpent: 299,
          lastActivity: Date.now() - 7200000,
          joinDate: Date.now() - 5184000000,
          areasExplored: 8
        },
        {
          userId: 'user_3',
          userName: 'Mehmet Şahin',
          email: 'mehmet@example.com',
          scanCount: 15,
          totalScanTime: 4500000,
          subscriptionStatus: 'inactive',
          subscriptionPlan: 'free',
          totalSpent: 0,
          lastActivity: Date.now() - 604800000,
          joinDate: Date.now() - 7776000000,
          areasExplored: 3
        }
      ];

      setUserStats(mockUsers);

      // Rapor verilerini hesapla
      const totalScans = mockUsers.reduce((sum, u) => sum + u.scanCount, 0);
      const totalRevenue = mockUsers.reduce((sum, u) => sum + u.totalSpent, 0);
      const activeUsersCount = mockUsers.filter(u => u.subscriptionStatus === 'active').length;

      setReportData({
        totalUsers: mockUsers.length,
        activeUsers: activeUsersCount,
        totalScans,
        totalRevenue,
        averageScanTime: mockUsers.length > 0
          ? mockUsers.reduce((sum, u) => sum + u.totalScanTime, 0) / mockUsers.length / 60000
          : 0,
        conversionRate: (activeUsersCount / mockUsers.length) * 100,
        monthlyData: [
          { month: 'Ocak', scans: 120, revenue: 1200, newUsers: 5 },
          { month: 'Şubat', scans: 135, revenue: 1350, newUsers: 7 },
          { month: 'Mart', scans: 145, revenue: 1450, newUsers: 8 },
          { month: 'Nisan', scans: 160, revenue: 1600, newUsers: 9 },
          { month: 'Mayıs', scans: 155, revenue: 1550, newUsers: 6 },
          { month: 'Haziran', scans: 170, revenue: 1700, newUsers: 10 }
        ]
      });
    } catch (error) {
      console.error('İstatistik yükleme hatası:', error);
    } finally {
      setLoading(false);
    }
  };

  const getSortedUsers = () => {
    let filtered = userStats;

    // Durum filtresi
    if (filterStatus !== 'all') {
      filtered = filtered.filter(u => u.subscriptionStatus === filterStatus);
    }

    // Sıralama
    return filtered.sort((a, b) => {
      switch (sortBy) {
        case 'scans':
          return b.scanCount - a.scanCount;
        case 'revenue':
          return b.totalSpent - a.totalSpent;
        case 'lastActivity':
          return b.lastActivity - a.lastActivity;
        default:
          return 0;
      }
    });
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active':
        return 'text-green-400 bg-green-500/20';
      case 'inactive':
        return 'text-red-400 bg-red-500/20';
      case 'pending':
        return 'text-yellow-400 bg-yellow-500/20';
      default:
        return 'text-slate-400 bg-slate-500/20';
    }
  };

  const getStatusLabel = (status: string) => {
    const labels: Record<string, string> = {
      active: 'Aktif',
      inactive: 'Pasif',
      pending: 'Bekleme'
    };
    return labels[status] || status;
  };

  if (loading || !reportData) {
    return (
      <Card className="p-12 bg-slate-800/50 border border-slate-700/50 flex items-center justify-center">
        <Loader className="w-8 h-8 text-blue-400 animate-spin" />
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Başlık */}
      <div>
        <h2 className="text-2xl font-bold text-white flex items-center gap-3 mb-2">
          <BarChart3 className="w-6 h-6 text-yellow-400" />
          Kullanıcı İstatistikleri
        </h2>
        <p className="text-slate-400">
          Detaylı raporlar ve analitiğiniz
        </p>
      </div>

      {/* Ana İstatistikler */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-6 bg-gradient-to-br from-blue-600/20 to-blue-600/5 border border-blue-500/30">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-slate-400 text-sm mb-1">Toplam Kullanıcı</p>
              <p className="text-3xl font-bold text-white">{reportData.totalUsers}</p>
            </div>
            <Users className="w-12 h-12 text-blue-400 opacity-50" />
          </div>
          <p className="text-xs text-slate-400 mt-2">
            {reportData.activeUsers} aktif
          </p>
        </Card>

        <Card className="p-6 bg-gradient-to-br from-green-600/20 to-green-600/5 border border-green-500/30">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-slate-400 text-sm mb-1">Toplam Tarama</p>
              <p className="text-3xl font-bold text-white">{reportData.totalScans}</p>
            </div>
            <Zap className="w-12 h-12 text-green-400 opacity-50" />
          </div>
          <p className="text-xs text-slate-400 mt-2">
            {(reportData.totalScans / reportData.totalUsers).toFixed(1)}/kullanıcı ort.
          </p>
        </Card>

        <Card className="p-6 bg-gradient-to-br from-yellow-600/20 to-yellow-600/5 border border-yellow-500/30">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-slate-400 text-sm mb-1">Toplam Gelir</p>
              <p className="text-3xl font-bold text-white">{reportData.totalRevenue.toLocaleString('tr-TR')} ₺</p>
            </div>
            <DollarSign className="w-12 h-12 text-yellow-400 opacity-50" />
          </div>
          <p className="text-xs text-slate-400 mt-2">
            {(reportData.totalRevenue / reportData.totalUsers).toFixed(0)} ₺/kullanıcı ort.
          </p>
        </Card>

        <Card className="p-6 bg-gradient-to-br from-purple-600/20 to-purple-600/5 border border-purple-500/30">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-slate-400 text-sm mb-1">Dönüşüm Oranı</p>
              <p className="text-3xl font-bold text-white">{reportData.conversionRate.toFixed(1)}%</p>
            </div>
            <TrendingUp className="w-12 h-12 text-purple-400 opacity-50" />
          </div>
          <p className="text-xs text-slate-400 mt-2">
            {reportData.activeUsers} / {reportData.totalUsers} üye
          </p>
        </Card>
      </div>

      {/* Aylık Trend */}
      <Card className="p-6 bg-slate-800/50 border border-slate-700/50">
        <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
          <Calendar className="w-5 h-5 text-blue-400" />
          Aylık Trend (Son 6 Ay)
        </h3>

        <div className="grid grid-cols-6 gap-2 mb-4">
          {reportData.monthlyData.map((data, idx) => (
            <div key={idx} className="text-center">
              <p className="text-xs text-slate-400 mb-2">{data.month}</p>
              <div className="space-y-2">
                <div className="flex items-end justify-center h-24">
                  <div className="w-8 bg-gradient-to-t from-blue-500 to-blue-400 rounded-t"
                    style={{ height: `${(data.scans / 170) * 100}%` }}
                  />
                </div>
                <p className="text-xs text-slate-300 font-semibold">{data.scans}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-3 gap-4 border-t border-slate-700/50 pt-4">
          {[
            { label: 'Taramalar', key: 'scans' },
            { label: 'Gelir (₺)', key: 'revenue' },
            { label: 'Yeni Üyeler', key: 'newUsers' }
          ].map((metric) => (
            <div key={metric.key}>
              <p className="text-xs text-slate-400 mb-2">{metric.label}</p>
              <p className="text-lg font-bold text-white">
                {reportData.monthlyData.reduce((sum, d) => sum + (Number(d[metric.key as keyof typeof d]) || 0), 0)}
              </p>
            </div>
          ))}
        </div>
      </Card>

      {/* Kullanıcı Tablosu */}
      <Card className="p-6 bg-slate-800/50 border border-slate-700/50">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-white">Kullanıcı Detayları</h3>
        </div>

        {/* Filtreler ve Sıralama */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-2">Durum</label>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value as any)}
              className="w-full px-4 py-2 bg-slate-900/50 border border-slate-700/50 rounded-lg text-white text-sm focus:border-blue-500 outline-none"
            >
              <option value="all">Tümü</option>
              <option value="active">Aktif</option>
              <option value="inactive">Pasif</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-2">Sırala</label>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="w-full px-4 py-2 bg-slate-900/50 border border-slate-700/50 rounded-lg text-white text-sm focus:border-blue-500 outline-none"
            >
              <option value="scans">Tarama (Azalan)</option>
              <option value="revenue">Gelir (Azalan)</option>
              <option value="lastActivity">Son Aktivite (Yeni)</option>
            </select>
          </div>
        </div>

        {/* Tablo */}
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-700/50">
                <th className="text-left py-3 px-4 text-slate-400 font-semibold">Kullanıcı</th>
                <th className="text-left py-3 px-4 text-slate-400 font-semibold">Taramalar</th>
                <th className="text-left py-3 px-4 text-slate-400 font-semibold">Harcama</th>
                <th className="text-left py-3 px-4 text-slate-400 font-semibold">Plan</th>
                <th className="text-left py-3 px-4 text-slate-400 font-semibold">Durum</th>
                <th className="text-left py-3 px-4 text-slate-400 font-semibold">Son Aktivite</th>
              </tr>
            </thead>
            <tbody>
              {getSortedUsers().map((user) => (
                <tr key={user.userId} className="border-b border-slate-700/30 hover:bg-slate-700/30 transition-colors">
                  <td className="py-3 px-4">
                    <div>
                      <p className="text-white font-semibold">{user.userName}</p>
                      <p className="text-xs text-slate-400">{user.email}</p>
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <span className="text-blue-400 font-semibold">{user.scanCount}</span>
                  </td>
                  <td className="py-3 px-4">
                    <span className="text-yellow-400 font-semibold">{user.totalSpent} ₺</span>
                  </td>
                  <td className="py-3 px-4">
                    <span className="text-slate-300 capitalize">{user.subscriptionPlan}</span>
                  </td>
                  <td className="py-3 px-4">
                    <span className={`px-3 py-1 rounded-full text-xs font-semibold ${getStatusColor(user.subscriptionStatus)}`}>
                      {getStatusLabel(user.subscriptionStatus)}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <span className="text-slate-400 text-xs">
                      {new Date(user.lastActivity).toLocaleString('tr-TR')}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
