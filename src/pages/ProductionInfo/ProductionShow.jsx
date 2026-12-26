import React, { useState, useEffect, useRef, useMemo } from 'react';
import { RefreshCw, BarChart2, Filter, Search, RotateCcw, Edit, Trash2, Check, XCircle, Calendar, ChevronDown, ChevronLeft, ChevronRight, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { useUnit } from '../../context/UnitContext';

function SearchableSelect({
  options = [],
  value,
  onChange,
  placeholder = 'Select...',
  required = false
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
          className="w-full bg-[#0b0f19]/50 border border-white/6 rounded-lg py-2 px-3 pr-8 text-slate-100 text-xs focus:outline-none focus:border-sky-500 transition-colors cursor-pointer"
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
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-rose-400 transition-colors p-0.5 rounded-full cursor-pointer"
            title="রিসেট করুন"
          >
            <X size={14} />
          </button>
        ) : (
          <ChevronDown size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
        )}
      </div>

      {isOpen && (
        <div className="absolute z-[9999] left-0 right-0 mt-1 max-h-60 overflow-y-auto bg-[#0f172a] border border-white/10 rounded-xl shadow-2xl backdrop-blur-xl py-1 divide-y divide-white/5">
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

// Helper to format date in local DD/MM/YYYY format without UTC timezone shift
const formatDateLocal = (dateVal) => {
  if (!dateVal) return '—';
  if (typeof dateVal === 'string' && dateVal.includes('T')) {
    const datePart = dateVal.split('T')[0];
    const [year, month, day] = datePart.split('-');
    if (year && month && day) {
      return `${day}/${month}/${year}`;
    }
  }
  const d = new Date(dateVal);
  if (isNaN(d.getTime())) return String(dateVal);
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
};

const getTodayDateString = () => {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export default function ProductionShow({ token }) {
  const { selectedUnitId } = useUnit();
  const [productionList, setProductionList] = useState([]);
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);

  // Server-side Pagination & SQL Total States
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(100);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [totalQuantity, setTotalQuantity] = useState(0);

  // Dropdown Categories State
  const [departments, setDepartments] = useState([]);
  const [sections, setSections] = useState([]);
  const [blocks, setBlocks] = useState([]);
  const [styles, setStyles] = useState([]);
  const [processes, setProcesses] = useState([]);

  // Filter Input States (Default Date set to Today)
  const [searchDepartment, setSearchDepartment] = useState('');
  const [searchSection, setSearchSection] = useState('');
  const [searchBlock, setSearchBlock] = useState('');
  const [searchStyle, setSearchStyle] = useState('');
  const [searchProcess, setSearchProcess] = useState('');
  const [searchCardNo, setSearchCardNo] = useState('');
  const [fromDate, setFromDate] = useState(getTodayDateString());
  const [toDate, setToDate] = useState(getTodayDateString());

  // Editing Quantity State
  const [editingId, setEditingId] = useState(null);
  const [editQty, setEditQty] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  useEffect(() => {
    fetchDropdownOptions();
    if (selectedUnitId && selectedUnitId !== 'ALL') {
      fetchProductionList();
    }
  }, [token]);

  const ensureUnitSelected = () => {
    if (!selectedUnitId || selectedUnitId === 'ALL') {
      toast.error('ডাটা সার্চ করার আগে যে কোনো একটি ইউনিট সিলেক্ট করুন!', {
        id: 'prod-show-unit-required',
        duration: 4000
      });
      return false;
    }
    return true;
  };

  // Max 31-day date range guard when neither Style nor Card No is provided
  const validateDateRangeGuard = (customFilters = null) => {
    const st = customFilters ? customFilters.searchStyle : searchStyle;
    const card = customFilters ? customFilters.searchCardNo : searchCardNo;
    const fromD = customFilters ? customFilters.fromDate : fromDate;
    const toD = customFilters ? customFilters.toDate : toDate;

    const hasStyle = !!(st && String(st).trim() !== '');
    const hasCard = !!(card && String(card).trim() !== '');

    if (!hasStyle && !hasCard) {
      if (!fromD || !toD) {
        toast.error('স্টাইল নম্বর অথবা কার্ড নম্বর না দিলে সর্বোচ্চ ৩১ দিনের তারিখ রেঞ্জ (হইতে ও পর্যন্ত তারিখ) নির্বাচন করুন!', {
          id: 'prod-show-date-guard',
          duration: 5000
        });
        return false;
      }
      const start = new Date(`${fromD}T00:00:00.000Z`);
      const end = new Date(`${toD}T00:00:00.000Z`);
      if (start > end) {
        toast.error('হইতে তারিখ পর্যন্ত তারিখের চেয়ে বড় হতে পারে না!', {
          id: 'prod-show-date-guard',
          duration: 4000
        });
        return false;
      }
      const diffDays = Math.floor((end - start) / (1000 * 60 * 60 * 24)) + 1;
      if (diffDays > 31) {
        toast.error(`স্টাইল নম্বর অথবা কার্ড নম্বর না দিলে সর্বোচ্চ ৩১ দিনের ডাটা দেখা যাবে (আপনি ${diffDays} দিন নির্বাচন করেছেন)। অনুগ্রহ করে ৩১ দিনের মধ্যে তারিখ দিন অথবা স্টাইল/কার্ড নম্বর নির্বাচন করুন!`, {
          id: 'prod-show-date-guard',
          duration: 5000
        });
        return false;
      }
    }
    return true;
  };

  const fetchDropdownOptions = () => {
    const headers = { 'Authorization': `Bearer ${token}` };
    Promise.all([
      fetch('http://localhost:5000/api/departments', { headers }).then(r => r.json()),
      fetch('http://localhost:5000/api/sections', { headers }).then(r => r.json()),
      fetch('http://localhost:5000/api/blocks', { headers }).then(r => r.json()),
      fetch('http://localhost:5000/api/styles?status=Active', { headers }).then(r => r.json())
    ])
      .then(([deptData, secData, blkData, stData]) => {
        setDepartments(Array.isArray(deptData) ? deptData : []);
        setSections(Array.isArray(secData) ? secData : []);
        setBlocks(Array.isArray(blkData) ? blkData : []);
        setStyles(Array.isArray(stData) ? stData : []);
      })
      .catch(err => console.error('Error fetching dropdown categories:', err));
  };

  // Fetch Production Records using applied filters with server-side pagination
  const fetchProductionList = (customFilters = null, targetPage = 1, targetLimit = pageSize) => {
    setLoading(true);
    setHasSearched(true);

    const dept = customFilters ? customFilters.searchDepartment : searchDepartment;
    const sec = customFilters ? customFilters.searchSection : searchSection;
    const blk = customFilters ? customFilters.searchBlock : searchBlock;
    const st = customFilters ? customFilters.searchStyle : searchStyle;
    const pr = customFilters ? customFilters.searchProcess : searchProcess;
    const card = customFilters ? customFilters.searchCardNo : searchCardNo;
    const fromD = customFilters ? customFilters.fromDate : fromDate;
    const toD = customFilters ? customFilters.toDate : toDate;

    const params = new URLSearchParams();
    params.append('page', String(targetPage));
    params.append('limit', String(targetLimit));
    if (dept) params.append('department_id', dept);
    if (sec) params.append('section_name', sec);
    if (blk) params.append('block_name', blk);
    if (st) params.append('style_no', st);
    if (pr) params.append('process_name', pr);
    if (card) params.append('card_no', card);
    if (fromD) params.append('from_date', fromD);
    if (toD) params.append('to_date', toD);

    const url = `http://localhost:5000/api/production?${params.toString()}`;
    const headers = { 'Authorization': `Bearer ${token}` };
    if (selectedUnitId && selectedUnitId !== 'ALL') {
      headers['x-unit-id'] = selectedUnitId;
    }

    fetch(url, { headers })
      .then(async res => {
        const resData = await res.json();
        if (!res.ok) {
          throw new Error(resData.message || 'প্রোডাকশন ডাটা লোড করতে ব্যর্থ হয়েছে');
        }
        return resData;
      })
      .then(resData => {
        if (resData && Array.isArray(resData.data) && resData.pagination) {
          setProductionList(resData.data);
          setPage(resData.pagination.page);
          setTotalCount(resData.pagination.totalCount || 0);
          setTotalPages(resData.pagination.totalPages || 1);
          setTotalQuantity(resData.pagination.totalQuantity || 0);
        } else {
          const arr = Array.isArray(resData) ? resData : [];
          setProductionList(arr);
          setPage(1);
          setTotalCount(arr.length);
          setTotalPages(1);
          setTotalQuantity(arr.reduce((sum, item) => sum + (Number(item.quantity || item.qty) || 0), 0));
        }
        setLoading(false);
      })
      .catch(err => {
        console.error('Error fetching production logs:', err);
        toast.error(err.message || 'প্রোডাকশন ডাটা লোড করতে ব্যর্থ হয়েছে');
        setLoading(false);
      });
  };

  const handleSearchSubmit = (e) => {
    if (e) e.preventDefault();
    if (!ensureUnitSelected()) return;
    if (!validateDateRangeGuard()) return;
    fetchProductionList(null, 1, pageSize);
    toast.success('ফিল্টার অনুযায়ী নতুন ডাটা ফেচ করা হয়েছে!');
  };

  const handlePageChange = (newPage) => {
    if (newPage < 1 || newPage > totalPages || newPage === page) return;
    if (!ensureUnitSelected()) return;
    if (!validateDateRangeGuard()) return;
    fetchProductionList(null, newPage, pageSize);
  };

  const handlePageSizeChange = (newLimit) => {
    setPageSize(newLimit);
    if (hasSearched && selectedUnitId && selectedUnitId !== 'ALL') {
      fetchProductionList(null, 1, newLimit);
    }
  };

  const handleResetFilters = () => {
    const today = getTodayDateString();
    setSearchDepartment('');
    setSearchSection('');
    setSearchBlock('');
    setSearchStyle('');
    setSearchProcess('');
    setSearchCardNo('');
    setFromDate(today);
    setToDate(today);
    setPage(1);

    if (selectedUnitId && selectedUnitId !== 'ALL') {
      fetchProductionList({
        searchDepartment: '',
        searchSection: '',
        searchBlock: '',
        searchStyle: '',
        searchProcess: '',
        searchCardNo: '',
        fromDate: today,
        toDate: today
      }, 1, pageSize);
    } else {
      setProductionList([]);
      setTotalCount(0);
      setTotalPages(1);
      setTotalQuantity(0);
      setHasSearched(false);
    }
    toast.success('আজকের তারিখের ফিল্টার রিসেট করা হয়েছে!');
  };

  // Start Editing Quantity
  const handleStartEdit = (item) => {
    setEditingId(item.id);
    setEditQty(item.quantity || item.qty || '');
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setEditQty('');
  };

  // Save Updated Quantity
  const handleSaveQuantity = (id) => {
    if (!editQty || isNaN(editQty) || parseInt(editQty) < 0) {
      toast.error('সঠিক প্রোডাকশন কোয়ান্টিটি ইনপুট দিন!');
      return;
    }

    setSavingEdit(true);

    fetch(`http://localhost:5000/api/production/${id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ quantity: parseInt(editQty) })
    })
      .then(async res => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Failed to update quantity');
        return data;
      })
      .then(() => {
        toast.success('প্রোডাকশন কোয়ান্টিটি সফলভাবে আপডেট করা হয়েছে!');
        setEditingId(null);
        setSavingEdit(false);
        fetchProductionList(null, page, pageSize);
      })
      .catch(err => {
        toast.error(err.message);
        setSavingEdit(false);
      });
  };

  // Delete Record
  const handleDelete = (id) => {
    if (window.confirm('আপনি কি এই প্রোডাকশন রেকর্ডটি ডিলিট করতে চান?')) {
      fetch(`http://localhost:5000/api/production/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      })
        .then(async res => {
          const data = await res.json();
          if (!res.ok) throw new Error(data.message || 'Failed to delete production record');
          return data;
        })
        .then(() => {
          toast.success('প্রোডাকশন রেকর্ড সফলভাবে ডিলিট করা হয়েছে!');
          if (editingId === id) handleCancelEdit();
          fetchProductionList(null, page, pageSize);
        })
        .catch(err => toast.error(err.message));
    }
  };

  // Department-wise serialized sections for the filter dropdown
  const filteredSections = (searchDepartment
    ? sections.filter(s => String(s.department_id) === String(searchDepartment))
    : [...sections]
  ).sort((a, b) => (a.name || '').localeCompare(b.name || '', undefined, { numeric: true, sensitivity: 'base' }));

  const selectedSecObj = sections.find(s => s.name === searchSection);
  const selectedStObj = styles.find(s => s.style_no === searchStyle);

  // Fetch ONLY Active processes on-demand when both Section & Style are selected
  useEffect(() => {
    if (!selectedSecObj || !selectedStObj) {
      setProcesses([]);
      return;
    }
    fetch(`http://localhost:5000/api/processes?section_id=${selectedSecObj.id}&style_id=${selectedStObj.id}&status=Active&active_style_only=true`, {
      headers: { 'Authorization': `Bearer ${token}` }
    })
      .then(r => r.json())
      .then(data => setProcesses(Array.isArray(data) ? data : []))
      .catch(() => setProcesses([]));
  }, [token, selectedSecObj?.id, selectedStObj?.id]);

  // Section + Style wise Active process load
  const filteredProcesses = processes;

  const styleOptions = useMemo(() => (
    styles?.map((st) => ({
      id: st.style_no,
      label: st.style_no
    })) || []
  ), [styles]);

  const startRow = totalCount === 0 ? 0 : (page - 1) * pageSize + 1;
  const endRow = Math.min(page * pageSize, totalCount);

  return (
    <div className="space-y-6">
      {/* Header & Refresh */}
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-slate-100 flex items-center gap-2">
          <BarChart2 size={18} className="text-sky-400" />
          উৎপাদন বিবরণী রিপোর্ট ও ফিল্টার
        </h3>
        <button
          onClick={() => {
            if (!ensureUnitSelected()) return;
            if (!validateDateRangeGuard()) return;
            fetchProductionList(null, page, pageSize);
          }}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-white/6 rounded-lg text-slate-300 hover:bg-white/5 transition-colors cursor-pointer text-xs font-semibold"
        >
          <RefreshCw size={14} />
          রিফ্রেশ ডাটা
        </button>
      </div>

      {/* Filter Search Form Panel */}
      <form onSubmit={handleSearchSubmit} className="relative z-20 bg-[#18223c]/75 backdrop-blur-md border border-white/6 rounded-2xl p-5 shadow-xl space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-white/6">
          <div className="flex items-center gap-2 text-slate-200 font-semibold text-sm">
            <Filter size={16} className="text-sky-400" />
            <span>ফিল্টার ওয়াইজ সার্চ প্যানেল</span>
          </div>
          {(searchDepartment || searchSection || searchBlock || searchStyle || searchProcess || searchCardNo || fromDate || toDate) && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="text-xs text-red-400 hover:text-red-300 flex items-center gap-1 cursor-pointer transition-colors"
            >
              <RotateCcw size={13} />
              <span>ফিল্টার রিসেট করুন</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-9 gap-2">
          {/* Department Filter */}
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">ডিপার্টমেন্ট</label>
            <select
              className="w-full bg-[#0b0f19]/50 border border-white/6 rounded-lg py-2 px-3 text-slate-100 text-xs focus:outline-none focus:border-sky-500 transition-colors"
              value={searchDepartment}
              onChange={(e) => {
                setSearchDepartment(e.target.value);
                setSearchSection('');
                setSearchProcess('');
              }}
            >
              <option value="">ডিপার্টমেন্ট</option>
              {departments.map(dept => (
                <option key={dept.id} value={dept.id}>{dept.name}</option>
              ))}
            </select>
          </div>

          {/* Section Filter */}
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">সেকশন</label>
            <select
              className="w-full bg-[#0b0f19]/50 border border-white/6 rounded-lg py-2 px-3 text-slate-100 text-xs focus:outline-none focus:border-sky-500 transition-colors"
              value={searchSection}
              onChange={(e) => {
                setSearchSection(e.target.value);
                setSearchProcess('');
              }}
            >
              <option value="">সেকশন</option>
              {filteredSections.map(sec => (
                <option key={sec.id} value={sec.name}>{sec.name}</option>
              ))}
            </select>
          </div>

          {/* Block Filter */}
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">ব্লক/লাইন</label>
            <select
              className="w-full bg-[#0b0f19]/50 border border-white/6 rounded-lg py-2 px-3 text-slate-100 text-xs focus:outline-none focus:border-sky-500 transition-colors"
              value={searchBlock}
              onChange={(e) => setSearchBlock(e.target.value)}
            >
              <option value="">ব্লক/লাইন</option>
              {blocks.map(blk => (
                <option key={blk.id} value={blk.name}>{blk.name}</option>
              ))}
            </select>
          </div>

          {/* Style Filter */}
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">স্টাইল নম্বর</label>
            <SearchableSelect
              options={styleOptions}
              value={searchStyle}
              onChange={(val) => {
                setSearchStyle(val);
                setSearchProcess('');
              }}
              placeholder="স্টাইল"
            />
          </div>

          {/* Process Filter */}
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">প্রসেস</label>
            <select
              className="w-full bg-[#0b0f19]/50 border border-white/6 rounded-lg py-2 px-3 text-slate-100 text-xs focus:outline-none focus:border-sky-500 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              value={searchProcess}
              onChange={(e) => {
                setSearchProcess(e.target.value);
              }}
              disabled={!searchSection || !searchStyle}
            >
              <option value="">
                {!searchSection
                  ? "প্রথমে সেকশন সিলেক্ট করুন"
                  : !searchStyle
                    ? "প্রথমে স্টাইল সিলেক্ট করুন"
                    : filteredProcesses.length === 0
                      ? "কোনো প্রসেস পাওয়া যায়নি"
                      : "প্রসেস"}
              </option>
              {filteredProcesses.map(pr => (
                <option key={pr.id} value={pr.process_name}>{pr.process_name}</option>
              ))}
            </select>
          </div>

          {/* Card No Search Input */}
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">কার্ড নম্বর</label>
            <div className="relative">
              <input
                type="text"
                className="w-full bg-[#0b0f19]/50 border border-white/6 rounded-lg py-2 pl-8 pr-3 text-slate-100 text-xs focus:outline-none focus:border-sky-500 transition-colors"
                value={searchCardNo}
                onChange={(e) => setSearchCardNo(e.target.value)}
                placeholder="উদা. EMP-1001 বা 1001"
              />
              <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            </div>
          </div>

          {/* Date Range: From Date */}
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5 flex items-center gap-1">
              <Calendar size={13} className="text-sky-400" />
              <span>হইতে তারিখ </span>
            </label>
            <input
              type="date"
              className="w-full bg-[#0b0f19]/50 border border-white/6 rounded-lg py-2 px-3 text-slate-100 text-xs focus:outline-none focus:border-sky-500 transition-colors"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
            />
          </div>

          {/* Date Range: To Date */}
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5 flex items-center gap-1">
              <Calendar size={13} className="text-sky-400" />
              <span>পর্যন্ত তারিখ </span>
            </label>
            <input
              type="date"
              className="w-full bg-[#0b0f19]/50 border border-white/6 rounded-lg py-2 px-3 text-slate-100 text-xs focus:outline-none focus:border-sky-500 transition-colors"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
            />
          </div>

          {/* Search Trigger Button */}
          <div className="flex items-end">
            <button
              type="submit"
              className="w-full bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white font-semibold py-2 px-4 rounded-lg shadow-lg shadow-sky-500/10 transition-colors cursor-pointer flex items-center justify-center gap-2 text-xs"
            >
              <Search size={15} />
              <span>সার্চ করুন (Search)</span>
            </button>
          </div>
        </div>

        {/* Filter Summary Metrics */}
        <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 border-t border-white/5">
          <div className="flex items-center gap-3 flex-wrap">
            <span>
              প্রাপ্ত মোট রেকর্ড: <strong className="text-sky-400 font-bold">{totalCount.toLocaleString()}</strong> টি
            </span>
            {totalCount > 0 && (
              <span className="text-slate-500">
                (দেখানো হচ্ছে {startRow.toLocaleString()}–{endRow.toLocaleString()})
              </span>
            )}
          </div>
          <div>
            মোট উৎপাদন পরিমাণ: <strong className="text-emerald-400 font-bold">{totalQuantity.toLocaleString()} pcs</strong>
          </div>
        </div>
      </form>

      {/* Production Report Table */}
      {loading ? (
        <div className="text-slate-400">ডাটা লোড হচ্ছে...</div>
      ) : (
        <div className="border border-white/6 rounded-2xl overflow-hidden bg-[#18223c]/75 backdrop-blur-md overflow-x-auto shadow-xl">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="bg-[#131b2e] border-b border-white/6">
                <th className="py-3.5 px-4 text-slate-300 font-semibold">ক্রমিক</th>
                <th className="py-3.5 px-4 text-slate-300 font-semibold">কার্ড নম্বর</th>
                <th className="py-3.5 px-4 text-slate-300 font-semibold">সেকশন</th>
                <th className="py-3.5 px-4 text-slate-300 font-semibold">ব্লক/লাইন</th>
                <th className="py-3.5 px-4 text-slate-300 font-semibold">স্টাইল নম্বর</th>
                <th className="py-3.5 px-4 text-slate-300 font-semibold">প্রসেস</th>
                <th className="py-3.5 px-4 text-slate-300 font-semibold">কোয়ান্টিটি</th>
                <th className="py-3.5 px-4 text-slate-300 font-semibold">প্রোডাকশন ডেট</th>
                <th className="py-3.5 px-4 text-slate-300 font-semibold text-center">অ্যাকশন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/6">
              {productionList.length === 0 ? (
                <tr>
                  <td colSpan="9" className="text-center py-12 text-slate-400">
                    {hasSearched
                      ? "ফিল্টার ও ডেট রেঞ্জ অনুযায়ী কোনো প্রোডাকশন রেকর্ড পাওয়া যায়নি"
                      : "উপরে ফিল্টার ও তারিখ সিলেক্ট করে 'সার্চ করুন' বাটনে ক্লিক দিয়ে রিপোর্ট দেখুন"}
                  </td>
                </tr>
              ) : (
                productionList.map((item, index) => (
                  <tr key={item.id || index} className="hover:bg-white/2 transition-colors">
                    <td className="py-3.5 px-4 text-slate-400">{((page - 1) * pageSize + index + 1).toLocaleString()}</td>
                    <td className="py-3.5 px-4 font-semibold text-slate-200">
                      {item.display_card_no || item.card_no || '—'}
                      {item.emp_name ? <span className="block text-[11px] font-normal text-slate-400">{item.emp_name}</span> : null}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-slate-200">{item.section_name || '—'}</td>
                    <td className="py-3.5 px-4 text-slate-300">{item.block_name || '—'}</td>
                    <td className="py-3.5 px-4">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded text-xs font-medium bg-sky-500/10 text-sky-400 border border-sky-500/20">
                        {item.style_no || item.style || '—'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-slate-300">{item.process_name || '—'}</td>

                    {/* Editable Quantity Column */}
                    <td className="py-3.5 px-4">
                      {editingId === item.id ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            className="w-24 bg-[#0b0f19] border border-sky-500 rounded py-1 px-2 text-emerald-400 font-bold text-sm focus:outline-none"
                            value={editQty}
                            onChange={(e) => setEditQty(e.target.value)}
                            autoFocus
                          />
                          <button
                            onClick={() => handleSaveQuantity(item.id)}
                            disabled={savingEdit}
                            className="w-7 h-7 bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30 rounded flex items-center justify-center transition-colors cursor-pointer"
                            title="সংরক্ষণ করুন"
                          >
                            <Check size={15} />
                          </button>
                          <button
                            onClick={handleCancelEdit}
                            className="w-7 h-7 bg-white/5 text-slate-400 hover:bg-white/10 rounded flex items-center justify-center transition-colors cursor-pointer"
                            title="বাতিল"
                          >
                            <XCircle size={15} />
                          </button>
                        </div>
                      ) : (
                        <strong className="text-emerald-400 font-bold">
                          {Number(item.quantity || item.qty || 0).toLocaleString()} pcs
                        </strong>
                      )}
                    </td>

                    {/* Formatted Production Date in Local Format */}
                    <td className="py-3.5 px-4 text-slate-300 font-medium">
                      {formatDateLocal(item.production_date || item.date)}
                    </td>

                    {/* Action Column */}
                    <td className="py-3.5 px-4">
                      <div className="flex items-center justify-center gap-2">
                        {editingId !== item.id && (
                          <button
                            onClick={() => handleStartEdit(item)}
                            className="inline-flex items-center justify-center w-8 h-8 border border-white/6 rounded-lg text-slate-300 hover:bg-white/5 transition-colors cursor-pointer"
                            title="কোয়ান্টিটি সম্পাদনা করুন"
                          >
                            <Edit size={14} />
                          </button>
                        )}
                        <button
                          onClick={() => handleDelete(item.id)}
                          className="inline-flex items-center justify-center w-8 h-8 border border-red-500/10 rounded-lg text-red-400 hover:bg-red-500/5 transition-colors cursor-pointer"
                          title="রেকর্ড ডিলিট করুন"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>

          {/* Server-Side Pagination Controls */}
          {totalCount > 0 && (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 bg-[#131b2e]/90 border-t border-white/6 text-xs text-slate-300">
              <div className="flex items-center gap-2">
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
  );
}
