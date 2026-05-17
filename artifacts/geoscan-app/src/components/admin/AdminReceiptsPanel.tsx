import React, { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { CheckCircle, XCircle, RefreshCw, Eye, Clock, FileText, AlertCircle } from 'lucide-react';
import {
  listenToPendingReceipts,
  listenToAllReceipts,
  approveReceipt,
  rejectReceipt,
  Receipt,
  getReceiptBadgeColor,
  getPlanDisplayName,
  getPlanDurationLabel,
} from '@/lib/firestore-service';
import { useAuth } from '@/lib/auth-context';

interface Props {
  showAll?: boolean;
}

export default function AdminReceiptsPanel({ showAll = false }: Props) {
  const { user } = useAuth();
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [approvalNotes, setApprovalNotes] = useState<Record<string, string>>({});
  const [selectedReceipt, setSelectedReceipt] = useState<Receipt | null>(null);
  const [filterStatus, setFilterStatus] = useState<'all' | 'pending' | 'approved' | 'rejected'>('pending');

  useEffect(() => {
    setLoading(true);
    const unsubscribe = showAll
      ? listenToAllReceipts((r) => { setReceipts(r); setLoading(false); })
      : listenToPendingReceipts((r) => { setReceipts(r); setLoading(false); });
    return () => unsubscribe();
  }, [showAll]);

  const filteredReceipts = showAll
    ? (filterStatus === 'all' ? receipts : receipts.filter(r => r.status === filterStatus))
    : receipts;

  const handleApprove = async (receipt: Receipt) => {
    if (!user?.uid) return;
    setProcessingId(receipt.id);
    try {
      const notes = approvalNotes[receipt.id] || 'Dekont onaylandı';
      await approveReceipt(receipt.id, user.uid, notes);
      toast.success(`✅ Dekont onaylandı! ${getPlanDisplayName(receipt.plan)} paketi aktif edildi.`);
      setApprovalNotes(prev => { const n = { ...prev }; delete n[receipt.id]; return n; });
    } catch (err: any) {
      toast.error('Onaylama hatası: ' + (err.message || 'Bilinmeyen hata'));
    } finally {
      setProcessingId(null);
    }
  };

  const handleReject = async (receipt: Receipt) => {
    const notes = approvalNotes[receipt.id];
    if (!notes?.trim()) {
      toast.error('Red sebebi giriniz');
      return;
    }
    if (!user?.uid) return;
    setProcessingId(receipt.id);
    try {
      await rejectReceipt(receipt.id, user.uid, notes);
      toast.success('Dekont reddedildi');
      setApprovalNotes(prev => { const n = { ...prev }; delete n[receipt.id]; return n; });
    } catch (err: any) {
      toast.error('Red hatası: ' + (err.message || 'Bilinmeyen hata'));
    } finally {
      setProcessingId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <RefreshCw className="w-8 h-8 text-blue-400 animate-spin mr-3" />
        <span className="text-slate-400">Dekontlar yükleniyor...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-white flex items-center gap-2">
            <FileText className="w-6 h-6 text-blue-400" />
            {showAll ? 'Tüm Dekontlar' : 'Onay Bekleyen Dekontlar'}
          </h2>
          <p className="text-slate-400 mt-1">
            {filteredReceipts.length} dekont
            {!showAll && receipts.length > 0 && (
              <span className="ml-2 px-2 py-0.5 bg-amber-500/20 text-amber-400 rounded-full text-xs font-semibold">
                {receipts.length} onay bekliyor
              </span>
            )}
          </p>
        </div>

        {showAll && (
          <div className="flex gap-2">
            {(['all', 'pending', 'approved', 'rejected'] as const).map(s => (
              <button
                key={s}
                onClick={() => setFilterStatus(s)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                  filterStatus === s
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-700/50 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {s === 'all' ? 'Tümü' : s === 'pending' ? '⏳ Bekleyen' : s === 'approved' ? '✅ Onaylanan' : '❌ Reddedilen'}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Empty State */}
      {filteredReceipts.length === 0 && (
        <div className="bg-gradient-to-br from-green-500/10 to-emerald-500/10 border border-green-500/20 rounded-xl p-12 text-center">
          <CheckCircle className="w-14 h-14 text-green-400 mx-auto mb-4" />
          <h3 className="text-xl font-bold text-white mb-2">
            {!showAll || filterStatus === 'pending' ? 'Bekleyen Dekont Yok' : 'Dekont Bulunamadı'}
          </h3>
          <p className="text-slate-400">
            {!showAll || filterStatus === 'pending'
              ? 'Tüm dekontlar işlendi veya henüz yeni dekont yüklenmedi.'
              : 'Seçili filtreye uygun dekont bulunamadı.'}
          </p>
        </div>
      )}

      {/* Receipts List */}
      <div className="space-y-4">
        {filteredReceipts.map(receipt => (
          <div
            key={receipt.id}
            className="bg-slate-900/60 border border-slate-700/50 rounded-xl p-6 hover:border-slate-600/50 transition-all"
          >
            {/* Receipt Header */}
            <div className="flex items-start justify-between mb-4">
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-2 flex-wrap">
                  <h3 className="text-lg font-bold text-white">
                    {receipt.username || receipt.userId.slice(0, 8) + '...'}
                  </h3>
                  <span className={`px-2 py-1 text-xs font-bold rounded-full ${getReceiptBadgeColor(receipt.status)}`}>
                    {receipt.status === 'pending' ? '⏳ Bekliyor' : receipt.status === 'approved' ? '✅ Onaylandı' : '❌ Reddedildi'}
                  </span>
                  <span className="px-2 py-1 text-xs font-semibold bg-blue-500/20 text-blue-300 rounded-full">
                    {getPlanDisplayName(receipt.plan)} — {getPlanDurationLabel(receipt.plan)}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
                  <div>
                    <p className="text-slate-500 text-xs uppercase font-semibold">Tutar</p>
                    <p className="text-yellow-400 font-bold text-base">{receipt.amount.toLocaleString('tr-TR')} ₺</p>
                  </div>
                  <div>
                    <p className="text-slate-500 text-xs uppercase font-semibold">Kullanıcı ID</p>
                    <p className="text-slate-300 font-mono text-xs">{receipt.userId.slice(0, 12)}...</p>
                  </div>
                  <div>
                    <p className="text-slate-500 text-xs uppercase font-semibold">Yükleme Tarihi</p>
                    <p className="text-slate-300">
                      {new Date(receipt.uploaded_at).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                  {receipt.approved_at && (
                    <div>
                      <p className="text-slate-500 text-xs uppercase font-semibold">İşlem Tarihi</p>
                      <p className="text-slate-300">
                        {new Date(receipt.approved_at).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* File Info */}
            <div className="bg-slate-800/40 rounded-lg p-4 mb-4 border border-slate-700/30">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-slate-300 text-sm font-semibold">{receipt.file_name}</p>
                  <p className="text-slate-500 text-xs mt-1">
                    {(receipt.file_size / 1024 / 1024).toFixed(2)} MB • {receipt.mime_type}
                  </p>
                </div>
                {receipt.file_url && (
                  <a
                    href={receipt.file_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 px-3 py-2 bg-blue-600/20 hover:bg-blue-600/30 text-blue-400 rounded-lg transition-colors text-sm font-semibold border border-blue-500/30"
                  >
                    <Eye className="w-4 h-4" />
                    Dosyayı Gör
                  </a>
                )}
              </div>
            </div>

            {/* Existing notes (for approved/rejected) */}
            {receipt.approval_notes && receipt.status !== 'pending' && (
              <div className={`rounded-lg p-3 mb-4 border ${
                receipt.status === 'approved'
                  ? 'bg-green-500/10 border-green-500/20 text-green-300'
                  : 'bg-red-500/10 border-red-500/20 text-red-300'
              } text-sm`}>
                <span className="font-semibold">Not: </span>{receipt.approval_notes}
              </div>
            )}

            {/* Action Section (only for pending) */}
            {receipt.status === 'pending' && (
              <div className="space-y-3">
                <div>
                  <label className="block text-slate-400 text-xs font-semibold mb-1.5 uppercase">
                    Not / Red Sebebi
                  </label>
                  <textarea
                    value={approvalNotes[receipt.id] || ''}
                    onChange={e => setApprovalNotes(prev => ({ ...prev, [receipt.id]: e.target.value }))}
                    placeholder="Onay notu veya red sebebi yazınız..."
                    rows={2}
                    className="w-full px-3 py-2 bg-slate-800/50 border border-slate-700/50 rounded-lg text-white text-sm placeholder-slate-500 focus:border-blue-500 outline-none resize-none"
                  />
                </div>

                <div className="flex gap-3">
                  <button
                    onClick={() => handleApprove(receipt)}
                    disabled={processingId !== null}
                    className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-green-600 hover:bg-green-700 disabled:bg-slate-700 disabled:opacity-60 text-white font-bold rounded-lg transition-colors"
                  >
                    {processingId === receipt.id ? (
                      <RefreshCw className="w-4 h-4 animate-spin" />
                    ) : (
                      <CheckCircle className="w-4 h-4" />
                    )}
                    {processingId === receipt.id ? 'İşleniyor...' : '✓ Onayla ve Paketi Aktif Et'}
                  </button>

                  <button
                    onClick={() => handleReject(receipt)}
                    disabled={processingId !== null || !approvalNotes[receipt.id]?.trim()}
                    className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-red-600 hover:bg-red-700 disabled:bg-slate-700 disabled:opacity-60 text-white font-bold rounded-lg transition-colors"
                  >
                    <XCircle className="w-4 h-4" />
                    ✗ Reddet
                  </button>
                </div>

                <p className="text-slate-500 text-xs">
                  <AlertCircle className="w-3 h-3 inline mr-1" />
                  Onaylandığında üyenin {getPlanDisplayName(receipt.plan)} paketi ({getPlanDurationLabel(receipt.plan)}) otomatik aktif edilecektir.
                </p>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
