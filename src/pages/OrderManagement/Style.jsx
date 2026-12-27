import React, { useState, useEffect } from 'react';
import { Tag, Edit, Trash2, XCircle, Search, AlertCircle, ChevronDown, RotateCcw, X } from 'lucide-react';
import toast from 'react-hot-toast';

export default function Style({ token }) {
  const [styles, setStyles] = useState([]);
  const [buyers, setBuyers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);

  const [styleNo, setStyleNo] = useState('');
  const [buyerId, setBuyerId] = useState('');
  const [status, setStatus] = useState('Active');

  const [editingId, setEditingId] = useState(null);
  const [formError, setFormError] = useState('');

  // Table Filter States
  const [filterBuyer, setFilterBuyer] = useState('');
  const [filterStatus, setFilterStatus] = useState('Active');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    // Default style data load is disabled; styles load only on explicit Search click
    fetchBuyers();
  }, [token]);

  const fetchBuyers = () => {
    fetch('http://localhost:5000/api/buyers', {
      headers: { 'Authorization': `Bearer ${token}` }
    })
      .then(res => res.json())
      .then(data => {
        const list = Array.isArray(data) ? data : [];
        list.sort((a, b) => (a.name || '').localeCompare(b.name || '', undefined, { numeric: true, sensitivity: 'base' }));
        setBuyers(list);
      })
      .catch(err => console.error('Error fetching buyers:', err));
  };

  const fetchStyles = (
    buyerVal = filterBuyer,
    statusVal = filterStatus,
    searchVal = searchQuery
  ) => {
    setLoading(true);
    setHasSearched(true);
    const params = new URLSearchParams();
    params.append('limit', '200');
    if (buyerVal && String(buyerVal).trim() !== '') params.append('buyer_id', String(buyerVal).trim());
    if (statusVal && statusVal.trim() !== '') params.append('status', statusVal.trim());
    if (searchVal && searchVal.trim() !== '') params.append('search', searchVal.trim());

    const qs = params.toString();
    const url = `http://localhost:5000/api/styles${qs ? `?${qs}` : ''}`;

    fetch(url, {
      headers: { 'Authorization': `Bearer ${token}` }
    })
      .then(res => res.json())
      .then(data => {
        setStyles(Array.isArray(data) ? data : []);
        setLoading(false);
      })
      .catch(err => {
        console.error('Error fetching styles:', err);
        setLoading(false);
      });
  };

  const handleSearchSubmit = (e) => {
    if (e) e.preventDefault();
    fetchStyles(filterBuyer, filterStatus, searchQuery);
    toast.success('ডাটাবেজ থেকে স্টাইল ডাটা লোড করা হচ্ছে...', { id: 'style-search' });
  };

  const handleResetSearch = () => {
    setFilterBuyer('');
    setFilterStatus('Active');
    setSearchQuery('');
    setStyles([]);
    setHasSearched(false);
    toast.success('ফিল্টার রিসেট করা হয়েছে!');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!styleNo || !buyerId) {
      const errMsg = 'অনুগ্রহ করে বায়ার এবং স্টাইল নম্বর উভয় ঘর পূরণ করুন!';
      setFormError(errMsg);
      toast.error(errMsg);
      return;
    }

    const sNo = styleNo.trim();
    const bId = parseInt(buyerId);

    // Front-end duplicate check
    const isDup = styles.some(item =>
      item.buyer_id === bId &&
      item.style_no &&
      item.style_no.trim().toLowerCase() === sNo.toLowerCase() &&
      (editingId === null || item.id !== editingId)
    );

    if (isDup) {
      const dupMsg = 'ডুপ্লিকেট এন্ট্রি সম্ভব নয়! এই বায়ারের জন্য এই স্টাইল নম্বরটি ইতোমধ্যে বিদ্যমান রয়েছে।';
      setFormError(dupMsg);
      toast.error(dupMsg);
      return;
    }

    const payload = {
      style_no: sNo,
      buyer_id: bId,
      status
    };

    try {
      if (editingId !== null) {
        const res = await fetch(`http://localhost:5000/api/styles/${editingId}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Failed to update style');

        toast.success('স্টাইল তথ্য সফলভাবে আপডেট করা হয়েছে!');
        setEditingId(null);
      } else {
        const res = await fetch('http://localhost:5000/api/styles', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Failed to save style');

        toast.success('নতুন স্টাইল সফলভাবে যুক্ত করা হয়েছে!');
      }

      setStyleNo('');
      setBuyerId('');
      setStatus('Active');
      setFormError('');
      if (hasSearched) {
        fetchStyles(filterBuyer, filterStatus, searchQuery);
      }
    } catch (err) {
      setFormError(err.message);
      toast.error(err.message);
    }
  };

  const handleEdit = (styleItem) => {
    setEditingId(styleItem.id);
    setFormError('');
    setStyleNo(styleItem.style_no || '');
    setBuyerId(styleItem.buyer_id || '');
    setStatus(styleItem.status || 'Active');
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setFormError('');
    setStyleNo('');
    setBuyerId('');
    setStatus('Active');
  };

  const handleDelete = (id) => {
    if (window.confirm('আপনি কি এই স্টাইলটি ডিলিট করতে চান?')) {
      fetch(`http://localhost:5000/api/styles/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      })
        .then(async res => {
          const data = await res.json();
          if (!res.ok) throw new Error(data.message || 'Failed to delete style');
          return data;
        })
        .then(() => {
          toast.success('স্টাইল রেকর্ড সফলভাবে ডিলিট করা হয়েছে!');
          if (hasSearched) {
            fetchStyles(filterBuyer, filterStatus, searchQuery);
          }
          if (editingId === id) {
            handleCancelEdit();
          }
        })
        .catch(err => toast.error(err.message));
    }
  };

  const getStatusBadge = (status) => {
    if (status === 'Active') {
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
          Active
        </span>
      );
    }
    if (status === 'Closed') {
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-red-500/10 text-red-400 border border-red-500/20">
          Closed
        </span>
      );
    }
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-amber-500/10 text-amber-400 border border-amber-500/20">
        {status}
      </span>
    );
  };

  return (
    <div className="space-y-6">

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
        {/* Style Entry Form */}
        <div className="lg:col-span-1 bg-[#18223c]/75 backdrop-blur-md border border-white/6 rounded-2xl p-6 shadow-xl w-full">
          <h3 className="text-lg font-semibold text-slate-100 mb-5 flex items-center gap-2">
            <Tag size={18} className="text-sky-400" />
            {editingId !== null ? 'স্টাইল সংশোধন করুন' : 'নতুন স্টাইল যুক্ত করুন'}
          </h3>

          {formError && (
            <div className="bg-rose-500/10 border border-rose-500/30 rounded-xl p-3 flex items-start gap-2.5 text-rose-300 text-xs mb-4">
              <AlertCircle size={16} className="shrink-0 mt-0.5 text-rose-400" />
              <span className="leading-relaxed">{formError}</span>
            </div>
          )}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">বায়ার *</label>
              <select
                className="w-full bg-[#0b0f19]/50 border border-white/6 rounded-lg py-2 px-3 text-slate-100 text-sm focus:outline-none focus:border-sky-500 transition-colors"
                value={buyerId}
                onChange={(e) => setBuyerId(e.target.value)}
                required
              >
                <option value="">Select Buyer</option>
                {buyers?.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">স্টাইল কোড / নম্বর *</label>
              <input
                type="text"
                className="w-full bg-[#0b0f19]/50 border border-white/6 rounded-lg py-2 px-3 text-slate-100 text-sm focus:outline-none focus:border-sky-500 transition-colors"
                value={styleNo}
                onChange={(e) => setStyleNo(e.target.value)}
                placeholder="ST-9902"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">স্ট্যাটাস</label>
              <select
                className="w-full bg-[#0b0f19]/50 border border-white/6 rounded-lg py-2 px-3 text-slate-100 text-sm focus:outline-none focus:border-sky-500 transition-colors"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                <option value="Active">Active</option>
                <option value="Closed">Closed</option>
              </select>
            </div>

            <div className="flex gap-3 pt-2">
              <button type="submit" className="flex-1 bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white font-medium py-2 px-4 rounded-lg shadow-lg shadow-sky-500/10 transition-colors duration-200 cursor-pointer text-center text-sm">
                {editingId !== null ? 'হালনাগাদ (Update)' : 'স্টাইল যুক্ত করুন'}
              </button>
              {editingId !== null && (
                <button
                  type="button"
                  onClick={handleCancelEdit}
                  className="bg-white/5 border border-white/6 hover:bg-white/10 text-slate-300 font-medium py-2 px-4 rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-1.5 text-sm"
                >
                  <XCircle size={16} />
                  <span>বাতিল</span>
                </button>
              )}
            </div>
          </form>
        </div>

        {/* Style Table List */}
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-[#18223c]/75 backdrop-blur-md p-4 border border-white/6 rounded-2xl shadow-xl space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-white/5">
              <div className="flex items-center gap-3">
                <h3 className="text-base font-bold text-slate-100 whitespace-nowrap">চলমান স্টাইল তালিকা</h3>
                <span className="text-xs text-sky-400 bg-sky-500/10 border border-sky-500/20 px-2.5 py-1 rounded-full font-medium">
                  {!hasSearched
                    ? 'ডাটা সার্চ পেন্ডিং'
                    : styles.length >= 200
                      ? `প্রাপ্ত রেকর্ড: ${styles.length} টি (সর্বোচ্চ ২০০)`
                      : `প্রাপ্ত রেকর্ড: ${styles.length} টি`}
                </span>
              </div>
              {(filterBuyer || filterStatus || searchQuery || hasSearched) && (
                <button
                  type="button"
                  onClick={handleResetSearch}
                  className="text-xs text-rose-400 hover:text-rose-300 flex items-center gap-1.5 cursor-pointer transition-colors font-medium bg-rose-500/10 hover:bg-rose-500/20 px-2.5 py-1 rounded-xl border border-rose-500/20 self-start sm:self-auto"
                >
                  <RotateCcw size={12} />
                  <span>ফিল্টার রিসেট</span>
                </button>
              )}
            </div>

            {/* Filter-wise Search Bar */}
            <form onSubmit={handleSearchSubmit} className="flex flex-wrap items-center gap-2">
              {/* Buyer Filter */}
              <div className="relative flex items-center bg-[#0b0f19]/70 border border-white/10 rounded-xl px-2.5 py-1.5 text-xs shrink-0 hover:border-sky-500/40 transition-colors">
                <select
                  value={filterBuyer}
                  onChange={(e) => setFilterBuyer(e.target.value)}
                  className="bg-transparent text-slate-100 text-xs focus:outline-none cursor-pointer font-medium pr-5 appearance-none max-w-[150px] truncate"
                  title="বায়ার ফিল্টার করুন"
                >
                  <option value="" className="bg-[#131b2e] text-slate-300">সকল বায়ার</option>
                  {buyers?.map((b) => (
                    <option key={b.id} value={b.id} className="bg-[#131b2e] text-slate-100">
                      {b.name}
                    </option>
                  ))}
                </select>
                <ChevronDown size={12} className="text-slate-400 pointer-events-none absolute right-2 top-1/2 -translate-y-1/2" />
              </div>

              {/* Status Filter */}
              <div className="relative flex items-center bg-[#0b0f19]/70 border border-white/10 rounded-xl px-2.5 py-1.5 text-xs shrink-0 hover:border-sky-500/40 transition-colors">
                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  className="bg-transparent text-slate-100 text-xs focus:outline-none cursor-pointer font-medium pr-5 appearance-none"
                  title="অবস্থা ফিল্টার করুন"
                >
                  <option value="Active" className="bg-[#131b2e] text-emerald-400">Active</option>
                  <option value="Inactive" className="bg-[#131b2e] text-rose-400">Inactive</option>
                  <option value="Running" className="bg-[#131b2e] text-slate-100">Running</option>
                  <option value="Closed" className="bg-[#131b2e] text-slate-100">Closed</option>
                  <option value="" className="bg-[#131b2e] text-slate-300">সকল অবস্থা</option>
                </select>
                <ChevronDown size={12} className="text-slate-400 pointer-events-none absolute right-2 top-1/2 -translate-y-1/2" />
              </div>

              {/* Search Input */}
              <div className="relative flex-1 min-w-[160px]">
                <input
                  type="text"
                  className="w-full bg-[#0b0f19]/70 border border-white/10 rounded-xl py-1.5 pl-8 pr-7 text-slate-100 text-xs focus:outline-none focus:border-sky-500 transition-all placeholder:text-slate-500"
                  placeholder="স্টাইল নম্বর, বায়ার বা অবস্থা..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-rose-400 transition-colors p-0.5 cursor-pointer"
                    title="সার্চ ক্লিয়ার করুন"
                  >
                    <X size={12} />
                  </button>
                )}
              </div>

              {/* Search Button */}
              <button
                type="submit"
                disabled={loading}
                className="bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 disabled:opacity-60 text-white font-semibold px-3.5 py-1.5 rounded-xl text-xs flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 shadow-md shadow-sky-500/20"
              >
                {loading ? (
                  <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <Search size={13} />
                )}
                <span>{loading ? 'লোড হচ্ছে...' : 'সার্চ'}</span>
              </button>
            </form>
          </div>

          {loading ? (
            <div className="flex flex-col items-center justify-center p-12 bg-[#18223c]/50 border border-white/6 rounded-2xl text-slate-400 gap-2.5 shadow-xl">
              <div className="w-7 h-7 border-2 border-sky-400/20 border-t-sky-400 rounded-full animate-spin" />
              <span className="text-xs">ডাটাবেজ থেকে স্টাইল লোড করা হচ্ছে...</span>
            </div>
          ) : (
            <div className="border border-white/6 rounded-2xl overflow-hidden bg-[#18223c]/75 backdrop-blur-md overflow-x-auto shadow-xl">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="bg-[#131b2e] border-b border-white/6">
                    <th className="py-2 px-3 text-slate-300 font-semibold">ক্রমিক</th>
                    <th className="py-2 px-3 text-slate-300 font-semibold">স্টাইল নম্বর</th>
                    <th className="py-2 px-3 text-slate-300 font-semibold">বায়ার</th>
                    <th className="py-2 px-3 text-slate-300 font-semibold">অবস্থা</th>
                    <th className="py-2 px-3 text-slate-300 font-semibold text-center">অ্যাকশন</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/6">
                  {!hasSearched ? (
                    <tr>
                      <td colSpan="5" className="text-center py-14 text-slate-400">
                        <div className="flex flex-col items-center justify-center gap-3">
                          <div className="w-12 h-12 rounded-2xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-sky-400 shadow-lg shadow-sky-500/5">
                            <Search size={22} />
                          </div>
                          <div className="space-y-1">
                            <div className="text-sm font-semibold text-slate-200">
                              স্টাইল তালিকা দেখতে ফিল্টার নির্বাচন করে সার্চ করুন
                            </div>
                            <div className="text-xs text-slate-500 max-w-md mx-auto">
                              ডিফল্ট ডাটা লোড বন্ধ রাখা হয়েছে। বায়ার, অবস্থা বা স্টাইল নম্বর লিখে 'সার্চ' বাটনে ক্লিক করলে সেই অনুযায়ী ডাটা লোড হবে।
                            </div>
                          </div>
                        </div>
                      </td>
                    </tr>
                  ) : styles.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="text-center py-10 text-slate-400 space-y-2">
                        <div>কোন স্টাইল রেকর্ড খুঁজে পাওয়া যায়নি</div>
                        {(filterBuyer || filterStatus || searchQuery) && (
                          <button
                            type="button"
                            onClick={handleResetSearch}
                            className="text-xs text-sky-400 hover:underline cursor-pointer font-medium"
                          >
                            ফিল্টার রিসেট করুন
                          </button>
                        )}
                      </td>
                    </tr>
                  ) : (
                    styles.map((item, index) => (
                      <tr key={item.id} className="hover:bg-white/2 transition-colors">
                        <td className="py-1.5 px-3 text-slate-400">{index + 1}</td>
                        <td className="py-1.5 px-3"><strong className="text-sky-400">{item.style_no}</strong></td>
                        <td className="py-1.5 px-3 text-slate-200">{item.buyer_name || '—'}</td>
                        <td className="py-1.5 px-3">{getStatusBadge(item.status)}</td>
                        <td className="py-1.5 px-3">
                          <div className="flex gap-1.5 justify-center">
                            <button
                              onClick={() => handleEdit(item)}
                              className="inline-flex items-center justify-center w-7 h-7 border border-white/6 rounded-lg text-slate-300 hover:bg-white/5 transition-colors cursor-pointer"
                              title="সম্পাদনা করুন"
                            >
                              <Edit size={13} />
                            </button>
                            <button
                              onClick={() => handleDelete(item.id)}
                              className="inline-flex items-center justify-center w-7 h-7 border border-red-500/10 rounded-lg text-red-400 hover:bg-red-500/5 transition-colors cursor-pointer"
                              title="ডিলিট করুন"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
