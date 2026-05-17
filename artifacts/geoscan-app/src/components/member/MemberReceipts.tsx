import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { CreditCard, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';

interface Receipt {
  id: string;
  file_name: string;
  file_url: string;
  status: 'pending' | 'approved' | 'rejected';
  amount: number;
  uploaded_at: number;
  approved_at?: number;
  approval_notes?: string;
}

interface MemberReceiptsProps {
  receipts: Receipt[];
  selectedFile: File | null;
  fileError: string | null;
  uploadingReceipt: boolean;
  hasActiveSubscription: boolean;
  amount?: number;
  onFileSelected: (file: File | null) => void;
  onUpload: (file: File) => void;
  onRefresh: () => void;
}

export function MemberReceipts({
  receipts,
  selectedFile,
  fileError,
  uploadingReceipt,
  hasActiveSubscription,
  amount = 0,
  onFileSelected,
  onUpload,
  onRefresh,
}: MemberReceiptsProps) {
  const [isDragActive, setIsDragActive] = useState(false);

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragActive(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragActive(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragActive(false);

    const files = e.dataTransfer.files;
    if (files.length > 0) {
      onFileSelected(files[0]);
    }
  };

  return (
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

        {/* Paket Bilgisi */}
        {!hasActiveSubscription ? (
          <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-4 mb-4">
            <p className="text-red-400 text-sm font-semibold">⚠️ Aktif Paket Bulunamadı</p>
            <p className="text-slate-300 text-sm mt-1">
              Dekont yüklemeden önce bir paket satın alınız.
            </p>
          </div>
        ) : (
          <div className="bg-blue-500/10 border border-blue-500/30 rounded-lg p-4 mb-4">
            <p className="text-blue-400 text-sm font-semibold">💰 Ödeme Tutarı</p>
            <p className="text-white text-lg font-bold mt-1">{amount.toLocaleString('tr-TR')} ₺</p>
          </div>
        )}

        {/* Dosya Seçimi */}
        <div
          onDragEnter={handleDragEnter}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`border-2 border-dashed rounded-lg p-8 text-center mb-4 transition-all ${
            isDragActive
              ? 'border-blue-500 bg-blue-500/10'
              : 'border-slate-600 bg-slate-900/30 hover:border-slate-500'
          }`}
        >
          <input
            type="file"
            id="file-input"
            onChange={(e) => onFileSelected(e.target.files?.[0] || null)}
            disabled={uploadingReceipt || !hasActiveSubscription}
            accept=".pdf,.jpg,.jpeg,.png"
            className="hidden"
          />
          <label htmlFor="file-input" className="cursor-pointer">
            <p className="text-slate-300 font-semibold">📁 Dosya Seç veya Sürükle</p>
            <p className="text-slate-400 text-sm mt-2">PDF, JPG veya PNG (Max 10 MB)</p>
          </label>
          {selectedFile && (
            <p className="text-green-400 text-sm mt-2">✓ {selectedFile.name} seçildi</p>
          )}
        </div>

        {/* Hata Mesajı */}
        {fileError && (
          <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-3 mb-4">
            <p className="text-red-400 text-sm">{fileError}</p>
          </div>
        )}

        {/* Yükleme Butonları */}
        <div className="flex gap-2 mb-3">
          <Button
            onClick={() => selectedFile && onUpload(selectedFile)}
            disabled={!selectedFile || uploadingReceipt || !hasActiveSubscription}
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
              onClick={() => onFileSelected(null)}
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
            const message = 'Merhaba, dekontu WhatsApp aracılığıyla göndermek istiyorum.';
            const whatsappUrl = `https://wa.me/905425783748?text=${encodeURIComponent(message)}`;
            window.open(whatsappUrl, '_blank');
          }}
          className="w-full bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white font-semibold"
        >
          💬 Dekontu WhatsApp'ta Gönder
        </Button>

        {/* Bilgi Mesajı */}
        {!hasActiveSubscription && (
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
  );
}
