import React, { useState, useEffect } from 'react';
import { Card } from '@/components/ui/card';
import { MapPin, Loader, Zap, TrendingUp, Filter } from 'lucide-react';

interface Scan {
  id: string;
  userId: string;
  userName?: string;
  title: string;
  location: {
    latitude: number;
    longitude: number;
    address?: string;
  };
  timestamp?: number;
  depth?: number;
  area?: number;
}

interface LocationCluster {
  latitude: number;
  longitude: number;
  count: number;
  scans: Scan[];
}

export default function LocationTracking() {
  const [scans, setScans] = useState<Scan[]>([]);
  const [loading, setLoading] = useState(true);
  const [clusters, setClusters] = useState<LocationCluster[]>([]);
  const [selectedCluster, setSelectedCluster] = useState<LocationCluster | null>(null);
  const [mapUrl, setMapUrl] = useState('');
  const [searchUser, setSearchUser] = useState('');
  const [dateRange, setDateRange] = useState<'all' | '7' | '30' | '90'>('all');
  const [filteredScans, setFilteredScans] = useState<Scan[]>([]);

  useEffect(() => {
    fetchScans();
  }, []);

  useEffect(() => {
    if (scans.length > 0) {
      applyFilters();
      generateMapUrl();
    }
  }, [scans, searchUser, dateRange]);

  useEffect(() => {
    if (filteredScans.length > 0) {
      generateClusters();
    }
  }, [filteredScans]);

  const fetchScans = async () => {
    try {
      setLoading(true);
      // localStorage'dan tarama verilerini al
      const scansData = localStorage.getItem('scans_data');
      const activitiesData = localStorage.getItem('admin_activity_logs');
      
      let allScans: Scan[] = [];

      // Tarama verilerini al
      if (scansData) {
        try {
          const parsed = JSON.parse(scansData);
          allScans = Array.isArray(parsed) ? parsed : [];
        } catch (e) {
          console.error('Tarama verileri parse hatası:', e);
        }
      }

      // Aktivite loglarından tarama verilerini çıkar
      if (activitiesData) {
        try {
          const activities = JSON.parse(activitiesData);
          const scanActivities = activities.filter((a: any) => a.activityType === 'scan');
          
          scanActivities.forEach((activity: any) => {
            if (activity.location) {
              allScans.push({
                id: activity.id,
                userId: activity.userId,
                userName: activity.userName,
                title: activity.description,
                location: activity.location,
                timestamp: activity.timestamp,
                depth: activity.details?.depth,
                area: activity.details?.area
              });
            }
          });
        } catch (e) {
          console.error('Aktivite logları parse hatası:', e);
        }
      }

      // Eğer veri yoksa mock veri göster
      if (allScans.length === 0) {
        allScans = [
          {
            id: 'scan_1',
            userId: 'user_1',
            userName: 'Ahmet Y.',
            title: 'Şehir merkezi taraması',
            location: { latitude: 41.0082, longitude: 28.9784, address: 'İstanbul' },
            timestamp: Date.now() - 86400000,
            depth: 5.2,
            area: 150
          },
          {
            id: 'scan_2',
            userId: 'user_2',
            userName: 'Fatih K.',
            title: 'Kırsal alan taraması',
            location: { latitude: 39.9334, longitude: 32.8597, address: 'Ankara' },
            timestamp: Date.now() - 172800000,
            depth: 3.8,
            area: 200
          },
          {
            id: 'scan_3',
            userId: 'user_1',
            userName: 'Ahmet Y.',
            title: 'Sahil kenarı taraması',
            location: { latitude: 37.2383, longitude: 27.2283, address: 'İzmir' },
            timestamp: Date.now() - 259200000,
            depth: 4.5,
            area: 180
          }
        ];
      }

      setScans(allScans);
    } catch (error) {
      console.error('Tarama yükleme hatası:', error);
      setScans([]);
    } finally {
      setLoading(false);
    }
  };

  const applyFilters = () => {
    let filtered = scans;

    // Tarih aralığı filtresi
    if (dateRange !== 'all') {
      const daysAgo = parseInt(dateRange);
      const cutoffTime = Date.now() - (daysAgo * 24 * 60 * 60 * 1000);
      filtered = filtered.filter(s => (s.timestamp || 0) >= cutoffTime);
    }

    // Kullanıcı arama filtresi
    if (searchUser) {
      filtered = filtered.filter(s =>
        (s.userName || s.userId).toLowerCase().includes(searchUser.toLowerCase())
      );
    }

    setFilteredScans(filtered);
  };

  const generateClusters = () => {
    const clusterMap = new Map<string, LocationCluster>();

    filteredScans.forEach(scan => {
      // Yakın konumları grupla (0.1 derece = ~11km)
      const key = `${Math.round(scan.location.latitude * 10) / 10},${Math.round(scan.location.longitude * 10) / 10}`;
      
      if (!clusterMap.has(key)) {
        clusterMap.set(key, {
          latitude: scan.location.latitude,
          longitude: scan.location.longitude,
          count: 0,
          scans: []
        });
      }

      const cluster = clusterMap.get(key)!;
      cluster.count += 1;
      cluster.scans.push(scan);
    });

    setClusters(Array.from(clusterMap.values()).sort((a, b) => b.count - a.count));
  };

  const generateMapUrl = () => {
    if (filteredScans.length === 0) return;

    const zoom = 6;
    const center = filteredScans[0];
    const url = `https://www.openstreetmap.org/?zoom=${zoom}&lat=${center.location.latitude}&lon=${center.location.longitude}&layers=M`;
    setMapUrl(url);
  };

  const getBoundingBox = (locs: Scan[]) => {
    if (locs.length === 0) return null;

    const lats = locs.map(l => l.location.latitude);
    const lons = locs.map(l => l.location.longitude);

    return {
      minLat: Math.min(...lats),
      maxLat: Math.max(...lats),
      minLon: Math.min(...lons),
      maxLon: Math.max(...lons)
    };
  };

  const getMostScannedArea = () => {
    if (clusters.length === 0) return null;
    return clusters[0];
  };

  const getTotalArea = () => {
    return filteredScans.reduce((sum, s) => sum + (s.area || 0), 0);
  };

  const getUniqueUsers = () => {
    return new Set(filteredScans.map(s => s.userId)).size;
  };

  const getAverageDepth = () => {
    if (filteredScans.length === 0) return 0;
    return filteredScans.reduce((sum, s) => sum + (s.depth || 0), 0) / filteredScans.length;
  };

  return (
    <div className="space-y-6">
      {/* Başlık */}
      <div>
        <h2 className="text-2xl font-bold text-white flex items-center gap-3 mb-2">
          <MapPin className="w-6 h-6 text-red-400" />
          Konum Takibi
        </h2>
        <p className="text-slate-400">
          Tarama yapılan bölgeleri harita üzerinde gerçek zamanlı izle
        </p>
      </div>

      {/* Filtreler */}
      <Card className="p-6 bg-slate-800/50 border border-slate-700/50">
        <div className="flex items-center gap-2 mb-4">
          <Filter className="w-5 h-5 text-blue-400" />
          <h3 className="text-lg font-bold text-white">Filtreler</h3>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Kullanıcı Arama */}
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-2">
              🔍 Kullanıcı Adı
            </label>
            <input
              type="text"
              value={searchUser}
              onChange={(e) => setSearchUser(e.target.value)}
              placeholder="Kullanıcı adı ile ara..."
              className="w-full px-4 py-2 bg-slate-900/50 border border-slate-700/50 rounded-lg text-white placeholder-slate-500 focus:border-blue-500 outline-none transition-colors"
            />
          </div>

          {/* Tarih Aralığı */}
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
      </Card>

      {/* İstatistikler */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        <Card className="p-4 bg-slate-800/50 border border-slate-700/50">
          <p className="text-xs text-slate-400 mb-2">📡 Toplam Tarama</p>
          <p className="text-2xl font-bold text-white">{filteredScans.length}</p>
        </Card>
        <Card className="p-4 bg-slate-800/50 border border-slate-700/50">
          <p className="text-xs text-slate-400 mb-2">📍 Konum Kümeleri</p>
          <p className="text-2xl font-bold text-blue-400">{clusters.length}</p>
        </Card>
        <Card className="p-4 bg-slate-800/50 border border-slate-700/50">
          <p className="text-xs text-slate-400 mb-2">👥 Kullanıcı Sayısı</p>
          <p className="text-2xl font-bold text-cyan-400">{getUniqueUsers()}</p>
        </Card>
        <Card className="p-4 bg-slate-800/50 border border-slate-700/50">
          <p className="text-xs text-slate-400 mb-2">📏 Toplam Alan</p>
          <p className="text-2xl font-bold text-yellow-400">{getTotalArea()} m²</p>
        </Card>
        <Card className="p-4 bg-slate-800/50 border border-slate-700/50">
          <p className="text-xs text-slate-400 mb-2">⬇️ Ort. Derinlik</p>
          <p className="text-2xl font-bold text-purple-400">{getAverageDepth().toFixed(1)}m</p>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Harita */}
        <div className="lg:col-span-2">
          <Card className="p-6 bg-slate-800/50 border border-slate-700/50 h-[500px] flex items-center justify-center relative overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-br from-slate-700/20 to-slate-900/50" />
            
            {loading ? (
              <Loader className="w-8 h-8 text-blue-400 animate-spin" />
            ) : filteredScans.length === 0 ? (
              <div className="text-center">
                <MapPin className="w-12 h-12 text-slate-600 mx-auto mb-3" />
                <p className="text-slate-400">Tarama verisi bulunamadı</p>
              </div>
            ) : (
              <div className="w-full h-full relative">
                {/* Basit bir grid harita */}
                <svg width="100%" height="100%" className="w-full h-full">
                  <defs>
                    <linearGradient id="mapGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="rgba(30, 41, 59, 0.3)" />
                      <stop offset="100%" stopColor="rgba(15, 23, 42, 0.3)" />
                    </linearGradient>
                  </defs>
                  
                  {/* Arka plan */}
                  <rect width="100%" height="100%" fill="url(#mapGradient)" />

                  {/* Tarama noktaları */}
                  {clusters.map((cluster, idx) => {
                    const bbox = getBoundingBox(filteredScans);
                    if (!bbox) return null;

                    const x = ((cluster.longitude - bbox.minLon) / (bbox.maxLon - bbox.minLon)) * 100;
                    const y = ((cluster.latitude - bbox.minLat) / (bbox.maxLat - bbox.minLat)) * 100;
                    const size = Math.min(Math.max(cluster.count * 2, 8), 40);

                    return (
                      <g key={idx}>
                        {/* Dış halka */}
                        <circle
                          cx={`${x}%`}
                          cy={`${y}%`}
                          r={size / 2 + 4}
                          fill="none"
                          stroke="rgba(59, 130, 246, 0.3)"
                          strokeWidth="1"
                          strokeDasharray="4"
                        />
                        {/* Ana daire */}
                        <circle
                          cx={`${x}%`}
                          cy={`${y}%`}
                          r={size / 2}
                          fill={`rgba(59, 130, 246, ${0.3 + (cluster.count / filteredScans.length) * 0.7})`}
                          stroke="rgb(59, 130, 246)"
                          strokeWidth="2"
                          className="cursor-pointer hover:opacity-75 transition-opacity"
                          onClick={() => setSelectedCluster(cluster)}
                        />
                        {/* Merkez nokta */}
                        <circle
                          cx={`${x}%`}
                          cy={`${y}%`}
                          r={size / 6}
                          fill="rgb(59, 130, 246)"
                        />
                        {/* Sayı */}
                        <text
                          x={`${x}%`}
                          y={`${y}%`}
                          textAnchor="middle"
                          dy="0.3em"
                          fontSize="12"
                          fontWeight="bold"
                          fill="white"
                          className="pointer-events-none"
                        >
                          {cluster.count}
                        </text>
                      </g>
                    );
                  })}
                </svg>

                {/* Haritalık açıklama */}
                <div className="absolute bottom-4 left-4 text-xs text-slate-400 bg-slate-900/80 p-2 rounded">
                  <p className="font-semibold">💡 Harita: Tarama yoğunluğu</p>
                  <p>Çemberler ne kadar büyükse çok tarama yapılmış</p>
                </div>
              </div>
            )}
          </Card>
        </div>

        {/* Küme Listesi */}
        <div>
          <Card className="p-6 bg-slate-800/50 border border-slate-700/50 h-[500px] overflow-y-auto">
            <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-yellow-400" />
              Konum Kümeleri ({clusters.length})
            </h3>

            <div className="space-y-3">
              {clusters.length === 0 ? (
                <p className="text-slate-400 text-sm">Küme bulunamadı</p>
              ) : (
                clusters.map((cluster, idx) => (
                  <button
                    key={idx}
                    onClick={() => setSelectedCluster(cluster)}
                    className={`w-full p-4 rounded-lg border transition-all text-left ${
                      selectedCluster === cluster
                        ? 'bg-blue-500/20 border-blue-500/50'
                        : 'bg-slate-900/50 border-slate-700/30 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <p className="font-semibold text-white">Konum {idx + 1}</p>
                      <span className="px-2 py-1 bg-blue-500/30 text-blue-300 text-xs rounded font-bold">
                        {cluster.count}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mb-1">
                      📍 {cluster.latitude.toFixed(4)}, {cluster.longitude.toFixed(4)}
                    </p>
                    {cluster.scans[0]?.location.address && (
                      <p className="text-xs text-slate-300 font-semibold">
                        {cluster.scans[0].location.address}
                      </p>
                    )}
                  </button>
                ))
              )}
            </div>
          </Card>
        </div>
      </div>

      {/* Seçili Küme Detayları */}
      {selectedCluster && (
        <Card className="p-6 bg-slate-800/50 border border-slate-700/50">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <MapPin className="w-5 h-5 text-red-400" />
              Küme Detayları
            </h3>
            <button
              onClick={() => setSelectedCluster(null)}
              className="text-slate-400 hover:text-white transition-colors"
            >
              ✕ Kapat
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
            <div>
              <p className="text-xs text-slate-400 mb-1">Enlem</p>
              <p className="text-lg font-semibold text-white">
                {selectedCluster.latitude.toFixed(6)}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400 mb-1">Boylam</p>
              <p className="text-lg font-semibold text-white">
                {selectedCluster.longitude.toFixed(6)}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400 mb-1">Tarama Sayısı</p>
              <p className="text-lg font-semibold text-blue-400">
                {selectedCluster.count}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400 mb-1">Ort. Derinlik</p>
              <p className="text-lg font-semibold text-purple-400">
                {selectedCluster.scans.length > 0
                  ? ((selectedCluster.scans.reduce((sum, s) => sum + (s.depth || 0), 0) / selectedCluster.scans.length).toFixed(1))
                  : '0'
                }m
              </p>
            </div>
          </div>

          {/* Taramalar Tablosu */}
          <div>
            <h4 className="text-white font-semibold mb-3 text-sm">Bu Kümede Yapılan Taramalar</h4>
            <div className="space-y-2 max-h-[300px] overflow-y-auto">
              {selectedCluster.scans.map((scan) => (
                <div key={scan.id} className="p-3 bg-slate-900/50 rounded-lg border border-slate-700/30 hover:border-slate-600 transition-colors">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <p className="text-white font-semibold text-sm">{scan.title}</p>
                      <p className="text-slate-400 text-xs">👤 {scan.userName || scan.userId}</p>
                      {scan.timestamp && (
                        <p className="text-slate-400 text-xs">
                          ⏰ {new Date(scan.timestamp).toLocaleString('tr-TR')}
                        </p>
                      )}
                    </div>
                    {scan.depth && (
                      <span className="text-xs bg-purple-500/20 text-purple-300 px-2 py-1 rounded">
                        {scan.depth}m
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
