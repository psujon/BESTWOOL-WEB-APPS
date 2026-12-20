import React, { useState, useEffect } from 'react';
import { Factory, CheckCircle, XCircle, Clock, CheckSquare, Square, RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';

export default function PendingProduction({ token }) {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState([]);
  const [processing, setProcessing] = useState(false);

  const fetchRequests = () => {
    setLoading(true);
    fetch('http://localhost:5000/api/approvals/production/pending?status=Pending', {
      headers: { 'Authorization': `Bearer ${token}` }
    })
      .then(res => res.json())
      .then(data => {
        const pendingOnly = Array.isArray(data) ? data.filter(item => item.status === 'Pending') : [];
        setRequests(pendingOnly);
        setSelectedIds([]);
        setLoading(false);
      })
      .catch(err => {
        console.error('Error fetching pending productions:', err);
        setLoading(false);
      });
  };

  useEffect(() => {
    fetchRequests();
    const handleUnitChange = () => fetchRequests();
    window.addEventListener('unit-changed', handleUnitChange);
    return () => window.removeEventListener('unit-changed', handleUnitChange);
  }, [token]);

  const toggleSelect = (id) => {
    setSelectedIds(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === requests.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(requests.map(r => r.id));
    }
  };

  const handleApprove = (id) => {
    if (!window.confirm('আপনি কি এই প্রোডাকশন এন্ট্রিটি অনুমোদন করে প্রোডাকশন টেবিলে জমা করতে চান?')) return;

    setProcessing(true);
    fetch(`http://localhost:5000/api/approvals/production/${id}/approve`, {
      method: 'PUT',
      headers: { 'Authorization': `Bearer ${token}` }
    })
      .then(async res => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Failed to approve');
        return data;
      })
      .then(data => {
        toast.success(data.message || 'প্রোডাকশন সফলভাবে অনুমোদিত হয়েছে!');
        fetchRequests();
      })
      .catch(err => toast.error(err.message))
      .finally(() => setProcessing(false));
  };

  const handleReject = (id) => {
    if (!window.confirm('আপনি কি এই প্রোডাকশন এন্ট্রিটি বাতিল করতে চান?')) return;

    setProcessing(true);
    fetch(`http://localhost:5000/api/approvals/production/${id}/reject`, {
      method: 'PUT',
      headers: { 'Authorization': `Bearer ${token}` }
    })
      .then(async res => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Failed to reject');
        return data;
      })
      .then(data => {
        toast.success(data.message || 'প্রোডাকশন এন্ট্রি বাতিল করা হয়েছে!');
        fetchRequests();
      })
      .catch(err => toast.error(err.message))
      .finally(() => setProcessing(false));
  };

  const handleBulkApprove = () => {
    if (selectedIds.length === 0) return;
    if (!window.confirm(`আপনি কি নির্বাচিত ${selectedIds.length} টি প্রোডাকশন এন্ট্রি একসাথে অনুমোদন করতে চান?`)) return;

    setProcessing(true);
    fetch('http://localhost:5000/api/approvals/production/bulk-approve', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ ids: selectedIds })
    })
      .then(async res => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Failed to bulk approve');
        return data;
      })
      .then(data => {
        toast.success(data.message || 'নির্বাচিত প্রোডাকশন অনুমোদিত হয়েছে!');
        fetchRequests();
      })
      .catch(err => toast.error(err.message))
      .finally(() => setProcessing(false));
  };

  const handleBulkReject = () => {
    if (selectedIds.length === 0) return;
    if (!window.confirm(`আপনি কি নির্বাচিত ${selectedIds.length} টি প্রোডাকশন এন্ট্রি একসাথে বাতিল করতে চান?`)) return;

    setProcessing(true);
    fetch('http://localhost:5000/api/approvals/production/bulk-reject', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ ids: selectedIds })
    })
      .then(async res => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Failed to bulk reject');
        return data;
      })
      .then(data => {
        toast.success(data.message || 'নির্বাচিত প্রোডাকশন বাতিল করা হয়েছে!');
        fetchRequests();
      })
      .catch(err => toast.error(err.message))
      .finally(() => setProcessing(false));
  };

  const totalPendingQty = requests.reduce((sum, r) => sum + (Number(r.quantity) || 0), 0);

  return (
    <div className="space-y-6">
      <div className="p-3 bg-sky-500/10 border border-sky-500/20 text-sky-300 text-sm rounded-xl flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 flex-wrap">
          <button
            onClick={fetchRequests}
            disabled={loading || processing}
            className="px-3 py-1.5 bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-white font-semibold rounded-lg text-xs transition-colors shrink-0 cursor-pointer flex items-center gap-1.5"
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            <span>রিফ্রেশ করুন</span>
          </button>

          {selectedIds.length > 0 && (
            <div className="flex items-center gap-2">
              <button
                onClick={handleBulkApprove}
                disabled={processing}
                className="px-3 py-1.5 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-white font-semibold rounded-lg text-xs transition-colors cursor-pointer flex items-center gap-1.5 shadow-md shadow-emerald-500/20"
              >
                <CheckCircle size={13} />
                <span>নির্বাচিত অনুমোদন ({selectedIds.length} টি)</span>
              </button>
              <button
                onClick={handleBulkReject}
                disabled={processing}
                className="px-3 py-1.5 bg-rose-500 hover:bg-rose-400 disabled:opacity-50 text-white font-semibold rounded-lg text-xs transition-colors cursor-pointer flex items-center gap-1.5 shadow-md shadow-rose-500/20"
              >
                <XCircle size={13} />
                <span>নির্বাচিত বাতিল ({selectedIds.length} টি)</span>
              </button>
            </div>
          )}
        </div>

        <div className="text-xs text-slate-300 flex items-center gap-3">
          <span>পেন্ডিং এন্ট্রি: <strong className="text-amber-400">{requests.length} টি</strong></span>
          <span>মোট কোয়ান্টিটি: <strong className="text-emerald-400">{totalPendingQty.toLocaleString()} pcs</strong></span>
        </div>
      </div>

      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold text-slate-100 flex items-center gap-2">
            <Factory size={18} className="text-amber-400" />
            পেন্ডিং প্রোডাকশন অ্যাপ্রুভাল তালিকা
          </h3>
          <span className="text-xs text-slate-400">অনুমোদন দিলে প্রোডাকশন টেবিলে জমা হবে</span>
        </div>

        {loading ? (
          <div className="text-slate-400 p-4">ডাটা লোড হচ্ছে...</div>
        ) : (
          <div className="border border-white/6 rounded-2xl overflow-hidden bg-[#18223c]/75 backdrop-blur-md overflow-x-auto shadow-xl">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="bg-[#131b2e] border-b border-white/6">
                  <th className="py-3.5 px-3 text-center w-10">
                    <button
                      type="button"
                      onClick={toggleSelectAll}
                      className="text-slate-400 hover:text-sky-400 transition-colors cursor-pointer"
                      title="সবগুলো নির্বাচন করুন"
                    >
                      {requests.length > 0 && selectedIds.length === requests.length ? (
                        <CheckSquare size={16} className="text-sky-400" />
                      ) : (
                        <Square size={16} />
                      )}
                    </button>
                  </th>
                  <th className="py-3.5 px-4 text-slate-300 font-semibold">তারিখ</th>
                  <th className="py-3.5 px-4 text-slate-300 font-semibold">সেকশন</th>
                  <th className="py-3.5 px-4 text-slate-300 font-semibold">স্টাইল ও বায়ার</th>
                  <th className="py-3.5 px-4 text-slate-300 font-semibold">প্রসেস</th>
                  <th className="py-3.5 px-4 text-slate-300 font-semibold">কার্ড নং ও ইমপ্লয়ী</th>
                  <th className="py-3.5 px-4 text-emerald-400 font-semibold">কোয়ান্টিটি</th>
                  <th className="py-3.5 px-4 text-slate-300 font-semibold">স্ট্যাটাস</th>
                  <th className="py-3.5 px-4 text-slate-300 font-semibold text-center">অ্যাকশন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/6">
                {requests.length === 0 ? (
                  <tr>
                    <td colSpan="9" className="text-center py-10 text-slate-500">
                      কোন পেন্ডিং প্রোডাকশন এন্ট্রি পাওয়া যায়নি
                    </td>
                  </tr>
                ) : (
                  requests.map((item) => {
                    const isSelected = selectedIds.includes(item.id);
                    return (
                      <tr
                        key={item.id}
                        className={`transition-colors ${isSelected ? 'bg-sky-500/10' : 'hover:bg-white/2'}`}
                      >
                        <td className="py-3.5 px-3 text-center">
                          <button
                            type="button"
                            onClick={() => toggleSelect(item.id)}
                            className="text-slate-400 hover:text-sky-400 transition-colors cursor-pointer"
                          >
                            {isSelected ? (
                              <CheckSquare size={16} className="text-sky-400" />
                            ) : (
                              <Square size={16} />
                            )}
                          </button>
                        </td>
                        <td className="py-3.5 px-4 text-slate-300 whitespace-nowrap">
                          {item.production_date ? new Date(item.production_date).toLocaleDateString('en-GB') : '—'}
                        </td>
                        <td className="py-3.5 px-4 font-semibold text-slate-200">
                          {item.section?.name || '—'}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="flex flex-col gap-0.5">
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-bold bg-sky-500/10 text-sky-400 border border-sky-500/20 w-fit">
                              {item.style?.style_no || '—'}
                            </span>
                            {item.style?.buyer?.name && (
                              <span className="text-[11px] text-slate-400">{item.style.buyer.name}</span>
                            )}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-slate-300">
                          {item.process?.process_name || '—'}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="flex flex-col">
                            <span className="font-bold text-sky-300 text-xs">{item.employee?.card_no || '—'}</span>
                            <span className="text-xs text-slate-300">{item.employee?.name || '—'}</span>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-emerald-400 font-extrabold text-base whitespace-nowrap">
                          {Number(item.quantity || 0).toLocaleString()} pcs
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-xs font-bold uppercase tracking-wider bg-amber-500/10 text-amber-400 border border-amber-500/20">
                            <Clock size={12} />
                            {item.status}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <div className="flex gap-2 justify-center">
                            <button
                              onClick={() => handleApprove(item.id)}
                              disabled={processing}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-white font-semibold text-xs shadow-md shadow-emerald-500/20 transition-colors cursor-pointer"
                            >
                              <CheckCircle size={13} />
                              <span>অনুমোদন</span>
                            </button>
                            <button
                              onClick={() => handleReject(item.id)}
                              disabled={processing}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 disabled:opacity-50 text-rose-400 font-semibold text-xs transition-colors cursor-pointer"
                            >
                              <XCircle size={13} />
                              <span>বাতিল</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
