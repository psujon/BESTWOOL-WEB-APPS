import React, { useState, useEffect, useMemo } from 'react';
import { History, RotateCcw, Eye, Undo2, Loader2, Search, X } from 'lucide-react';
import toast from 'react-hot-toast';

export default function RateIncrementHistoryTab({ token, sections, formatDate, onReverted }) {
  const [incBatches, setIncBatches] = useState([]);
  const [loadingIncBatches, setLoadingIncBatches] = useState(false);
  const [incStatusFilter, setIncStatusFilter] = useState('All');
  const [incSectionFilter, setIncSectionFilter] = useState('All');
  const [activeIncBatch, setActiveIncBatch] = useState(null);
  const [incDetailSearch, setIncDetailSearch] = useState('');
  const [loadingIncDetail, setLoadingIncDetail] = useState(false);
  const [revertingKey, setRevertingKey] = useState(null);

  const filteredIncDetailItems = useMemo(() => {
    const list = activeIncBatch?.items || [];
    const q = incDetailSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(it =>
      (it.style_no && it.style_no.toLowerCase().includes(q)) ||
      (it.buyer_name && it.buyer_name.toLowerCase().includes(q)) ||
      (it.process_name && it.process_name.toLowerCase().includes(q))
    );
  }, [activeIncBatch, incDetailSearch]);

  const fetchIncBatches = async (secFilter = incSectionFilter, stFilter = incStatusFilter) => {
    setLoadingIncBatches(true);
    try {
      const params = new URLSearchParams();
      if (secFilter && secFilter !== 'All') params.append('section_id', secFilter);
      if (stFilter && stFilter !== 'All') params.append('status', stFilter);
      const qs = params.toString() ? `?${params.toString()}` : '';
      const res = await fetch(`/api/rate-increments${qs}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Cache-Control': 'no-cache'
        }
      });
      const data = await res.json();
      setIncBatches(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Error fetching increment batches:', err);
      toast.error('ইনক্রিমেন্ট হিস্টোরি লোড করতে সমস্যা হয়েছে');
    } finally {
      setLoadingIncBatches(false);
    }
  };

  useEffect(() => {
    if (token) {
      fetchIncBatches(incSectionFilter, incStatusFilter);
    }
  }, [incSectionFilter, incStatusFilter, token]);

  const handleViewIncBatch = async (batchId) => {
    setLoadingIncDetail(true);
    setIncDetailSearch('');
    try {
      const res = await fetch(`/api/rate-increments/${batchId}`, {
        headers: { 'Authorization': `Bearer ${token}`, 'Cache-Control': 'no-cache' }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'ব্যাচ ডিটেইল লোড ব্যর্থ');
      setActiveIncBatch(data);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoadingIncDetail(false);
    }
  };

  const handleRevertIncItem = async (item) => {
    if (!window.confirm(`"${item.style_no} (${item.process_name})"-এর ইনক্রিমেন্ট বাদ দিয়ে পুরোনো রেট ${item.old_rate.toFixed(2)} ফিরিয়ে আনতে চান?`)) {
      return;
    }
    setRevertingKey(`item-${item.id}`);
    try {
      const res = await fetch(`/api/rate-increments/items/${item.id}/revert`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'রিভার্ট করতে ব্যর্থ হয়েছে');
      toast.success(data.message);
      await fetchIncBatches(incSectionFilter, incStatusFilter);
      if (activeIncBatch) await handleViewIncBatch(activeIncBatch.id);
      if (onReverted) onReverted();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setRevertingKey(null);
    }
  };

  const handleRevertIncBatch = async (batch) => {
    if (!window.confirm(`আপনি কি নিশ্চিতভাবে ব্যাচ #${batch.id}-এর সকল Active ইনক্রিমেন্ট বাদ দিয়ে পুরোনো রেট ফিরিয়ে আনতে চান?`)) {
      return;
    }
    setRevertingKey(`batch-${batch.id}`);
    try {
      const res = await fetch(`/api/rate-increments/${batch.id}/revert`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'ব্যাচ রিভার্ট করতে ব্যর্থ হয়েছে');
      toast.success(data.message);
      await fetchIncBatches(incSectionFilter, incStatusFilter);
      if (activeIncBatch && activeIncBatch.id === batch.id) {
        await handleViewIncBatch(batch.id);
      }
      if (onReverted) onReverted();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setRevertingKey(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Increment History Batches Table */}
      <div className="bg-[#18223c]/75 backdrop-blur-md border border-white/6 rounded-2xl overflow-hidden shadow-xl">
        <div className="px-5 py-3.5 border-b border-white/6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-violet-500/15 border border-violet-500/25 text-violet-400 flex items-center justify-center">
              <History size={16} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-100">রেট ইনক্রিমেন্ট হিস্টোরি (Increment Batches)</h3>
              <p className="text-[11px] text-slate-400">যেকোনো ব্যাচ বা নির্দিষ্ট স্টাইল+প্রসেস বাদ (Revert) করলে পুরোনো রেট ফিরে আসবে</p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <select
              value={incSectionFilter}
              onChange={(e) => setIncSectionFilter(e.target.value)}
              className="bg-[#0b0f19]/70 border border-white/10 rounded-xl px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-violet-500"
            >
              <option value="All" className="bg-[#131b2e]">সকল সেকশন</option>
              {sections.map(s => (
                <option key={s.id} value={s.id} className="bg-[#131b2e]">{s.name}</option>
              ))}
            </select>
            <select
              value={incStatusFilter}
              onChange={(e) => setIncStatusFilter(e.target.value)}
              className="bg-[#0b0f19]/70 border border-white/10 rounded-xl px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-violet-500"
            >
              <option value="All" className="bg-[#131b2e]">সকল স্ট্যাটাস</option>
              <option value="Active" className="bg-[#131b2e]">Active</option>
              <option value="Partial" className="bg-[#131b2e]">Partial</option>
              <option value="Reverted" className="bg-[#131b2e]">Reverted</option>
            </select>
            <button
              type="button"
              onClick={() => fetchIncBatches(incSectionFilter, incStatusFilter)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 text-xs font-semibold cursor-pointer"
            >
              <RotateCcw size={12} className={loadingIncBatches ? 'animate-spin' : ''} />
              <span>রিফ্রেশ</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="bg-[#131b2e] border-b border-white/6 text-slate-300">
                <th className="py-2.5 px-3 font-semibold">ব্যাচ</th>
                <th className="py-2.5 px-3 font-semibold">সেকশন</th>
                <th className="py-2.5 px-3 font-semibold">টার্গেট তারিখ</th>
                <th className="py-2.5 px-3 font-semibold">ইনক্রিমেন্ট</th>
                <th className="py-2.5 px-3 font-semibold text-center">আইটেম (Active / মোট)</th>
                <th className="py-2.5 px-3 font-semibold">নোট</th>
                <th className="py-2.5 px-3 font-semibold">সময়</th>
                <th className="py-2.5 px-3 font-semibold text-center">অবস্থা</th>
                <th className="py-2.5 px-3 font-semibold text-center">অ্যাকশন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/6">
              {loadingIncBatches ? (
                <tr>
                  <td colSpan="9" className="py-10 text-center text-slate-400">হিস্টোরি লোড হচ্ছে...</td>
                </tr>
              ) : incBatches.length === 0 ? (
                <tr>
                  <td colSpan="9" className="py-12 text-center text-slate-400">
                    এখনো কোনো রেট ইনক্রিমেন্ট হিস্টোরি নেই। পিস রেট তালিকা থেকে ইনক্রিমেন্ট করুন।
                  </td>
                </tr>
              ) : (
                incBatches.map(b => {
                  const isSelected = activeIncBatch && activeIncBatch.id === b.id;
                  return (
                    <tr key={b.id} className={`hover:bg-white/[0.03] transition-colors ${isSelected ? 'bg-violet-500/10' : ''}`}>
                      <td className="py-2 px-3 font-bold text-violet-400">#{b.id}</td>
                      <td className="py-2 px-3 font-semibold text-slate-100">{b.section_name}</td>
                      <td className="py-2 px-3 text-slate-300">
                        {b.target_start_date ? formatDate(b.target_start_date) : '—'}
                        {b.target_end_date && b.target_end_date !== b.target_start_date ? ` – ${formatDate(b.target_end_date)}` : ''}
                      </td>
                      <td className="py-2 px-3 font-bold text-emerald-400">
                        {b.increment_value > 0 ? '+' : ''}{b.increment_value}{b.increment_type === 'PERCENT' ? '%' : ' ৳'}
                      </td>
                      <td className="py-2 px-3 text-center text-slate-200">
                        <span className="font-bold text-sky-400">{b.active_items}</span> / {b.total_items}
                      </td>
                      <td className="py-2 px-3 text-slate-400 max-w-[180px] truncate" title={b.note}>{b.note || '—'}</td>
                      <td className="py-2 px-3 text-slate-400 whitespace-nowrap">
                        {b.processed_date ? formatDate(b.processed_date) : '—'}
                      </td>
                      <td className="py-2 px-3 text-center">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${b.status === 'Active'
                          ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                          : b.status === 'Partial'
                            ? 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                            : 'bg-rose-500/15 text-rose-400 border-rose-500/30'
                          }`}>
                          {b.status}
                        </span>
                      </td>
                      <td className="py-2 px-3">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleViewIncBatch(b.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-sky-300 font-semibold cursor-pointer"
                          >
                            <Eye size={12} />
                            <span>বিস্তারিত</span>
                          </button>
                          {b.status !== 'Reverted' && (
                            <button
                              type="button"
                              disabled={revertingKey === `batch-${b.id}`}
                              onClick={() => handleRevertIncBatch(b)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 font-semibold cursor-pointer disabled:opacity-50"
                              title="পুরো ব্যাচ বাদ দিয়ে পুরোনো রেট ফিরিয়ে আনুন"
                            >
                              {revertingKey === `batch-${b.id}` ? <Loader2 size={12} className="animate-spin" /> : <Undo2 size={12} />}
                              <span>বাদ দিন</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Selected Batch Item Details Panel */}
      {(loadingIncDetail || activeIncBatch) && (
        <div className="bg-[#18223c]/85 backdrop-blur-md border border-violet-500/25 rounded-2xl overflow-hidden shadow-2xl">
          {loadingIncDetail ? (
            <div className="py-10 flex items-center justify-center gap-2 text-slate-300 text-xs">
              <Loader2 size={16} className="animate-spin text-violet-400" />
              <span>ব্যাচ বিস্তারিত লোড হচ্ছে...</span>
            </div>
          ) : (
            <>
              <div className="px-5 py-3 bg-[#131b2e] border-b border-white/6 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 flex-wrap text-xs">
                  <span className="font-bold text-violet-400 text-sm">ব্যাচ #{activeIncBatch.id} — বিস্তারিত স্টাইল ও প্রসেস</span>
                  <span className="text-slate-400">| সেকশন: <strong className="text-slate-200">{activeIncBatch.section_name}</strong></span>
                  <span className="text-slate-400">| ইনক্রিমেন্ট: <strong className="text-emerald-400">{activeIncBatch.increment_value > 0 ? '+' : ''}{activeIncBatch.increment_value}{activeIncBatch.increment_type === 'PERCENT' ? '%' : ' ৳'}</strong></span>
                </div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <div className="relative">
                    <Search size={13} className="text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={incDetailSearch}
                      onChange={(e) => setIncDetailSearch(e.target.value)}
                      placeholder="স্টাইল, বায়ার বা প্রসেস খুঁজুন..."
                      className="bg-[#0b0f19]/80 border border-white/10 rounded-xl pl-8 pr-7 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-violet-500 w-56 sm:w-64 transition-colors"
                    />
                    {incDetailSearch && (
                      <button
                        type="button"
                        onClick={() => setIncDetailSearch('')}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-rose-400 cursor-pointer"
                        title="ক্লিয়ার করুন"
                      >
                        <X size={12} />
                      </button>
                    )}
                  </div>
                  <span className="text-[11px] text-slate-400 whitespace-nowrap">
                    দেখানো হচ্ছে: <strong className="text-sky-400">{filteredIncDetailItems.length}</strong> / {(activeIncBatch.items || []).length}
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveIncBatch(null)}
                    className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white cursor-pointer"
                    title="বন্ধ করুন"
                  >
                    <X size={14} />
                  </button>
                </div>
              </div>
              <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="sticky top-0 bg-[#131b2e] z-10">
                    <tr className="border-b border-white/6 text-slate-300">
                      <th className="py-2 px-3">ক্রমিক</th>
                      <th className="py-2 px-3">সেকশন</th>
                      <th className="py-2 px-3">বায়ার</th>
                      <th className="py-2 px-3">স্টাইল</th>
                      <th className="py-2 px-3">প্রসেস</th>
                      <th className="py-2 px-3">কার্যকর তারিখ</th>
                      <th className="py-2 px-3 text-right">পুরোনো রেট</th>
                      <th className="py-2 px-3 text-right">নতুন রেট</th>
                      <th className="py-2 px-3 text-right">পার্থক্য</th>
                      <th className="py-2 px-3 text-center">অবস্থা</th>
                      <th className="py-2 px-3 text-center">অ্যাকশন</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/6">
                    {filteredIncDetailItems.length === 0 ? (
                      <tr>
                        <td colSpan="11" className="py-8 text-center text-slate-400">
                          "{incDetailSearch}" দিয়ে কোনো স্টাইল বা প্রসেস পাওয়া যায়নি
                        </td>
                      </tr>
                    ) : filteredIncDetailItems.map((it, idx) => (
                      <tr key={it.id} className={`hover:bg-white/[0.02] ${it.status === 'Reverted' ? 'opacity-60' : ''}`}>
                        <td className="py-1.5 px-3 text-slate-400">{idx + 1}</td>
                        <td className="py-1.5 px-3 text-slate-200 font-semibold">{it.section_name}</td>
                        <td className="py-1.5 px-3 text-slate-300">{it.buyer_name}</td>
                        <td className="py-1.5 px-3 font-bold text-sky-400">{it.style_no}</td>
                        <td className="py-1.5 px-3 text-slate-300">{it.process_name}</td>
                        <td className="py-1.5 px-3 text-slate-400">{formatDate(it.effective_date)}</td>
                        <td className="py-1.5 px-3 text-right text-slate-300">{it.old_rate.toFixed(2)}</td>
                        <td className="py-1.5 px-3 text-right font-bold text-emerald-400">{it.new_rate.toFixed(2)}</td>
                        <td className="py-1.5 px-3 text-right font-semibold text-amber-400">
                          {it.diff_amount >= 0 ? '+' : ''}{it.diff_amount.toFixed(2)}
                        </td>
                        <td className="py-1.5 px-3 text-center">
                          <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold border ${it.status === 'Active'
                            ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                            : 'bg-rose-500/15 text-rose-400 border-rose-500/30'
                            }`}>
                            {it.status}
                          </span>
                        </td>
                        <td className="py-1.5 px-3 text-center">
                          {it.status === 'Active' ? (
                            <button
                              type="button"
                              disabled={revertingKey === `item-${it.id}`}
                              onClick={() => handleRevertIncItem(it)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 font-semibold cursor-pointer disabled:opacity-50"
                              title="শুধু এই স্টাইল+প্রসেসের ইনক্রিমেন্ট বাদ দিয়ে পুরোনো রেট ফিরিয়ে আনুন"
                            >
                              {revertingKey === `item-${it.id}` ? <Loader2 size={11} className="animate-spin" /> : <Undo2 size={11} />}
                              <span>বাদ দিন</span>
                            </button>
                          ) : (
                            <span className="text-[10px] text-slate-500">ফেরত দেওয়া হয়েছে</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
