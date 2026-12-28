import React, { useState, useEffect, useRef, useMemo } from 'react';
import { DollarSign, Edit, Trash2, XCircle, Search, AlertCircle, ChevronDown, ChevronLeft, ChevronRight, X, Calendar, RotateCcw, Zap, CheckCircle, Loader2, Sparkles, Building2, Layers, Check, Save, TrendingUp, History, Eye, Undo2, BarChart3 } from 'lucide-react';
import toast from 'react-hot-toast';
import { useUnit } from '../../context/UnitContext';

function SearchableSelect({
  options = [],
  value,
  onChange,
  placeholder = 'Select...',
  required = false,
  compact = false
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const wrapperRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    function handleClickOutside(event) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  const selectedOption = useMemo(
    () => options.find((opt) => String(opt.id) === String(value)),
    [options, value]
  );

  const filteredOptions = useMemo(() => {
    const term = searchTerm.toLowerCase().trim();
    if (!term) return options;
    return options.filter((opt) => {
      const labelMatch = opt.label && String(opt.label).toLowerCase().includes(term);
      const subMatch = opt.sublabel && String(opt.sublabel).toLowerCase().includes(term);
      return labelMatch || subMatch;
    });
  }, [options, searchTerm]);

  const MAX_VISIBLE = 80;
  const visibleOptions = filteredOptions.slice(0, MAX_VISIBLE);

  return (
    <div className={`relative ${isOpen ? 'z-50' : 'z-10'}`} ref={wrapperRef}>
      <div className="relative">
        <input
          type="text"
          className={compact
            ? "w-full bg-[#0b0f19]/70 border border-white/10 rounded-xl py-1.5 px-2.5 pr-7 text-slate-100 text-xs focus:outline-none focus:border-sky-500 transition-colors cursor-pointer placeholder:text-slate-300 font-medium"
            : "w-full bg-[#0b0f19]/50 border border-white/6 rounded-lg py-2 px-3 pr-8 text-slate-100 text-sm focus:outline-none focus:border-sky-500 transition-colors cursor-pointer"}
          placeholder={placeholder}
          value={isOpen ? searchTerm : (selectedOption ? selectedOption.label : '')}
          onFocus={() => {
            setIsOpen(true);
            setSearchTerm('');
          }}
          onChange={(e) => {
            setSearchTerm(e.target.value);
            if (!isOpen) setIsOpen(true);
          }}
          required={required && !value}
        />
        {value ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onChange('');
              setSearchTerm('');
              setIsOpen(false);
            }}
            className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-rose-400 transition-colors p-0.5 rounded-full cursor-pointer"
            title="রিসেট করুন"
          >
            <X size={compact ? 12 : 14} />
          </button>
        ) : (
          <ChevronDown size={compact ? 12 : 14} className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
        )}
      </div>

      {isOpen && (
        <div className="absolute z-[9999] left-0 right-0 min-w-[200px] mt-1 max-h-60 overflow-y-auto bg-[#0f172a] border border-white/10 rounded-xl shadow-2xl backdrop-blur-xl py-1 divide-y divide-white/5">
          {visibleOptions.length > 0 ? (
            <>
              {visibleOptions.map((opt) => {
                const isSelected = String(opt.id) === String(value);
                return (
                  <div
                    key={opt.id}
                    onClick={() => {
                      onChange(opt.id);
                      setIsOpen(false);
                      setSearchTerm('');
                    }}
                    className={`px-3 py-2 text-xs cursor-pointer hover:bg-sky-500/20 hover:text-sky-200 transition-colors flex items-center justify-between ${isSelected ? 'bg-sky-500/20 text-sky-300 font-bold' : 'text-slate-200'
                      }`}
                  >
                    <span className="truncate">{opt.label}</span>
                    {opt.sublabel && (
                      <span className="text-[10px] text-slate-400 ml-2 shrink-0">{opt.sublabel}</span>
                    )}
                  </div>
                );
              })}
              {filteredOptions.length > MAX_VISIBLE && (
                <div className="px-3 py-2 text-[10px] text-sky-400/80 text-center bg-[#0b0f19]/60">
                  আরও {(filteredOptions.length - MAX_VISIBLE).toLocaleString()} টি স্টাইল আছে — টাইপ করে খুঁজুন
                </div>
              )}
            </>
          ) : (
            <div className="px-3 py-3 text-xs text-slate-500 text-center">
              কোনো ফলাফল পাওয়া যায়নি
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const getTodayDateString = () => {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const getCurrentMonthString = () => {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
};

const getItemMonthYear = (dateVal) => {
  if (!dateVal) return '';
  const d = new Date(dateVal);
  if (isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
};

const formatMonthDisplay = (monthYearStr) => {
  if (!monthYearStr) return '';
  const [year, month] = monthYearStr.split('-');
  const monthNamesBn = [
    'জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন',
    'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'
  ];
  const mIdx = parseInt(month, 10) - 1;
  return `${monthNamesBn[mIdx] || month} ${year}`;
};

const formatDate = (dateInput) => {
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
};

export default function PieceRate({ token }) {
  const { selectedUnitId } = useUnit();
  const [rates, setRates] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [sections, setSections] = useState([]);
  const [styles, setStyles] = useState([]);
  const [formProcesses, setFormProcesses] = useState([]);
  const [filterProcesses, setFilterProcesses] = useState([]);
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);

  // Server-side Pagination States
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(100);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  // Form Fields (left sidebar)
  const [departmentId, setDepartmentId] = useState('');
  const [sectionId, setSectionId] = useState('');
  const [styleId, setStyleId] = useState('');
  const [processId, setProcessId] = useState('');
  const [rate, setRate] = useState('');
  const [effectiveDate, setEffectiveDate] = useState(getTodayDateString());

  const [editingId, setEditingId] = useState(null);
  const [formError, setFormError] = useState('');

  // Table Inline Editing States
  const [inlineEditingId, setInlineEditingId] = useState(null);
  const [inlineRate, setInlineRate] = useState('');
  const [inlineDate, setInlineDate] = useState('');
  const [inlineSaving, setInlineSaving] = useState(false);

  // Table Bulk Edit Mode (All rows Rate column editable + Auto-Save + Manual Save All)
  const [bulkEditMode, setBulkEditMode] = useState(false);
  const [bulkRates, setBulkRates] = useState({});
  const [bulkRowStatus, setBulkRowStatus] = useState({});
  const [bulkSavingAll, setBulkSavingAll] = useState(false);
  const autoSaveTimersRef = useRef({});
  const bulkInputRefs = useRef({});

  // Clear pending auto-save timers on unmount
  useEffect(() => {
    return () => {
      Object.values(autoSaveTimersRef.current).forEach(t => clearTimeout(t));
    };
  }, []);

  // Current running month helper
  const currentRunningMonth = getCurrentMonthString();

  // Table Filter States: Date filter (Start Date & End Date), Department, Section, Style, Process, Search
  const [filterStartDate, setFilterStartDate] = useState(getTodayDateString());
  const [filterEndDate, setFilterEndDate] = useState(getTodayDateString());
  const [filterDepartment, setFilterDepartment] = useState('');
  const [filterSection, setFilterSection] = useState('');
  const [filterStyle, setFilterStyle] = useState('');
  const [filterProcess, setFilterProcess] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  // Bulk Production Rate Process States
  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
  const [bulkDepartmentId, setBulkDepartmentId] = useState('');
  const [bulkSectionId, setBulkSectionId] = useState('');
  const [bulkStartDate, setBulkStartDate] = useState(`${currentRunningMonth}-01`);
  const [bulkEndDate, setBulkEndDate] = useState(getTodayDateString());
  const [bulkProcessing, setBulkProcessing] = useState(false);
  const [bulkResult, setBulkResult] = useState(null);

  // Rate Increment & History Tab States
  const [activeTab, setActiveTab] = useState('rates'); // 'rates' | 'history'
  const [selectedRatesMap, setSelectedRatesMap] = useState(() => new Map());
  const [selectAllFiltered, setSelectAllFiltered] = useState(false);
  const [isIncModalOpen, setIsIncModalOpen] = useState(false);
  const [incModalRows, setIncModalRows] = useState([]);
  const [loadingIncModalRows, setLoadingIncModalRows] = useState(false);
  const [incType, setIncType] = useState('PERCENT'); // 'PERCENT' | 'FIXED'
  const [incValue, setIncValue] = useState('');
  const [incRounding, setIncRounding] = useState('TWO_DECIMAL'); // 'TWO_DECIMAL' | 'ROUND_INT'
  const [incSkipZero, setIncSkipZero] = useState(true);
  const [incNote, setIncNote] = useState('');
  const [incApplying, setIncApplying] = useState(false);

  // Increment History States
  const [incBatches, setIncBatches] = useState([]);
  const [loadingIncBatches, setLoadingIncBatches] = useState(false);
  const [incStatusFilter, setIncStatusFilter] = useState('All');
  const [incSectionFilter, setIncSectionFilter] = useState('All');
  const [activeIncBatch, setActiveIncBatch] = useState(null);
  const [incDetailSearch, setIncDetailSearch] = useState('');
  const [loadingIncDetail, setLoadingIncDetail] = useState(false);
  const [revertingKey, setRevertingKey] = useState(null);

  // Style Rate Report Tab States
  const [reportDepartmentId, setReportDepartmentId] = useState('');
  const [reportSectionId, setReportSectionId] = useState('');
  const [reportStyleId, setReportStyleId] = useState('');
  const [reportProcessId, setReportProcessId] = useState('');
  const [reportProcesses, setReportProcesses] = useState([]);
  const [styleReportData, setStyleReportData] = useState(null);
  const [loadingStyleReport, setLoadingStyleReport] = useState(false);
  const [reportHasSearched, setReportHasSearched] = useState(false);

  // Department-wise serialized sections for Style Rate Report
  const reportFilteredSections = useMemo(() => {
    if (!reportDepartmentId) return [];
    return sections
      .filter(s => String(s.department_id) === String(reportDepartmentId))
      .sort((a, b) => (a.name || '').localeCompare(b.name || '', undefined, { numeric: true, sensitivity: 'base' }));
  }, [sections, reportDepartmentId]);

  // Active-only styles for Style Rate Report
  const activeStyleOptions = useMemo(() => (
    (styles || [])
      .filter(st => !st.status || st.status === 'Active' || st.status === 'Running')
      .map(st => ({
        id: st.id,
        label: st.style_no,
        sublabel: ''
      }))
  ), [styles]);

  // Load processes on-demand when section or style changes in Style Rate Report
  useEffect(() => {
    if (!token || (!reportSectionId && !reportStyleId)) {
      setReportProcesses([]);
      return;
    }
    const params = new URLSearchParams();
    if (reportSectionId) params.append('section_id', reportSectionId);
    if (reportStyleId) params.append('style_id', reportStyleId);
    params.append('status', 'Active');

    fetch(`http://localhost:5000/api/processes?${params.toString()}`, {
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
      const res = await fetch(`http://localhost:5000/api/rate-increments/style-report/${stId}${qs}`, {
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

  const clearSelection = () => {
    setSelectedRatesMap(new Map());
    setSelectAllFiltered(false);
  };

  const calcPreviewRate = (oldRateVal, type, val, rounding) => {
    const base = Number(oldRateVal) || 0;
    const v = Number(val) || 0;
    const raw = type === 'FIXED' ? base + v : base + (base * v) / 100;
    const clamped = Math.max(0, raw);
    return rounding === 'ROUND_INT' ? Math.round(clamped) : Number(clamped.toFixed(2));
  };

  const toggleSelectRate = (row) => {
    if (selectAllFiltered) {
      // Switching out of selectAllFiltered: start with current page minus this row
      const next = new Map();
      rates.forEach(r => { if (r.id !== row.id) next.set(r.id, r); });
      setSelectAllFiltered(false);
      setSelectedRatesMap(next);
      return;
    }
    setSelectedRatesMap(prev => {
      const next = new Map(prev);
      if (next.has(row.id)) next.delete(row.id);
      else next.set(row.id, row);
      return next;
    });
  };

  const allVisibleSelected = rates.length > 0 && (selectAllFiltered || rates.every(r => selectedRatesMap.has(r.id)));

  const toggleSelectAllRates = () => {
    if (selectAllFiltered) {
      clearSelection();
      return;
    }
    if (allVisibleSelected) {
      // Uncheck only current page rows, keep rows selected on other pages
      setSelectedRatesMap(prev => {
        const next = new Map(prev);
        rates.forEach(r => next.delete(r.id));
        return next;
      });
    } else {
      // Add all current page rows to existing selection
      setSelectedRatesMap(prev => {
        const next = new Map(prev);
        rates.forEach(r => next.set(r.id, r));
        return next;
      });
    }
  };

  const fetchAllFilteredRatesForIncrement = async () => {
    const params = new URLSearchParams();
    if (filterStartDate && filterStartDate.trim() !== '' && filterEndDate && filterEndDate.trim() !== '') {
      params.append('start_date', filterStartDate.trim());
      params.append('end_date', filterEndDate.trim());
    } else if (filterStartDate && filterStartDate.trim() !== '') {
      params.append('date', filterStartDate.trim());
    } else if (filterEndDate && filterEndDate.trim() !== '') {
      params.append('end_date', filterEndDate.trim());
    }
    if (filterDepartment && filterDepartment !== '') params.append('department_id', filterDepartment);
    if (filterSection && filterSection !== '') params.append('section_id', filterSection);
    if (filterStyle && filterStyle !== '') params.append('style_id', filterStyle);
    if (filterProcess && filterProcess !== '') params.append('process_id', filterProcess);
    if (searchQuery && searchQuery.trim() !== '') params.append('search', searchQuery.trim());

    const res = await fetch(`http://localhost:5000/api/piece-rates?${params.toString()}`, {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Cache-Control': 'no-cache'
      }
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'সব ডাটা লোড করতে ব্যর্থ হয়েছে');
    return Array.isArray(data) ? data : (Array.isArray(data?.data) ? data.data : []);
  };

  const incTargetRows = incModalRows;

  const incPreviewRows = useMemo(() => {
    const v = Number(incValue);
    const hasValidVal = incValue !== '' && !isNaN(v) && v !== 0;
    return incTargetRows.map(r => {
      const oldRate = Number(r.rate) || 0;
      const skipped = incSkipZero && oldRate <= 0;
      const newRate = (!hasValidVal || skipped) ? oldRate : calcPreviewRate(oldRate, incType, v, incRounding);
      const diff = Number((newRate - oldRate).toFixed(2));
      return { ...r, oldRate, newRate, diff, skipped };
    });
  }, [incTargetRows, incType, incValue, incRounding, incSkipZero]);

  const fetchIncBatches = async (secFilter = incSectionFilter, stFilter = incStatusFilter) => {
    setLoadingIncBatches(true);
    try {
      const params = new URLSearchParams();
      if (secFilter && secFilter !== 'All') params.append('section_id', secFilter);
      if (stFilter && stFilter !== 'All') params.append('status', stFilter);
      const qs = params.toString() ? `?${params.toString()}` : '';
      const res = await fetch(`http://localhost:5000/api/rate-increments${qs}`, {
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
    if (activeTab === 'history' && token) {
      fetchIncBatches(incSectionFilter, incStatusFilter);
    }
  }, [activeTab, incSectionFilter, incStatusFilter, token]);

  const handleOpenIncModal = async () => {
    if (rates.length === 0) {
      toast.error('আগে সার্চ করে টেবিলে পিস রেট লোড করুন!');
      return;
    }
    setIncValue('');
    setIncNote('');
    setIsIncModalOpen(true);

    // If user specifically checked rows across pages (and did NOT click Select All Filtered), use those exact rows
    if (!selectAllFiltered && selectedRatesMap.size > 0) {
      setIncModalRows(Array.from(selectedRatesMap.values()));
      setLoadingIncModalRows(false);
      return;
    }

    // Otherwise fetch ALL filtered rows across all pages (e.g. all 243 records)
    if (totalCount > rates.length) {
      setLoadingIncModalRows(true);
      setIncModalRows([]);
      try {
        const allRows = await fetchAllFilteredRatesForIncrement();
        setIncModalRows(allRows);
      } catch (err) {
        toast.error(err.message);
        setIsIncModalOpen(false);
      } finally {
        setLoadingIncModalRows(false);
      }
    } else {
      setIncModalRows(rates);
      setLoadingIncModalRows(false);
    }
  };

  const handleApplyIncrement = async (e) => {
    e.preventDefault();
    const v = Number(incValue);
    if (incValue === '' || isNaN(v) || v === 0) {
      toast.error('সঠিক ইনক্রিমেন্ট মান দিন (০ এর বেশি বা কম)!');
      return;
    }
    const targetIds = incTargetRows.map(r => r.id);
    if (targetIds.length === 0) {
      toast.error('কোনো স্টাইল+প্রসেস সিলেক্ট করা হয়নি!');
      return;
    }

    setIncApplying(true);
    try {
      const res = await fetch('http://localhost:5000/api/rate-increments/apply', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
          ...(selectedUnitId && selectedUnitId !== 'ALL' ? { 'x-unit-id': String(selectedUnitId) } : {})
        },
        body: JSON.stringify({
          piece_rate_ids: targetIds,
          increment_type: incType,
          increment_value: v,
          rounding_mode: incRounding,
          skip_zero: incSkipZero,
          note: incNote.trim(),
          target_start_date: filterStartDate || null,
          target_end_date: filterEndDate || null,
          section_id: filterSection || null
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'ইনক্রিমেন্ট ব্যর্থ হয়েছে!');

      toast.success(data.message || 'রেট ইনক্রিমেন্ট সফলভাবে সম্পন্ন হয়েছে!');
      setIsIncModalOpen(false);
      clearSelection();
      setIncModalRows([]);
      // Refresh current piece rate list to show updated rates immediately
      fetchRates(filterStartDate, filterEndDate, filterSection, filterStyle, filterProcess, searchQuery, filterDepartment, page, pageSize);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setIncApplying(false);
    }
  };

  const handleViewIncBatch = async (batchId) => {
    setLoadingIncDetail(true);
    setIncDetailSearch('');
    try {
      const res = await fetch(`http://localhost:5000/api/rate-increments/${batchId}`, {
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
      const res = await fetch(`http://localhost:5000/api/rate-increments/items/${item.id}/revert`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'রিভার্ট করতে ব্যর্থ হয়েছে');
      toast.success(data.message);
      await fetchIncBatches(incSectionFilter, incStatusFilter);
      if (activeIncBatch) await handleViewIncBatch(activeIncBatch.id);
      if (hasSearched) {
        fetchRates(filterStartDate, filterEndDate, filterSection, filterStyle, filterProcess, searchQuery, filterDepartment, page, pageSize);
      }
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
      const res = await fetch(`http://localhost:5000/api/rate-increments/${batch.id}/revert`, {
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
      if (hasSearched) {
        fetchRates(filterStartDate, filterEndDate, filterSection, filterStyle, filterProcess, searchQuery, filterDepartment, page, pageSize);
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setRevertingKey(null);
    }
  };

  // Filter sections by department dynamically for the bulk modal (serialized A-Z / numeric)
  const bulkFilteredSections = useMemo(() => {
    const list = !bulkDepartmentId
      ? [...sections]
      : sections.filter(s => String(s.department_id) === String(bulkDepartmentId));
    return list.sort((a, b) => (a.name || '').localeCompare(b.name || '', undefined, { numeric: true, sensitivity: 'base' }));
  }, [sections, bulkDepartmentId]);

  const handleOpenBulkModal = () => {
    if (!selectedUnitId || selectedUnitId === 'ALL') {
      toast.error('বাল্ক প্রোডাকশন রেট প্রসেস করার আগে উপরের ন্যাববার থেকে যে কোনো একটি ইউনিট সিলেক্ট করুন!', {
        id: 'bulk-unit-required',
        duration: 4000
      });
      return;
    }
    setBulkStartDate(`${currentRunningMonth}-01`);
    setBulkEndDate(getTodayDateString());
    setBulkDepartmentId(filterDepartment || '');
    setBulkSectionId(filterDepartment ? (filterSection || '') : '');
    setBulkResult(null);
    setIsBulkModalOpen(true);
  };

  const handleBulkProcess = async (e) => {
    e.preventDefault();
    if (!selectedUnitId || selectedUnitId === 'ALL') {
      toast.error('বাল্ক প্রোডাকশন রেট প্রসেস করার আগে উপরের ন্যাববার থেকে যে কোনো একটি ইউনিট সিলেক্ট করুন!', {
        id: 'bulk-unit-required',
        duration: 4000
      });
      return;
    }

    if (!bulkDepartmentId || !bulkSectionId) {
      toast.error('অনুগ্রহ করে ডিপার্টমেন্ট এবং সেকশন উভয়ই নির্বাচন করুন!');
      return;
    }

    if (!bulkStartDate || !bulkEndDate) {
      toast.error('দয়া করে শুরুর তারিখ এবং শেষ তারিখ প্রদান করুন!');
      return;
    }

    if (bulkStartDate > bulkEndDate) {
      toast.error('শুরুর তারিখ শেষ তারিখের চেয়ে বড় হতে পারে না!');
      return;
    }

    setBulkProcessing(true);
    setBulkResult(null);

    try {
      const res = await fetch('http://localhost:5000/api/piece-rates/bulk-process', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
          'x-unit-id': selectedUnitId
        },
        body: JSON.stringify({
          department_id: bulkDepartmentId,
          section_id: bulkSectionId,
          start_date: bulkStartDate,
          end_date: bulkEndDate
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'বাল্ক প্রসেসিংয়ে সমস্যা হয়েছে!');
      }

      setBulkResult(data);
      toast.success(data.message || 'বাল্ক প্রোডাকশন রেট সফলভাবে প্রসেস হয়েছে!', { duration: 5000 });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBulkProcessing(false);
    }
  };

  // Sections filtered strictly by selected department in filter bar (serialized A-Z / numeric)
  const tableFilteredSections = useMemo(() => {
    if (!filterDepartment) return [];
    return sections
      .filter(s => String(s.department_id) === String(filterDepartment))
      .sort((a, b) => (a.name || '').localeCompare(b.name || '', undefined, { numeric: true, sensitivity: 'base' }));
  }, [sections, filterDepartment]);

  // Active processes filtered for the filter bar (loaded on-demand by selected section)
  const tableProcessOptions = useMemo(() => {
    if (!filterSection) return [];
    return filterProcesses.filter(p => {
      if (filterStyle && p.style_id !== parseInt(filterStyle)) return false;
      return true;
    });
  }, [filterProcesses, filterSection, filterStyle]);

  // Fetch rates directly from backend database with all active filters & pagination
  const fetchRates = (
    startDateVal = filterStartDate,
    endDateVal = filterEndDate,
    secVal = filterSection,
    styleVal = filterStyle,
    procVal = filterProcess,
    searchVal = searchQuery,
    deptVal = filterDepartment,
    pageVal = 1,
    limitVal = pageSize
  ) => {
    setLoading(true);
    setHasSearched(true);
    const params = new URLSearchParams();
    params.append('page', String(pageVal));
    params.append('limit', String(limitVal));

    if (startDateVal && startDateVal.trim() !== '' && endDateVal && endDateVal.trim() !== '') {
      params.append('start_date', startDateVal.trim());
      params.append('end_date', endDateVal.trim());
    } else if (startDateVal && startDateVal.trim() !== '') {
      params.append('date', startDateVal.trim());
    } else if (endDateVal && endDateVal.trim() !== '') {
      params.append('end_date', endDateVal.trim());
    }

    if (deptVal && deptVal !== '') params.append('department_id', deptVal);
    if (secVal && secVal !== '') params.append('section_id', secVal);
    if (styleVal && styleVal !== '') params.append('style_id', styleVal);
    if (procVal && procVal !== '') params.append('process_id', procVal);
    if (searchVal && searchVal.trim() !== '') params.append('search', searchVal.trim());

    const qs = params.toString();
    const url = `http://localhost:5000/api/piece-rates${qs ? `?${qs}` : ''}`;

    const headers = { 'Authorization': `Bearer ${token}` };
    if (selectedUnitId && selectedUnitId !== 'ALL') {
      headers['x-unit-id'] = selectedUnitId;
    }

    fetch(url, { headers })
      .then(res => res.json())
      .then(resData => {
        Object.values(autoSaveTimersRef.current).forEach(t => clearTimeout(t));
        autoSaveTimersRef.current = {};
        setBulkRowStatus({});
        if (resData && Array.isArray(resData.data) && resData.pagination) {
          setRates(resData.data);
          setPage(resData.pagination.page);
          setTotalCount(resData.pagination.totalCount || 0);
          setTotalPages(resData.pagination.totalPages || 1);
          if (bulkEditMode) {
            const initMap = {};
            resData.data.forEach(r => { initMap[r.id] = r.rate !== undefined && r.rate !== null ? String(r.rate) : ''; });
            setBulkRates(initMap);
          }
        } else {
          const arr = Array.isArray(resData) ? resData : [];
          setRates(arr);
          setPage(1);
          setTotalCount(arr.length);
          setTotalPages(1);
          if (bulkEditMode) {
            const initMap = {};
            arr.forEach(r => { initMap[r.id] = r.rate !== undefined && r.rate !== null ? String(r.rate) : ''; });
            setBulkRates(initMap);
          }
        }
        setLoading(false);
      })
      .catch(err => {
        console.error('Error fetching rates:', err);
        setLoading(false);
      });
  };

  const fetchDepartments = () => {
    fetch('http://localhost:5000/api/departments', {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Cache-Control': 'no-cache'
      }
    })
      .then(res => res.json())
      .then(data => setDepartments(Array.isArray(data) ? data : []))
      .catch(err => console.error('Error fetching departments:', err));
  };

  const fetchSections = () => {
    fetch('http://localhost:5000/api/sections', {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Cache-Control': 'no-cache'
      }
    })
      .then(res => res.json())
      .then(data => setSections(Array.isArray(data) ? data : []))
      .catch(err => console.error('Error fetching sections:', err));
  };

  const fetchStyles = () => {
    fetch('http://localhost:5000/api/styles?status=Active', {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Cache-Control': 'no-cache'
      }
    })
      .then(res => res.json())
      .then(data => setStyles(Array.isArray(data) ? data : []))
      .catch(err => console.error('Error fetching styles:', err));
  };

  // Load master dropdowns ONCE on mount (never on every filter/search keystroke!)
  useEffect(() => {
    fetchDepartments();
    fetchSections();
    fetchStyles();

    const handleUnitChange = () => {
      fetchDepartments();
      fetchSections();
      fetchStyles();
    };
    window.addEventListener('unit-changed', handleUnitChange);
    return () => window.removeEventListener('unit-changed', handleUnitChange);
  }, [token]);

  // Fetch ONLY Active processes of Active styles for the selected Form section
  useEffect(() => {
    if (!sectionId) {
      setFormProcesses([]);
      return;
    }
    fetch(`http://localhost:5000/api/processes?section_id=${sectionId}&status=Active&active_style_only=true`, {
      headers: { 'Authorization': `Bearer ${token}` }
    })
      .then(res => res.json())
      .then(data => setFormProcesses(Array.isArray(data) ? data : []))
      .catch(err => {
        console.error('Error fetching form processes:', err);
        setFormProcesses([]);
      });
  }, [token, sectionId]);

  // Fetch ALL processes (Active + Inactive) for the selected Filter Bar section so any rate can be searched
  useEffect(() => {
    if (!filterSection) {
      setFilterProcesses([]);
      return;
    }
    fetch(`http://localhost:5000/api/processes?section_id=${filterSection}`, {
      headers: { 'Authorization': `Bearer ${token}` }
    })
      .then(res => res.json())
      .then(data => setFilterProcesses(Array.isArray(data) ? data : []))
      .catch(err => {
        console.error('Error fetching filter processes:', err);
        setFilterProcesses([]);
      });
  }, [token, filterSection]);

  const ensureUnitSelected = () => {
    if (!selectedUnitId || selectedUnitId === 'ALL') {
      toast.error('সার্চ করার আগে যে কোনো একটি ইউনিট সিলেক্ট করুন!', {
        id: 'unit-required-warning',
        duration: 4000
      });
      return false;
    }
    return true;
  };

  const handleSearchSubmit = (e) => {
    if (e) e.preventDefault();
    if (!ensureUnitSelected()) return;
    clearSelection();
    fetchRates(filterStartDate, filterEndDate, filterSection, filterStyle, filterProcess, searchQuery, filterDepartment, 1, pageSize);
    toast.success('ডাটাবেজ থেকে ডাটা খোঁজা হচ্ছে...', { id: 'rate-search' });
  };

  const handlePageChange = (newPage) => {
    if (newPage < 1 || newPage > totalPages || newPage === page) return;
    if (!ensureUnitSelected()) return;
    fetchRates(filterStartDate, filterEndDate, filterSection, filterStyle, filterProcess, searchQuery, filterDepartment, newPage, pageSize);
  };

  const handlePageSizeChange = (newLimit) => {
    setPageSize(newLimit);
    if (hasSearched && selectedUnitId && selectedUnitId !== 'ALL') {
      fetchRates(filterStartDate, filterEndDate, filterSection, filterStyle, filterProcess, searchQuery, filterDepartment, 1, newLimit);
    }
  };

  const handleResetAllFilters = () => {
    setFilterStartDate(getTodayDateString());
    setFilterEndDate(getTodayDateString());
    setFilterDepartment('');
    setFilterSection('');
    setFilterStyle('');
    setFilterProcess('');
    setSearchQuery('');
    setRates([]);
    setPage(1);
    setTotalCount(0);
    setTotalPages(1);
    setHasSearched(false);
    setInlineEditingId(null);
    clearSelection();
    toast.success('ফিল্টার রিসেট করা হয়েছে!');
  };

  // Inline Table Edit Handlers
  const startInlineEdit = (item) => {
    setInlineEditingId(item.id);
    setInlineRate(item.rate !== undefined && item.rate !== null ? item.rate.toString() : '');
    if (item.effective_date) {
      const dbDate = new Date(item.effective_date);
      const year = dbDate.getFullYear();
      const month = String(dbDate.getMonth() + 1).padStart(2, '0');
      const day = String(dbDate.getDate()).padStart(2, '0');
      setInlineDate(`${year}-${month}-${day}`);
    } else {
      setInlineDate(getTodayDateString());
    }
  };

  const cancelInlineEdit = () => {
    setInlineEditingId(null);
    setInlineRate('');
    setInlineDate('');
  };

  // --- Bulk Edit Mode Handlers (All Rate cells editable + Auto-Save + Manual Save All) ---
  const toggleBulkEditMode = () => {
    if (!bulkEditMode) {
      setInlineEditingId(null);
      const initMap = {};
      rates.forEach(r => {
        initMap[r.id] = r.rate !== undefined && r.rate !== null ? String(r.rate) : '';
      });
      setBulkRates(initMap);
      setBulkRowStatus({});
      setBulkEditMode(true);
      toast.success('ইডিট মোড চালু হয়েছে — রেট পরিবর্তন করলেই অটো সেভ হবে!', { id: 'bulk-edit-toggle' });
    } else {
      Object.values(autoSaveTimersRef.current).forEach(t => clearTimeout(t));
      autoSaveTimersRef.current = {};
      setBulkEditMode(false);
      setBulkRowStatus({});
    }
  };

  const autoSaveSingleRow = async (id, rawVal) => {
    if (rawVal === '' || rawVal === undefined || rawVal === null) return;
    const parsed = parseFloat(rawVal);
    if (isNaN(parsed) || parsed < 0) {
      setBulkRowStatus(prev => ({ ...prev, [id]: 'error' }));
      return;
    }

    setBulkRowStatus(prev => ({ ...prev, [id]: 'saving' }));
    try {
      const res = await fetch('http://localhost:5000/api/piece-rates/bulk-update', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ items: [{ id, rate: parsed }] })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'অটো সেভ ব্যর্থ হয়েছে!');

      setRates(prev => prev.map(r => (r.id === id ? { ...r, rate: parsed } : r)));
      setBulkRowStatus(prev => ({ ...prev, [id]: 'saved' }));
    } catch (err) {
      setBulkRowStatus(prev => ({ ...prev, [id]: 'error' }));
      toast.error(err.message, { id: `auto-save-err-${id}` });
    }
  };

  const handleBulkRateChange = (id, rawVal) => {
    setBulkRates(prev => ({ ...prev, [id]: rawVal }));
    setBulkRowStatus(prev => ({ ...prev, [id]: 'dirty' }));

    if (autoSaveTimersRef.current[id]) {
      clearTimeout(autoSaveTimersRef.current[id]);
    }
    autoSaveTimersRef.current[id] = setTimeout(() => {
      delete autoSaveTimersRef.current[id];
      autoSaveSingleRow(id, rawVal);
    }, 700);
  };

  const handleBulkRateBlur = (id) => {
    if (bulkRowStatus[id] === 'dirty') {
      if (autoSaveTimersRef.current[id]) {
        clearTimeout(autoSaveTimersRef.current[id]);
        delete autoSaveTimersRef.current[id];
      }
      autoSaveSingleRow(id, bulkRates[id]);
    }
  };

  const handleBulkSaveAll = async () => {
    // Cancel all pending auto-save debounce timers
    Object.values(autoSaveTimersRef.current).forEach(t => clearTimeout(t));
    autoSaveTimersRef.current = {};

    const changedItems = [];
    const allValidItems = [];

    for (const r of rates) {
      const rawVal = bulkRates[r.id] !== undefined ? bulkRates[r.id] : String(r.rate ?? '');
      const parsed = parseFloat(rawVal);
      if (rawVal !== '' && !isNaN(parsed) && parsed >= 0) {
        allValidItems.push({ id: r.id, rate: parsed });
        if (Number(r.rate) !== parsed || bulkRowStatus[r.id] === 'dirty' || bulkRowStatus[r.id] === 'error') {
          changedItems.push({ id: r.id, rate: parsed });
        }
      }
    }

    const itemsToSave = changedItems.length > 0 ? changedItems : allValidItems;
    if (itemsToSave.length === 0) {
      toast.error('সেভ করার জন্য কোনো বৈধ রেট পাওয়া যায়নি!');
      return;
    }

    setBulkSavingAll(true);
    try {
      const res = await fetch('http://localhost:5000/api/piece-rates/bulk-update', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ items: itemsToSave })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'সব রেট সেভ করতে সমস্যা হয়েছে!');

      const updatedMap = new Map(itemsToSave.map(i => [i.id, i.rate]));
      setRates(prev => prev.map(r => (updatedMap.has(r.id) ? { ...r, rate: updatedMap.get(r.id) } : r)));
      const savedStatus = {};
      itemsToSave.forEach(i => { savedStatus[i.id] = 'saved'; });
      setBulkRowStatus(prev => ({ ...prev, ...savedStatus }));
      toast.success(data.message || `${itemsToSave.length} টি পিস রেট সফলভাবে সংরক্ষণ করা হয়েছে!`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBulkSavingAll(false);
    }
  };

  const handleInlineSave = async (item) => {
    if (inlineRate === '' || isNaN(parseFloat(inlineRate)) || parseFloat(inlineRate) < 0) {
      toast.error('দয়া করে সঠিক রেট প্রদান করুন!');
      return;
    }

    setInlineSaving(true);
    try {
      const payload = {
        section_id: item.section_id,
        style_id: item.style_id,
        process_id: item.process_id,
        color_id: item.color_id || null,
        rate: parseFloat(inlineRate),
        effective_date: inlineDate || item.effective_date
      };

      const res = await fetch(`http://localhost:5000/api/piece-rates/${item.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'পিস রেট আপডেট করতে সমস্যা হয়েছে!');
      }

      toast.success('পিস রেট সফলভাবে আপডেট করা হয়েছে!');

      // Update rate directly in state array so the table updates immediately
      setRates(prevRates => prevRates.map(r => {
        if (r.id === item.id) {
          return {
            ...r,
            rate: parseFloat(inlineRate),
            effective_date: inlineDate ? new Date(inlineDate).toISOString() : r.effective_date
          };
        }
        return r;
      }));

      setInlineEditingId(null);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setInlineSaving(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!sectionId || !styleId || !processId || !rate || !effectiveDate) {
      const errMsg = 'অনুগ্রহ করে সকল বাধ্যতাবোধক ঘর (Required fields) পূরণ করুন!';
      setFormError(errMsg);
      toast.error(errMsg);
      return;
    }

    const sId = parseInt(sectionId);
    const stId = parseInt(styleId);
    const pId = parseInt(processId);

    // Front-end duplicate check
    const isDup = rates.some(item =>
      item.section_id === sId &&
      item.style_id === stId &&
      item.process_id === pId &&
      (editingId === null || item.id !== editingId)
    );

    if (isDup) {
      const dupMsg = 'ডুপ্লিকেট এন্ট্রি সম্ভব নয়! এই সেকশন, স্টাইল এবং প্রসেসের জন্য ইতোমধ্যে একটি পিস রেট এন্ট্রি বিদ্যমান রয়েছে।';
      setFormError(dupMsg);
      toast.error(dupMsg);
      return;
    }

    const payload = {
      section_id: sId,
      style_id: stId,
      process_id: pId,
      rate: parseFloat(rate),
      effective_date: effectiveDate
    };

    try {
      if (editingId !== null) {
        const res = await fetch(`http://localhost:5000/api/piece-rates/${editingId}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Failed to update piece rate');

        toast.success('পিস রেট সফলভাবে আপডেট করা হয়েছে!');
        setEditingId(null);
      } else {
        const res = await fetch('http://localhost:5000/api/piece-rates', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Failed to save piece rate');

        toast.success('নতুন পিস রেট সফলভাবে যুক্ত করা হয়েছে!');
      }

      setDepartmentId('');
      setSectionId('');
      setStyleId('');
      setProcessId('');
      setRate('');
      setEffectiveDate(getTodayDateString());
      setFormError('');
      fetchRates();
    } catch (err) {
      setFormError(err.message);
      toast.error(err.message);
    }
  };

  const handleEdit = (item) => {
    setEditingId(item.id);
    setFormError('');
    const matchedSection = sections.find(s => String(s.id) === String(item.section_id));
    setDepartmentId(matchedSection?.department_id ? String(matchedSection.department_id) : '');
    setSectionId(item.section_id || '');
    setStyleId(item.style_id || '');
    setProcessId(item.process_id || '');
    setRate(item.rate ? item.rate.toString() : '');

    if (item.effective_date) {
      const dbDate = new Date(item.effective_date);
      const year = dbDate.getFullYear();
      const month = String(dbDate.getMonth() + 1).padStart(2, '0');
      const day = String(dbDate.getDate()).padStart(2, '0');
      setEffectiveDate(`${year}-${month}-${day}`);
    } else {
      setEffectiveDate(getTodayDateString());
    }
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setFormError('');
    setDepartmentId('');
    setSectionId('');
    setStyleId('');
    setProcessId('');
    setRate('');
    setEffectiveDate(getTodayDateString());
  };

  const handleDelete = (id) => {
    if (window.confirm('আপনি কি এই রেটটি ডিলিট করতে চান?')) {
      fetch(`http://localhost:5000/api/piece-rates/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      })
        .then(async res => {
          const data = await res.json();
          if (!res.ok) throw new Error(data.message || 'Failed to delete rate');
          return data;
        })
        .then(() => {
          toast.success('পিস রেট সফলভাবে ডিলিট করা হয়েছে!');
          fetchRates();
          if (editingId === id) {
            handleCancelEdit();
          }
        })
        .catch(err => toast.error(err.message));
    }
  };

  // Memoized options formatting for SearchableSelect (Active styles only)
  const styleOptions = useMemo(() => (
    styles?.map((st) => ({
      id: st.id,
      label: st.style_no,
      sublabel: ''
    })) || []
  ), [styles]);

  // Department wise section load (serialized A-Z / numeric, with editing fallback)
  const formFilteredSections = useMemo(() => {
    let list = departmentId
      ? sections.filter(s => String(s.department_id) === String(departmentId))
      : [];

    if (sectionId && !list.some(s => String(s.id) === String(sectionId))) {
      const currentSec = sections.find(s => String(s.id) === String(sectionId));
      if (currentSec) {
        list = [currentSec, ...list];
      }
    }
    return [...list].sort((a, b) =>
      (a.name || '').localeCompare(b.name || '', undefined, { numeric: true, sensitivity: 'base' })
    );
  }, [sections, departmentId, sectionId]);

  // Section + Style wise Active process load (from section-scoped formProcesses)
  const formFilteredProcesses = useMemo(() => {
    if (!sectionId) return [];

    const secIdNum = parseInt(sectionId);
    const styleIdNum = styleId ? parseInt(styleId) : null;
    const procIdNum = processId ? parseInt(processId) : null;

    // 1. First priority: Exact match of section and style
    const exactMatches = formProcesses.filter(
      p => p.section_id === secIdNum && (!styleIdNum || p.style_id === styleIdNum)
    );

    // 2. Fallback: If no exact matches for this style, load all active processes under this section
    let list = exactMatches.length > 0
      ? exactMatches
      : formProcesses.filter(p => p.section_id === secIdNum);

    // 3. Guarantee that the active/editing processId is always present in the options list
    if (procIdNum) {
      const currentProc = formProcesses.find(p => p.id === procIdNum);
      if (currentProc && !list.some(p => p.id === currentProc.id)) {
        list = [currentProc, ...list];
      }
    }

    // Deduplicate processes by unique ID
    const uniqueMap = new Map();
    list.forEach(p => uniqueMap.set(p.id, p));
    return Array.from(uniqueMap.values());
  }, [formProcesses, sectionId, styleId, processId]);

  return (
    <div className="space-y-4">
      {/* Top Tab Switcher: পিস রেট তালিকা vs ইনক্রিমেন্ট হিস্টোরি */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="inline-flex items-center bg-[#131b2e] border border-white/10 rounded-xl p-1 gap-1">
          <button
            type="button"
            onClick={() => setActiveTab('rates')}
            className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${activeTab === 'rates'
              ? 'bg-gradient-to-r from-sky-500 to-blue-600 text-white shadow-md shadow-sky-500/20'
              : 'text-slate-300 hover:text-white hover:bg-white/5'
              }`}
          >
            <DollarSign size={14} />
            <span>পিস রেট তালিকা</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${activeTab === 'history'
              ? 'bg-gradient-to-r from-violet-500 to-purple-600 text-white shadow-md shadow-violet-500/20'
              : 'text-slate-300 hover:text-white hover:bg-white/5'
              }`}
          >
            <History size={14} />
            <span>ইনক্রিমেন্ট হিস্টোরি</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('style-report')}
            className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${activeTab === 'style-report'
              ? 'bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-md shadow-emerald-500/20'
              : 'text-slate-300 hover:text-white hover:bg-white/5'
              }`}
          >
            <BarChart3 size={14} />
            <span>স্টাইল রেট রিপোর্ট</span>
          </button>
        </div>
      </div>

      {activeTab === 'style-report' ? (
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
      ) : activeTab === 'history' ? (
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
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
          {/* Piece Rate Entry Form */}
          <div className="lg:col-span-1 bg-[#18223c]/75 backdrop-blur-md border border-white/6 rounded-2xl p-6 shadow-xl w-full">
            <h3 className="text-lg font-semibold text-slate-100 mb-5 flex items-center gap-2">
              <DollarSign size={18} className="text-sky-400" />
              {editingId !== null ? 'পিস রেট সংশোধন করুন' : 'পিস রেট সেট করুন'}
            </h3>

            {formError && (
              <div className="bg-rose-500/10 border border-rose-500/30 rounded-xl p-3 flex items-start gap-2.5 text-rose-300 text-xs mb-4">
                <AlertCircle size={16} className="shrink-0 mt-0.5 text-rose-400" />
                <span className="leading-relaxed">{formError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1.5">ডিপার্টমেন্ট (Department) *</label>
                <select
                  className="w-full bg-[#0b0f19]/50 border border-white/6 rounded-lg py-2 px-3 text-slate-100 text-sm focus:outline-none focus:border-sky-500 transition-colors"
                  value={departmentId}
                  onChange={(e) => {
                    setDepartmentId(e.target.value);
                    setSectionId('');
                    setProcessId('');
                  }}
                  required
                >
                  <option value="">Select Department</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1.5">সেকশন (Section) *</label>
                <select
                  className="w-full bg-[#0b0f19]/50 border border-white/6 rounded-lg py-2 px-3 text-slate-100 text-sm focus:outline-none focus:border-sky-500 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  value={sectionId}
                  onChange={(e) => {
                    setSectionId(e.target.value);
                    setProcessId('');
                  }}
                  required
                  disabled={!departmentId && !sectionId}
                >
                  <option value="">
                    {!departmentId && !sectionId
                      ? "First select a department"
                      : formFilteredSections.length === 0
                        ? "No sections found for this department"
                        : "Select Section"}
                  </option>
                  {formFilteredSections.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1.5">স্টাইল নম্বর *</label>
                <SearchableSelect
                  options={styleOptions}
                  value={styleId}
                  onChange={(selectedId) => {
                    setStyleId(selectedId);
                    setProcessId('');
                  }}
                  placeholder="Select Style..."
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1.5">প্রসেস *</label>
                <select
                  className="w-full bg-[#0b0f19]/50 border border-white/6 rounded-lg py-2 px-3 text-slate-100 text-sm focus:outline-none focus:border-sky-500 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  value={processId}
                  onChange={(e) => setProcessId(e.target.value)}
                  required
                  disabled={!sectionId}
                >
                  <option value="">
                    {!sectionId
                      ? "First select a section"
                      : formFilteredProcesses.length === 0
                        ? "No processes found for this section"
                        : "Select Process"}
                  </option>
                  {formFilteredProcesses.map((p) => (
                    <option key={p.id} value={p.id}>{p.process_name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1.5">রেট (টাকা / পিস) *</label>
                <input
                  type="number"
                  step="0.01"
                  className="w-full bg-[#0b0f19]/50 border border-white/6 rounded-lg py-2 px-3 text-slate-100 text-sm focus:outline-none focus:border-sky-500 transition-colors"
                  value={rate}
                  onChange={(e) => setRate(e.target.value)}
                  placeholder="45.00"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1.5">কার্যকর তারিখ (Effective Date) *</label>
                <input
                  type="date"
                  className="w-full bg-[#0b0f19]/50 border border-white/6 rounded-lg py-2 px-3 text-slate-100 text-sm focus:outline-none focus:border-sky-500 transition-colors"
                  value={effectiveDate}
                  onChange={(e) => setEffectiveDate(e.target.value)}
                  required
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button type="submit" className="flex-1 bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white font-medium py-2 px-4 rounded-lg shadow-lg shadow-sky-500/10 transition-colors duration-200 cursor-pointer text-center text-sm">
                  {editingId !== null ? 'হালনাগাদ (Update)' : 'রেট সংরক্ষণ করুন'}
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

          {/* Piece Rate Table List */}
          <div className="lg:col-span-2 space-y-4">
            <div className="relative z-30 bg-[#18223c]/75 backdrop-blur-md p-4 border border-white/6 rounded-2xl shadow-xl space-y-3.5">
              {/* Table Header: Title + Count Badge + Quick Switchers */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/5">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h3 className="text-base font-bold text-slate-100 whitespace-nowrap">পিস রেট তালিকা</h3>
                  <span className="text-xs text-sky-400 bg-sky-500/10 border border-sky-500/20 px-2.5 py-1 rounded-full font-medium">
                    {!hasSearched
                      ? 'ডাটা সার্চ পেন্ডিং'
                      : filterStartDate && filterEndDate
                        ? (filterStartDate === filterEndDate
                          ? `তারিখ (${filterStartDate}): ${totalCount.toLocaleString()} টি`
                          : `তারিখ (${filterStartDate} হতে ${filterEndDate}): ${totalCount.toLocaleString()} টি`)
                        : filterStartDate
                          ? `তারিখ (${filterStartDate}): ${totalCount.toLocaleString()} টি`
                          : `মোট প্রাপ্ত ডাটা: ${totalCount.toLocaleString()} টি`}
                  </span>
                  {/* Quick Date Presets */}
                  <button
                    type="button"
                    onClick={() => {
                      if (!ensureUnitSelected()) return;
                      const today = getTodayDateString();
                      setFilterStartDate(today);
                      setFilterEndDate(today);
                      fetchRates(today, today, filterSection, filterStyle, filterProcess, searchQuery, filterDepartment);
                    }}
                    className="text-xs text-amber-400 hover:text-amber-300 bg-amber-500/10 border border-amber-500/20 px-2.5 py-1 rounded-full font-medium transition-colors cursor-pointer flex items-center gap-1"
                    title="আজকের তারিখের পিস রেট দেখুন"
                  >
                    ⚡ আজকের তারিখ
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!ensureUnitSelected()) return;
                      const start = `${currentRunningMonth}-01`;
                      const end = getTodayDateString();
                      setFilterStartDate(start);
                      setFilterEndDate(end);
                      fetchRates(start, end, filterSection, filterStyle, filterProcess, searchQuery, filterDepartment);
                    }}
                    className="text-xs text-sky-400 hover:text-sky-300 bg-sky-500/10 border border-sky-500/20 px-2.5 py-1 rounded-full font-medium transition-colors cursor-pointer flex items-center gap-1"
                    title="চলতি মাসের পিস রেট দেখুন"
                  >
                    📅 চলতি মাস
                  </button>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  {/* Bulk Production Rate Process Button */}
                  <button
                    type="button"
                    onClick={handleOpenBulkModal}
                    className="bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white text-xs font-semibold px-3 py-1.5 rounded-xl shadow-md shadow-emerald-500/20 transition-all cursor-pointer flex items-center gap-1.5 active:scale-95"
                    title="প্রোডাকশন টেবিল থেকে বাল্ক রেট প্রসেস করুন"
                  >
                    <Sparkles size={13} className="text-amber-300" />
                    <span>বাল্ক প্রোডাকশন রেট</span>
                  </button>

                  {/* Reset All Filters button */}
                  {(filterDepartment || filterSection || filterStyle || filterProcess || searchQuery || filterStartDate || filterEndDate || hasSearched) && (
                    <button
                      type="button"
                      onClick={handleResetAllFilters}
                      className="text-xs text-rose-400 hover:text-rose-300 flex items-center gap-1.5 cursor-pointer transition-colors font-medium bg-rose-500/10 hover:bg-rose-500/20 px-2.5 py-1.5 rounded-xl border border-rose-500/20"
                      title="রিসেট করুন"
                    >
                      <RotateCcw size={13} />
                      <span>ফিল্টার রিসেট</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Filter Controls: Date Filter (Start Date -> End Date) -> Section -> Style -> Process -> Search Box -> Search Button */}
              <form onSubmit={handleSearchSubmit} className="flex flex-wrap items-center gap-2">
                {/* 1. Start Date (শুরুর তারিখ) */}
                <div className="relative flex items-center bg-[#0b0f19]/70 border border-white/10 rounded-xl px-2.5 py-1 text-xs shrink-0 hover:border-sky-500/50 transition-all group">
                  <Calendar size={13} className="text-sky-400 shrink-0 mr-1.5 group-hover:text-sky-300 transition-colors" />
                  <input
                    type="date"
                    value={filterStartDate}
                    onChange={(e) => setFilterStartDate(e.target.value)}
                    style={{ colorScheme: 'dark' }}
                    title="শুরুর তারিখ (Start Date) - শুধুমাত্র এই তারিখের ডাটা খুঁজতে শেষ তারিখ খালি রাখতে পারেন"
                    className="bg-transparent text-slate-100 text-xs focus:outline-none cursor-pointer font-medium w-28 py-0.5 [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-90 hover:[&::-webkit-calendar-picker-indicator]:opacity-100 [&::-webkit-calendar-picker-indicator]:filter [&::-webkit-calendar-picker-indicator]:invert"
                  />
                  {filterStartDate && (
                    <button
                      type="button"
                      onClick={() => setFilterStartDate('')}
                      className="text-slate-400 hover:text-rose-400 transition-colors p-0.5 ml-1 cursor-pointer"
                      title="শুরুর তারিখ ক্লিয়ার করুন"
                    >
                      <X size={12} />
                    </button>
                  )}
                </div>

                {/* 2. End Date (শেষ তারিখ) */}
                <div className="relative flex items-center bg-[#0b0f19]/70 border border-white/10 rounded-xl px-2.5 py-1 text-xs shrink-0 hover:border-sky-500/50 transition-all group">
                  <Calendar size={13} className="text-teal-400 shrink-0 mr-1.5 group-hover:text-teal-300 transition-colors" />
                  <input
                    type="date"
                    value={filterEndDate}
                    onChange={(e) => setFilterEndDate(e.target.value)}
                    style={{ colorScheme: 'dark' }}
                    title="শেষ তারিখ (End Date)"
                    className="bg-transparent text-slate-100 text-xs focus:outline-none cursor-pointer font-medium w-28 py-0.5 [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-90 hover:[&::-webkit-calendar-picker-indicator]:opacity-100 [&::-webkit-calendar-picker-indicator]:filter [&::-webkit-calendar-picker-indicator]:invert"
                  />
                  {filterEndDate && (
                    <button
                      type="button"
                      onClick={() => setFilterEndDate('')}
                      className="text-slate-400 hover:text-rose-400 transition-colors p-0.5 ml-1 cursor-pointer"
                      title="শেষ তারিখ ক্লিয়ার করুন"
                    >
                      <X size={12} />
                    </button>
                  )}
                </div>

                {/* 3. Department Filter Dropdown */}
                <div className="relative flex items-center bg-[#0b0f19]/70 border border-white/10 rounded-xl px-2.5 py-1.5 text-xs shrink-0 hover:border-sky-500/40 transition-colors">
                  <select
                    value={filterDepartment}
                    onChange={(e) => {
                      setFilterDepartment(e.target.value);
                      setFilterSection('');
                      setFilterProcess('');
                    }}
                    className="bg-transparent text-slate-100 text-xs focus:outline-none cursor-pointer font-medium pr-5 appearance-none max-w-[130px] truncate"
                    title="ডিপার্টমেন্ট ফিল্টার করুন"
                  >
                    <option value="" className="bg-[#131b2e] text-slate-300">
                      ডিপার্টমেন্ট
                    </option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id} className="bg-[#131b2e] text-slate-100">
                        {d.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown size={12} className="text-slate-400 pointer-events-none absolute right-2 top-1/2 -translate-y-1/2" />
                </div>

                {/* 4. Section Filter Dropdown (Department-wise & serialized) */}
                <div className="relative flex items-center bg-[#0b0f19]/70 border border-white/10 rounded-xl px-2.5 py-1.5 text-xs shrink-0 hover:border-sky-500/40 transition-colors">
                  <select
                    value={filterSection}
                    disabled={!filterDepartment}
                    onChange={(e) => {
                      setFilterSection(e.target.value);
                      setFilterProcess('');
                    }}
                    className="bg-transparent text-slate-100 text-xs focus:outline-none cursor-pointer font-medium pr-5 appearance-none max-w-[140px] truncate disabled:opacity-50 disabled:cursor-not-allowed"
                    title="সেকশন ফিল্টার করুন"
                  >
                    <option value="" className="bg-[#131b2e] text-slate-300">
                      {!filterDepartment ? 'প্রথমে ডিপার্টমেন্ট' : 'সেকশন'}
                    </option>
                    {tableFilteredSections.map((s) => (
                      <option key={s.id} value={s.id} className="bg-[#131b2e] text-slate-100">
                        {s.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown size={12} className="text-slate-400 pointer-events-none absolute right-2 top-1/2 -translate-y-1/2" />
                </div>

                {/* 5. Style Filter Searchable Dropdown (Active styles only, capped DOM) */}
                <div className="w-[140px] shrink-0">
                  <SearchableSelect
                    compact
                    options={styleOptions}
                    value={filterStyle}
                    onChange={(val) => {
                      setFilterStyle(val);
                      setFilterProcess('');
                    }}
                    placeholder="স্টাইল"
                  />
                </div>

                {/* 6. Process Filter Dropdown (Loaded on-demand when Section is selected) */}
                <div className="relative flex items-center bg-[#0b0f19]/70 border border-white/10 rounded-xl px-2.5 py-1.5 text-xs shrink-0 hover:border-sky-500/40 transition-colors">
                  <select
                    value={filterProcess}
                    onChange={(e) => setFilterProcess(e.target.value)}
                    disabled={!filterSection}
                    className="bg-transparent text-slate-100 text-xs focus:outline-none cursor-pointer font-medium pr-5 appearance-none max-w-[130px] truncate disabled:opacity-50 disabled:cursor-not-allowed"
                    title="প্রসেস ফিল্টার করুন"
                  >
                    <option value="" className="bg-[#131b2e] text-slate-300">
                      {!filterSection ? 'প্রথমে সেকশন' : 'প্রসেস'}
                    </option>
                    {tableProcessOptions.map((p) => (
                      <option key={p.id} value={p.id} className="bg-[#131b2e] text-slate-100">
                        {p.process_name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown size={12} className="text-slate-400 pointer-events-none absolute right-2 top-1/2 -translate-y-1/2" />
                </div>

                {/* 6. Search Text Input Box */}
                <div className="relative flex-1 min-w-[150px]">
                  <input
                    type="text"
                    className="w-full bg-[#0b0f19]/70 border border-white/10 rounded-xl py-1.5 pl-8 pr-7 text-slate-100 text-xs focus:outline-none focus:border-sky-500 transition-all placeholder:text-slate-500"
                    placeholder="সেকশন, স্টাইল, প্রসেস, রেট..."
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

                {/* 7. Search Button (Queries database on click) */}
                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex items-center gap-1.5 bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 disabled:opacity-60 text-white font-semibold py-1.5 px-3.5 rounded-xl shadow-md shadow-sky-500/20 transition-all cursor-pointer text-xs shrink-0"
                  title="ডাটাবেজ থেকে ডাটা লোড করুন"
                >
                  {loading ? (
                    <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  ) : (
                    <Search size={13} />
                  )}
                  <span>{loading ? 'লোড হচ্ছে...' : 'সার্চ'}</span>
                </button>

                {/* 8. Reset Button */}
                <button
                  type="button"
                  onClick={handleResetAllFilters}
                  className="inline-flex items-center gap-1 bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 py-1.5 px-2.5 rounded-xl transition-all cursor-pointer text-xs shrink-0"
                  title="ফিল্টার রিসেট করুন"
                >
                  <RotateCcw size={12} />
                  <span>রিসেট</span>
                </button>
              </form>
            </div>

            {loading ? (
              <div className="flex flex-col items-center justify-center p-12 bg-[#18223c]/50 border border-white/6 rounded-2xl text-slate-400 gap-2.5 shadow-xl">
                <div className="w-7 h-7 border-2 border-sky-400/20 border-t-sky-400 rounded-full animate-spin" />
                <span className="text-xs">ডাটাবেজ থেকে ডাটা লোড করা হচ্ছে...</span>
              </div>
            ) : (
              <div className="border border-white/6 rounded-2xl overflow-hidden bg-[#18223c]/75 backdrop-blur-md overflow-x-auto shadow-xl">
                {hasSearched && (
                  <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-[#131b2e]/70 border-b border-white/6 text-xs text-slate-300">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span>
                        টেবিলে লোড হয়েছে: <strong className="text-emerald-400 font-bold">{rates.length.toLocaleString()}</strong> টি
                      </span>
                      {totalCount > 0 && (
                        <span className="text-slate-400">
                          (দেখানো হচ্ছে <strong className="text-sky-400">{((page - 1) * pageSize + 1).toLocaleString()}–{Math.min(page * pageSize, totalCount).toLocaleString()}</strong> / মোট <strong className="text-slate-200">{totalCount.toLocaleString()}</strong> টি)
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      {rates.length > 0 && (
                        <>
                          <button
                            type="button"
                            onClick={handleOpenIncModal}
                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold bg-gradient-to-r from-violet-500 to-purple-600 hover:from-violet-400 hover:to-purple-500 text-white shadow-md shadow-violet-500/20 transition-all cursor-pointer active:scale-95"
                            title="সিলেক্টেড অথবা ফিল্টারের সব স্টাইল+প্রসেস ইনক্রিমেন্ট করুন"
                          >
                            <TrendingUp size={12} />
                            <span>
                              রেট ইনক্রিমেন্ট {selectAllFiltered
                                ? `(সব ${totalCount.toLocaleString()})`
                                : selectedRatesMap.size > 0
                                  ? `(${selectedRatesMap.size} টি)`
                                  : `(সব ${(totalCount || rates.length).toLocaleString()})`}
                            </span>
                          </button>
                          {(selectedRatesMap.size > 0 || selectAllFiltered) && (
                            <button
                              type="button"
                              onClick={clearSelection}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/25 cursor-pointer"
                              title="সিলেকশন মুছুন"
                            >
                              <X size={11} />
                              <span>ক্লিয়ার</span>
                            </button>
                          )}
                          {bulkEditMode && (
                            <span className="text-[11px] text-emerald-400/90 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full font-medium">
                              ✓ অটো-সেভ চালু
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={toggleBulkEditMode}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${bulkEditMode
                              ? 'bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border-amber-500/30'
                              : 'bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 border-sky-500/30'
                              }`}
                            title={bulkEditMode ? 'ইডিট মোড বন্ধ করুন' : 'সব রো-এর রেট একসাথে ইডিট করুন'}
                          >
                            <Edit size={12} />
                            <span>{bulkEditMode ? 'ইডিট মোড বন্ধ করুন' : 'ইডিট মোড'}</span>
                          </button>
                          {bulkEditMode && (
                            <button
                              type="button"
                              onClick={handleBulkSaveAll}
                              disabled={bulkSavingAll}
                              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 disabled:opacity-50 text-white shadow-md shadow-emerald-500/20 transition-all cursor-pointer active:scale-95"
                              title="টেবিলের সব রেট একসাথে সেভ করুন"
                            >
                              {bulkSavingAll ? (
                                <Loader2 size={12} className="animate-spin" />
                              ) : (
                                <Save size={12} />
                              )}
                              <span>{bulkSavingAll ? 'সেভ হচ্ছে...' : 'সব সেভ করুন'}</span>
                            </button>
                          )}
                        </>
                      )}
                      {totalCount > 0 && (
                        <span className="text-slate-400 ml-1">
                          পেজ <strong className="text-sky-400">{page.toLocaleString()}</strong> / {totalPages.toLocaleString()}
                        </span>
                      )}
                    </div>
                  </div>
                )}
                {/* Cross-page Select All Banner */}
                {hasSearched && totalCount > rates.length && (allVisibleSelected || selectAllFiltered) && (
                  <div className="px-3 py-1.5 bg-violet-500/10 border-b border-violet-500/20 flex items-center justify-center gap-2 text-xs text-violet-200">
                    {selectAllFiltered ? (
                      <>
                        <span>ফিল্টারের সব <strong className="text-white">{totalCount.toLocaleString()}</strong> টি রেকর্ড সিলেক্ট করা আছে।</span>
                        <button
                          type="button"
                          onClick={clearSelection}
                          className="underline font-bold text-rose-300 hover:text-rose-200 cursor-pointer"
                        >
                          সিলেকশন বাতিল করুন
                        </button>
                      </>
                    ) : (
                      <>
                        <span>এই পেজের <strong className="text-white">{rates.length}</strong> টি সিলেক্ট হয়েছে (মোট সিলেক্টেড: {selectedRatesMap.size} টি)।</span>
                        <button
                          type="button"
                          onClick={() => setSelectAllFiltered(true)}
                          className="underline font-bold text-violet-300 hover:text-white cursor-pointer"
                        >
                          ফিল্টারের সব {totalCount.toLocaleString()} টি সিলেক্ট করুন
                        </button>
                      </>
                    )}
                  </div>
                )}
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="bg-[#131b2e] border-b border-white/6">
                      <th className="py-2 px-2.5 text-center w-9">
                        <input
                          type="checkbox"
                          checked={allVisibleSelected}
                          onChange={toggleSelectAllRates}
                          disabled={rates.length === 0}
                          className="w-3.5 h-3.5 rounded accent-violet-500 cursor-pointer"
                          title="সবগুলো সিলেক্ট / আনসিলেক্ট করুন"
                        />
                      </th>
                      <th className="py-2 px-3 text-slate-300 font-semibold">ক্রমিক</th>
                      <th className="py-2 px-3 text-slate-300 font-semibold">সেকশন</th>
                      <th className="py-2 px-3 text-slate-300 font-semibold">বায়ার</th>
                      <th className="py-2 px-3 text-slate-300 font-semibold">স্টাইল নম্বর</th>
                      <th className="py-2 px-3 text-slate-300 font-semibold">প্রসেস</th>
                      <th className="py-2 px-3 text-slate-300 font-semibold">রেট</th>
                      <th className="py-2 px-3 text-slate-300 font-semibold">কার্যকর তারিখ</th>
                      <th className="py-2 px-3 text-slate-300 font-semibold text-center">অ্যাকশন</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/6">
                    {!hasSearched ? (
                      <tr>
                        <td colSpan="9" className="text-center py-14 text-slate-400">
                          <div className="flex flex-col items-center justify-center gap-3">
                            <div className="w-12 h-12 rounded-2xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-sky-400 shadow-lg shadow-sky-500/5">
                              <Search size={22} />
                            </div>
                            <div className="space-y-1">
                              <div className="text-sm font-semibold text-slate-200">
                                পিস রেট দেখতে তারিখ বা ফিল্টার নির্বাচন করে সার্চ করুন
                              </div>
                              <div className="text-xs text-slate-500 max-w-md mx-auto">
                                ডিফল্ট ডাটা লোড নিষ্ক্রিয় রাখা হয়েছে। প্রয়োজনীয় তারিখ, সেকশন বা স্টাইল নির্ধারণ করে 'সার্চ' বাটনে ক্লিক করলে ডাটা টেবিলে লোড হবে।
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={handleSearchSubmit}
                              className="mt-1 inline-flex items-center gap-1.5 px-4 py-2 bg-gradient-to-r from-sky-500/20 to-blue-500/20 hover:from-sky-500/30 hover:to-blue-500/30 text-sky-300 border border-sky-500/30 rounded-xl text-xs font-semibold transition-all cursor-pointer shadow-md shadow-sky-500/10"
                            >
                              <Search size={13} />
                              <span>ডাটা সার্চ করুন</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ) : rates.length === 0 ? (
                      <tr>
                        <td colSpan="9" className="text-center py-10 text-slate-400 space-y-2">
                          <div>
                            {filterStartDate
                              ? `নির্বাচিত তারিখে কোনো পিস রেট রেকর্ড পাওয়া যায়নি`
                              : 'কোন পিস রেট রেকর্ড খুঁজে পাওয়া যায়নি'}
                          </div>
                          {(searchQuery || filterSection || filterStyle || filterProcess || filterStartDate || filterEndDate) && (
                            <button
                              type="button"
                              onClick={handleResetAllFilters}
                              className="text-xs text-sky-400 hover:underline cursor-pointer font-medium"
                            >
                              রিসেট করুন
                            </button>
                          )}
                        </td>
                      </tr>
                    ) : (
                      rates.map((item, index) => {
                        const isInlineEditing = inlineEditingId === item.id;
                        const isRowSelected = selectAllFiltered || selectedRatesMap.has(item.id);
                        return (
                          <tr
                            key={item.id}
                            className={`transition-colors ${isInlineEditing
                              ? 'bg-sky-500/10 border-l-4 border-sky-400'
                              : isRowSelected
                                ? 'bg-violet-500/10'
                                : 'hover:bg-white/2'
                              }`}
                          >
                            <td className="py-1.5 px-2.5 text-center">
                              <input
                                type="checkbox"
                                checked={isRowSelected}
                                onChange={() => toggleSelectRate(item)}
                                className="w-3.5 h-3.5 rounded accent-violet-500 cursor-pointer"
                              />
                            </td>
                            <td className="py-1.5 px-3 text-slate-400">{((page - 1) * pageSize + index + 1).toLocaleString()}</td>
                            <td className="py-1.5 px-3 font-semibold text-slate-200">{item.section_name || '—'}</td>
                            <td className="py-1.5 px-3 text-slate-300">{item.buyer_name || '—'}</td>
                            <td className="py-1.5 px-3">
                              <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold bg-sky-500/10 text-sky-400 border border-sky-500/20">
                                {item.style_no || '—'}
                              </span>
                            </td>
                            <td className="py-1.5 px-3 text-slate-300">{item.process_name || '—'}</td>

                            {/* Rate Column: Bulk Edit Mode OR Single Inline Editable */}
                            <td
                              className="py-1.5 px-3 font-bold"
                              onDoubleClick={() => {
                                if (!bulkEditMode && !isInlineEditing) startInlineEdit(item);
                              }}
                              title={!bulkEditMode && !isInlineEditing ? 'ডাবল ক্লিক করে রেট এডিট করুন' : ''}
                            >
                              {bulkEditMode ? (
                                <div className="flex items-center gap-1.5">
                                  <input
                                    ref={(el) => { bulkInputRefs.current[index] = el; }}
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    value={bulkRates[item.id] !== undefined ? bulkRates[item.id] : String(item.rate ?? '')}
                                    onChange={(e) => handleBulkRateChange(item.id, e.target.value)}
                                    onFocus={(e) => e.target.select()}
                                    onBlur={() => handleBulkRateBlur(item.id)}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter' || e.key === 'ArrowDown') {
                                        e.preventDefault();
                                        handleBulkRateBlur(item.id);
                                        const nextInput = bulkInputRefs.current[index + 1];
                                        if (nextInput) {
                                          nextInput.focus();
                                          nextInput.select();
                                        }
                                      } else if (e.key === 'ArrowUp') {
                                        e.preventDefault();
                                        handleBulkRateBlur(item.id);
                                        const prevInput = bulkInputRefs.current[index - 1];
                                        if (prevInput) {
                                          prevInput.focus();
                                          prevInput.select();
                                        }
                                      }
                                    }}
                                    className={`w-24 bg-[#0b0f19] border rounded-lg px-2 py-1 text-emerald-400 font-bold text-xs focus:outline-none focus:ring-1 focus:ring-sky-500 transition-colors ${bulkRowStatus[item.id] === 'error'
                                      ? 'border-rose-500 text-rose-400'
                                      : bulkRowStatus[item.id] === 'saved'
                                        ? 'border-emerald-500/60'
                                        : bulkRowStatus[item.id] === 'dirty'
                                          ? 'border-amber-400/70'
                                          : 'border-sky-500/40'
                                      }`}
                                    placeholder="0.00"
                                  />
                                  <span className="text-[11px] text-slate-400 font-medium">BDT</span>
                                  {bulkRowStatus[item.id] === 'saving' && (
                                    <Loader2 size={13} className="text-sky-400 animate-spin shrink-0" title="সেভ হচ্ছে..." />
                                  )}
                                  {bulkRowStatus[item.id] === 'saved' && (
                                    <Check size={13} className="text-emerald-400 shrink-0" title="অটো সেভ হয়েছে" />
                                  )}
                                  {bulkRowStatus[item.id] === 'error' && (
                                    <AlertCircle size={13} className="text-rose-400 shrink-0" title="সেভ ব্যর্থ" />
                                  )}
                                </div>
                              ) : isInlineEditing ? (
                                <div className="flex items-center gap-1.5">
                                  <input
                                    type="number"
                                    step="0.01"
                                    value={inlineRate}
                                    onChange={(e) => setInlineRate(e.target.value)}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') handleInlineSave(item);
                                      if (e.key === 'Escape') cancelInlineEdit();
                                    }}
                                    autoFocus
                                    className="w-24 bg-[#0b0f19] border border-sky-400 rounded-lg px-2.5 py-1 text-emerald-400 font-bold text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 shadow-inner"
                                    placeholder="0.00"
                                  />
                                  <span className="text-xs text-slate-400 font-medium">BDT</span>
                                </div>
                              ) : (
                                <span className="text-emerald-400 font-bold">{Number(item.rate).toFixed(2)} BDT</span>
                              )}
                            </td>

                            {/* Effective Date Column: Inline Editable */}
                            <td className="py-1.5 px-3 text-slate-300">
                              {isInlineEditing ? (
                                <input
                                  type="date"
                                  value={inlineDate}
                                  onChange={(e) => setInlineDate(e.target.value)}
                                  style={{ colorScheme: 'dark' }}
                                  className="bg-[#0b0f19] border border-white/20 rounded-lg px-2 py-1 text-slate-200 text-xs focus:outline-none focus:border-sky-400"
                                />
                              ) : (
                                item.effective_date ? new Date(item.effective_date).toLocaleDateString('en-GB') : '—'
                              )}
                            </td>

                            {/* Actions Column: Save/Cancel when editing, Edit/Delete when idle */}
                            <td className="py-1.5 px-3">
                              {isInlineEditing ? (
                                <div className="flex items-center justify-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => handleInlineSave(item)}
                                    disabled={inlineSaving}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-white rounded-lg text-xs font-semibold shadow-md shadow-emerald-500/20 transition-all cursor-pointer active:scale-95"
                                    title="সংরক্ষণ করুন (Save)"
                                  >
                                    {inlineSaving ? (
                                      <div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                    ) : (
                                      <Check size={13} />
                                    )}
                                    <span>সেভ</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={cancelInlineEdit}
                                    disabled={inlineSaving}
                                    className="inline-flex items-center gap-1 px-2 py-1 bg-slate-700/80 hover:bg-slate-700 text-slate-300 hover:text-white rounded-lg text-xs transition-all cursor-pointer"
                                    title="বাতিল করুন (Cancel)"
                                  >
                                    <X size={13} />
                                    <span>বাতিল</span>
                                  </button>
                                </div>
                              ) : (
                                <div className="flex gap-1.5 justify-center">
                                  <button
                                    type="button"
                                    onClick={() => startInlineEdit(item)}
                                    className="inline-flex items-center justify-center w-7 h-7 border border-sky-500/20 rounded-lg text-sky-400 hover:bg-sky-500/10 transition-colors cursor-pointer"
                                    title="টেবিলে রেট এডিট করুন"
                                  >
                                    <Edit size={13} />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDelete(item.id)}
                                    className="inline-flex items-center justify-center w-7 h-7 border border-red-500/10 rounded-lg text-red-400 hover:bg-red-500/5 transition-colors cursor-pointer"
                                    title="ডিলিট করুন"
                                  >
                                    <Trash2 size={14} />
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>

                {/* Server-Side Pagination Controls */}
                {hasSearched && totalCount > 0 && (
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 bg-[#131b2e]/90 border-t border-white/6 text-xs text-slate-300">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-slate-400">প্রতি পেজে:</span>
                      <select
                        value={pageSize}
                        onChange={(e) => handlePageSizeChange(parseInt(e.target.value, 10))}
                        className="bg-[#0b0f19] border border-white/10 rounded-lg px-2 py-1 text-slate-100 text-xs focus:outline-none focus:border-sky-500 cursor-pointer"
                      >
                        <option value={50}>50</option>
                        <option value={100}>100</option>
                        <option value={200}>200</option>
                      </select>
                      <span className="text-slate-400 ml-1">
                        পেজ <strong className="text-sky-400">{page.toLocaleString()}</strong> / {totalPages.toLocaleString()}
                        <span className="text-slate-500 ml-1.5">
                          ({((page - 1) * pageSize + 1).toLocaleString()}–{Math.min(page * pageSize, totalCount).toLocaleString()} / {totalCount.toLocaleString()})
                        </span>
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handlePageChange(1)}
                        disabled={page <= 1}
                        className="px-2.5 py-1.5 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                      >
                        প্রথম
                      </button>
                      <button
                        type="button"
                        onClick={() => handlePageChange(page - 1)}
                        disabled={page <= 1}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                      >
                        <ChevronLeft size={14} />
                        <span>পূর্ববর্তী</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handlePageChange(page + 1)}
                        disabled={page >= totalPages}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                      >
                        <span>পরবর্তী</span>
                        <ChevronRight size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handlePageChange(totalPages)}
                        disabled={page >= totalPages}
                        className="px-2.5 py-1.5 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                      >
                        শেষ
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Bulk Production Rate Modal */}
      {isBulkModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="relative bg-[#18223c] border border-white/10 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden">
            {/* Processing Lock Overlay with Spinner */}
            {bulkProcessing && (
              <div className="absolute inset-0 z-30 bg-[#0b0f19]/85 backdrop-blur-sm flex flex-col items-center justify-center gap-3 p-6 text-center">
                <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shadow-lg shadow-emerald-500/10">
                  <Loader2 size={30} className="text-emerald-400 animate-spin" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-bold text-slate-100">
                    বাল্ক প্রোডাকশন রেট প্রসেস হচ্ছে...
                  </p>
                  <p className="text-xs text-slate-400 max-w-xs">
                    অনুগ্রহ করে অপেক্ষা করুন। প্রসেস সম্পূর্ণ না হওয়া পর্যন্ত এই মোডালটি বন্ধ করা যাবে না।
                  </p>
                </div>
              </div>
            )}

            {/* Modal Header */}
            <div className="flex items-center justify-between p-5 border-b border-white/10 bg-[#131b2e]/90">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                  <Zap size={18} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-100">বাল্ক প্রোডাকশন রেট প্রসেস</h3>
                </div>
              </div>
              <button
                type="button"
                disabled={bulkProcessing}
                onClick={() => {
                  if (bulkProcessing) return;
                  setIsBulkModalOpen(false);
                  setBulkResult(null);
                }}
                className="text-slate-400 hover:text-slate-200 p-1.5 rounded-lg hover:bg-white/5 transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                title={bulkProcessing ? 'প্রসেস চলাকালীন বন্ধ করা যাবে না' : 'বন্ধ করুন'}
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Body / Form */}
            <form onSubmit={handleBulkProcess} className="p-6 space-y-4">
              {/* Process Description Box */}


              {/* Department & Section Select */}
              <div className="space-y-4">
                {/* Department Select */}
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5 flex items-center gap-1.5">
                    <Building2 size={13} className="text-sky-400" />
                    <span>ডিপার্টমেন্ট (Department) *</span>
                  </label>
                  <select
                    required
                    value={bulkDepartmentId}
                    onChange={(e) => {
                      setBulkDepartmentId(e.target.value);
                      setBulkSectionId('');
                    }}
                    className="w-full bg-[#0b0f19]/60 border border-white/10 rounded-xl py-2 px-3 text-slate-100 text-xs focus:outline-none focus:border-sky-500 transition-colors cursor-pointer"
                  >
                    <option value="">-- ডিপার্টমেন্ট নির্বাচন করুন --</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} {d.code ? `(${d.code})` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Section Select */}
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5 flex items-center gap-1.5">
                    <Layers size={13} className="text-sky-400" />
                    <span>সেকশন (Section) *</span>
                  </label>
                  <select
                    required
                    disabled={!bulkDepartmentId}
                    value={bulkSectionId}
                    onChange={(e) => setBulkSectionId(e.target.value)}
                    className="w-full bg-[#0b0f19]/60 border border-white/10 rounded-xl py-2 px-3 text-slate-100 text-xs focus:outline-none focus:border-sky-500 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <option value="">
                      {!bulkDepartmentId ? '-- প্রথমে ডিপার্টমেন্ট নির্বাচন করুন --' : '-- সেকশন নির্বাচন করুন --'}
                    </option>
                    {bulkFilteredSections.map((s) => (
                      <option key={s.id} value={s.id}>{s.name} ({s.code})</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Date Pickers */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    শুরুর তারিখ (Start Date) *
                  </label>
                  <input
                    type="date"
                    required
                    value={bulkStartDate}
                    onChange={(e) => setBulkStartDate(e.target.value)}
                    className="w-full bg-[#0b0f19]/60 border border-white/10 rounded-xl py-2 px-3 text-slate-100 text-xs focus:outline-none focus:border-sky-500 transition-colors"
                  />
                  <p className="text-[10px] text-emerald-400/90 mt-1">
                    ✓ এই তারিখটি ইফেক্টিভ ডেট হিসেবে সেভ হবে
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    শেষ তারিখ (End Date) *
                  </label>
                  <input
                    type="date"
                    required
                    value={bulkEndDate}
                    onChange={(e) => setBulkEndDate(e.target.value)}
                    className="w-full bg-[#0b0f19]/60 border border-white/10 rounded-xl py-2 px-3 text-slate-100 text-xs focus:outline-none focus:border-sky-500 transition-colors"
                  />
                </div>
              </div>

              {/* Result Summary Box */}
              {bulkResult && bulkResult.summary && (
                <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-4 text-xs space-y-2 text-emerald-300">
                  <div className="font-bold text-sm text-emerald-400 flex items-center gap-1.5">
                    <CheckCircle size={16} />
                    <span>প্রসেসিং ফলাফল:</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[11px] pt-1">
                    <div>• মোট কম্বিনেশন: <strong>{bulkResult.summary.totalCombos} টি</strong></div>
                    <div>• নতুন তৈরি হয়েছে: <strong>{bulkResult.summary.created} টি</strong></div>
                    <div>• পূর্বের রেট কপি: <strong>{bulkResult.summary.copiedFromPrev} টি</strong></div>
                    <div>• রেট ০ ধার্য হয়েছে: <strong>{bulkResult.summary.zeroRate} টি</strong></div>
                    <div>• পূর্বে বিদ্যমান ছিল: <strong>{bulkResult.summary.alreadyExisting} টি</strong></div>
                    <div>• ইফেক্টিভ ডেট: <strong>{bulkResult.summary.effectiveDate}</strong></div>
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-white/5">
                <button
                  type="button"
                  disabled={bulkProcessing}
                  onClick={() => {
                    if (bulkProcessing) return;
                    setIsBulkModalOpen(false);
                    setBulkResult(null);
                  }}
                  className="px-4 py-2 text-xs font-medium text-slate-300 hover:text-white bg-white/5 hover:bg-white/10 rounded-xl transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {bulkResult ? 'বন্ধ করুন' : 'বাতিল'}
                </button>

                <button
                  type="submit"
                  disabled={bulkProcessing}
                  className="bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white text-xs font-semibold px-5 py-2 rounded-xl shadow-lg shadow-emerald-500/20 transition-all cursor-pointer flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {bulkProcessing ? (
                    <>
                      <Loader2 size={14} className="animate-spin" />
                      <span>প্রসেস হচ্ছে...</span>
                    </>
                  ) : (
                    <>
                      <Zap size={14} className="text-amber-300" />
                      <span>প্রসেস শুরু করুন</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Rate Increment Modal (With Live Preview) */}
      {isIncModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-[#131b2e] border border-violet-500/25 rounded-2xl w-full max-w-3xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="px-6 py-4 bg-[#0f1626] border-b border-white/8 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-violet-500/15 border border-violet-500/30 text-violet-400 flex items-center justify-center">
                  <TrendingUp size={18} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-100">
                    পিস রেট ইনক্রিমেন্ট ({loadingIncModalRows
                      ? 'সব ডাটা লোড হচ্ছে...'
                      : (!selectAllFiltered && selectedRatesMap.size > 0
                        ? `নির্বাচিত ${incTargetRows.length.toLocaleString()} টি`
                        : `ফিল্টারের সব ${incTargetRows.length.toLocaleString()} টি`)})
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    ইনক্রিমেন্টের সম্পূর্ণ হিস্টোরি আলাদা টেবিলে সংরক্ষিত থাকবে এবং যেকোনো সময় পুরোনো রেটে ফেরত আনা যাবে
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={incApplying}
                onClick={() => setIsIncModalOpen(false)}
                className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white cursor-pointer disabled:opacity-40"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleApplyIncrement} className="flex-1 flex flex-col overflow-hidden">
              <div className="p-5 space-y-4 overflow-y-auto flex-1">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {/* Increment Type */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">ইনক্রিমেন্ট ধরন</label>
                    <div className="grid grid-cols-2 gap-1.5 bg-[#0b0f19] p-1 rounded-xl border border-white/10">
                      <button
                        type="button"
                        onClick={() => setIncType('PERCENT')}
                        className={`py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${incType === 'PERCENT' ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'
                          }`}
                      >
                        শতকরা (%)
                      </button>
                      <button
                        type="button"
                        onClick={() => setIncType('FIXED')}
                        className={`py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${incType === 'FIXED' ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'
                          }`}
                      >
                        টাকা (+৳)
                      </button>
                    </div>
                  </div>

                  {/* Increment Value */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      পরিমাণ ({incType === 'PERCENT' ? '%' : 'BDT'}) <span className="text-rose-400">*</span>
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={incValue}
                      onChange={(e) => setIncValue(e.target.value)}
                      placeholder={incType === 'PERCENT' ? 'যেমন: 5 বা 10' : 'যেমন: 0.50 বা 2'}
                      required
                      autoFocus
                      className="w-full bg-[#0b0f19] border border-white/10 rounded-xl px-3 py-2 text-sm text-emerald-400 font-bold focus:outline-none focus:border-violet-500"
                    />
                  </div>

                  {/* Rounding Mode */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">রাউন্ডিং</label>
                    <select
                      value={incRounding}
                      onChange={(e) => setIncRounding(e.target.value)}
                      className="w-full bg-[#0b0f19] border border-white/10 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-violet-500"
                    >
                      <option value="TWO_DECIMAL">২ দশমিক ঘর (যেমন: 2.15)</option>
                      <option value="ROUND_INT">পূর্ণসংখ্যা রাউন্ড (যেমন: 35)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-300 mb-1">মন্তব্য / নোট (ঐচ্ছিক)</label>
                    <input
                      type="text"
                      value={incNote}
                      onChange={(e) => setIncNote(e.target.value)}
                      placeholder="যেমন: Nov-Dec 2026 Sewing 5% Increment"
                      className="w-full bg-[#0b0f19] border border-white/10 rounded-xl px-3 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-violet-500"
                    />
                  </div>
                  <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer pt-4">
                    <input
                      type="checkbox"
                      checked={incSkipZero}
                      onChange={(e) => setIncSkipZero(e.target.checked)}
                      className="w-3.5 h-3.5 rounded accent-violet-500 cursor-pointer"
                    />
                    <span>0 রেট স্কিপ করুন</span>
                  </label>
                </div>

                {/* Live Preview Table */}
                <div className="border border-white/8 rounded-xl overflow-hidden bg-[#0b0f19]/60">
                  <div className="px-3 py-2 bg-[#18223c] border-b border-white/8 flex items-center justify-between text-[11px] text-slate-300">
                    <span className="font-semibold">লাইভ প্রিভিউ (সর্বোচ্চ ৫০টি দেখানো হচ্ছে)</span>
                    <div className="flex items-center gap-3">
                      <span>আপডেট হবে: <strong className="text-emerald-400">{incPreviewRows.filter(r => !r.skipped && r.diff !== 0).length}</strong> টি</span>
                      {incPreviewRows.filter(r => r.skipped).length > 0 && (
                        <span>স্কিপ (0 রেট): <strong className="text-amber-400">{incPreviewRows.filter(r => r.skipped).length}</strong> টি</span>
                      )}
                    </div>
                  </div>
                  <div className="max-h-56 overflow-y-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="sticky top-0 bg-[#131b2e]">
                        <tr className="border-b border-white/6 text-slate-400">
                          <th className="py-1.5 px-3">স্টাইল</th>
                          <th className="py-1.5 px-3">প্রসেস</th>
                          <th className="py-1.5 px-3 text-right">পুরোনো রেট</th>
                          <th className="py-1.5 px-3 text-right">নতুন রেট</th>
                          <th className="py-1.5 px-3 text-right">পার্থক্য</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                        {loadingIncModalRows ? (
                          <tr>
                            <td colSpan="5" className="py-8 text-center text-slate-400">
                              <Loader2 size={16} className="animate-spin inline mr-2 text-violet-400" />
                              ফিল্টারের সব রেকর্ড লোড হচ্ছে...
                            </td>
                          </tr>
                        ) : incPreviewRows.slice(0, 50).map(r => (
                          <tr key={r.id} className={r.skipped ? 'opacity-45' : ''}>
                            <td className="py-1 px-3 font-semibold text-sky-400">{r.style_no}</td>
                            <td className="py-1 px-3 text-slate-300">{r.process_name}</td>
                            <td className="py-1 px-3 text-right text-slate-300">{r.oldRate.toFixed(2)}</td>
                            <td className="py-1 px-3 text-right font-bold text-emerald-400">
                              {r.skipped ? 'স্কিপ (0)' : r.newRate.toFixed(2)}
                            </td>
                            <td className="py-1 px-3 text-right font-semibold text-amber-400">
                              {r.skipped ? '—' : `${r.diff >= 0 ? '+' : ''}${r.diff.toFixed(2)}`}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              <div className="px-6 py-3.5 bg-[#0f1626] border-t border-white/8 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  disabled={incApplying}
                  onClick={() => setIsIncModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-300 hover:text-white bg-white/5 hover:bg-white/10 rounded-xl cursor-pointer disabled:opacity-40"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={incApplying || incPreviewRows.filter(r => !r.skipped && r.diff !== 0).length === 0}
                  className="bg-gradient-to-r from-violet-500 to-purple-600 hover:from-violet-400 hover:to-purple-500 text-white text-xs font-bold px-5 py-2 rounded-xl shadow-lg shadow-violet-500/20 flex items-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {incApplying ? (
                    <>
                      <Loader2 size={14} className="animate-spin" />
                      <span>সেভ হচ্ছে...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle size={14} />
                      <span>ইনক্রিমেন্ট কনফার্ম ও সেভ করুন</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
