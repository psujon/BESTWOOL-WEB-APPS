import React, { useState, useEffect, useRef } from 'react';
import {
  Wallet, Eye, Play, FileText, FileSpreadsheet, Trash2, Search, ChevronDown, ChevronUp, X, Save, Loader2
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useUnit } from '../../context/UnitContext';

function getTodayStr() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getFirstOfMonthStr() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}-01`;
}

function formatDateDisplay(dateInput) {
  if (!dateInput) return '—';
  const str = typeof dateInput === 'string' ? dateInput.slice(0, 10) : '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    const [y, m, d] = str.split('-');
    return `${d}/${m}/${y}`;
  }
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return '—';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function formatProcessedTime(dateInput) {
  if (!dateInput) return '—';
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return '—';
  // Stored as local wall-clock digits in UTC
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const yyyy = d.getUTCFullYear();
  let hours = d.getUTCHours();
  const minutes = String(d.getUTCMinutes()).padStart(2, '0');
  const seconds = String(d.getUTCSeconds()).padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  return `${dd}/${mm}/${yyyy}, ${hours}:${minutes}:${seconds} ${ampm}`;
}

export default function SalaryProcess({ token }) {
  const { units, selectedUnitId, canSwitchUnit } = useUnit();
  const sheetRef = useRef(null);

  // Dropdown data
  const [departments, setDepartments] = useState([]);
  const [sections, setSections] = useState([]);
  const [blocks, setBlocks] = useState([]);

  // Filter / Process form state
  const [unitId, setUnitId] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [sectionId, setSectionId] = useState('');
  const [blockId, setBlockId] = useState('');
  const [cardNo, setCardNo] = useState('');
  const [startDate, setStartDate] = useState(getFirstOfMonthStr());
  const [endDate, setEndDate] = useState(getTodayStr());

  // Batches table state
  const [batches, setBatches] = useState([]);
  const [loadingBatches, setLoadingBatches] = useState(true);

  // Active salary sheet (Image 2)
  const [activeSheet, setActiveSheet] = useState(null);
  const [loadingSheet, setLoadingSheet] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [previewing, setPreviewing] = useState(false);

  // Search & expandable details (Image 3)
  const [workerSearch, setWorkerSearch] = useState('');
  const [expandedWorkers, setExpandedWorkers] = useState({});

  // Bonus / Deduction Modal state
  const [editModalItem, setEditModalItem] = useState(null);
  const [bonusForm, setBonusForm] = useState({
    attendance_bonus: 0,
    prod_bonus: 0,
    deduction: 0
  });
  const [savingBonus, setSavingBonus] = useState(false);

  // Default unitId to selectedUnitId or 1st available unit
  useEffect(() => {
    if (selectedUnitId && selectedUnitId !== 'ALL') {
      setUnitId(String(selectedUnitId));
    } else if (units && units.length > 0) {
      setUnitId(prev => prev || String(units[0].id));
    }
  }, [units, selectedUnitId]);

  const getHeaders = (overrideUnitId) => {
    const activeUnit = overrideUnitId !== undefined ? overrideUnitId : unitId;
    const h = {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    };
    if (activeUnit && activeUnit !== 'ALL') {
      h['x-unit-id'] = String(activeUnit);
    }
    return h;
  };

  // Load departments, sections, blocks, and processed salary batches when unitId changes
  useEffect(() => {
    if (!token || !unitId) return;
    const headers = getHeaders(unitId);

    fetch('http://localhost:5000/api/departments', { headers })
      .then(res => res.json())
      .then(data => setDepartments(Array.isArray(data) ? data : []))
      .catch(err => console.error('Error loading departments:', err));

    fetch('http://localhost:5000/api/sections', { headers })
      .then(res => res.json())
      .then(data => setSections(Array.isArray(data) ? data : []))
      .catch(err => console.error('Error loading sections:', err));

    fetch('http://localhost:5000/api/blocks', { headers })
      .then(res => res.json())
      .then(data => setBlocks(Array.isArray(data) ? data : []))
      .catch(err => console.error('Error loading blocks:', err));

    fetchBatches(unitId);
  }, [token, unitId]);

  const fetchBatches = (overrideUnitId) => {
    setLoadingBatches(true);
    fetch('http://localhost:5000/api/salary/batches', { headers: getHeaders(overrideUnitId) })
      .then(res => res.json())
      .then(data => {
        setBatches(Array.isArray(data) ? data : []);
        setLoadingBatches(false);
      })
      .catch(err => {
        console.error('Error loading salary batches:', err);
        setLoadingBatches(false);
      });
  };

  // Sections filtered by selected department
  const filteredSections = departmentId
    ? sections.filter(s => String(s.department_id) === String(departmentId))
    : [];

  // Blocks filtered by selected section
  const filteredBlocks = sectionId
    ? blocks.filter(b => String(b.section_id) === String(sectionId) || !b.section_id)
    : blocks;

  const scrollToSheet = () => {
    setTimeout(() => {
      sheetRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
  };

  // Preview Salary Sheet
  const handlePreview = async () => {
    if (!sectionId && !cardNo.trim()) {
      toast.error('অনুগ্রহ করে একটি সেকশন সিলেক্ট করুন অথবা সিঙ্গেল কার্ড নং লিখুন');
      return;
    }
    if (!startDate || !endDate) {
      toast.error('শুরুর তারিখ ও শেষ তারিখ নির্বাচন করুন');
      return;
    }

    setPreviewing(true);
    try {
      const res = await fetch('http://localhost:5000/api/salary/preview', {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({
          section_id: sectionId || null,
          block_id: blockId || null,
          card_no: cardNo.trim() || null,
          start_date: startDate,
          end_date: endDate
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'প্রিভিউ লোড করতে ব্যর্থ হয়েছে');

      setActiveSheet(data);
      setExpandedWorkers({});
      setWorkerSearch('');
      if (data.items.length === 0) {
        toast('নির্বাচিত তারিখ ও ফিল্টারে কোনো প্রোডাকশন ডাটা পাওয়া যায়নি', { icon: 'ℹ️' });
      } else {
        toast.success(`প্রিভিউ প্রস্তুত (${data.total_workers} জন ওয়ার্কার)`);
        scrollToSheet();
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setPreviewing(false);
    }
  };

  // Process & Save Salary Sheet (with duplicate confirmation & safe re-process)
  const handleProcessAndSave = async (overwrite = false) => {
    if (!sectionId && !cardNo.trim()) {
      toast.error('অনুগ্রহ করে একটি সেকশন সিলেক্ট করুন অথবা সিঙ্গেল কার্ড নং লিখুন');
      return;
    }
    if (!startDate || !endDate) {
      toast.error('শুরুর তারিখ ও শেষ তারিখ নির্বাচন করুন');
      return;
    }

    setProcessing(true);
    try {
      const res = await fetch('http://localhost:5000/api/salary/process', {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({
          section_id: sectionId || null,
          block_id: blockId || null,
          card_no: cardNo.trim() || null,
          start_date: startDate,
          end_date: endDate,
          overwrite: overwrite === true
        })
      });
      const data = await res.json();

      // If duplicate batch already exists, ask for confirmation to re-process/update
      if (res.status === 409 && data.alreadyExists) {
        setProcessing(false);
        const confirmed = window.confirm(data.message);
        if (confirmed) {
          return handleProcessAndSave(true);
        }
        return;
      }

      if (!res.ok) throw new Error(data.message || 'স্যালারী প্রসেস করতে ব্যর্থ হয়েছে');

      toast.success(data.message || 'স্যালারী সফলভাবে প্রসেস ও সংরক্ষণ করা হয়েছে!');
      fetchBatches();
      if (data.batch) {
        setActiveSheet({ ...data.batch, isPreview: false });
        setExpandedWorkers({});
        setWorkerSearch('');
        scrollToSheet();
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setProcessing(false);
    }
  };

  // View Saved Batch (Image 2)
  const handleViewBatch = async (batchId) => {
    setLoadingSheet(true);
    try {
      const res = await fetch(`http://localhost:5000/api/salary/batches/${batchId}`, {
        headers: getHeaders()
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'ব্যাচ লোড করতে ব্যর্থ হয়েছে');

      setActiveSheet({ ...data, isPreview: false });
      setExpandedWorkers({});
      setWorkerSearch('');
      scrollToSheet();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoadingSheet(false);
    }
  };

  // Delete Saved Batch
  const handleDeleteBatch = async (batchId) => {
    if (!window.confirm(`আপনি কি নিশ্চিতভাবে স্যালারী ব্যাচ #${batchId} মুছে ফেলতে চান?`)) return;
    try {
      const res = await fetch(`http://localhost:5000/api/salary/batches/${batchId}`, {
        method: 'DELETE',
        headers: getHeaders()
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'মুছে ফেলতে ব্যর্থ হয়েছে');

      toast.success(data.message || 'ব্যাচ মুছে ফেলা হয়েছে');
      setBatches(prev => prev.filter(b => b.id !== batchId));
      if (activeSheet && !activeSheet.isPreview && activeSheet.id === batchId) {
        setActiveSheet(null);
      }
    } catch (err) {
      toast.error(err.message);
    }
  };

  // Open Batch PDF
  const handleBatchPdf = (batchId) => {
    const unitQuery = unitId && unitId !== 'ALL' ? `&unit_id=${unitId}` : '';
    window.open(
      `http://localhost:5000/api/salary/batches/${batchId}/pdf?token=${encodeURIComponent(token)}${unitQuery}`,
      '_blank'
    );
  };

  // Download Batch Production Summary Excel (.xlsx)
  const handleBatchExcel = (batchId) => {
    const unitQuery = unitId && unitId !== 'ALL' ? `&unit_id=${unitId}` : '';
    const url = `http://localhost:5000/api/salary/batches/${batchId}/excel?token=${encodeURIComponent(token)}${unitQuery}`;
    window.open(url, '_blank');
    toast.success('এক্সেল (Production Summary) ডাউনলোড শুরু হয়েছে!');
  };

  // Open Section Summary PDF
  const handleSectionSummaryPdf = () => {
    const unitQuery = unitId && unitId !== 'ALL' ? `&unit_id=${unitId}` : '';
    const dateQuery = startDate && endDate ? `&start_date=${startDate}&end_date=${endDate}` : '';
    window.open(
      `http://localhost:5000/api/salary/summary-pdf?token=${encodeURIComponent(token)}${dateQuery}${unitQuery}`,
      '_blank'
    );
  };

  // Toggle Details Row (Image 3)
  const toggleWorkerDetails = (key) => {
    setExpandedWorkers(prev => ({
      ...prev,
      [key]: !prev[key]
    }));
  };

  // Open Bonus/Deduction Modal
  const openBonusModal = (item) => {
    if (activeSheet?.isPreview) {
      toast.error('বোনাস বা কর্তন যোগ করতে আগে "স্যালারী প্রসেস ও সংরক্ষণ করুন" বাটনে ক্লিক করে ব্যাচটি সংরক্ষণ করুন');
      return;
    }
    setEditModalItem(item);
    setBonusForm({
      attendance_bonus: item.attendance_bonus || 0,
      prod_bonus: item.prod_bonus || 0,
      deduction: item.deduction || 0
    });
  };

  // Save Bonus/Deduction
  const handleSaveBonus = async (e) => {
    e.preventDefault();
    if (!editModalItem) return;

    setSavingBonus(true);
    try {
      const res = await fetch(`http://localhost:5000/api/salary/items/${editModalItem.id}`, {
        method: 'PUT',
        headers: getHeaders(),
        body: JSON.stringify({
          attendance_bonus: Number(bonusForm.attendance_bonus) || 0,
          prod_bonus: Number(bonusForm.prod_bonus) || 0,
          deduction: Number(bonusForm.deduction) || 0
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'আপডেট করতে ব্যর্থ হয়েছে');

      toast.success(data.message || 'সফলভাবে আপডেট হয়েছে');

      // Update activeSheet items & total_salary
      setActiveSheet(prev => {
        if (!prev) return prev;
        return {
          ...prev,
          total_salary: data.batch_total_salary,
          items: prev.items.map(it => (it.id === data.item.id ? data.item : it))
        };
      });

      // Update batches list total_salary
      setBatches(prev =>
        prev.map(b => (b.id === editModalItem.batch_id ? { ...b, total_salary: data.batch_total_salary } : b))
      );

      setEditModalItem(null);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingBonus(false);
    }
  };

  // Filtered workers in Active Salary Sheet
  const filteredSheetItems = (activeSheet?.items || []).filter(item => {
    if (!workerSearch.trim()) return true;
    const q = workerSearch.trim().toLowerCase();
    return (
      String(item.card_no || '').toLowerCase().includes(q) ||
      String(item.employee_name || '').toLowerCase().includes(q) ||
      String(item.designation || '').toLowerCase().includes(q)
    );
  });

  // Totals for active sheet
  const sheetTotals = filteredSheetItems.reduce(
    (acc, item) => ({
      pcs: acc.pcs + (Number(item.total_pcs) || 0),
      wage: acc.wage + Math.round(Number(item.production_wage) || 0),
      att: acc.att + (Number(item.attendance_bonus) || 0),
      prod: acc.prod + (Number(item.prod_bonus) || 0),
      ded: acc.ded + (Number(item.deduction) || 0),
      net: acc.net + (Number(item.net_payment) || 0)
    }),
    { pcs: 0, wage: 0, att: 0, prod: 0, ded: 0, net: 0 }
  );

  return (
    <div className="space-y-6">
      {/* 1. Top Panel: স্যালারী প্রসেস প্যানেল (Salary Process) */}
      <div className="bg-[#131b2e]/90 border border-white/6 rounded-2xl p-6 shadow-xl">
        <div className="flex items-center gap-3.5 pb-4 mb-5 border-b border-white/6">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
            <Wallet size={20} />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-100">স্যালারী প্রসেস প্যানেল (Salary Process)</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              সেকশন, ব্লক ও তারিখ নির্বাচন করে প্রোডাকশন ও পিস রেট অনুযায়ী ওয়ার্কার স্যালারী শিট তৈরি করুন
            </p>
          </div>
        </div>

        {/* Filter Inputs Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 mb-5">
          {/* Unit (Spans 2 columns so full unit name is always completely visible) */}
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              ইউনিট (Unit) <span className="text-rose-400">*</span>
            </label>
            <select
              value={unitId}
              disabled={!canSwitchUnit}
              onChange={(e) => {
                setUnitId(e.target.value);
                setDepartmentId('');
                setSectionId('');
                setBlockId('');
              }}
              className="w-full bg-[#0b101d] border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-sky-500/60 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {units.map(u => (
                <option key={u.id} value={String(u.id)} className="bg-[#131b2e]">
                  {u.name}
                </option>
              ))}
            </select>
          </div>

          {/* Department */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              ডিপার্টমেন্ট (Department) <span className="text-rose-400">*</span>
            </label>
            <select
              value={departmentId}
              onChange={(e) => {
                setDepartmentId(e.target.value);
                setSectionId('');
                setBlockId('');
              }}
              className="w-full bg-[#0b101d] border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-sky-500/60 transition-colors"
            >
              <option value="">-- ডিপার্টমেন্ট সিলেক্ট করুন --</option>
              {departments.map(dept => (
                <option key={dept.id} value={dept.id} className="bg-[#131b2e]">
                  {dept.name}
                </option>
              ))}
            </select>
          </div>

          {/* Section */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              সেকশন (Section) <span className="text-rose-400">*</span>
            </label>
            <select
              value={sectionId}
              disabled={!departmentId}
              onChange={(e) => {
                setSectionId(e.target.value);
                setBlockId('');
              }}
              className="w-full bg-[#0b101d] border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-sky-500/60 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <option value="">
                {departmentId ? '-- সেকশন সিলেক্ট করুন --' : '-- আগে ডিপার্টমেন্ট সিলেক্ট করুন --'}
              </option>
              {filteredSections.map(sec => (
                <option key={sec.id} value={sec.id} className="bg-[#131b2e]">
                  {sec.name}
                </option>
              ))}
            </select>
          </div>

          {/* Block / Line */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              ব্লক / লাইন (Block / Line)
            </label>
            <select
              value={blockId}
              onChange={(e) => setBlockId(e.target.value)}
              className="w-full bg-[#0b101d] border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-sky-500/60 transition-colors"
            >
              <option value="">-- সকল ব্লক / লাইন --</option>
              {filteredBlocks.map(blk => (
                <option key={blk.id} value={blk.id} className="bg-[#131b2e]">
                  {blk.name}
                </option>
              ))}
            </select>
          </div>

          {/* Single Card No (Optional) */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              কার্ড নং (Single Card)
            </label>
            <input
              type="text"
              value={cardNo}
              onChange={(e) => setCardNo(e.target.value)}
              placeholder="ঐচ্ছিক (যেমন: M03)"
              className="w-full bg-[#0b101d] border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-sky-500/60 transition-colors"
            />
          </div>

          {/* Start Date */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              তারিখ (হতে) <span className="text-rose-400">*</span>
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full bg-[#0b101d] border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-sky-500/60 transition-colors [color-scheme:dark]"
            />
          </div>

          {/* End Date */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              তারিখ (পর্যন্ত) <span className="text-rose-400">*</span>
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full bg-[#0b101d] border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-sky-500/60 transition-colors [color-scheme:dark]"
            />
          </div>
        </div>

        {/* Action Buttons Row */}
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handlePreview}
            disabled={previewing || processing}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-sky-300 text-xs font-semibold transition-all cursor-pointer disabled:opacity-50"
          >
            {previewing ? <Loader2 size={15} className="animate-spin" /> : <Eye size={15} />}
            <span>প্রিভিউ দেখুন (Preview)</span>
          </button>

          <button
            type="button"
            onClick={() => handleProcessAndSave(false)}
            disabled={processing || previewing}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white text-xs font-bold shadow-lg shadow-emerald-500/20 transition-all cursor-pointer disabled:opacity-50"
          >
            {processing ? <Loader2 size={15} className="animate-spin" /> : <Play size={15} />}
            <span>স্যালারী প্রসেস ও সংরক্ষণ করুন</span>
          </button>

          <button
            type="button"
            onClick={handleSectionSummaryPdf}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-white text-xs font-bold shadow-lg shadow-orange-500/20 transition-all cursor-pointer"
          >
            <FileText size={15} />
            <span>সেকশন স্যালারী সামারী PDF</span>
          </button>
        </div>
      </div>

      {/* 2. Middle Panel: প্রসেসকৃত স্যালারী শিট তালিকা (Processed Salary Sheets) */}
      <div className="bg-[#131b2e]/90 border border-white/6 rounded-2xl overflow-hidden shadow-xl">
        <div className="px-6 py-4 border-b border-white/6 flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-100">
            প্রসেসকৃত স্যালারী শিট তালিকা (Processed Salary Sheets)
          </h3>
          <span className="px-3 py-1 rounded-full text-xs font-semibold bg-sky-500/10 text-sky-400 border border-sky-500/20">
            মোট ব্যাচ: {batches.length} টি
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#0e1526] border-b border-white/6 text-xs text-slate-400">
                <th className="py-3.5 px-4 font-semibold">ব্যাচ নং</th>
                <th className="py-3.5 px-4 font-semibold">সেকশন</th>
                <th className="py-3.5 px-4 font-semibold">ব্লক / লাইন</th>
                <th className="py-3.5 px-4 font-semibold">সময়কাল (তারিখ)</th>
                <th className="py-3.5 px-4 font-semibold text-right">ওয়ার্কার</th>
                <th className="py-3.5 px-4 font-semibold text-right">মোট পিস</th>
                <th className="py-3.5 px-4 font-semibold text-right">মোট স্যালারী (BDT)</th>
                <th className="py-3.5 px-4 font-semibold">প্রসেস সময়</th>
                <th className="py-3.5 px-4 font-semibold text-center">অ্যাকশন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/6">
              {loadingBatches ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-slate-400 text-xs">
                    স্যালারী ব্যাচ তালিকা লোড হচ্ছে...
                  </td>
                </tr>
              ) : batches.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-slate-400 text-xs">
                    এখনো কোনো স্যালারী ব্যাচ প্রসেস করা হয়নি। উপরে সেকশন ও তারিখ নির্বাচন করে প্রসেস করুন।
                  </td>
                </tr>
              ) : (
                batches.map(batch => {
                  const isSelected = activeSheet && !activeSheet.isPreview && activeSheet.id === batch.id;
                  return (
                    <tr
                      key={batch.id}
                      className={`hover:bg-white/[0.03] transition-colors ${isSelected ? 'bg-sky-500/[0.06]' : ''}`}
                    >
                      <td className="py-3.5 px-4 font-bold text-sky-400">#{batch.id}</td>
                      <td className="py-3.5 px-4 font-bold text-slate-100">{batch.section_name}</td>
                      <td className="py-3.5 px-4 text-slate-300 text-xs">{batch.block_name}</td>
                      <td className="py-3.5 px-4 text-slate-200 text-xs font-medium">
                        {formatDateDisplay(batch.start_date)} – {formatDateDisplay(batch.end_date)}
                      </td>
                      <td className="py-3.5 px-4 text-right text-slate-200 font-semibold text-xs">
                        {batch.total_workers} জন
                      </td>
                      <td className="py-3.5 px-4 text-right text-slate-200 font-semibold text-xs">
                        {Number(batch.total_pcs).toLocaleString()}
                      </td>
                      <td className="py-3.5 px-4 text-right text-emerald-400 font-bold text-sm">
                        ৳ {Number(batch.total_salary).toLocaleString()}
                      </td>
                      <td className="py-3.5 px-4 text-slate-400 text-xs">
                        {formatProcessedTime(batch.processed_date)}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleBatchExcel(batch.id)}
                            title="এক্সেল প্রোডাকশন সামারী ডাউনলোড করুন"
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-500/15 hover:bg-teal-500/25 border border-teal-500/30 text-teal-300 text-xs font-semibold transition-colors cursor-pointer"
                          >
                            <FileSpreadsheet size={13} />
                            <span>Excel</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleViewBatch(batch.id)}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-sky-300 text-xs font-semibold transition-colors cursor-pointer"
                          >
                            <Eye size={13} />
                            <span>দেখুন</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleBatchPdf(batch.id)}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-xs font-semibold transition-colors cursor-pointer"
                          >
                            <FileText size={13} />
                            <span>PDF</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDeleteBatch(batch.id)}
                            title="ব্যাচ মুছুন"
                            className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-rose-400 transition-colors cursor-pointer"
                          >
                            <Trash2 size={14} />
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
      </div>

      {/* 3. Active Salary Sheet Detail View (Image 2 & Image 3) */}
      {(loadingSheet || activeSheet) && (
        <div
          ref={sheetRef}
          className="bg-[#131b2e]/95 border border-white/8 rounded-2xl overflow-hidden shadow-2xl"
        >
          {loadingSheet ? (
            <div className="py-16 flex items-center justify-center gap-2 text-slate-300 text-sm">
              <Loader2 size={18} className="animate-spin text-sky-400" />
              <span>স্যালারী শিট লোড হচ্ছে...</span>
            </div>
          ) : (
            <>
              {/* Sheet Header Bar (Image 2) */}
              <div className="px-6 py-4 border-b border-white/6 flex flex-wrap items-center justify-between gap-4 bg-[#10182a]">
                <div className="flex flex-wrap items-center gap-3">
                  <h3 className="text-base font-bold text-slate-100">
                    {activeSheet.section_name} — স্যালারী শিট
                  </h3>

                  {activeSheet.isPreview ? (
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                      প্রিভিউ মোড (অসংরক্ষিত)
                    </span>
                  ) : (
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                      সংরক্ষিত ব্যাচ #{activeSheet.id}
                    </span>
                  )}

                  <span className="text-xs text-slate-400">
                    ব্লক: <strong className="text-slate-200">{activeSheet.block_name}</strong>
                    {' | '}
                    তারিখ:{' '}
                    <strong className="text-slate-200">
                      {formatDateDisplay(activeSheet.start_date)} – {formatDateDisplay(activeSheet.end_date)}
                    </strong>
                  </span>
                </div>

                <div className="flex items-center gap-2.5">
                  <div className="relative">
                    <Search
                      size={14}
                      className="text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    />
                    <input
                      type="text"
                      value={workerSearch}
                      onChange={(e) => setWorkerSearch(e.target.value)}
                      placeholder="কার্ড নং বা নাম খুঁজুন..."
                      className="bg-[#0b101d] border border-white/10 rounded-full pl-9 pr-4 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-sky-500/60 w-56"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => setActiveSheet(null)}
                    title="বন্ধ করুন"
                    className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
                  >
                    <X size={15} />
                  </button>
                </div>
              </div>

              {/* Worker Salary Table (Image 2 + Expandable Image 3) */}
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-[#0e1526] border-b border-white/6 text-xs text-slate-400">
                      <th className="py-3.5 px-4 font-semibold">ক্রমিক</th>
                      <th className="py-3.5 px-4 font-semibold">কার্ড নং</th>
                      <th className="py-3.5 px-4 font-semibold">কর্মীর নাম</th>
                      <th className="py-3.5 px-4 font-semibold">পদবী</th>
                      <th className="py-3.5 px-4 font-semibold">ব্লক</th>
                      <th className="py-3.5 px-4 font-semibold text-right">মোট পিস</th>
                      <th className="py-3.5 px-4 font-semibold text-right">প্রোডাকশন ওয়েজ</th>
                      <th className="py-3.5 px-4 font-semibold text-right">হাজিরা বোনাস</th>
                      <th className="py-3.5 px-4 font-semibold text-right">প্রোড. বোনাস</th>
                      <th className="py-3.5 px-4 font-semibold text-right">কর্তন</th>
                      <th className="py-3.5 px-4 font-semibold text-right">নেট পেমেন্ট</th>
                      <th className="py-3.5 px-4 font-semibold text-center">বিস্তারিত / এডিট</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/6">
                    {filteredSheetItems.length === 0 ? (
                      <tr>
                        <td colSpan={12} className="py-10 text-center text-slate-400 text-xs">
                          কোনো ওয়ার্কার পাওয়া যায়নি।
                        </td>
                      </tr>
                    ) : (
                      filteredSheetItems.map((item, idx) => {
                        const rowKey = item.id ? `item-${item.id}` : `emp-${item.employee_id}`;
                        const isExpanded = !!expandedWorkers[rowKey];

                        return (
                          <React.Fragment key={rowKey}>
                            <tr className={`hover:bg-white/[0.03] transition-colors ${isExpanded ? 'bg-white/[0.03]' : ''}`}>
                              <td className="py-3.5 px-4 text-slate-400 text-xs">{idx + 1}</td>
                              <td className="py-3.5 px-4">
                                <span className="inline-block px-2.5 py-0.5 rounded-md bg-sky-500/15 border border-sky-500/25 text-sky-300 font-bold text-xs">
                                  {item.card_no}
                                </span>
                              </td>
                              <td className="py-3.5 px-4 font-bold text-slate-100 text-xs">
                                {item.employee_name}
                              </td>
                              <td className="py-3.5 px-4 text-slate-300 text-xs">
                                {item.designation || '—'}
                              </td>
                              <td className="py-3.5 px-4 text-slate-300 text-xs">
                                {item.block_name || 'Nil'}
                              </td>
                              <td className="py-3.5 px-4 text-right font-bold text-slate-100 text-xs">
                                {Number(item.total_pcs).toLocaleString()}
                              </td>
                              <td className="py-3.5 px-4 text-right font-bold text-amber-400 text-xs">
                                {Math.round(Number(item.production_wage) || 0).toLocaleString()}
                              </td>
                              <td className="py-3.5 px-4 text-right text-slate-300 text-xs">
                                {Number(item.attendance_bonus).toFixed(2)}
                              </td>
                              <td className="py-3.5 px-4 text-right text-slate-300 text-xs">
                                {Number(item.prod_bonus).toFixed(2)}
                              </td>
                              <td className="py-3.5 px-4 text-right text-rose-400 text-xs">
                                {Number(item.deduction).toFixed(2)}
                              </td>
                              <td className="py-3.5 px-4 text-right font-bold text-emerald-400 text-sm">
                                ৳ {Number(item.net_payment).toLocaleString()}
                              </td>
                              <td className="py-3.5 px-4">
                                <div className="flex items-center justify-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => toggleWorkerDetails(rowKey)}
                                    className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${isExpanded
                                        ? 'bg-slate-700/80 border-slate-500/50 text-white'
                                        : 'bg-white/5 hover:bg-white/10 border-white/10 text-slate-200'
                                      }`}
                                  >
                                    {isExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                                    <span>বিবরণ</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => openBonusModal(item)}
                                    className="px-2.5 py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-sky-300 text-xs font-semibold transition-colors cursor-pointer"
                                  >
                                    বোনাস/কর্তন
                                  </button>
                                </div>
                              </td>
                            </tr>

                            {/* Expandable Breakdown Sub-Row (Image 3) */}
                            {isExpanded && (
                              <tr className="bg-[#0c1322]">
                                <td colSpan={12} className="px-6 py-4 border-t border-white/5">
                                  <div className="text-xs font-bold text-sky-400 mb-3">
                                    স্টাইল ও পিস রেট অনুযায়ী হিসাব ({item.card_no} — {item.employee_name}):
                                  </div>

                                  <div className="max-w-2xl overflow-x-auto">
                                    <table className="w-full text-left border-collapse text-xs">
                                      <thead>
                                        <tr className="border-b border-white/10 text-slate-400">
                                          <th className="py-2 pr-4 font-semibold">স্টাইল</th>
                                          <th className="py-2 px-4 font-semibold">প্রসেস</th>
                                          <th className="py-2 px-4 font-semibold text-right">পিস (Qty)</th>
                                          <th className="py-2 px-4 font-semibold text-right">রেট (BDT)</th>
                                          <th className="py-2 pl-4 font-semibold text-right">টাকা (Amount)</th>
                                        </tr>
                                      </thead>
                                      <tbody className="divide-y divide-white/[0.04]">
                                        {(item.details || []).length === 0 ? (
                                          <tr>
                                            <td colSpan={5} className="py-3 text-slate-500">
                                              কোনো বিস্তারিত তথ্য নেই
                                            </td>
                                          </tr>
                                        ) : (
                                          item.details.map((d, dIdx) => (
                                            <tr key={dIdx} className="hover:bg-white/[0.02]">
                                              <td className="py-2 pr-4 font-bold text-slate-100">{d.style_no}</td>
                                              <td className="py-2 px-4 text-slate-300">{d.process_name}</td>
                                              <td className="py-2 px-4 text-right text-slate-200 font-medium">
                                                {Number(d.qty).toLocaleString()}
                                              </td>
                                              <td className="py-2 px-4 text-right text-amber-400 font-semibold">
                                                {Number(d.rate).toFixed(2)}
                                              </td>
                                              <td className="py-2 pl-4 text-right text-emerald-400 font-bold">
                                                {Number(d.amount).toFixed(2)}
                                              </td>
                                            </tr>
                                          ))
                                        )}
                                      </tbody>
                                    </table>
                                  </div>
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        );
                      })
                    )}
                  </tbody>
                  {filteredSheetItems.length > 0 && (
                    <tfoot>
                      <tr className="bg-[#0e1526] border-t border-white/10 font-bold text-xs">
                        <td colSpan={5} className="py-3.5 px-4 text-right text-slate-300">
                          সর্বমোট ({filteredSheetItems.length} জন ওয়ার্কার):
                        </td>
                        <td className="py-3.5 px-4 text-right text-slate-100">
                          {sheetTotals.pcs.toLocaleString()}
                        </td>
                        <td className="py-3.5 px-4 text-right text-amber-400">
                          {Math.round(sheetTotals.wage).toLocaleString()}
                        </td>
                        <td className="py-3.5 px-4 text-right text-slate-200">
                          {sheetTotals.att.toFixed(2)}
                        </td>
                        <td className="py-3.5 px-4 text-right text-slate-200">
                          {sheetTotals.prod.toFixed(2)}
                        </td>
                        <td className="py-3.5 px-4 text-right text-rose-400">
                          {sheetTotals.ded.toFixed(2)}
                        </td>
                        <td className="py-3.5 px-4 text-right text-emerald-400 text-sm">
                          ৳ {sheetTotals.net.toLocaleString()}
                        </td>
                        <td />
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {/* Bonus / Deduction Edit Modal */}
      {editModalItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-[#131b2e] border border-white/10 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-white/6 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-100">বোনাস ও কর্তন এডিট করুন</h3>
                <p className="text-xs text-sky-400 mt-0.5">
                  {editModalItem.card_no} — {editModalItem.employee_name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditModalItem(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-white/5 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveBonus} className="p-6 space-y-4">
              <div className="flex items-center justify-between bg-[#0b101d] border border-white/6 rounded-xl px-4 py-3 text-xs">
                <span className="text-slate-400">প্রোডাকশন ওয়েজ:</span>
                <span className="font-bold text-amber-400 text-sm">
                  ৳ {Number(editModalItem.production_wage).toFixed(2)}
                </span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  হাজিরা বোনাস (Attendance Bonus)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={bonusForm.attendance_bonus}
                  onChange={(e) => setBonusForm(prev => ({ ...prev, attendance_bonus: e.target.value }))}
                  className="w-full bg-[#0b101d] border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-sky-500/60"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  প্রোড. বোনাস (Production Bonus)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={bonusForm.prod_bonus}
                  onChange={(e) => setBonusForm(prev => ({ ...prev, prod_bonus: e.target.value }))}
                  className="w-full bg-[#0b101d] border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-sky-500/60"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  কর্তন (Deduction)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={bonusForm.deduction}
                  onChange={(e) => setBonusForm(prev => ({ ...prev, deduction: e.target.value }))}
                  className="w-full bg-[#0b101d] border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-rose-300 focus:outline-none focus:border-rose-500/60"
                />
              </div>

              <div className="flex items-center justify-between bg-emerald-500/10 border border-emerald-500/20 rounded-xl px-4 py-3 text-xs">
                <span className="text-emerald-300 font-semibold">নতুন নেট পেমেন্ট (আনুমানিক):</span>
                <span className="font-bold text-emerald-400 text-base">
                  ৳ {Math.max(
                    0,
                    Math.round(
                      (Number(editModalItem.production_wage) || 0) +
                      (Number(bonusForm.attendance_bonus) || 0) +
                      (Number(bonusForm.prod_bonus) || 0) -
                      (Number(bonusForm.deduction) || 0)
                    )
                  ).toLocaleString()}
                </span>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditModalItem(null)}
                  className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 text-xs font-semibold cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={savingBonus}
                  className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white text-xs font-bold shadow-lg cursor-pointer disabled:opacity-50"
                >
                  {savingBonus ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                  <span>সংরক্ষণ করুন</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
