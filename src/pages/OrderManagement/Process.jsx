import React, { useState, useEffect, useRef, useMemo } from 'react';
import { GitBranch, Edit, Trash2, XCircle, Search, ChevronDown, X, AlertCircle, RotateCcw, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import toast from 'react-hot-toast';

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
                  আরও {(filteredOptions.length - MAX_VISIBLE).toLocaleString()} টি ফলাফল আছে — টাইপ করে খুঁজুন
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

export default function Process({ token }) {
  const [processes, setProcesses] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [sections, setSections] = useState([]);
  const [buyers, setBuyers] = useState([]);
  const [styles, setStyles] = useState([]);
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);

  // Form Fields
  const [departmentId, setDepartmentId] = useState('');
  const [sectionId, setSectionId] = useState('');
  const [buyerId, setBuyerId] = useState('');
  const [styleId, setStyleId] = useState('');
  const [processName, setProcessName] = useState('');
  const [type, setType] = useState('complete');
  const [status, setStatus] = useState('Active');

  const formFilteredSections = useMemo(() => (
    departmentId
      ? sections
          .filter(s => String(s.department_id) === String(departmentId))
          .sort((a, b) => (a.name || '').localeCompare(b.name || '', undefined, { numeric: true, sensitivity: 'base' }))
      : []
  ), [sections, departmentId]);

  const [editingId, setEditingId] = useState(null);
  const [formError, setFormError] = useState('');
  const [showForm, setShowForm] = useState(true);

  // Table Filter States
  const [filterDepartment, setFilterDepartment] = useState('');
  const [filterSection, setFilterSection] = useState('');
  const [filterBuyer, setFilterBuyer] = useState('');
  const [filterStyle, setFilterStyle] = useState('');
  const [filterType, setFilterType] = useState('');
  const [filterStatus, setFilterStatus] = useState('Active');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredSections = useMemo(() => (
    filterDepartment
      ? sections
          .filter(s => String(s.department_id) === String(filterDepartment))
          .sort((a, b) => (a.name || '').localeCompare(b.name || '', undefined, { numeric: true, sensitivity: 'base' }))
      : []
  ), [sections, filterDepartment]);

  useEffect(() => {
    // Auto data load is disabled; processes load only on explicit Search click
    fetchDepartments();
    fetchSections();
    fetchBuyers();
    fetchStyles();
  }, [token]);

  const fetchDepartments = () => {
    fetch('http://localhost:5000/api/departments', {
      headers: { 'Authorization': `Bearer ${token}` }
    })
      .then(res => res.json())
      .then(data => setDepartments(Array.isArray(data) ? data : []))
      .catch(err => console.error('Error fetching departments:', err));
  };

  const fetchSections = () => {
    fetch('http://localhost:5000/api/sections', {
      headers: { 'Authorization': `Bearer ${token}` }
    })
      .then(res => res.json())
      .then(data => setSections(Array.isArray(data) ? data : []))
      .catch(err => console.error('Error fetching sections:', err));
  };

  const fetchBuyers = () => {
    fetch('http://localhost:5000/api/buyers', {
      headers: { 'Authorization': `Bearer ${token}` }
    })
      .then(res => res.json())
      .then(data => setBuyers(Array.isArray(data) ? data : []))
      .catch(err => console.error('Error fetching buyers:', err));
  };

  const fetchStyles = () => {
    fetch('http://localhost:5000/api/styles?status=Active', {
      headers: { 'Authorization': `Bearer ${token}` }
    })
      .then(res => res.json())
      .then(data => setStyles(Array.isArray(data) ? data : []))
      .catch(err => console.error('Error fetching styles:', err));
  };

  const fetchProcesses = (
    deptVal = filterDepartment,
    secVal = filterSection,
    buyerVal = filterBuyer,
    typeVal = filterType,
    searchVal = searchQuery,
    styleVal = filterStyle,
    statusVal = filterStatus
  ) => {
    setLoading(true);
    setHasSearched(true);
    const params = new URLSearchParams();
    params.append('limit', '200');
    if (statusVal && String(statusVal).trim() !== '' && statusVal !== 'ALL') {
      params.append('status', String(statusVal).trim());
    }
    if (deptVal && String(deptVal).trim() !== '') params.append('department_id', String(deptVal).trim());
    if (secVal && String(secVal).trim() !== '') params.append('section_id', String(secVal).trim());
    if (buyerVal && String(buyerVal).trim() !== '') params.append('buyer_id', String(buyerVal).trim());
    if (styleVal && String(styleVal).trim() !== '') params.append('style_id', String(styleVal).trim());
    if (typeVal && typeVal.trim() !== '') params.append('type', typeVal.trim());
    if (searchVal && searchVal.trim() !== '') params.append('search', searchVal.trim());

    const qs = params.toString();
    const url = `http://localhost:5000/api/processes${qs ? `?${qs}` : ''}`;

    fetch(url, {
      headers: { 'Authorization': `Bearer ${token}` }
    })
      .then(res => res.json())
      .then(data => {
        setProcesses(Array.isArray(data) ? data : []);
        setLoading(false);
      })
      .catch(err => {
        console.error('Error fetching processes:', err);
        setLoading(false);
      });
  };

  const handleSearchSubmit = (e) => {
    if (e) e.preventDefault();
    fetchProcesses(filterDepartment, filterSection, filterBuyer, filterType, searchQuery, filterStyle, filterStatus);
    toast.success('ডাটাবেজ থেকে প্রসেস ডাটা লোড করা হচ্ছে...', { id: 'process-search' });
  };

  const handleResetSearch = () => {
    setFilterDepartment('');
    setFilterSection('');
    setFilterBuyer('');
    setFilterStyle('');
    setFilterType('');
    setFilterStatus('Active');
    setSearchQuery('');
    setProcesses([]);
    setHasSearched(false);
    toast.success('ফিল্টার রিসেট করা হয়েছে!');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!sectionId || !styleId || !processName || !type) {
      const errMsg = 'অনুগ্রহ করে সকল বাধ্যতাবোধক ঘর (Required fields) পূরণ করুন!';
      setFormError(errMsg);
      toast.error(errMsg);
      return;
    }

    const sId = parseInt(sectionId);
    const stId = parseInt(styleId);
    const selectedStyle = styles.find((st) => String(st.id) === String(styleId));
    const bId = selectedStyle?.buyer_id || (buyerId ? parseInt(buyerId) : null);
    const pName = processName.trim();

    const payload = {
      section_id: sId,
      buyer_id: bId,
      style_id: stId,
      process_name: pName,
      type,
      status
    };

    try {
      if (editingId !== null) {
        const res = await fetch(`http://localhost:5000/api/processes/${editingId}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Failed to update process');

        toast.success('প্রসেস সফলভাবে আপডেট করা হয়েছে!');
        setEditingId(null);
      } else {
        const res = await fetch('http://localhost:5000/api/processes', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Failed to save process');

        toast.success('নতুন প্রসেস সফলভাবে যুক্ত করা হয়েছে!');
      }

      setDepartmentId('');
      setSectionId('');
      setBuyerId('');
      setStyleId('');
      setProcessName('');
      setType('complete');
      setStatus('Active');
      setFormError('');
      if (hasSearched) {
        fetchProcesses(filterDepartment, filterSection, filterBuyer, filterType, searchQuery, filterStyle, filterStatus);
      }
    } catch (err) {
      setFormError(err.message);
      toast.error(err.message);
    }
  };

  const handleEdit = (proc) => {
    setShowForm(true);
    setEditingId(proc.id);
    setFormError('');
    const matchedSec = sections.find(s => String(s.id) === String(proc.section_id));
    setDepartmentId(matchedSec?.department_id || '');
    setSectionId(proc.section_id || '');
    setBuyerId(proc.buyer_id || '');
    setStyleId(proc.style_id || '');
    setProcessName(proc.process_name || '');
    setType(proc.type || 'complete');
    setStatus(proc.status || 'Active');
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setFormError('');
    setDepartmentId('');
    setSectionId('');
    setBuyerId('');
    setStyleId('');
    setProcessName('');
    setType('complete');
    setStatus('Active');
  };

  const handleDelete = (id) => {
    if (window.confirm('আপনি কি এই প্রসেসটি ডিলিট করতে চান?')) {
      fetch(`http://localhost:5000/api/processes/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      })
        .then(async res => {
          const data = await res.json();
          if (!res.ok) throw new Error(data.message || 'Failed to delete process');
          return data;
        })
        .then(() => {
          toast.success('প্রসেস রেকর্ড সফলভাবে ডিলিট করা হয়েছে!');
          if (hasSearched) {
            fetchProcesses(filterDepartment, filterSection, filterBuyer, filterType, searchQuery);
          }
          if (editingId === id) {
            handleCancelEdit();
          }
        })
        .catch(err => toast.error(err.message));
    }
  };

  const getTypeBadge = (typeVal) => {
    return typeVal === 'complete' ? (
      <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
        Complete
      </span>
    ) : (
      <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-amber-500/10 text-amber-400 border border-amber-500/20">
        Incomplete
      </span>
    );
  };

  const getStatusBadge = (statusVal) => {
    return statusVal === 'Active' ? (
      <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-sky-500/10 text-sky-400 border border-sky-500/20">
        Active
      </span>
    ) : (
      <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-red-500/10 text-red-400 border border-red-500/20">
        Inactive
      </span>
    );
  };

  const styleOptions = useMemo(() => (
    styles?.map((st) => ({
      id: st.id,
      label: st.style_no,
      sublabel: ''
    })) || []
  ), [styles]);

  const filterStyleOptions = useMemo(() => (
    styles.map((st) => ({
      id: st.id,
      label: st.style_no,
      sublabel: ''
    }))
  ), [styles]);

  const buyerOptions = useMemo(() => (
    buyers?.map((b) => ({
      id: b.id,
      label: b.name
    })) || []
  ), [buyers]);

  return (
    <div className="space-y-4">
      {/* Top Form Show/Hide Toggle Bar */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => setShowForm(prev => !prev)}
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer shadow-sm ${
            showForm
              ? 'bg-white/5 hover:bg-white/10 text-slate-200 border-white/10'
              : 'bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 border-sky-500/30 shadow-sky-500/10'
          }`}
          title={showForm ? 'নতুন প্রসেস ফর্ম হাইড করুন (তালিকা বড় করতে)' : 'নতুন প্রসেস ফর্ম দেখান'}
        >
          {showForm ? (
            <>
              <PanelLeftClose size={15} className="text-sky-400" />
              <span>ফর্ম হাইড করুন</span>
            </>
          ) : (
            <>
              <PanelLeftOpen size={15} className="text-sky-400" />
              <span>নতুন প্রসেস ফর্ম দেখান</span>
            </>
          )}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Form Panel (Collapsible) */}
        {showForm && (
        <div className="relative z-20 lg:col-span-1 bg-[#18223c]/75 backdrop-blur-md border border-white/6 rounded-2xl p-6 shadow-xl w-full">
          <h3 className="text-lg font-semibold text-slate-100 mb-5 flex items-center gap-2">
            <GitBranch size={18} className="text-sky-400" />
            {editingId !== null ? 'প্রসেস সংশোধন করুন' : 'নতুন প্রসেস যুক্ত করুন'}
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
                }}
                required
              >
                <option value="">Select Department</option>
                {departments?.map((d) => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">সেকশন (Section) *</label>
              <select
                className="w-full bg-[#0b0f19]/50 border border-white/6 rounded-lg py-2 px-3 text-slate-100 text-sm focus:outline-none focus:border-sky-500 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                value={sectionId}
                onChange={(e) => setSectionId(e.target.value)}
                required
                disabled={!departmentId}
              >
                <option value="">
                  {!departmentId ? 'First select a department' : 'Select Section'}
                </option>
                {formFilteredSections?.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">স্টাইল (Style) *</label>
              <SearchableSelect
                options={styleOptions}
                value={styleId}
                onChange={(selectedId) => {
                  setStyleId(selectedId);
                  const matchedStyle = styles.find((st) => String(st.id) === String(selectedId));
                  setBuyerId(matchedStyle ? matchedStyle.buyer_id : '');
                }}
                placeholder="Select Active Style..."
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">প্রসেস (Process) *</label>
              <input
                type="text"
                className="w-full bg-[#0b0f19]/50 border border-white/6 rounded-lg py-2 px-3 text-slate-100 text-sm focus:outline-none focus:border-sky-500 transition-colors"
                value={processName}
                onChange={(e) => setProcessName(e.target.value)}
                placeholder=""
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">টাইপ (Type) *</label>
              <select
                className="w-full bg-[#0b0f19]/50 border border-white/6 rounded-lg py-2 px-3 text-slate-100 text-sm focus:outline-none focus:border-sky-500 transition-colors"
                value={type}
                onChange={(e) => setType(e.target.value)}
                required
              >
                <option value="complete">Complete</option>
                <option value="incomplete">Incomplete</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">স্ট্যাটাস</label>
              <select
                className="w-full bg-[#0b0f19]/50 border border-white/6 rounded-lg py-2 px-3 text-slate-100 text-sm focus:outline-none focus:border-sky-500 transition-colors"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>

            <div className="flex gap-3 pt-2">
              <button type="submit" className="flex-1 bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white font-medium py-2 px-4 rounded-lg shadow-lg shadow-sky-500/10 transition-colors duration-200 cursor-pointer text-center text-sm">
                {editingId !== null ? 'হালনাগাদ (Update)' : 'প্রসেস যুক্ত করুন'}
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
        )}

        {/* Process list (Expands to full width when form is hidden) */}
        <div className={`${showForm ? 'lg:col-span-2' : 'lg:col-span-3'} space-y-4 transition-all`}>
          <div className="relative z-30 bg-[#18223c]/75 backdrop-blur-md p-4 border border-white/6 rounded-2xl shadow-xl space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-white/5">
              <div className="flex items-center gap-3">
                <h3 className="text-base font-bold text-slate-100 whitespace-nowrap">প্রসেস তালিকা</h3>
                <span className="text-xs text-sky-400 bg-sky-500/10 border border-sky-500/20 px-2.5 py-1 rounded-full font-medium">
                  {!hasSearched
                    ? 'ডাটা সার্চ পেন্ডিং'
                    : processes.length >= 200
                      ? `প্রাপ্ত রেকর্ড: ${processes.length} টি (সর্বোচ্চ ২০০)`
                      : `প্রাপ্ত রেকর্ড: ${processes.length} টি`}
                </span>
              </div>
              {(filterDepartment || filterSection || filterBuyer || filterType || searchQuery || hasSearched) && (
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
              {/* Department Filter */}
              <div className="relative flex items-center bg-[#0b0f19]/70 border border-white/10 rounded-xl px-2.5 py-1.5 text-xs shrink-0 hover:border-sky-500/40 transition-colors">
                <select
                  value={filterDepartment}
                  onChange={(e) => {
                    setFilterDepartment(e.target.value);
                    setFilterSection('');
                  }}
                  className="bg-transparent text-slate-100 text-xs focus:outline-none cursor-pointer font-medium pr-5 appearance-none max-w-[140px] truncate"
                  title="ডিপার্টমেন্ট ফিল্টার করুন"
                >
                  <option value="" className="bg-[#131b2e] text-slate-300">সকল ডিপার্টমেন্ট</option>
                  {departments?.map((d) => (
                    <option key={d.id} value={d.id} className="bg-[#131b2e] text-slate-100">
                      {d.name}
                    </option>
                  ))}
                </select>
                <ChevronDown size={12} className="text-slate-400 pointer-events-none absolute right-2 top-1/2 -translate-y-1/2" />
              </div>

              {/* Section Filter (Loaded strictly by selected Department) */}
              <div className="relative flex items-center bg-[#0b0f19]/70 border border-white/10 rounded-xl px-2.5 py-1.5 text-xs shrink-0 hover:border-sky-500/40 transition-colors">
                <select
                  value={filterSection}
                  onChange={(e) => setFilterSection(e.target.value)}
                  disabled={!filterDepartment}
                  className="bg-transparent text-slate-100 text-xs focus:outline-none cursor-pointer font-medium pr-5 appearance-none max-w-[140px] truncate disabled:opacity-50 disabled:cursor-not-allowed"
                  title="সেকশন ফিল্টার করুন"
                >
                  <option value="" className="bg-[#131b2e] text-slate-300">
                    {!filterDepartment ? 'প্রথমে ডিপার্টমেন্ট' : 'সকল সেকশন'}
                  </option>
                  {filteredSections?.map((s) => (
                    <option key={s.id} value={s.id} className="bg-[#131b2e] text-slate-100">
                      {s.name}
                    </option>
                  ))}
                </select>
                <ChevronDown size={12} className="text-slate-400 pointer-events-none absolute right-2 top-1/2 -translate-y-1/2" />
              </div>

              {/* Style Filter (Searchable) */}
              <div className="w-[150px] shrink-0">
                <SearchableSelect
                  compact
                  options={filterStyleOptions}
                  value={filterStyle}
                  onChange={(val) => setFilterStyle(val)}
                  placeholder="সকল স্টাইল"
                />
              </div>

              {/* Type Filter */}
              <div className="relative flex items-center bg-[#0b0f19]/70 border border-white/10 rounded-xl px-2.5 py-1.5 text-xs shrink-0 hover:border-sky-500/40 transition-colors">
                <select
                  value={filterType}
                  onChange={(e) => setFilterType(e.target.value)}
                  className="bg-transparent text-slate-100 text-xs focus:outline-none cursor-pointer font-medium pr-5 appearance-none"
                  title="টাইপ ফিল্টার করুন"
                >
                  <option value="" className="bg-[#131b2e] text-slate-300">সকল টাইপ</option>
                  <option value="complete" className="bg-[#131b2e] text-slate-100">Complete</option>
                  <option value="incomplete" className="bg-[#131b2e] text-slate-100">Incomplete</option>
                </select>
                <ChevronDown size={12} className="text-slate-400 pointer-events-none absolute right-2 top-1/2 -translate-y-1/2" />
              </div>

              {/* Status Filter */}
              <div className="relative flex items-center bg-[#0b0f19]/70 border border-white/10 rounded-xl px-2.5 py-1.5 text-xs shrink-0 hover:border-sky-500/40 transition-colors">
                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  className="bg-transparent text-slate-100 text-xs focus:outline-none cursor-pointer font-medium pr-5 appearance-none"
                  title="স্ট্যাটাস ফিল্টার করুন"
                >
                  <option value="Active" className="bg-[#131b2e] text-emerald-400">Active</option>
                  <option value="Inactive" className="bg-[#131b2e] text-rose-400">Inactive</option>
                  <option value="ALL" className="bg-[#131b2e] text-slate-300">সকল স্ট্যাটাস</option>
                </select>
                <ChevronDown size={12} className="text-slate-400 pointer-events-none absolute right-2 top-1/2 -translate-y-1/2" />
              </div>

              {/* Search Input */}
              <div className="relative flex-1 min-w-[160px]">
                <input
                  type="text"
                  className="w-full bg-[#0b0f19]/70 border border-white/10 rounded-xl py-1.5 pl-8 pr-7 text-slate-100 text-xs focus:outline-none focus:border-sky-500 transition-all placeholder:text-slate-500"
                  placeholder="প্রসেস, স্টাইল, বায়ার..."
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
              <span className="text-xs">ডাটাবেজ থেকে প্রসেস লোড করা হচ্ছে...</span>
            </div>
          ) : (
            <div className="border border-white/6 rounded-2xl overflow-hidden bg-[#18223c]/75 backdrop-blur-md overflow-x-auto shadow-xl">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="bg-[#131b2e] border-b border-white/6">
                    <th className="py-2 px-3 text-slate-300 font-semibold">ক্রমিক</th>
                    <th className="py-2 px-3 text-slate-300 font-semibold">সেকশন</th>
                    <th className="py-2 px-3 text-slate-300 font-semibold">বায়ার</th>
                    <th className="py-2 px-3 text-slate-300 font-semibold">স্টাইল নম্বর</th>
                    <th className="py-2 px-3 text-slate-300 font-semibold">প্রসেস নাম</th>
                    <th className="py-2 px-3 text-slate-300 font-semibold">টাইপ</th>
                    <th className="py-2 px-3 text-slate-300 font-semibold">অবস্থা</th>
                    <th className="py-2 px-3 text-slate-300 font-semibold text-center">অ্যাকশন</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/6">
                  {!hasSearched ? (
                    <tr>
                      <td colSpan="8" className="text-center py-14 text-slate-400">
                        <div className="flex flex-col items-center justify-center gap-3">
                          <div className="w-12 h-12 rounded-2xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-sky-400 shadow-lg shadow-sky-500/5">
                            <Search size={22} />
                          </div>
                          <div className="space-y-1">
                            <div className="text-sm font-semibold text-slate-200">
                              প্রসেস তালিকা দেখতে ফিল্টার নির্বাচন করে সার্চ করুন
                            </div>
                            <div className="text-xs text-slate-500 max-w-md mx-auto">
                              অটো ডাটা লোড বন্ধ রাখা হয়েছে। সেকশন, বায়ার, টাইপ বা প্রসেস/স্টাইল নম্বর লিখে 'সার্চ' বাটনে ক্লিক করলে সর্বোচ্চ ২০০টি রেকর্ড লোড হবে।
                            </div>
                          </div>
                        </div>
                      </td>
                    </tr>
                  ) : processes.length === 0 ? (
                    <tr>
                      <td colSpan="8" className="text-center py-10 text-slate-400 space-y-2">
                        <div>কোন প্রসেস রেকর্ড খুঁজে পাওয়া যায়নি</div>
                        {(filterDepartment || filterSection || filterBuyer || filterType || searchQuery) && (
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
                    processes.map((proc, index) => (
                      <tr key={proc.id} className="hover:bg-white/2 transition-colors">
                        <td className="py-1.5 px-3 text-slate-400">{index + 1}</td>
                        <td className="py-1.5 px-3 font-semibold text-slate-200">{proc.section_name || '—'}</td>
                        <td className="py-1.5 px-3 text-slate-300">{proc.buyer_name || '—'}</td>
                        <td className="py-1.5 px-3">
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-sky-500/10 text-sky-400 border border-sky-500/20">
                            {proc.style_no || '—'}
                          </span>
                        </td>
                        <td className="py-1.5 px-3"><strong className="text-sky-400">{proc.process_name}</strong></td>
                        <td className="py-1.5 px-3">{getTypeBadge(proc.type)}</td>
                        <td className="py-1.5 px-3">{getStatusBadge(proc.status)}</td>
                        <td className="py-1.5 px-3">
                          <div className="flex gap-1.5 justify-center">
                            <button
                              onClick={() => handleEdit(proc)}
                              className="inline-flex items-center justify-center w-7 h-7 border border-white/6 rounded-lg text-slate-300 hover:bg-white/5 transition-colors cursor-pointer"
                              title="সম্পাদনা করুন"
                            >
                              <Edit size={13} />
                            </button>
                            <button
                              onClick={() => handleDelete(proc.id)}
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
