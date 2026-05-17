import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ArrowLeft, Box, RotateCw, Layers, Maximize2, AlertTriangle, Loader2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export default function Viewer3DDetail() {
  const navigate = useNavigate();
  const [rotationX, setRotationX] = useState(15);
  const [rotationY, setRotationY] = useState(25);
  const [zoom, setZoom] = useState(100);
  const [selectedLayer, setSelectedLayer] = useState<string>('all');
  const [loading, setLoading] = useState(true);
  const [hasData, setHasData] = useState(false);

  useEffect(() => {
    const fetchScanData = async () => {
      try {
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
        if (data && data.id) {
          setHasData(true);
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

    fetchScanData();
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 to-amber-100">
      {/* Header */}
      <header className="border-b border-gray-300 p-4 bg-white shadow-sm sticky top-0 z-30">
        <div className="max-w-6xl mx-auto flex items-center gap-4">
          <Button variant="outline" size="icon" onClick={() => navigate('/dashboard')}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">3D Görüntüleme</h1>
            <p className="text-sm text-gray-600">3D model oluşturma ve katman analizi</p>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto p-4 space-y-6 py-8">
        {/* Yükleniyor durumu */}
        {loading && (
          <Card className="p-12 text-center">
            <Loader2 className="w-8 h-8 animate-spin mx-auto mb-4 text-orange-600" />
            <p className="text-gray-600">Tarama verileri yükleniyor...</p>
          </Card>
        )}

        {/* Veri yok durumu */}
        {!loading && !hasData && (
          <Card className="p-12 text-center bg-orange-50 border-2 border-dashed border-orange-300">
            <Box className="w-12 h-12 mx-auto mb-4 text-orange-600 opacity-50" />
            <h3 className="text-xl font-bold text-gray-900 mb-2">Veri Bulunamadı</h3>
            <p className="text-gray-600 mb-6">Henüz tarama yapılmadı veya 3D verisi bulunamadı.</p>
            <Button onClick={() => navigate('/dashboard')} className="bg-orange-600 hover:bg-orange-700">
              Ana Sayfaya Dön
            </Button>
          </Card>
        )}

        {/* 3D Görüntüleme Alanı */}
        {!loading && hasData && (
          <>
            <Card className="overflow-hidden shadow-xl border-0">
              <div className="bg-gradient-to-r from-orange-600 to-amber-600 p-8 text-white">
                <div className="flex items-center gap-3 mb-4">
                  <Box className="w-8 h-8" />
                  <h2 className="text-2xl font-bold">3D Model Görüntüleyici</h2>
                </div>
                <p className="text-orange-100">Tarama verilerine dayalı 3D görüntüleme</p>
              </div>
              <div className="p-6 bg-white space-y-6">
                {/* 3D Canvas */}
                <div className="relative bg-gradient-to-b from-gray-900 to-gray-800 rounded-lg overflow-hidden border-2 border-gray-300 min-h-96 flex items-center justify-center">
                  <div
                    className="w-48 h-48 bg-gradient-to-br from-orange-400 via-amber-400 to-yellow-500 rounded-lg shadow-2xl"
                    style={{
                      transform: `rotateX(${rotationX}deg) rotateY(${rotationY}deg) scale(${zoom / 100})`,
                      transformStyle: 'preserve-3d',
                      transition: 'transform 0.3s ease-out',
                    }}
                  />
                  <div className="absolute top-4 right-4 bg-black bg-opacity-70 text-white px-3 py-1 rounded text-xs font-mono">
                    X: {rotationX}° Y: {rotationY}° Z: {zoom}%
                  </div>
                </div>

                {/* Kontrol Paneli */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="text-sm font-semibold text-gray-900 block mb-2">
                      <RotateCw className="w-4 h-4 inline mr-1" />
                      X Döndürme: {rotationX}°
                    </label>
                    <input
                      type="range"
                      min="-180"
                      max="180"
                      value={rotationX}
                      onChange={(e) => setRotationX(Number(e.target.value))}
                      className="w-full"
                    />
                  </div>
                  <div>
                    <label className="text-sm font-semibold text-gray-900 block mb-2">
                      <RotateCw className="w-4 h-4 inline mr-1" />
                      Y Döndürme: {rotationY}°
                    </label>
                    <input
                      type="range"
                      min="-180"
                      max="180"
                      value={rotationY}
                      onChange={(e) => setRotationY(Number(e.target.value))}
                      className="w-full"
                    />
                  </div>
                  <div>
                    <label className="text-sm font-semibold text-gray-900 block mb-2">
                      <Maximize2 className="w-4 h-4 inline mr-1" />
                      Yakınlaştırma: {zoom}%
                    </label>
                    <input
                      type="range"
                      min="50"
                      max="200"
                      value={zoom}
                      onChange={(e) => setZoom(Number(e.target.value))}
                      className="w-full"
                    />
                  </div>
                </div>

                {/* Katman Seçimi */}
                <div className="space-y-4">
                  <label className="text-sm font-semibold text-gray-900 block">
                    <Layers className="w-4 h-4 inline mr-2" />
                    Katmanlar
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    {['all', 'surface', 'soil', 'rocks', 'metals', 'water'].map((layer) => (
                      <button
                        key={layer}
                        onClick={() => setSelectedLayer(layer)}
                        className={`p-3 rounded-lg border-2 transition-all text-sm font-medium ${
                          selectedLayer === layer
                            ? 'border-blue-600 bg-blue-50'
                            : 'border-gray-300 hover:border-blue-400'
                        }`}
                      >
                        {layer.charAt(0).toUpperCase() + layer.slice(1)}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </Card>

            {/* Derinlik Katmanları */}
            <Card className="p-6 shadow-lg border-0 bg-gradient-to-br from-orange-50 to-yellow-50">
              <h3 className="text-xl font-bold text-gray-900 mb-4 flex items-center gap-2">
                <Layers className="w-6 h-6 text-orange-600" />
                Derinlik Katmanları
              </h3>
              <div className="space-y-4">
                {[
                  { depth: '0-0.5m', name: 'Toprak Üst Katmanı', density: '85%' },
                  { depth: '0.5-1m', name: 'Gevşek Toprak', density: '72%' },
                  { depth: '1-2m', name: 'Sıkışık Toprak', density: '88%' },
                  { depth: '2-3m', name: 'Kayalar ve Taş', density: '95%' },
                  { depth: '3-4m', name: 'Katı Kaya Tabakası', density: '98%' },
                ].map((layer, idx) => (
                  <div key={idx} className="flex items-center gap-4 bg-white p-4 rounded-lg border border-gray-200">
                    <div className="w-32">
                      <p className="font-semibold text-gray-900 text-sm">{layer.depth}</p>
                      <p className="text-xs text-gray-600">{layer.name}</p>
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <div className="h-6 flex-1 bg-orange-400 rounded" />
                        <span className="text-sm font-semibold text-gray-700">{layer.density}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            {/* Uyarılar */}
            <Card className="p-6 shadow-lg border-0 bg-orange-50 border-l-4 border-orange-600">
              <h3 className="text-xl font-bold text-gray-900 mb-4 flex items-center gap-2">
                <AlertTriangle className="w-6 h-6 text-orange-600" />
                Not
              </h3>
              <p className="text-sm text-gray-700">
                3D görüntüleme tarama verilerine dayanmaktadır. Bazı katmanlar veri yetersizliği durumunda görüntülenmeyebilir.
              </p>
            </Card>

            {/* Butonlar */}
            <div className="flex gap-4">
              <Button
                onClick={() => navigate('/dashboard')}
                className="flex-1 bg-orange-600 hover:bg-orange-700 text-white text-lg h-12"
              >
                Ana Sayfaya Dön
              </Button>
              <Button variant="outline" className="flex-1 h-12 text-lg">
                Modeli Dışa Aktar
              </Button>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
