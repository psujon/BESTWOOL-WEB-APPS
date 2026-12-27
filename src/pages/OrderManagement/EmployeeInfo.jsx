import React, { useState, useEffect, useMemo } from 'react';
import { UserCheck, Edit, Trash2, XCircle, Plus, Calendar, Search, ChevronDown, RotateCcw, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { useUnit } from '../../context/UnitContext';

const getTodayDateString = () => {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export default function EmployeeInfo({ token, user }) {
  const { units, selectedUnitId } = useUnit();
  const isAdmin = user?.role === 'admin';

  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [sections, setSections] = useState([]);
  const [blocks, setBlocks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);

  // Form Fields
  const [unitId, setUnitId] = useState(selectedUnitId && selectedUnitId !== 'ALL' ? selectedUnitId : '');
  const [cardNo, setCardNo] = useState('');
  const [name, setName] = useState('');
  const [designation, setDesignation] = useState('');
  const [joinDate, setJoinDate] = useState(getTodayDateString());
  const [sectionId, setSectionId] = useState('');
  const [blockId, setBlockId] = useState('');
  const [status, setStatus] = useState('Active');

  const [editingId, setEditingId] = useState(null);

  // MSSQL External Search Modal States
  const [showSearchModal, setShowSearchModal] = useState(false);
  const [searchCardNo, setSearchCardNo] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchResult, setSearchResult] = useState(null);

  // Table Filter States (Unit [admin only] -> Department -> Section -> Line/Block + Search)
  const [filterUnit, setFilterUnit] = useState(
    selectedUnitId && selectedUnitId !== 'ALL'
      ? String(selectedUnitId)
      : (units && units.length > 0 ? String(units[0].id) : '')
  );
  const [filterDepartment, setFilterDepartment] = useState('');
  const [filterSection, setFilterSection] = useState('');
  const [filterLine, setFilterLine] = useState('');
  const [filterStatus, setFilterStatus] = useState('Active');
  const [tableSearchQuery, setTableSearchQuery] = useState('');

  // Auto-select first unit by default once units load
  useEffect(() => {
    if (isAdmin && units && units.length > 0) {
      setFilterUnit(prev => prev || String(units[0].id));
      setUnitId(prev => prev || String(units[0].id));
    }
  }, [isAdmin, units]);

  const filterSectionsList = useMemo(() => {
    if (!filterDepartment) return sections;
    return sections.filter(s => String(s.department_id) === String(filterDepartment));
  }, [sections, filterDepartment]);

  const uniqueLineOptions = useMemo(() => {
    const seen = new Set();
    const list = [];
    blocks.forEach(b => {
      const n = (b.name || '').trim();
      if (n && !seen.has(n.toLowerCase())) {
        seen.add(n.toLowerCase());
        list.push(n);
      }
    });
    return list;
  }, [blocks]);

  const handleOpenSearchModal = () => {
    setSearchCardNo(cardNo || '');
    setSearchResult(null);
    setShowSearchModal(true);
  };

  const handleSearchExternal = async (e) => {
    if (e) e.preventDefault();
    if (!searchCardNo.trim()) {
      toast.error('দয়া করে কার্ড নম্বর লিখুন!');
      return;
    }
    setSearching(true);
    setSearchResult(null);
    try {
      const res = await fetch(`http://localhost:5000/api/employees/external-search?card_no=${encodeURIComponent(searchCardNo.trim())}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'ডাটা পাওয়া যায়নি');
      setSearchResult(data.data);
      toast.success('এমপ্লয়ী ডাটা পাওয়া গিয়েছে!');
    } catch (err) {
      toast.error(err.message);
      setSearchResult(null);
    } finally {
      setSearching(false);
    }
  };

  const handleAutoFillForm = () => {
    if (!searchResult) return;
    setCardNo(searchResult.emp_id || '');
    setName(searchResult.emp_name || '');
    setDesignation(searchResult.designation_name || '');
    if (searchResult.join_date) {
      setJoinDate(searchResult.join_date);
    }

    if (searchResult.section_name && sections.length > 0) {
      const matchedSec = sections.find(s =>
        s.name.toLowerCase().trim() === searchResult.section_name.toLowerCase().trim() ||
        searchResult.section_name.toLowerCase().includes(s.name.toLowerCase()) ||
        s.name.toLowerCase().includes(searchResult.section_name.toLowerCase())
      );
      if (matchedSec) {
        setSectionId(matchedSec.id);
      }
    }

    setShowSearchModal(false);
    toast.success('এমপ্লয়ী তথ্য ফর্মে ফিলাম করা হয়েছে!');
  };

  useEffect(() => {
    // Default employee data load is disabled; loads only upon explicit Search
    fetchDepartments();
    fetchSections();
    fetchBlocks();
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

  const fetchBlocks = () => {
    fetch('http://localhost:5000/api/blocks', {
      headers: { 'Authorization': `Bearer ${token}` }
    })
      .then(res => res.json())
      .then(data => setBlocks(Array.isArray(data) ? data : []))
      .catch(err => console.error('Error fetching blocks:', err));
  };

  const fetchEmployees = (
    unitVal = filterUnit,
    deptVal = filterDepartment,
    secVal = filterSection,
    lineVal = filterLine,
    statusVal = filterStatus,
    searchVal = tableSearchQuery
  ) => {
    setLoading(true);
    setHasSearched(true);
    const params = new URLSearchParams();
    if (isAdmin) {
      params.append('unit_id', unitVal && String(unitVal).trim() !== '' ? String(unitVal).trim() : 'ALL');
    }
    if (deptVal && String(deptVal).trim() !== '') params.append('department_id', String(deptVal).trim());
    if (secVal && String(secVal).trim() !== '') params.append('section_id', String(secVal).trim());
    if (lineVal && String(lineVal).trim() !== '') params.append('block_name', String(lineVal).trim());
    if (statusVal && String(statusVal).trim() !== '') params.append('status', String(statusVal).trim());
    if (searchVal && searchVal.trim() !== '') params.append('search', searchVal.trim());

    const qs = params.toString();
    const url = `http://localhost:5000/api/employees${qs ? `?${qs}` : ''}`;

    fetch(url, {
      headers: { 'Authorization': `Bearer ${token}` }
    })
      .then(res => res.json())
      .then(data => {
        setEmployees(Array.isArray(data) ? data : []);
        setLoading(false);
      })
      .catch(err => {
        console.error('Error fetching employees:', err);
        toast.error('ইমপ্লয়ী তথ্য লোড করতে ব্যর্থ হয়েছে');
        setLoading(false);
      });
  };

  const handleFilterSearch = (e) => {
    if (e) e.preventDefault();
    fetchEmployees(filterUnit, filterDepartment, filterSection, filterLine, filterStatus, tableSearchQuery);
    toast.success('ডাটাবেজ থেকে ইমপ্লয়ী তথ্য লোড করা হচ্ছে...', { id: 'emp-search' });
  };

  const handleResetFilters = () => {
    setFilterUnit(units && units.length > 0 ? String(units[0].id) : '');
    setFilterDepartment('');
    setFilterSection('');
    setFilterLine('');
    setFilterStatus('Active');
    setTableSearchQuery('');
    setEmployees([]);
    setHasSearched(false);
    toast.success('ফিল্টার রিসেট করা হয়েছে!');
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!cardNo || !name || !designation || !joinDate || !sectionId || !blockId) {
      toast.error('দয়া করে কার্ড নং, নাম, পদবী, জয়েন ডেট, সেকশন ও ব্লক/লাইন পূরণ করুন!');
      return;
    }

    const payload = {
      card_no: cardNo,
      name,
      designation,
      join_date: joinDate,
      section_id: parseInt(sectionId),
      block_id: blockId ? parseInt(blockId) : null,
      status,
      ...(isAdmin ? { unit_id: unitId ? parseInt(unitId) : null } : {})
    };

    if (editingId !== null) {
      fetch(`http://localhost:5000/api/employees/${editingId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      })
        .then(async res => {
          const data = await res.json();
          if (!res.ok) throw new Error(data.message || 'Failed to update employee');
          return data;
        })
        .then(() => {
          toast.success('ইমপ্লয়ী তথ্য সফলভাবে হালনাগাদ করা হয়েছে!');
          setEditingId(null);
          resetForm();
          if (hasSearched) fetchEmployees(filterUnit, filterDepartment, filterSection, filterLine, filterStatus, tableSearchQuery);
        })
        .catch(err => toast.error(err.message));
    } else {
      fetch('http://localhost:5000/api/employees', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      })
        .then(async res => {
          const data = await res.json();
          if (!res.ok) throw new Error(data.message || 'Failed to save employee');
          return data;
        })
        .then(() => {
          toast.success('নতুন একটিভ ইমপ্লয়ী সফলভাবে যুক্ত করা হয়েছে!');
          resetForm();
          if (hasSearched) fetchEmployees(filterUnit, filterDepartment, filterSection, filterLine, filterStatus, tableSearchQuery);
        })
        .catch(err => toast.error(err.message));
    }
  };

  const resetForm = () => {
    setUnitId(selectedUnitId && selectedUnitId !== 'ALL' ? selectedUnitId : '');
    setCardNo('');
    setName('');
    setDesignation('');
    setJoinDate(getTodayDateString());
    setSectionId('');
    setBlockId('');
    setStatus('Active');
  };

  const handleEdit = (item) => {
    setEditingId(item.id);
    setUnitId(item.unit_id || '');
    setCardNo(item.card_no || '');
    setName(item.name || '');
    setDesignation(item.designation || '');
    setSectionId(item.section_id || '');
    setBlockId(item.block_id || '');
    setStatus(item.status || 'Active');

    if (item.join_date) {
      const dbDate = new Date(item.join_date);
      const year = dbDate.getFullYear();
      const month = String(dbDate.getMonth() + 1).padStart(2, '0');
      const day = String(dbDate.getDate()).padStart(2, '0');
      setJoinDate(`${year}-${month}-${day}`);
    } else {
      setJoinDate(getTodayDateString());
    }
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    resetForm();
  };

  const handleDelete = (id) => {
    if (window.confirm('আপনি কি এই ইমপ্লয়ী রেকর্ডটি ডিলিট করতে চান?')) {
      fetch(`http://localhost:5000/api/employees/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      })
        .then(async res => {
          const data = await res.json();
          if (!res.ok) throw new Error(data.message || 'Failed to delete employee');
          return data;
        })
        .then(() => {
          toast.success('ইমপ্লয়ী রেকর্ড সফলভাবে ডিলিট করা হয়েছে!');
          if (hasSearched) fetchEmployees(filterUnit, filterDepartment, filterSection, filterLine, filterStatus, tableSearchQuery);
          if (editingId === id) {
            handleCancelEdit();
          }
        })
        .catch(err => toast.error(err.message));
    }
  };

  return (
    <div className="space-y-6">

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
        {/* Form Panel */}
        <div className="lg:col-span-1 bg-[#18223c]/75 backdrop-blur-md border border-white/6 rounded-2xl p-6 shadow-xl w-full">
          <div className="flex items-center justify-between mb-5">
            <h3 className="text-base font-semibold text-slate-100 flex items-center gap-2">
              <UserCheck size={18} className="text-sky-400" />
              {editingId !== null ? 'ইমপ্লয়ী তথ্য সংশোধন' : 'নতুন ইমপ্লয়ী যুক্ত করুন'}
            </h3>
            <button
              type="button"
              onClick={handleOpenSearchModal}
              className="bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white font-bold py-1.5 px-3 rounded-xl shadow-md transition-all text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Search size={14} />
              <span>খুজুন</span>
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {isAdmin && (
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1.5">ইউনিট (Unit)</label>
                <select
                  className="w-full bg-[#0b0f19]/50 border border-white/6 rounded-lg py-2 px-3 text-slate-100 text-sm focus:outline-none focus:border-sky-500 transition-colors"
                  value={unitId}
                  onChange={(e) => setUnitId(e.target.value)}
                >
                  <option value="">Select Unit</option>
                  {units?.map((u) => (
                    <option key={u.id} value={u.id}>{u.name} ({u.code})</option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">কার্ড নম্বর (Card No) *</label>
              <input
                type="text"
                className="w-full bg-[#0b0f19]/50 border border-white/6 rounded-lg py-2 px-3 text-slate-100 text-sm focus:outline-none focus:border-sky-500 transition-colors"
                value={cardNo}
                onChange={(e) => setCardNo(e.target.value)}
                placeholder=""
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">কর্মকর্তা / কর্মচারীর নাম *</label>
              <input
                type="text"
                className="w-full bg-[#0b0f19]/50 border border-white/6 rounded-lg py-2 px-3 text-slate-100 text-sm focus:outline-none focus:border-sky-500 transition-colors"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder=""
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">পদবী (Designation) *</label>
              <input
                type="text"
                className="w-full bg-[#0b0f19]/50 border border-white/6 rounded-lg py-2 px-3 text-slate-100 text-sm focus:outline-none focus:border-sky-500 transition-colors"
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
                placeholder=""
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">সেকশন (Section) *</label>
              <select
                className="w-full bg-[#0b0f19]/50 border border-white/6 rounded-lg py-2 px-3 text-slate-100 text-sm focus:outline-none focus:border-sky-500 transition-colors"
                value={sectionId}
                onChange={(e) => setSectionId(e.target.value)}
                required
              >
                <option value="">Select Section</option>
                {sections?.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">ব্লক / লাইন (Block) *</label>
              <select
                className="w-full bg-[#0b0f19]/50 border border-white/6 rounded-lg py-2 px-3 text-slate-100 text-sm focus:outline-none focus:border-sky-500 transition-colors"
                value={blockId}
                onChange={(e) => setBlockId(e.target.value)}
                required
              >
                <option value="">Select Block / Line</option>
                {blocks?.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">জয়েনিং ডেট (Join Date) *</label>
              <input
                type="date"
                className="w-full bg-[#0b0f19]/50 border border-white/6 rounded-lg py-2 px-3 text-slate-100 text-sm focus:outline-none focus:border-sky-500 transition-colors"
                value={joinDate}
                onChange={(e) => setJoinDate(e.target.value)}
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">স্ট্যাটাস (Status)</label>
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
              <button type="submit" className="flex-1 bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white font-medium py-2 px-4 rounded-lg shadow-lg shadow-sky-500/10 transition-colors duration-200 cursor-pointer text-center text-sm font-semibold">
                {editingId !== null ? 'হালনাগাদ (Update)' : 'ইমপ্লয়ী যুক্ত করুন'}
              </button>
              {editingId !== null && (
                <button
                  type="button"
                  onClick={handleCancelEdit}
                  className="bg-white/5 border border-white/6 hover:bg-white/10 text-slate-300 font-medium py-2 px-4 rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-1 text-sm"
                >
                  <XCircle size={16} />
                  <span>বাতিল</span>
                </button>
              )}
            </div>
          </form>
        </div>

        {/* Active Employee Table List */}
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-[#18223c]/75 backdrop-blur-md p-4 border border-white/6 rounded-2xl shadow-xl space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-white/5">
              <div className="flex items-center gap-3">
                <h3 className="text-base font-bold text-slate-100 whitespace-nowrap">একটিভ ইমপ্লয়ী তালিকা</h3>
                <span className="text-xs text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-full font-medium">
                  {!hasSearched ? 'ডাটা সার্চ পেন্ডিং' : `একটিভ স্টাফ: ${employees.length} জন`}
                </span>
              </div>
              {((isAdmin && filterUnit) || filterDepartment || filterSection || filterLine || tableSearchQuery || hasSearched) && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="text-xs text-rose-400 hover:text-rose-300 flex items-center gap-1.5 cursor-pointer transition-colors font-medium bg-rose-500/10 hover:bg-rose-500/20 px-2.5 py-1 rounded-xl border border-rose-500/20 self-start sm:self-auto"
                >
                  <RotateCcw size={12} />
                  <span>ফিল্টার রিসেট</span>
                </button>
              )}
            </div>

            {/* Unit (Admin Only) -> Department -> Section -> Line/Block -> Search Filter Bar */}
            <form onSubmit={handleFilterSearch} className="flex flex-wrap items-center gap-2">
              {isAdmin && (
                <div className="relative flex items-center bg-[#0b0f19]/70 border border-white/10 rounded-xl px-2.5 py-1.5 text-xs shrink-0 hover:border-sky-500/40 transition-colors">
                  <select
                    value={filterUnit}
                    onChange={(e) => setFilterUnit(e.target.value)}
                    className="bg-transparent text-slate-100 text-xs focus:outline-none cursor-pointer font-medium pr-5 appearance-none max-w-[155px] truncate"
                    title="ইউনিট ফিল্টার করুন"
                  >
                    <option value="" className="bg-[#131b2e] text-slate-300">সকল ইউনিট</option>
                    {units?.map((u) => (
                      <option key={u.id} value={u.id} className="bg-[#131b2e] text-slate-100">
                        {u.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown size={12} className="text-slate-400 pointer-events-none absolute right-2 top-1/2 -translate-y-1/2" />
                </div>
              )}

              {/* Department Filter */}
              <div className="relative flex items-center bg-[#0b0f19]/70 border border-white/10 rounded-xl px-2.5 py-1.5 text-xs shrink-0 hover:border-sky-500/40 transition-colors">
                <select
                  value={filterDepartment}
                  onChange={(e) => {
                    setFilterDepartment(e.target.value);
                    setFilterSection('');
                  }}
                  className="bg-transparent text-slate-100 text-xs focus:outline-none cursor-pointer font-medium pr-5 appearance-none max-w-[135px] truncate"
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

              {/* Section Filter (filtered by Department) */}
              <div className="relative flex items-center bg-[#0b0f19]/70 border border-white/10 rounded-xl px-2.5 py-1.5 text-xs shrink-0 hover:border-sky-500/40 transition-colors">
                <select
                  value={filterSection}
                  onChange={(e) => setFilterSection(e.target.value)}
                  className="bg-transparent text-slate-100 text-xs focus:outline-none cursor-pointer font-medium pr-5 appearance-none max-w-[150px] truncate"
                  title="সেকশন ফিল্টার করুন"
                >
                  <option value="" className="bg-[#131b2e] text-slate-300">সকল সেকশন</option>
                  {filterSectionsList?.map((s) => (
                    <option key={s.id} value={s.id} className="bg-[#131b2e] text-slate-100">
                      {s.name}
                    </option>
                  ))}
                </select>
                <ChevronDown size={12} className="text-slate-400 pointer-events-none absolute right-2 top-1/2 -translate-y-1/2" />
              </div>

              {/* Line / Block Filter */}
              <div className="relative flex items-center bg-[#0b0f19]/70 border border-white/10 rounded-xl px-2.5 py-1.5 text-xs shrink-0 hover:border-sky-500/40 transition-colors">
                <select
                  value={filterLine}
                  onChange={(e) => setFilterLine(e.target.value)}
                  className="bg-transparent text-slate-100 text-xs focus:outline-none cursor-pointer font-medium pr-5 appearance-none max-w-[110px] truncate"
                  title="লাইন / ব্লক ফিল্টার করুন"
                >
                  <option value="" className="bg-[#131b2e] text-slate-300">সকল লাইন</option>
                  {uniqueLineOptions.map((lineName) => (
                    <option key={lineName} value={lineName} className="bg-[#131b2e] text-slate-100">
                      {lineName}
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
                  title="স্ট্যাটাস ফিল্টার করুন"
                >
                  <option value="Active" className="bg-[#131b2e] text-slate-100">Active</option>
                  <option value="Inactive" className="bg-[#131b2e] text-slate-100">Inactive</option>
                  <option value="All" className="bg-[#131b2e] text-slate-300">সকল স্ট্যাটাস</option>
                </select>
                <ChevronDown size={12} className="text-slate-400 pointer-events-none absolute right-2 top-1/2 -translate-y-1/2" />
              </div>

              {/* Text Search */}
              <div className="relative flex-1 min-w-[150px]">
                <input
                  type="text"
                  className="w-full bg-[#0b0f19]/70 border border-white/10 rounded-xl py-1.5 pl-8 pr-7 text-slate-100 text-xs focus:outline-none focus:border-sky-500 transition-all placeholder:text-slate-500"
                  placeholder="কার্ড নং, নাম, পদবী..."
                  value={tableSearchQuery}
                  onChange={(e) => setTableSearchQuery(e.target.value)}
                />
                <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                {tableSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setTableSearchQuery('')}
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
              <span className="text-xs">ডাটাবেজ থেকে ইমপ্লয়ী তথ্য লোড করা হচ্ছে...</span>
            </div>
          ) : (
            <div className="border border-white/6 rounded-2xl overflow-hidden bg-[#18223c]/75 backdrop-blur-md overflow-x-auto shadow-xl">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="bg-[#131b2e] border-b border-white/6">
                    <th className="py-2 px-3 text-slate-300 font-semibold">ক্রমিক</th>
                    <th className="py-2 px-3 text-slate-300 font-semibold">কার্ড নং</th>
                    <th className="py-2 px-3 text-slate-300 font-semibold">নাম</th>
                    <th className="py-2 px-3 text-slate-300 font-semibold">পদবী</th>
                    <th className="py-2 px-3 text-slate-300 font-semibold">সেকশন</th>
                    <th className="py-2 px-3 text-slate-300 font-semibold">ব্লক / লাইন</th>
                    <th className="py-2 px-3 text-slate-300 font-semibold">জয়েন ডেট</th>
                    <th className="py-2 px-3 text-slate-300 font-semibold">স্ট্যাটাস</th>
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
                              ইমপ্লয়ী তালিকা দেখতে ডিপার্টমেন্ট, সেকশন বা লাইন ফিল্টার দিয়ে সার্চ করুন
                            </div>
                            <div className="text-xs text-slate-500 max-w-md mx-auto">
                              ডিফল্ট ডাটা লোড বন্ধ রাখা হয়েছে। প্রয়োজনীয় ফিল্টার নির্বাচন করে 'সার্চ' বাটনে ক্লিক করলে ডাটা টেবিলে লোড হবে।
                            </div>
                          </div>
                        </div>
                      </td>
                    </tr>
                  ) : employees.length === 0 ? (
                    <tr>
                      <td colSpan="9" className="text-center py-10 text-slate-400 space-y-2">
                        <div>কোন ইমপ্লয়ী রেকর্ড খুঁজে পাওয়া যায়নি</div>
                        {(filterDepartment || filterSection || filterLine || tableSearchQuery) && (
                          <button
                            type="button"
                            onClick={handleResetFilters}
                            className="text-xs text-sky-400 hover:underline cursor-pointer font-medium"
                          >
                            ফিল্টার রিসেট করুন
                          </button>
                        )}
                      </td>
                    </tr>
                  ) : (
                    employees.map((emp, index) => (
                      <tr key={emp.id} className="hover:bg-white/2 transition-colors">
                        <td className="py-1.5 px-3 text-slate-400">{index + 1}</td>
                        <td className="py-1.5 px-3 font-semibold text-slate-100">
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-sky-500/10 text-sky-400 border border-sky-500/20">
                            {emp.card_no}
                          </span>
                        </td>
                        <td className="py-1.5 px-3 font-semibold text-slate-200">{emp.name}</td>
                        <td className="py-1.5 px-3 text-slate-300">{emp.designation}</td>
                        <td className="py-1.5 px-3 text-sky-400 font-medium">{emp.section_name || '—'}</td>
                        <td className="py-1.5 px-3 text-slate-300">{emp.block_name || '—'}</td>
                        <td className="py-1.5 px-3 text-slate-400">
                          {emp.join_date ? new Date(emp.join_date).toLocaleDateString() : '—'}
                        </td>
                        <td className="py-1.5 px-3">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium border ${
                            emp.status === 'Active'
                              ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                              : 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                          }`}>
                            {emp.status || 'Active'}
                          </span>
                        </td>
                        <td className="py-1.5 px-3">
                          <div className="flex gap-1.5 justify-center">
                            <button
                              onClick={() => handleEdit(emp)}
                              className="inline-flex items-center justify-center w-7 h-7 border border-white/6 rounded-lg text-slate-300 hover:bg-white/5 transition-colors cursor-pointer"
                              title="সম্পাদনা করুন"
                            >
                              <Edit size={13} />
                            </button>
                            <button
                              onClick={() => handleDelete(emp.id)}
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

      {/* External MSSQL Search Modal */}
      {showSearchModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fadeIn">
          <div className="bg-[#18223c] border border-white/10 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-sky-500/10 text-sky-400 flex items-center justify-center font-bold text-sm">
                  🔍
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-100">এমএসএসকিউএল ডাটাবেজ সার্চ</h3>
                  <p className="text-[11px] text-slate-400">কার্ড নং দিয়ে অন্য ডাটাবেজে সার্চ করুন</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowSearchModal(false)}
                className="text-slate-400 hover:text-slate-200 transition-colors p-1 cursor-pointer"
              >
                <XCircle size={18} />
              </button>
            </div>

            <form onSubmit={handleSearchExternal} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">কার্ড নম্বর (Card No / emp_id)</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    className="flex-1 bg-[#0b0f19]/70 border border-white/10 rounded-xl py-2 px-3.5 text-slate-100 text-sm focus:outline-none focus:border-sky-500 transition-all placeholder:text-slate-500"
                    placeholder="যেমন: A00036"
                    value={searchCardNo}
                    onChange={(e) => setSearchCardNo(e.target.value)}
                    autoFocus
                  />
                  <button
                    type="submit"
                    disabled={searching}
                    className="bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white font-bold py-2 px-4 rounded-xl text-xs transition-all shadow-md flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {searching ? 'খুজা হচ্ছে...' : 'খুজুন'}
                  </button>
                </div>
              </div>
            </form>

            {/* Search Result Card */}
            {searchResult && (
              <div className="bg-[#0b0f19]/60 border border-sky-500/30 rounded-xl p-4 space-y-3 animate-fadeIn">
                <div className="flex items-center justify-between border-b border-white/5 pb-2">
                  <span className="text-xs font-bold text-sky-400">এমপ্লয়ী তথ্য পাওয়া গিয়েছে</span>
                  <span className="text-[11px] bg-sky-500/10 text-sky-400 border border-sky-500/20 px-2 py-0.5 rounded-md font-mono font-bold">
                    {searchResult.emp_id}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-slate-400 block text-[11px]">নাম (Name):</span>
                    <span className="font-semibold text-slate-200">{searchResult.emp_name || '—'}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[11px]">পদবী (Designation):</span>
                    <span className="font-semibold text-slate-200">{searchResult.designation_name || '—'}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[11px]">সেকশন (Section):</span>
                    <span className="font-semibold text-slate-200">{searchResult.section_name || '—'}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[11px]">জয়েন ডেট (Join Date):</span>
                    <span className="font-semibold text-slate-200">{searchResult.join_date || '—'}</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleAutoFillForm}
                  className="w-full mt-2 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white font-bold py-2.5 px-4 rounded-xl text-xs shadow-lg transition-all cursor-pointer flex items-center justify-center gap-2"
                >
                  <span>ফর্মে ফিলাম করুন (Auto Fill Form)</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
