import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ArrowLeft, MapPin, Zap, Layers, TrendingUp, AlertTriangle, Gem, Loader2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface Treasure {
  id: string;
  name: string;
  icon: string;
  probability: number;
  depth: string;
  size: string;
  confidence: number;
  description: string;
}

export default function TreasureDetectionDetail() {
  const navigate = useNavigate();
  const [selectedTreasure, setSelectedTreasure] = useState<string | null>(null);
  const [treasures, setTreasures] = useState<Treasure[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasData, setHasData] = useState(false);

  useEffect(() => {
    const fetchTreasureData = async () => {
      try {
        // API'den tarama verilerini çek
        const scanId = new URLSearchParams(window.location.search).get('scanId');
        if (!scanId) {
          setLoading(false);
          setHasData(false);
          return;
        }

        const response = await fetch(`/api/scan/${scanId}`);
        if (!response.ok) {
          setLoading(false);
          setHasData(false);
          return;
        }

        const data = await response.json();

        // Eğer tarama verisi ve hazine tespiti varsa kullan
        if (data.features?.artifactDetection?.artifacts && data.features.artifactDetection.artifacts.length > 0) {
          // API verilerinden hazine kartları oluştur
          const apiTreasures: Treasure[] = data.features.artifactDetection.artifacts.map((artifact: any) => ({
            id: artifact.type?.toLowerCase() || 'unknown',
            name: artifact.name || artifact.type || 'Bilinmeyen',
            icon: getIconForTreasure(artifact.type),
            probability: Math.round(artifact.confidence * 100) || 0,
            depth: `${artifact.location?.z?.toFixed(1) || '0'}-${(artifact.location?.z + 0.6).toFixed(1)}m`,
            size: 'Bilinmiyor',
            confidence: Math.round(artifact.confidence * 100) || 0,
            description: `${artifact.type || 'Artefakt'} tespit edildi`,
          }));

          if (apiTreasures.length > 0) {
            setTreasures(apiTreasures);
            setHasData(true);
          } else {
            setHasData(false);
          }
        } else {
          setHasData(false);
        }
      } catch (error) {
        console.error('Tarama verisi yükleme hatası:', error);
        setHasData(false);
      } finally {
        setLoading(false);
      }
    };

    fetchTreasureData();
  }, []);

  const getIconForTreasure = (type: string): string => {
    const typeStr = (type || '').toLowerCase();
    if (typeStr.includes('altın') || typeStr.includes('gold')) return '🏆';
    if (typeStr.includes('gümüş') || typeStr.includes('silver')) return '⚪';
    if (typeStr.includes('bakır') || typeStr.includes('copper')) return '🪙';
    if (typeStr.includes('bronz') || typeStr.includes('bronze')) return '🗿';
    return '💎';
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-yellow-50 to-amber-100">
      {/* Header */}
      <header className="border-b border-gray-300 p-4 bg-white shadow-sm sticky top-0 z-30">
        <div className="max-w-6xl mx-auto flex items-center gap-4">
          <Button variant="outline" size="icon" onClick={() => navigate('/dashboard')}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Hazine Tespiti</h1>
            <p className="text-sm text-gray-600">Kaynak sınıflandırması ve derinlik tahmini</p>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto p-4 space-y-6 py-8">
        {/* Yükleniyor durumu */}
        {loading && (
          <Card className="p-12 text-center">
            <Loader2 className="w-8 h-8 animate-spin mx-auto mb-4 text-yellow-600" />
            <p className="text-gray-600">Tarama verileri yükleniyor...</p>
          </Card>
        )}

        {/* Veri yok durumu */}
        {!loading && !hasData && (
          <Card className="p-12 text-center bg-yellow-50 border-2 border-dashed border-yellow-300">
            <Gem className="w-12 h-12 mx-auto mb-4 text-yellow-600 opacity-50" />
            <h3 className="text-xl font-bold text-gray-900 mb-2">Veri Bulunamadı</h3>
            <p className="text-gray-600 mb-6">Henüz tarama yapılmadı veya tarama verileri bulunamadı.</p>
            <Button onClick={() => navigate('/dashboard')} className="bg-yellow-600 hover:bg-yellow-700">
              Ana Sayfaya Dön
            </Button>
          </Card>
        )}

        {/* Ana Kart */}
        {!loading && hasData && (
          <Card className="overflow-hidden shadow-xl border-0">
            <div className="bg-gradient-to-r from-yellow-600 to-amber-600 p-8 text-white">
              <div className="flex items-center gap-3 mb-4">
                <Gem className="w-8 h-8" />
                <h2 className="text-2xl font-bold">Hazine Türü Sınıflandırması</h2>
              </div>
              <p className="text-yellow-100">Tespit edilen kaynakların türü ve özellikleri</p>
            </div>
            <div className="p-6 bg-white space-y-6">
              {/* Hazine Kartları */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {treasures.map((treasure) => (
                  <button
                    key={treasure.id}
                    onClick={() => setSelectedTreasure(selectedTreasure === treasure.id ? null : treasure.id)}
                    className={`p-4 rounded-lg border-2 transition-all text-left ${
                      selectedTreasure === treasure.id
                        ? 'border-yellow-600 bg-yellow-50'
                        : 'border-gray-300 hover:border-yellow-400'
                    }`}
                  >
                    <div className="flex justify-between items-start mb-3">
                      <div>
                        <span className="text-3xl mr-2">{treasure.icon}</span>
                        <h4 className="font-bold text-gray-900 inline text-lg">{treasure.name}</h4>
                      </div>
                      <div className="text-right">
                        <p className="text-2xl font-bold text-yellow-600">{treasure.probability}%</p>
                        <p className="text-xs text-gray-600">İhtimal</p>
                      </div>
                    </div>
                    <p className="text-sm text-gray-600 mb-3">{treasure.description}</p>

                    {selectedTreasure === treasure.id && (
                      <div className="mt-4 pt-4 border-t border-gray-300 space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-gray-600">Derinlik:</span>
                          <span className="font-semibold text-gray-900">{treasure.depth}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">Boyut:</span>
                          <span className="font-semibold text-gray-900">{treasure.size}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">Kesinlik:</span>
                          <span className="font-semibold text-gray-900">{treasure.confidence}%</span>
                        </div>
                      </div>
                    )}
                  </button>
                ))}
              </div>
            </div>
          </Card>
        )}

        {/* En Olası Hazine */}
        {!loading && hasData && treasures.length > 0 && (
          <Card className="p-6 shadow-lg border-0 bg-gradient-to-r from-yellow-50 to-amber-50">
            <h3 className="text-xl font-bold text-gray-900 mb-4 flex items-center gap-2">
              <TrendingUp className="w-6 h-6 text-yellow-600" />
              En Yüksek Olasılıklı Hazine
            </h3>
            <div className="bg-white p-6 rounded-lg border-2 border-yellow-300">
              {treasures.length > 0 && (() => {
                const topTreasure = treasures.reduce((prev, current) =>
                  current.probability > prev.probability ? current : prev
                );
                return (
                  <div>
                    <div className="flex items-start justify-between mb-4">
                      <div>
                        <p className="text-4xl mb-2">{topTreasure.icon}</p>
                        <h4 className="text-2xl font-bold text-gray-900">{topTreasure.name}</h4>
                        <p className="text-gray-600 mt-1">{topTreasure.description}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-4xl font-bold text-yellow-600">{topTreasure.probability}%</p>
                        <p className="text-sm text-gray-600">Olasılık Skoru</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-4 mt-6">
                      <div className="bg-yellow-50 p-3 rounded text-center">
                        <p className="text-sm text-gray-600 mb-1">Derinlik</p>
                        <p className="font-bold text-gray-900">{topTreasure.depth}</p>
                      </div>
                      <div className="bg-amber-50 p-3 rounded text-center">
                        <p className="text-sm text-gray-600 mb-1">Boyut</p>
                        <p className="font-bold text-gray-900">{topTreasure.size}</p>
                      </div>
                      <div className="bg-orange-50 p-3 rounded text-center">
                        <p className="text-sm text-gray-600 mb-1">Kesinlik</p>
                        <p className="font-bold text-gray-900">%{topTreasure.confidence}</p>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>
          </Card>
        )}

        {/* Uyarılar */}
        <Card className="p-6 shadow-lg border-0 bg-orange-50 border-l-4 border-orange-600">
          <h3 className="text-xl font-bold text-gray-900 mb-4 flex items-center gap-2">
            <AlertTriangle className="w-6 h-6 text-orange-600" />
            Önemli Uyarılar
          </h3>
          <ul className="space-y-3 text-sm text-gray-700">
            <li className="flex gap-3">
              <span className="text-orange-600 font-bold">⚠️</span>
              <span>Kazı yapılmadan önce yerel kaymakamlık ve belediyeden izin alınması yasal zorunluluktur.</span>
            </li>
            <li className="flex gap-3">
              <span className="text-orange-600 font-bold">⚠️</span>
              <span>Tarihî ve kültürel eserlerin çıkarılması yasak olup ağır cezai müeyyideler içerir.</span>
            </li>
            <li className="flex gap-3">
              <span className="text-orange-600 font-bold">⚠️</span>
              <span>Yer altı elektrik ve su hatlarını kontrol ettiren kamulaştırma işlemini başlatınız.</span>
            </li>
          </ul>
        </Card>

        {/* Butonlar */}
        <div className="flex gap-4">
          <Button
            onClick={() => navigate('/dashboard')}
            className="flex-1 bg-yellow-600 hover:bg-yellow-700 text-white text-lg h-12"
          >
            Ana Sayfaya Dön
          </Button>
          <Button
            variant="outline"
            className="flex-1 h-12 text-lg"
          >
            Kazı Planı Oluştur
          </Button>
        </div>
      </main>
    </div>
  );
}
