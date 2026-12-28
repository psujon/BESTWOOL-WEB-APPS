import React, { useState, useEffect, useRef, useMemo } from 'react';
import { FileText, Filter, Users, ShoppingBag, Gauge, ExternalLink, DollarSign, RotateCcw, ChevronDown, X, BarChart3, Tag, Check } from 'lucide-react';
import toast from 'react-hot-toast';
import { useUnit } from '../../context/UnitContext';

// Multi-Select Searchable Combobox for Card No
function SearchableCardSelect({ employees, values, onChange }) {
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
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  const selectedSet = useMemo(() => new Set(values), [values]);

  const toggleCard = (cardNo) => {
    if (selectedSet.has(cardNo)) {
      onChange(values.filter(c => c !== cardNo));
    } else {
      onChange([...values, cardNo]);
    }
  };

  const getDisplayText = () => {
    if (values.length === 0) return '-- সকল কার্ড নং --';
    if (values.length === 1) {
      const emp = employees.find(e => e.card_no === values[0]);
      return emp ? `${emp.card_no} - ${emp.name}` : values[0];
    }
    return `${values.length} টি কার্ড সিলেক্টেড (${values.slice(0, 2).join(', ')}${values.length > 2 ? '...' : ''})`;
  };

  const filteredEmployees = useMemo(() => {
    const term = searchTerm.toLowerCase().trim();
    if (!term) return employees;
    return employees.filter(emp => (
      (emp.card_no && emp.card_no.toLowerCase().includes(term)) ||
      (emp.name && emp.name.toLowerCase().includes(term))
    ));
  }, [employees, searchTerm]);

  const MAX_VISIBLE = 80;
  const visibleEmployees = filteredEmployees.slice(0, MAX_VISIBLE);

  return (
    <div className="relative z-50" ref={wrapperRef}>
      <div className="relative">
        <input
          type="text"
          className="w-full bg-[#0b0f19]/60 border border-white/10 rounded-xl py-2.5 pl-3 pr-8 text-slate-100 text-xs focus:outline-none focus:border-sky-500 transition-colors"
          placeholder="কার্ড নং সার্চ ও সিলেক্ট করুন..."
          value={isOpen ? searchTerm : getDisplayText()}
          onFocus={() => {
            setIsOpen(true);
            setSearchTerm('');
          }}
          onChange={(e) => {
            setSearchTerm(e.target.value);
            setIsOpen(true);
          }}
        />
        {values.length > 0 ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onChange([]);
              setSearchTerm('');
              setIsOpen(false);
            }}
            className="absolute right-2 top-2.5 text-slate-400 hover:text-rose-400 p-0.5 rounded-full cursor-pointer"
            title="সব কার্ড ক্লিয়ার করুন"
          >
            <X size={14} />
          </button>
        ) : (
          <ChevronDown size={14} className="absolute right-2.5 top-3 text-slate-400 pointer-events-none" />
        )}
      </div>

      {isOpen && (
        <div className="absolute z-50 left-0 right-0 mt-1.5 max-h-64 overflow-y-auto bg-[#0f172a] border border-white/10 rounded-xl shadow-2xl backdrop-blur-xl py-1 divide-y divide-white/5">
          <div
            onClick={() => {
              onChange([]);
              setSearchTerm('');
            }}
            className={`px-3 py-2 text-xs cursor-pointer hover:bg-sky-500/20 hover:text-sky-300 transition-colors flex items-center justify-between ${values.length === 0 ? 'bg-sky-500/10 text-sky-400 font-bold' : 'text-slate-400'}`}
          >
            <span>-- সকল কার্ড নং (ক্লিয়ার) --</span>
            {values.length > 0 && <span className="text-[10px] text-rose-400">রিসেট ({values.length})</span>}
          </div>
          {visibleEmployees.length > 0 ? (
            <>
              {visibleEmployees.map(emp => {
                const isSelected = selectedSet.has(emp.card_no);
                return (
                  <div
                    key={emp.id}
                    onClick={() => toggleCard(emp.card_no)}
                    className={`px-3 py-2 text-xs cursor-pointer hover:bg-sky-500/20 hover:text-sky-200 transition-colors flex items-center justify-between gap-2 ${isSelected ? 'bg-sky-500/20 text-sky-300 font-bold' : 'text-slate-200'}`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 transition-colors ${isSelected ? 'bg-sky-500 border-sky-500 text-white' : 'border-white/20 bg-white/5'}`}>
                        {isSelected && <Check size={11} strokeWidth={3} />}
                      </span>
                      <span className="truncate"><strong className="text-sky-400">{emp.card_no}</strong> - {emp.name}</span>
                    </div>
                    <span className="text-[10px] text-slate-400 shrink-0">{emp.designation}</span>
                  </div>
                );
              })}
              {filteredEmployees.length > MAX_VISIBLE && (
                <div className="px-3 py-2 text-[10px] text-sky-400/80 text-center bg-[#0b0f19]/60">
                  আরও {(filteredEmployees.length - MAX_VISIBLE).toLocaleString()} টি কার্ড আছে — টাইপ করে খুঁজুন
                </div>
              )}
            </>
          ) : (
            <div className="px-3 py-3 text-xs text-slate-500 text-center">
              কোনো কার্ড নং পাওয়া যায়নি
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function ReportPage({ token }) {
  const { selectedUnitId, selectedUnit } = useUnit();
  const [departments, setDepartments] = useState([]);
  const [sections, setSections] = useState([]);
  const [blocks, setBlocks] = useState([]);
  const [employees, setEmployees] = useState([]);

  const getFirstDayOfCurrentMonth = () => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    return `${year}-${month}-01`;
  };

  const getTodayDate = () => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  // Global Filter States (Default: Start Date = 1st of running month, End Date = today)
  const [selectedDepartment, setSelectedDepartment] = useState('All');
  const [selectedSection, setSelectedSection] = useState('All');
  const [selectedBlock, setSelectedBlock] = useState('All');
  const [selectedCardNos, setSelectedCardNos] = useState([]);
  const [startDate, setStartDate] = useState(getFirstDayOfCurrentMonth);
  const [endDate, setEndDate] = useState(getTodayDate);

  // Department-wise serialized sections
  const filteredSections = useMemo(() => (
    selectedDepartment && selectedDepartment !== 'All'
      ? sections
          .filter(s => String(s.department_id) === String(selectedDepartment))
          .sort((a, b) => (a.name || '').localeCompare(b.name || '', undefined, { numeric: true, sensitivity: 'base' }))
      : []
  ), [sections, selectedDepartment]);

  // Section-wise serialized blocks
  const filteredBlocks = useMemo(() => {
    let list = blocks;
    if (selectedSection && selectedSection !== 'All') {
      list = blocks.filter(b => !b.section_id || String(b.section_id) === String(selectedSection));
    }
    return [...list].sort((a, b) =>
      (a.name || '').localeCompare(b.name || '', undefined, { numeric: true, sensitivity: 'base' })
    );
  }, [blocks, selectedSection]);

  // Section-wise & Block-wise filtered employees for Card No dropdown
  const filteredEmployees = useMemo(() => {
    let list = employees;
    if (selectedSection && selectedSection !== 'All') {
      list = list.filter(e => String(e.section_id) === String(selectedSection));
    } else if (selectedDepartment && selectedDepartment !== 'All') {
      const allowedSecIds = new Set(filteredSections.map(s => String(s.id)));
      list = list.filter(e => allowedSecIds.has(String(e.section_id)));
    }
    if (selectedBlock && selectedBlock !== 'All') {
      list = list.filter(e => String(e.block_id) === String(selectedBlock));
    }
    return [...list].sort((a, b) =>
      (a.card_no || '').localeCompare(b.card_no || '', undefined, { numeric: true, sensitivity: 'base' })
    );
  }, [employees, selectedSection, selectedDepartment, filteredSections, selectedBlock]);

  const fetchOptions = () => {
    const headers = { 
      'Authorization': `Bearer ${token}`,
      'X-Unit-Id': selectedUnitId || 'ALL'
    };
    const params = new URLSearchParams();
    if (selectedUnitId && selectedUnitId !== 'ALL') {
      params.append('unit_id', selectedUnitId);
    }
    const qs = params.toString() ? `?${params.toString()}` : '';

    // Fetch Departments
    fetch(`/api/departments${qs}`, { headers })
      .then(res => res.json())
      .then(data => {
        setDepartments(Array.isArray(data) ? data : []);
      })
      .catch(console.error);

    // Fetch Sections
    fetch(`/api/sections${qs}`, { headers })
      .then(res => res.json())
      .then(data => {
        const secList = Array.isArray(data) ? data : [];
        setSections(secList);
        setSelectedSection(prev => {
          if (prev !== 'All' && !secList.some(s => String(s.id) === String(prev))) {
            return 'All';
          }
          return prev;
        });
      })
      .catch(console.error);

    // Fetch Blocks
    fetch(`/api/blocks${qs}`, { headers })
      .then(res => res.json())
      .then(data => {
        const blkList = Array.isArray(data) ? data : [];
        setBlocks(blkList);
        setSelectedBlock(prev => {
          if (prev !== 'All' && !blkList.some(b => String(b.id) === String(prev))) {
            return 'All';
          }
          return prev;
        });
      })
      .catch(console.error);

    // Fetch Active Employees for Card No dropdown (minimal projection without joins)
    const empParams = new URLSearchParams(params);
    empParams.append('minimal', '1');
    fetch(`/api/employees?${empParams.toString()}`, { headers })
      .then(res => res.json())
      .then(data => {
        const empList = Array.isArray(data) ? data : [];
        setEmployees(empList);
        const validCards = new Set(empList.map(e => e.card_no));
        setSelectedCardNos(prev => prev.filter(c => validCards.has(c)));
      })
      .catch(console.error);
  };

  useEffect(() => {
    fetchOptions();
  }, [token, selectedUnitId]);

  const handleResetFilters = () => {
    setSelectedDepartment('All');
    setSelectedSection('All');
    setSelectedBlock('All');
    setSelectedCardNos([]);
    setStartDate(getFirstDayOfCurrentMonth());
    setEndDate(getTodayDate());
    toast.success('সকল ফিল্টার রিসেট করা হয়েছে!');
  };

  // Helper to build query parameters (includes selected unit_id)
  const buildQueryParams = () => {
    const queryParams = new URLSearchParams();
    queryParams.append('token', token);
    if (selectedUnitId && selectedUnitId !== 'ALL') {
      queryParams.append('unit_id', selectedUnitId);
    }
    if (selectedDepartment !== 'All') queryParams.append('department_id', selectedDepartment);
    if (selectedSection !== 'All') queryParams.append('section_id', selectedSection);
    if (selectedBlock !== 'All') queryParams.append('block_id', selectedBlock);
    if (selectedCardNos.length > 0) queryParams.append('search', selectedCardNos.join(','));
    if (startDate) queryParams.append('startDate', startDate);
    if (endDate) queryParams.append('endDate', endDate);
    return queryParams.toString();
  };

  // 1. Employee List PDF (Image-1) - Returns all employees if no parameters, or filters by section / join_date
  const handleOpenEmployeePdf = () => {
    const params = new URLSearchParams();
    params.append('token', token);

    if (selectedUnitId && selectedUnitId !== 'ALL') {
      params.append('unit_id', selectedUnitId);
    }
    if (selectedSection !== 'All') {
      params.append('section_id', selectedSection);
    }
    if (selectedBlock !== 'All') {
      params.append('block_id', selectedBlock);
    }
    if (selectedCardNos.length > 0) {
      params.append('search', selectedCardNos.join(','));
    }

    const pdfUrl = `/api/reports/pdf/employee?${params.toString()}`;
    const pdfWin = window.open(pdfUrl, '_blank');
    if (!pdfWin) toast.error('পপ-আপ উইন্ডো ব্লক করা আছে! দয়া করে ব্রাউজারে পপ-আপ অনুমতি দিন।');
    else toast.success('এমপ্লয়ী লিস্ট PDF রিপোর্ট অন্য ট্যাবে চালু করা হয়েছে!');
  };

  // 2. Monthly Worker Production Sheet PDF (Image-2)
  const handleOpenMonthlyProductionPdf = () => {
    if (selectedSection === 'All') {
      toast.error('দয়া করে সেকশন সিলেক্ট করুন!');
      return;
    }
    if (!startDate || !endDate) {
      toast.error('দয়া করে তারিখ (হতে) এবং তারিখ (পর্যন্ত) সিলেক্ট করুন!');
      return;
    }
    const pdfUrl = `/api/reports/pdf/monthly-production?${buildQueryParams()}`;
    const pdfWin = window.open(pdfUrl, '_blank');
    if (!pdfWin) toast.error('পপ-আপ উইন্ডো ব্লক করা আছে! দয়া করে ব্রাউজারে পপ-আপ অনুমতি দিন।');
    else toast.success('মান্থলি প্রোডাকশন রিপোর্ট অন্য ট্যাবে চালু করা হয়েছে!');
  };

  // 3. Monthly Wages Sheet PDF (Image-3)
  const handleOpenMonthlyWagesPdf = () => {
    if (selectedSection === 'All') {
      toast.error('দয়া করে সেকশন সিলেক্ট করুন!');
      return;
    }
    if (!startDate || !endDate) {
      toast.error('দয়া করে তারিখ (হতে) এবং তারিখ (পর্যন্ত) সিলেক্ট করুন!');
      return;
    }
    const pdfUrl = `/api/reports/pdf/monthly-wages?${buildQueryParams()}`;
    const pdfWin = window.open(pdfUrl, '_blank');
    if (!pdfWin) toast.error('পপ-আপ উইন্ডো ব্লক করা আছে! দয়া করে ব্রাউজারে পপ-আপ অনুমতি দিন।');
    else toast.success('মান্থলি ওয়েজেস রিপোর্ট অন্য ট্যাবে চালু করা হয়েছে!');
  };

  // 4. Monthly Production Statement PDF (Image-4)
  const handleOpenMonthlyProductionStatementPdf = () => {
    if (selectedSection === 'All') {
      toast.error('দয়া করে সেকশন সিলেক্ট করুন!');
      return;
    }
    if (!startDate || !endDate) {
      toast.error('দয়া করে তারিখ (হতে) এবং তারিখ (পর্যন্ত) সিলেক্ট করুন!');
      return;
    }
    const pdfUrl = `/api/reports/pdf/monthly-production-statement?${buildQueryParams()}`;
    const pdfWin = window.open(pdfUrl, '_blank');
    if (!pdfWin) toast.error('পপ-আপ উইন্ডো ব্লক করা আছে! দয়া করে ব্রাউজারে পপ-আপ অনুমতি দিন।');
    else toast.success('মান্থলি প্রোডাকশন সামারী রিপোর্ট অন্য ট্যাবে চালু করা হয়েছে!');
  };

  // 5. Monthly Rate Sheet PDF (NEW - Style, Process, Color Grouped Single Rate View)
  const handleOpenMonthlyRateSheetPdf = () => {
    if (selectedSection === 'All') {
      toast.error('দয়া করে সেকশন সিলেক্ট করুন!');
      return;
    }
    const pdfUrl = `/api/reports/pdf/monthly-rate-sheet?${buildQueryParams()}`;
    const pdfWin = window.open(pdfUrl, '_blank');
    if (!pdfWin) toast.error('পপ-আপ উইন্ডো ব্লক করা আছে! দয়া করে ব্রাউজারে পপ-আপ অনুমতি দিন।');
    else toast.success('মান্থলি রেট শীট PDF অন্য ট্যাবে চালু করা হয়েছে!');
  };

  // 6. Buyer Order PDF
  const handleOpenBuyerOrderPdf = () => {
    const pdfUrl = `/api/reports/pdf/buyer-order?${buildQueryParams()}`;
    const pdfWin = window.open(pdfUrl, '_blank');
    if (!pdfWin) toast.error('পপ-আপ উইন্ডো ব্লক করা আছে! দয়া করে ব্রাউজারে পপ-আপ অনুমতি দিন।');
    else toast.success('বায়ার অর্ডার PDF রিপোর্ট অন্য ট্যাবে চালু করা হয়েছে!');
  };

  return (
    <div className="space-y-6">
      
      <div className="relative z-40 bg-[#18223c]/75 backdrop-blur-md border border-white/6 rounded-2xl p-6 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/6 pb-3">
          <div className="flex items-center gap-2 flex-wrap">
            <Filter size={16} className="text-sky-400" />
            <span className="text-sm font-semibold text-slate-200">গ্লোবাল রিপোর্ট ফিল্টার (Global Report Filters)</span>
            <span className="text-xs text-sky-400 bg-sky-500/10 border border-sky-500/20 px-2.5 py-0.5 rounded-full font-medium ml-1">
              {selectedUnit ? `🏭 ইউনিট: ${selectedUnit.name}` : '🌐 সকল ইউনিট (All Units)'}
            </span>
          </div>

          <button
            type="button"
            onClick={handleResetFilters}
            className="px-3 py-1.5 bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 font-semibold rounded-lg text-xs transition-colors flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <RotateCcw size={13} />
            <span>ফিল্টার রিসেট</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4 items-end">
          {/* 1. Department Filter */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">ডিপার্টমেন্ট (Department)</label>
            <select
              className="w-full bg-[#0b0f19]/60 border border-white/10 rounded-xl py-2.5 px-3 text-slate-100 text-xs focus:outline-none focus:border-sky-500 transition-colors"
              value={selectedDepartment}
              onChange={(e) => {
                setSelectedDepartment(e.target.value);
                setSelectedSection('All');
                setSelectedBlock('All');
                setSelectedCardNos([]);
              }}
            >
              <option value="All">-- ডিপার্টমেন্ট সিলেক্ট করুন --</option>
              {departments.map(dept => (
                <option key={dept.id} value={dept.id}>{dept.name}</option>
              ))}
            </select>
          </div>

          {/* 2. Section Filter (Loaded by Department) */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">সেকশন (Section)</label>
            <select
              disabled={selectedDepartment === 'All'}
              className="w-full bg-[#0b0f19]/60 border border-white/10 rounded-xl py-2.5 px-3 text-slate-100 text-xs focus:outline-none focus:border-sky-500 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              value={selectedSection}
              onChange={(e) => {
                setSelectedSection(e.target.value);
                setSelectedBlock('All');
                setSelectedCardNos([]);
              }}
            >
              <option value="All">
                {selectedDepartment === 'All' ? '-- প্রথমে ডিপার্টমেন্ট --' : '-- সকল সেকশন --'}
              </option>
              {filteredSections.map(sec => (
                <option key={sec.id} value={sec.id}>{sec.name} ({sec.code})</option>
              ))}
            </select>
          </div>

          {/* 3. Block / Line Filter */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">ব্লক / লাইন নং (Block / Line)</label>
            <select
              className="w-full bg-[#0b0f19]/60 border border-white/10 rounded-xl py-2.5 px-3 text-slate-100 text-xs focus:outline-none focus:border-sky-500 transition-colors"
              value={selectedBlock}
              onChange={(e) => {
                setSelectedBlock(e.target.value);
                setSelectedCardNos([]);
              }}
            >
              <option value="All">-- সকল ব্লক / লাইন --</option>
              {filteredBlocks.map(blk => (
                <option key={blk.id} value={blk.id}>{blk.name}</option>
              ))}
            </select>
          </div>

          {/* 4. Card No Filter with Multi-Select Searchable Autocomplete */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">কার্ড নম্বর (Card No)</label>
            <SearchableCardSelect
              employees={filteredEmployees}
              values={selectedCardNos}
              onChange={setSelectedCardNos}
            />
          </div>

          {/* 3. Date Range: From */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">তারিখ (হতে)</label>
            <input
              type="date"
              className="w-full bg-[#0b0f19]/60 border border-white/10 rounded-xl py-2.5 px-3 text-slate-100 text-xs focus:outline-none focus:border-sky-500 transition-colors"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </div>

          {/* 4. Date Range: To */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">তারিখ (পর্যন্ত)</label>
            <input
              type="date"
              className="w-full bg-[#0b0f19]/60 border border-white/10 rounded-xl py-2.5 px-3 text-slate-100 text-xs focus:outline-none focus:border-sky-500 transition-colors"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </div>
        </div>

        {/* Selected Card No Chips */}
        {selectedCardNos.length > 0 && (
          <div className="flex items-center flex-wrap gap-1.5 pt-2 border-t border-white/6">
            <span className="text-[11px] font-semibold text-slate-400 mr-1">
              সিলেক্টেড কার্ড ({selectedCardNos.length}):
            </span>
            {selectedCardNos.map(cardNo => {
              const emp = employees.find(e => e.card_no === cardNo);
              return (
                <span
                  key={cardNo}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-sky-500/15 text-sky-300 border border-sky-500/25"
                >
                  <strong>{cardNo}</strong>
                  {emp?.name && <span className="text-slate-300">- {emp.name}</span>}
                  <button
                    type="button"
                    onClick={() => setSelectedCardNos(prev => prev.filter(c => c !== cardNo))}
                    className="text-slate-400 hover:text-rose-400 cursor-pointer"
                    title="বাদ দিন"
                  >
                    <X size={12} />
                  </button>
                </span>
              );
            })}
            <button
              type="button"
              onClick={() => setSelectedCardNos([])}
              className="text-[11px] text-rose-400 hover:text-rose-300 font-semibold ml-1 cursor-pointer"
            >
              সব মুছুন
            </button>
          </div>
        )}
      </div>

      {/* Report Generator Buttons Grid Section */}
      <div className="relative z-10 space-y-4 pt-2">
        <div className="flex items-center gap-2">
          <FileText size={18} className="text-sky-400" />
          <h3 className="text-base font-bold text-slate-100">রিপোর্ট জেনারেটর অপশন (Report Actions Grid)</h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {/* Card 1: Employee List Report (Image-1) */}
          <div className="bg-[#18223c]/75 backdrop-blur-md border border-white/6 hover:border-sky-500/30 rounded-2xl p-5 shadow-xl transition-all flex flex-col justify-between space-y-4">
            <div className="space-y-2">
              <div className="w-10 h-10 rounded-xl bg-sky-500/10 text-sky-400 flex items-center justify-center">
                <Users size={22} />
              </div>
              <h4 className="text-base font-bold text-slate-100">এমপ্লয়ী লিস্ট রিপোর্ট</h4>
            </div>

            <button
              onClick={handleOpenEmployeePdf}
              className="w-full bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white font-bold py-2.5 px-4 rounded-xl shadow-lg shadow-sky-500/10 transition-all cursor-pointer text-xs flex items-center justify-center gap-2"
            >
              <ExternalLink size={15} />
              <span>এমপ্লয়ী লিস্ট PDF</span>
            </button>
          </div>

          {/* Card 2: Monthly Worker Production Sheet (Image-2) */}
          <div className="bg-[#18223c]/75 backdrop-blur-md border border-white/6 hover:border-emerald-500/30 rounded-2xl p-5 shadow-xl transition-all flex flex-col justify-between space-y-4">
            <div className="space-y-2">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
                <Gauge size={22} />
              </div>
              <h4 className="text-base font-bold text-slate-100">মান্থলি ওয়ার্কার প্রোডাকশন রিপোর্ট</h4>
            </div>

            <button
              onClick={handleOpenMonthlyProductionPdf}
              className="w-full bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white font-bold py-2.5 px-4 rounded-xl shadow-lg shadow-emerald-500/10 transition-all cursor-pointer text-xs flex items-center justify-center gap-2"
            >
              <Gauge size={15} />
              <span>মান্থলি প্রোডাকশন PDF</span>
            </button>
          </div>

          {/* Card 3: Monthly Wages Sheet (Image-3) */}
          <div className="bg-[#18223c]/75 backdrop-blur-md border border-white/6 hover:border-amber-500/30 rounded-2xl p-5 shadow-xl transition-all flex flex-col justify-between space-y-4">
            <div className="space-y-2">
              <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-400 flex items-center justify-center">
                <DollarSign size={22} />
              </div>
              <h4 className="text-base font-bold text-slate-100">মান্থলি ওয়েজেস রিপোর্ট</h4>
            </div>

            <button
              onClick={handleOpenMonthlyWagesPdf}
              className="w-full bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-white font-bold py-2.5 px-4 rounded-xl shadow-lg shadow-amber-500/10 transition-all cursor-pointer text-xs flex items-center justify-center gap-2"
            >
              <DollarSign size={15} />
              <span>মান্থলি ওয়েজেস PDF</span>
            </button>
          </div>

          {/* Card 4: Monthly Production Statement (Image-4) */}
          <div className="bg-[#18223c]/75 backdrop-blur-md border border-white/6 hover:border-cyan-500/30 rounded-2xl p-5 shadow-xl transition-all flex flex-col justify-between space-y-4">
            <div className="space-y-2">
              <div className="w-10 h-10 rounded-xl bg-cyan-500/10 text-cyan-400 flex items-center justify-center">
                <BarChart3 size={22} />
              </div>
              <h4 className="text-base font-bold text-slate-100">মান্থলি প্রোডাকশন সামারী</h4>
            </div>

            <button
              onClick={handleOpenMonthlyProductionStatementPdf}
              className="w-full bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-bold py-2.5 px-4 rounded-xl shadow-lg shadow-cyan-500/10 transition-all cursor-pointer text-xs flex items-center justify-center gap-2"
            >
              <BarChart3 size={15} />
              <span>মান্থলি প্রোডাকশন সামারী PDF</span>
            </button>
          </div>

          {/* Card 5: Monthly Rate Sheet (NEW) */}
          <div className="bg-[#18223c]/75 backdrop-blur-md border border-white/6 hover:border-rose-500/30 rounded-2xl p-5 shadow-xl transition-all flex flex-col justify-between space-y-4">
            <div className="space-y-2">
              <div className="w-10 h-10 rounded-xl bg-rose-500/10 text-rose-400 flex items-center justify-center">
                <Tag size={22} />
              </div>
              <h4 className="text-base font-bold text-slate-100">মান্থলি রেট শীট</h4>
            </div>

            <button
              onClick={handleOpenMonthlyRateSheetPdf}
              className="w-full bg-gradient-to-r from-rose-500 to-pink-600 hover:from-rose-400 hover:to-pink-500 text-white font-bold py-2.5 px-4 rounded-xl shadow-lg shadow-rose-500/10 transition-all cursor-pointer text-xs flex items-center justify-center gap-2"
            >
              <Tag size={15} />
              <span>মান্থলি রেট শীট PDF</span>
            </button>
          </div>

          {/* Card 6: Buyer Order Report */}
          <div className="bg-[#18223c]/75 backdrop-blur-md border border-white/6 hover:border-purple-500/30 rounded-2xl p-5 shadow-xl transition-all flex flex-col justify-between space-y-4">
            <div className="space-y-2">
              <div className="w-10 h-10 rounded-xl bg-purple-500/10 text-purple-400 flex items-center justify-center">
                <ShoppingBag size={22} />
              </div>
              <h4 className="text-base font-bold text-slate-100">বায়ার অর্ডার রিপোর্ট</h4>
            </div>

            <button
              onClick={handleOpenBuyerOrderPdf}
              className="w-full bg-gradient-to-r from-purple-500 to-indigo-600 hover:from-purple-400 hover:to-indigo-500 text-white font-bold py-2.5 px-4 rounded-xl shadow-lg shadow-purple-500/10 transition-all cursor-pointer text-xs flex items-center justify-center gap-2"
            >
              <ShoppingBag size={15} />
              <span>বায়ার অর্ডার PDF</span>
            </button>
          </div>
        </div>
      </div>

    </div>
  );
}
