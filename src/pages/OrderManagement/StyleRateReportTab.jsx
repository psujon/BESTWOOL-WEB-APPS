import React, { useState, useEffect, useMemo } from 'react';
import { BarChart3, RotateCcw, Search, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';

export default function StyleRateReportTab({
  token,
  departments,
  sections,
  styles,
  formatDate,
  SearchableSelect
}) {
  const [reportDepartmentId, setReportDepartmentId] = useState('');
  const [reportSectionId, setReportSectionId] = useState('');
  const [reportStyleId, setReportStyleId] = useState('');
  const [reportProcessId, setReportProcessId] = useState('');
  const [reportProcesses, setReportProcesses] = useState([]);
  const [styleReportData, setStyleReportData] = useState(null);
  const [loadingStyleReport, setLoadingStyleReport] = useState(false);
  const [reportHasSearched, setReportHasSearched] = useState(false);

  const reportFilteredSections = useMemo(() => {
    if (!reportDepartmentId) return [];
    return sections
      .filter(s => String(s.department_id) === String(reportDepartmentId))
      .sort((a, b) => (a.name || '').localeCompare(b.name || '', undefined, { numeric: true, sensitivity: 'base' }));
  }, [sections, reportDepartmentId]);

  const activeStyleOptions = useMemo(() => (
    (styles || [])
      .filter(st => !st.status || st.status === 'Active' || st.status === 'Running')
      .map(st => ({
        id: st.id,
        label: st.style_no,
        sublabel: ''
      }))
  ), [styles]);

  useEffect(() => {
    if (!token || (!reportSectionId && !reportStyleId)) {
      setReportProcesses([]);
      return;
    }
    const params = new URLSearchParams();
    if (reportSectionId) params.append('section_id', reportSectionId);
    if (reportStyleId) params.append('style_id', reportStyleId);
    params.append('status', 'Active');

    fetch(`/api/processes?${params.toString()}`, {
      headers: { 'Authorization': `Bearer ${token}`, 'Cache-Control': 'no-cache' }
    })
      .then(res => res.json())
      .then(data => {
        const list = Array.isArray(data) ? data : (Array.isArray(data?.data) ? data.data : []);
        setReportProcesses(list);
      })
      .catch(err => console.error('Error loading report processes:', err));
  }, [reportSectionId, reportStyleId, token]);

  const fetchStyleRateReport = async (
    stId = reportStyleId,
    deptId = reportDepartmentId,
    secId = reportSectionId,
    procId = reportProcessId
  ) => {
    if (!stId) {
      toast.error('অনুগ্রহ করে একটি একটিভ স্টাইল সিলেক্ট করুন!');
      return;
    }
    setLoadingStyleReport(true);
    setReportHasSearched(true);
    try {
      const params = new URLSearchParams();
      if (deptId) params.append('department_id', deptId);
      if (secId) params.append('section_id', secId);
      if (procId) params.append('process_id', procId);
      const qs = params.toString() ? `?${params.toString()}` : '';
      const res = await fetch(`/api/rate-increments/style-report/${stId}${qs}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Cache-Control': 'no-cache'
        }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'স্টাইল রিপোর্ট লোড করতে ব্যর্থ হয়েছে');
      setStyleReportData(data);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoadingStyleReport(false);
    }
  };

  const handleStyleReportSearch = (e) => {
    if (e) e.preventDefault();
    fetchStyleRateReport(reportStyleId, reportDepartmentId, reportSectionId, reportProcessId);
  };

  const handleResetStyleReport = () => {
    setReportDepartmentId('');
    setReportSectionId('');
    setReportStyleId('');
    setReportProcessId('');
    setReportProcesses([]);
    setStyleReportData(null);
    setReportHasSearched(false);
  };

  return (
    <div className="space-y-5">
      {/* Style Report Selector Bar */}
      <div className="relative z-30 bg-[#18223c]/75 backdrop-blur-md border border-white/6 rounded-2xl p-5 shadow-xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/6 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-500/15 border border-emerald-500/25 text-emerald-400 flex items-center justify-center">
              <BarChart3 size={16} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-100">স্টাইলভিত্তিক রেট ও ইনক্রিমেন্ট রিপোর্ট (Style Rate History)</h3>
              <p className="text-[11px] text-slate-400">যেকোনো স্টাইল সিলেক্ট করলে তার বর্তমান রেট এবং পিছনের সকল রেট বৃদ্ধি ক্রমানুযায়ী দেখতে পাবেন</p>
            </div>
          </div>
          {(reportDepartmentId || reportSectionId || reportStyleId || reportProcessId || reportHasSearched) && (
            <button
              type="button"
              onClick={handleResetStyleReport}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 text-rose-300 text-xs font-semibold cursor-pointer"
            >
              <RotateCcw size={12} />
              <span>ফিল্টার রিসেট</span>
            </button>
          )}
        </div>

        <form onSubmit={handleStyleReportSearch} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          {/* 1. Department */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">ডিপার্টমেন্ট (Department)</label>
            <select
              value={reportDepartmentId}
              onChange={(e) => {
                setReportDepartmentId(e.target.value);
                setReportSectionId('');
                setReportProcessId('');
              }}
              className="w-full bg-[#0b0f19]/60 border border-white/10 rounded-lg py-2 px-3 text-slate-100 text-xs focus:outline-none focus:border-emerald-500"
            >
              <option value="" className="bg-[#131b2e]">-- সকল ডিপার্টমেন্ট --</option>
              {departments.map(d => (
                <option key={d.id} value={d.id} className="bg-[#131b2e]">{d.name}</option>
              ))}
            </select>
          </div>

          {/* 2. Section (Department-wise) */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">সেকশন (Section)</label>
            <select
              value={reportSectionId}
              disabled={!reportDepartmentId}
              onChange={(e) => {
                setReportSectionId(e.target.value);
                setReportProcessId('');
              }}
              className="w-full bg-[#0b0f19]/60 border border-white/10 rounded-lg py-2 px-3 text-slate-100 text-xs focus:outline-none focus:border-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <option value="" className="bg-[#131b2e]">
                {!reportDepartmentId ? '-- প্রথমে ডিপার্টমেন্ট --' : '-- সকল সেকশন --'}
              </option>
              {reportFilteredSections.map(s => (
                <option key={s.id} value={s.id} className="bg-[#131b2e]">{s.name}</option>
              ))}
            </select>
          </div>

          {/* 3. Active Style */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              একটিভ স্টাইল (Active Style) <span className="text-rose-400">*</span>
            </label>
            <SearchableSelect
              options={activeStyleOptions}
              value={reportStyleId}
              onChange={(val) => {
                setReportStyleId(val);
                setReportProcessId('');
              }}
              placeholder="একটিভ স্টাইল খুঁজুন..."
            />
          </div>

          {/* 4. Process */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">প্রসেস (Process)</label>
            <select
              value={reportProcessId}
              disabled={!reportSectionId && !reportStyleId}
              onChange={(e) => setReportProcessId(e.target.value)}
              className="w-full bg-[#0b0f19]/60 border border-white/10 rounded-lg py-2 px-3 text-slate-100 text-xs focus:outline-none focus:border-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <option value="" className="bg-[#131b2e]">
                {!reportSectionId && !reportStyleId ? '-- স্টাইল/সেকশন সিলেক্ট করুন --' : '-- সকল প্রসেস --'}
              </option>
              {reportProcesses.map(p => (
                <option key={p.id} value={p.id} className="bg-[#131b2e]">{p.process_name}</option>
              ))}
            </select>
          </div>

          {/* 5. Search Button */}
          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={loadingStyleReport || !reportStyleId}
              className="w-full inline-flex items-center justify-center gap-2 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold py-2 px-4 rounded-xl shadow-md shadow-emerald-500/20 transition-all cursor-pointer text-xs"
            >
              {loadingStyleReport ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Search size={14} />
              )}
              <span>{loadingStyleReport ? 'লোড হচ্ছে...' : 'সার্চ করুন'}</span>
            </button>
          </div>
        </form>
      </div>

      {!reportHasSearched ? (
        <div className="bg-[#18223c]/50 border border-white/6 rounded-2xl py-14 text-center text-slate-400 text-xs space-y-2">
          <BarChart3 size={28} className="mx-auto text-emerald-400/60" />
          <div className="text-sm font-semibold text-slate-200">রিপোর্ট দেখতে ফিল্টার নির্বাচন করে 'সার্চ করুন' বাটনে ক্লিক করুন</div>
          <div className="text-slate-500">একটিভ স্টাইল সিলেক্ট করে (ঐচ্ছিকভাবে ডিপার্টমেন্ট, সেকশন ও প্রসেস দিয়ে) সার্চ করলে বর্তমান রেট ও সকল রেট বৃদ্ধির হিস্টোরি দেখাবে</div>
        </div>
      ) : loadingStyleReport ? (
        <div className="bg-[#18223c]/50 border border-white/6 rounded-2xl py-14 flex items-center justify-center gap-2 text-slate-300 text-xs">
          <Loader2 size={18} className="animate-spin text-emerald-400" />
          <span>স্টাইল রেট রিপোর্ট লোড হচ্ছে...</span>
        </div>
      ) : styleReportData && (
        <div className="space-y-5">
          {/* Style Info Summary Strip */}
          <div className="bg-[#18223c]/80 border border-emerald-500/20 rounded-2xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 flex-wrap">
              <span className="px-3 py-1 rounded-xl bg-sky-500/15 border border-sky-500/30 text-sky-300 font-bold text-sm">
                {styleReportData.style.style_no}
              </span>
              <span className="text-xs text-slate-300">
                বায়ার: <strong className="text-slate-100">{styleReportData.style.buyer_name}</strong>
              </span>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${styleReportData.style.status === 'Active'
                ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                : 'bg-rose-500/15 text-rose-400 border-rose-500/30'
                }`}>
                {styleReportData.style.status}
              </span>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-300">
              <span>বর্তমান প্রসেস: <strong className="text-emerald-400">{styleReportData.currentRates.length}</strong> টি</span>
              <span>মোট ইনক্রিমেন্ট: <strong className="text-violet-400">{styleReportData.incrementTimeline.length}</strong> বার</span>
              <span>মোট রেট রেকর্ড: <strong className="text-sky-400">{styleReportData.rateHistory.length}</strong> টি</span>
            </div>
          </div>

          {/* 1. Current Effective Rates */}
          <div className="bg-[#18223c]/75 border border-white/6 rounded-2xl overflow-hidden shadow-xl">
            <div className="px-5 py-3 bg-[#131b2e] border-b border-white/6 flex items-center justify-between">
              <h4 className="text-xs font-bold text-emerald-400 uppercase tracking-wide">
                ১. বর্তমান কার্যকর রেট (Current Effective Rates)
              </h4>
              <span className="text-[11px] text-slate-400">{styleReportData.currentRates.length} টি প্রসেস</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="bg-[#0e1526] border-b border-white/6 text-slate-400">
                    <th className="py-2 px-3">ক্রমিক</th>
                    <th className="py-2 px-3">সেকশন</th>
                    <th className="py-2 px-3">প্রসেস</th>
                    <th className="py-2 px-3 text-right">বর্তমান রেট (BDT)</th>
                    <th className="py-2 px-3">সর্বশেষ কার্যকর তারিখ</th>
                    <th className="py-2 px-3 text-center">সক্রিয় ইনক্রিমেন্ট</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/6">
                  {styleReportData.currentRates.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="py-6 text-center text-slate-400">এই স্টাইলের কোনো পিস রেট পাওয়া যায়নি</td>
                    </tr>
                  ) : styleReportData.currentRates.map((cr, idx) => (
                    <tr key={`${cr.section_id}-${cr.process_id}`} className="hover:bg-white/[0.02]">
                      <td className="py-1.5 px-3 text-slate-400">{idx + 1}</td>
                      <td className="py-1.5 px-3 font-semibold text-slate-200">{cr.section_name}</td>
                      <td className="py-1.5 px-3 text-slate-200">{cr.process_name}</td>
                      <td className="py-1.5 px-3 text-right font-bold text-emerald-400">{cr.current_rate.toFixed(2)}</td>
                      <td className="py-1.5 px-3 text-slate-300">{formatDate(cr.effective_date)}</td>
                      <td className="py-1.5 px-3 text-center">
                        {cr.active_increments > 0 ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-violet-500/15 text-violet-300 border border-violet-500/30">
                            {cr.active_increments} বার
                          </span>
                        ) : (
                          <span className="text-slate-500">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* 2. Chronological Increment Timeline */}
          <div className="bg-[#18223c]/75 border border-violet-500/20 rounded-2xl overflow-hidden shadow-xl">
            <div className="px-5 py-3 bg-[#131b2e] border-b border-white/6 flex items-center justify-between">
              <h4 className="text-xs font-bold text-violet-400 uppercase tracking-wide">
                ২. ইনক্রিমেন্ট হিস্টোরি — ক্রমানুযায়ী (Increment Timeline)
              </h4>
              <span className="text-[11px] text-slate-400">{styleReportData.incrementTimeline.length} টি রেকর্ড</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="bg-[#0e1526] border-b border-white/6 text-slate-400">
                    <th className="py-2 px-3">ক্রমিক</th>
                    <th className="py-2 px-3">ব্যাচ</th>
                    <th className="py-2 px-3">সেকশন</th>
                    <th className="py-2 px-3">প্রসেস</th>
                    <th className="py-2 px-3">কার্যকর তারিখ</th>
                    <th className="py-2 px-3 text-right">পূর্বের রেট</th>
                    <th className="py-2 px-3 text-right">নতুন রেট</th>
                    <th className="py-2 px-3 text-right">বৃদ্ধি</th>
                    <th className="py-2 px-3 text-center">ইনক্রিমেন্ট</th>
                    <th className="py-2 px-3 text-center">অবস্থা</th>
                    <th className="py-2 px-3">নোট</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/6">
                  {styleReportData.incrementTimeline.length === 0 ? (
                    <tr>
                      <td colSpan="11" className="py-6 text-center text-slate-400">এই স্টাইলে এখনো কোনো রেট ইনক্রিমেন্ট করা হয়নি</td>
                    </tr>
                  ) : styleReportData.incrementTimeline.map((inc, idx) => (
                    <tr key={inc.id} className={`hover:bg-white/[0.02] ${inc.status === 'Reverted' ? 'opacity-60' : ''}`}>
                      <td className="py-1.5 px-3 text-slate-400">{idx + 1}</td>
                      <td className="py-1.5 px-3 font-bold text-violet-400">#{inc.batch_id}</td>
                      <td className="py-1.5 px-3 font-semibold text-slate-200">{inc.section_name}</td>
                      <td className="py-1.5 px-3 text-slate-200">{inc.process_name}</td>
                      <td className="py-1.5 px-3 text-slate-300">{formatDate(inc.effective_date)}</td>
                      <td className="py-1.5 px-3 text-right text-slate-300">{inc.old_rate.toFixed(2)}</td>
                      <td className="py-1.5 px-3 text-right font-bold text-emerald-400">{inc.new_rate.toFixed(2)}</td>
                      <td className="py-1.5 px-3 text-right font-semibold text-amber-400">
                        {inc.diff_amount >= 0 ? '+' : ''}{inc.diff_amount.toFixed(2)}
                      </td>
                      <td className="py-1.5 px-3 text-center font-semibold text-sky-300">
                        {inc.increment_value > 0 ? '+' : ''}{inc.increment_value}{inc.increment_type === 'PERCENT' ? '%' : ' ৳'}
                      </td>
                      <td className="py-1.5 px-3 text-center">
                        <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold border ${inc.status === 'Active'
                          ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                          : 'bg-rose-500/15 text-rose-400 border-rose-500/30'
                          }`}>
                          {inc.status}
                        </span>
                      </td>
                      <td className="py-1.5 px-3 text-slate-400 max-w-[160px] truncate" title={inc.note}>{inc.note || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* 3. All Chronological Piece Rate Records by Effective Date */}
          <div className="bg-[#18223c]/75 border border-white/6 rounded-2xl overflow-hidden shadow-xl">
            <div className="px-5 py-3 bg-[#131b2e] border-b border-white/6 flex items-center justify-between">
              <h4 className="text-xs font-bold text-sky-400 uppercase tracking-wide">
                ৩. সকল তারিখভিত্তিক রেট তালিকা — ক্রমানুযায়ী (All Effective Date Rates)
              </h4>
              <span className="text-[11px] text-slate-400">{styleReportData.rateHistory.length} টি রেকর্ড</span>
            </div>
            <div className="overflow-x-auto max-h-[380px] overflow-y-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 bg-[#0e1526] z-10">
                  <tr className="border-b border-white/6 text-slate-400">
                    <th className="py-2 px-3">ক্রমিক</th>
                    <th className="py-2 px-3">সেকশন</th>
                    <th className="py-2 px-3">প্রসেস</th>
                    <th className="py-2 px-3">কার্যকর তারিখ</th>
                    <th className="py-2 px-3 text-right">আগের তারিখ রেট</th>
                    <th className="py-2 px-3 text-right">রেট (BDT)</th>
                    <th className="py-2 px-3 text-right">পরিবর্তন</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/6">
                  {styleReportData.rateHistory.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="py-6 text-center text-slate-400">কোনো রেট রেকর্ড পাওয়া যায়নি</td>
                    </tr>
                  ) : styleReportData.rateHistory.map((rh, idx) => (
                    <tr key={rh.id} className="hover:bg-white/[0.02]">
                      <td className="py-1.5 px-3 text-slate-400">{idx + 1}</td>
                      <td className="py-1.5 px-3 font-semibold text-slate-200">{rh.section_name}</td>
                      <td className="py-1.5 px-3 text-slate-200">{rh.process_name}</td>
                      <td className="py-1.5 px-3 text-slate-300 font-medium">{formatDate(rh.effective_date)}</td>
                      <td className="py-1.5 px-3 text-right text-slate-400">
                        {rh.prev_rate !== null ? rh.prev_rate.toFixed(2) : '—'}
                      </td>
                      <td className="py-1.5 px-3 text-right font-bold text-emerald-400">{rh.rate.toFixed(2)}</td>
                      <td className="py-1.5 px-3 text-right font-semibold">
                        {rh.diff === null ? (
                          <span className="text-slate-500 text-[10px]">প্রাথমিক</span>
                        ) : rh.diff > 0 ? (
                          <span className="text-amber-400">+{rh.diff.toFixed(2)}</span>
                        ) : rh.diff < 0 ? (
                          <span className="text-rose-400">{rh.diff.toFixed(2)}</span>
                        ) : (
                          <span className="text-slate-500">0.00</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
