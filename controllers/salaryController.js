const { prisma } = require('../db');
const { buildXlsxBuffer } = require('../utils/xlsxBuilder');
const { renderHtmlToPdfBuffer } = require('../utils/pdfBrowser');

// Helper: Format Date to DD/MM/YYYY
function formatDateDDMMYYYY(dateInput) {
  if (!dateInput) return '—';
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return '—';
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const yyyy = d.getUTCFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

// Helper: Get company/unit header info for PDFs
async function getCompanyHeaderInfo(unitId) {
  const companyProfile = await prisma.companyProfile.findFirst();
  let companyName = companyProfile?.company_name || 'Best Wool Sweaters Ltd.';
  let companyAddress = companyProfile?.address || 'Surabari, Kashimpur, Gazipur.';
  if (unitId) {
    const unit = await prisma.unit.findUnique({ where: { id: unitId } });
    if (unit) {
      companyName = unit.name;
      if (unit.address) companyAddress = unit.address;
    }
  }
  return { companyName, companyAddress };
}

// Helper: Calculate salary data from production & piece_rates
async function calculateSalaryData({ section_id, block_id, card_no, start_date, end_date, unitId }) {
  const trimmedCard = card_no ? String(card_no).trim() : '';
  let secId = section_id && section_id !== '' ? parseInt(section_id) : null;
  const blkId = block_id && block_id !== '' && block_id !== 'ALL' ? parseInt(block_id) : null;

  let matchedEmployee = null;
  if (trimmedCard) {
    const empWhere = { card_no: trimmedCard };
    if (secId) empWhere.section_id = secId;
    if (unitId) {
      empWhere.unit_id = unitId;
    }
    matchedEmployee = await prisma.employee.findFirst({
      where: empWhere,
      select: { id: true, card_no: true, name: true, section_id: true, unit_id: true }
    });
    if (!matchedEmployee) {
      throw new Error(`কার্ড নং "${trimmedCard}" খুঁজে পাওয়া যায়নি!`);
    }
    if (!secId) {
      secId = matchedEmployee.section_id;
    }
  }

  if (!secId) {
    throw new Error('অনুগ্রহ করে সেকশন অথবা কার্ড নং নির্বাচন করুন');
  }

  const section = await prisma.section.findUnique({
    where: { id: secId },
    select: { id: true, name: true, unit_id: true }
  });
  if (!section) {
    throw new Error('সেকশন পাওয়া যায়নি (Section not found)');
  }

  let block = null;
  if (blkId) {
    block = await prisma.block.findUnique({
      where: { id: blkId },
      select: { id: true, name: true }
    });
  }

  const startDateObj = new Date(`${start_date}T00:00:00.000Z`);
  const endDateObj = new Date(`${end_date}T23:59:59.999Z`);

  const where = {
    section_id: secId,
    production_date: {
      gte: startDateObj,
      lte: endDateObj
    }
  };

  if (matchedEmployee) {
    where.card_no_id = matchedEmployee.id;
  } else if (blkId) {
    where.employee = { block_id: blkId };
  }

  if (unitId) {
    where.unit_id = unitId;
  }

  const groupedProds = await prisma.production.groupBy({
    by: ['card_no_id', 'style_id', 'process_id'],
    where,
    _sum: { quantity: true }
  });

  // Fetch only the unique employees, styles, and processes referenced by grouped rows
  const uniqueEmpIds = [...new Set(groupedProds.map(g => g.card_no_id).filter(Boolean))];
  const uniqueStyleIds = [...new Set(groupedProds.map(g => g.style_id).filter(Boolean))];
  const uniqueProcIds = [...new Set(groupedProds.map(g => g.process_id).filter(Boolean))];

  const [empList, styleList, procList] = await Promise.all([
    uniqueEmpIds.length > 0
      ? prisma.employee.findMany({
          where: { id: { in: uniqueEmpIds } },
          select: { id: true, card_no: true, name: true, designation: true, block: { select: { name: true } } }
        })
      : [],
    uniqueStyleIds.length > 0
      ? prisma.style.findMany({ where: { id: { in: uniqueStyleIds } }, select: { id: true, style_no: true } })
      : [],
    uniqueProcIds.length > 0
      ? prisma.process.findMany({ where: { id: { in: uniqueProcIds } }, select: { id: true, process_name: true } })
      : []
  ]);

  // Scope piece_rates strictly to style_nos present in this period (preserves buyer-independent matching)
  const uniqueStyleNos = [...new Set(styleList.map(s => s.style_no).filter(Boolean))];
  const pieceRates = uniqueStyleNos.length > 0
    ? await prisma.pieceRate.findMany({
        where: {
          section_id: secId,
          style: { style_no: { in: uniqueStyleNos } }
        },
        select: {
          style_id: true,
          process_id: true,
          rate: true,
          effective_date: true,
          style: { select: { style_no: true } },
          process: { select: { process_name: true } }
        },
        orderBy: [{ effective_date: 'desc' }, { id: 'desc' }]
      })
    : [];

  const empInfoMap = new Map(empList.map(e => [e.id, e]));
  const styleInfoMap = new Map(styleList.map(s => [s.id, s]));
  const procInfoMap = new Map(procList.map(p => [p.id, p]));

  // Build effective rate maps: match by (section + style + process) regardless of buyer
  const normKey = s => String(s || '').trim().toUpperCase();
  const rateMap = new Map();
  const fallbackRateMap = new Map();
  const nameRateMap = new Map();
  const nameFallbackRateMap = new Map();
  for (const pr of pieceRates) {
    const key = `${pr.style_id}-${pr.process_id}`;
    const nameKey = `${normKey(pr.style?.style_no)}|${normKey(pr.process?.process_name)}`;
    const rateVal = Number(pr.rate) || 0;
    if (!fallbackRateMap.has(key) || (fallbackRateMap.get(key) <= 0 && rateVal > 0)) {
      fallbackRateMap.set(key, rateVal);
    }
    if ((!rateMap.has(key) || (rateMap.get(key) <= 0 && rateVal > 0)) && pr.effective_date <= endDateObj) {
      rateMap.set(key, rateVal);
    }
    if (!nameFallbackRateMap.has(nameKey) || (nameFallbackRateMap.get(nameKey) <= 0 && rateVal > 0)) {
      nameFallbackRateMap.set(nameKey, rateVal);
    }
    if ((!nameRateMap.has(nameKey) || (nameRateMap.get(nameKey) <= 0 && rateVal > 0)) && pr.effective_date <= endDateObj) {
      nameRateMap.set(nameKey, rateVal);
    }
  }

  // Group by employee
  const empMap = new Map();
  for (const grp of groupedProds) {
    const emp = empInfoMap.get(grp.card_no_id);
    if (!emp) continue;
    const empId = emp.id;
    if (!empMap.has(empId)) {
      empMap.set(empId, {
        employee_id: empId,
        card_no: emp.card_no || '—',
        employee_name: emp.name || '—',
        designation: emp.designation || '—',
        block_name: emp.block?.name || 'Nil',
        total_pcs: 0,
        detailsMap: new Map()
      });
    }

    const empRec = empMap.get(empId);
    const qty = Number(grp._sum.quantity) || 0;
    empRec.total_pcs += qty;

    const styleObj = styleInfoMap.get(grp.style_id);
    const procObj = procInfoMap.get(grp.process_id);
    const detailKey = `${grp.style_id}-${grp.process_id}`;
    const nameKey = `${normKey(styleObj?.style_no)}|${normKey(procObj?.process_name)}`;
    let rate = rateMap.get(detailKey) || 0;
    if (rate <= 0) rate = nameRateMap.get(nameKey) || 0;
    if (rate <= 0) rate = fallbackRateMap.get(detailKey) || 0;
    if (rate <= 0) rate = nameFallbackRateMap.get(nameKey) || 0;

    if (!empRec.detailsMap.has(detailKey)) {
      empRec.detailsMap.set(detailKey, {
        style_id: grp.style_id,
        style_no: styleObj?.style_no || '—',
        process_id: grp.process_id,
        process_name: procObj?.process_name || '—',
        qty: 0,
        rate,
        amount: 0
      });
    }

    const detail = empRec.detailsMap.get(detailKey);
    detail.qty += qty;
    detail.amount = Number((detail.qty * detail.rate).toFixed(2));
  }

  // Convert to sorted array
  const items = Array.from(empMap.values())
    .map(emp => {
      const details = Array.from(emp.detailsMap.values()).sort((a, b) => {
        const sCmp = a.style_no.localeCompare(b.style_no, undefined, { numeric: true, sensitivity: 'base' });
        if (sCmp !== 0) return sCmp;
        return a.process_name.localeCompare(b.process_name, undefined, { sensitivity: 'base' });
      });

      const production_wage = Math.round(details.reduce((sum, d) => sum + d.amount, 0));
      const attendance_bonus = 0;
      const prod_bonus = 0;
      const deduction = 0;
      const net_payment = Math.round(production_wage + attendance_bonus + prod_bonus - deduction);

      return {
        employee_id: emp.employee_id,
        card_no: emp.card_no,
        employee_name: emp.employee_name,
        designation: emp.designation,
        block_name: emp.block_name,
        total_pcs: emp.total_pcs,
        production_wage,
        attendance_bonus,
        prod_bonus,
        deduction,
        net_payment,
        details
      };
    })
    .sort((a, b) => a.card_no.localeCompare(b.card_no, undefined, { numeric: true, sensitivity: 'base' }));

  const total_workers = items.length;
  const total_pcs = items.reduce((sum, i) => sum + i.total_pcs, 0);
  const total_salary = items.reduce((sum, i) => sum + i.net_payment, 0);

  return {
    section_id: secId,
    section_name: section.name,
    unit_id: unitId || section.unit_id || null,
    block_id: blkId,
    block_name: block ? block.name : 'All Blocks',
    start_date,
    end_date,
    total_workers,
    total_pcs,
    total_salary,
    items
  };
}

// 1. Preview Salary (no DB write)
exports.previewSalary = async (req, res) => {
  try {
    const { section_id, block_id, card_no, start_date, end_date } = req.body;
    if ((!section_id && (!card_no || !String(card_no).trim())) || !start_date || !end_date) {
      return res.status(400).json({ message: 'সেকশন (অথবা কার্ড নং), শুরুর তারিখ ও শেষ তারিখ নির্বাচন করুন' });
    }

    const result = await calculateSalaryData({
      section_id,
      block_id,
      card_no,
      start_date,
      end_date,
      unitId: req.unitId
    });

    res.json({
      isPreview: true,
      ...result
    });
  } catch (err) {
    console.error('Error previewing salary:', err);
    res.status(500).json({ message: err.message });
  }
};

// 2. Process & Save Salary Batch (with Duplicate Detection & Safe Re-Process)
exports.processSalary = async (req, res) => {
  try {
    const { section_id, block_id, card_no, start_date, end_date, overwrite } = req.body;
    if ((!section_id && (!card_no || !String(card_no).trim())) || !start_date || !end_date) {
      return res.status(400).json({ message: 'সেকশন (অথবা কার্ড নং), শুরুর তারিখ ও শেষ তারিখ নির্বাচন করুন' });
    }

    const calc = await calculateSalaryData({
      section_id,
      block_id,
      card_no,
      start_date,
      end_date,
      unitId: req.unitId
    });

    if (calc.items.length === 0) {
      return res.status(400).json({
        message: card_no && String(card_no).trim()
          ? `কার্ড নং "${String(card_no).trim()}" এর জন্য নির্বাচিত তারিখে কোনো প্রোডাকশন ডাটা পাওয়া যায়নি!`
          : 'নির্বাচিত সেকশন ও তারিখে কোনো প্রোডাকশন ডাটা পাওয়া যায়নি!'
      });
    }

    const startDateObj = new Date(`${calc.start_date}T00:00:00.000Z`);
    const endDateObj = new Date(`${calc.end_date}T00:00:00.000Z`);
    const isSingleCard = !!(card_no && String(card_no).trim());

    // Check for existing duplicate batch in the same date range & section/block
    const existingBatches = await prisma.salaryBatch.findMany({
      where: {
        section_id: calc.section_id,
        block_id: calc.block_id,
        start_date: startDateObj,
        end_date: endDateObj,
        ...(calc.unit_id ? { unit_id: calc.unit_id } : {})
      },
      include: { items: true },
      orderBy: { id: 'desc' }
    });

    let targetBatch = null;
    let updateSingleWorkerInsideBatch = false;

    if (isSingleCard && calc.items.length === 1) {
      const targetEmpId = calc.items[0].employee_id;
      // Prefer a 1-worker batch for this exact employee, otherwise check if employee is inside a section batch
      const singleCardBatch = existingBatches.find(
        b => b.total_workers === 1 && b.items.some(it => it.employee_id === targetEmpId)
      );
      if (singleCardBatch) {
        targetBatch = singleCardBatch;
      } else {
        const containingBatch = existingBatches.find(
          b => b.items.some(it => it.employee_id === targetEmpId)
        );
        if (containingBatch) {
          targetBatch = containingBatch;
          updateSingleWorkerInsideBatch = true;
        }
      }
    } else {
      // Full section/block process: match any existing batch for this section + block + date range
      targetBatch = existingBatches[0] || null;
    }

    // If duplicate exists and user hasn't confirmed overwrite yet -> ask for confirmation (409)
    if (targetBatch && !overwrite) {
      const msg = isSingleCard
        ? `কার্ড নং "${String(card_no).trim()}" এর এই তারিখের স্যালারী ইতিমধ্যে ব্যাচ #${targetBatch.id}-এ প্রসেস করা আছে। আপনি কি আগের রেকর্ডটি আপডেট (রি-প্রসেস) করতে চান?`
        : `এই সেকশন ও তারিখের স্যালারী ইতিমধ্যে ব্যাচ #${targetBatch.id}-এ প্রসেস করা আছে। নতুন ডুপ্লিকেট না বানিয়ে আগের ব্যাচ #${targetBatch.id} আপডেট (রি-প্রসেস) করতে চান?`;

      return res.status(409).json({
        alreadyExists: true,
        existingBatchId: targetBatch.id,
        message: msg
      });
    }

    let savedBatchId;
    let wasUpdated = false;

    if (targetBatch && overwrite) {
      wasUpdated = true;
      savedBatchId = targetBatch.id;

      await prisma.$transaction(async (tx) => {
        if (updateSingleWorkerInsideBatch && calc.items.length === 1) {
          // Update only this single worker's row inside the existing section batch (preserving bonus/deduction)
          const newItem = calc.items[0];
          const oldItem = targetBatch.items.find(it => it.employee_id === newItem.employee_id);
          const att = oldItem ? Number(oldItem.attendance_bonus) || 0 : 0;
          const prodB = oldItem ? Number(oldItem.prod_bonus) || 0 : 0;
          const ded = oldItem ? Number(oldItem.deduction) || 0 : 0;
          const net = Math.max(0, Math.round(newItem.production_wage + att + prodB - ded));

          if (oldItem) {
            await tx.salaryItem.update({
              where: { id: oldItem.id },
              data: {
                card_no: newItem.card_no,
                employee_name: newItem.employee_name,
                designation: newItem.designation,
                block_name: newItem.block_name,
                total_pcs: newItem.total_pcs,
                production_wage: newItem.production_wage,
                net_payment: net,
                details_json: JSON.stringify(newItem.details)
              }
            });
          }

          const updatedItems = await tx.salaryItem.findMany({
            where: { batch_id: targetBatch.id },
            select: { total_pcs: true, net_payment: true }
          });

          await tx.salaryBatch.update({
            where: { id: targetBatch.id },
            data: {
              total_workers: updatedItems.length,
              total_pcs: updatedItems.reduce((s, x) => s + x.total_pcs, 0),
              total_salary: updatedItems.reduce((s, x) => s + Number(x.net_payment), 0),
              processed_by: req.user?.id || null,
              processed_date: new Date()
            }
          });
        } else {
          // Re-process entire batch, preserving existing bonus/deduction per employee
          const oldBonusMap = new Map(
            targetBatch.items.map(it => [
              it.employee_id,
              {
                attendance_bonus: Number(it.attendance_bonus) || 0,
                prod_bonus: Number(it.prod_bonus) || 0,
                deduction: Number(it.deduction) || 0
              }
            ])
          );

          const mergedItems = calc.items.map(item => {
            const oldB = oldBonusMap.get(item.employee_id) || { attendance_bonus: 0, prod_bonus: 0, deduction: 0 };
            const net = Math.max(
              0,
              Math.round(item.production_wage + oldB.attendance_bonus + oldB.prod_bonus - oldB.deduction)
            );
            return {
              batch_id: targetBatch.id,
              employee_id: item.employee_id,
              card_no: item.card_no,
              employee_name: item.employee_name,
              designation: item.designation,
              block_name: item.block_name,
              total_pcs: item.total_pcs,
              production_wage: item.production_wage,
              attendance_bonus: oldB.attendance_bonus,
              prod_bonus: oldB.prod_bonus,
              deduction: oldB.deduction,
              net_payment: net,
              details_json: JSON.stringify(item.details)
            };
          });

          const newTotalSalary = mergedItems.reduce((s, i) => s + i.net_payment, 0);

          await tx.salaryItem.deleteMany({ where: { batch_id: targetBatch.id } });
          await tx.salaryItem.createMany({ data: mergedItems });
          await tx.salaryBatch.update({
            where: { id: targetBatch.id },
            data: {
              total_workers: mergedItems.length,
              total_pcs: calc.total_pcs,
              total_salary: newTotalSalary,
              processed_by: req.user?.id || null,
              processed_date: new Date()
            }
          });
        }
      });
    } else {
      const createdBatch = await prisma.$transaction(async (tx) => {
        const batch = await tx.salaryBatch.create({
          data: {
            unit_id: calc.unit_id,
            section_id: calc.section_id,
            block_id: calc.block_id,
            start_date: startDateObj,
            end_date: endDateObj,
            total_workers: calc.total_workers,
            total_pcs: calc.total_pcs,
            total_salary: calc.total_salary,
            processed_by: req.user?.id || null,
            processed_date: new Date()
          }
        });

        await tx.salaryItem.createMany({
          data: calc.items.map(item => ({
            batch_id: batch.id,
            employee_id: item.employee_id,
            card_no: item.card_no,
            employee_name: item.employee_name,
            designation: item.designation,
            block_name: item.block_name,
            total_pcs: item.total_pcs,
            production_wage: item.production_wage,
            attendance_bonus: item.attendance_bonus,
            prod_bonus: item.prod_bonus,
            deduction: item.deduction,
            net_payment: item.net_payment,
            details_json: JSON.stringify(item.details)
          }))
        });

        return batch;
      });
      savedBatchId = createdBatch.id;
    }

    // Fetch saved/updated batch with items
    const saved = await prisma.salaryBatch.findUnique({
      where: { id: savedBatchId },
      include: {
        section: { select: { name: true } },
        block: { select: { name: true } },
        items: true
      }
    });

    const formattedItems = saved.items
      .map(i => ({
        ...i,
        production_wage: Number(i.production_wage),
        attendance_bonus: Number(i.attendance_bonus),
        prod_bonus: Number(i.prod_bonus),
        deduction: Number(i.deduction),
        net_payment: Number(i.net_payment),
        details: i.details_json ? JSON.parse(i.details_json) : []
      }))
      .sort((a, b) => a.card_no.localeCompare(b.card_no, undefined, { numeric: true, sensitivity: 'base' }));

    res.status(wasUpdated ? 200 : 201).json({
      message: wasUpdated
        ? `স্যালারী ব্যাচ #${saved.id} সফলভাবে আপডেট (রি-প্রসেস) করা হয়েছে! (আগের বোনাস/কর্তন সংরক্ষিত রয়েছে)`
        : `স্যালারী ব্যাচ #${saved.id} সফলভাবে প্রসেস ও সংরক্ষণ করা হয়েছে!`,
      batch: {
        id: saved.id,
        section_id: saved.section_id,
        section_name: saved.section?.name || '—',
        block_id: saved.block_id,
        block_name: saved.block?.name || 'All Blocks',
        start_date: saved.start_date,
        end_date: saved.end_date,
        total_workers: saved.total_workers,
        total_pcs: saved.total_pcs,
        total_salary: Number(saved.total_salary),
        processed_date: saved.processed_date,
        items: formattedItems
      }
    });
  } catch (err) {
    console.error('Error processing salary:', err);
    res.status(500).json({ message: err.message });
  }
};

// 3. Get All Processed Salary Batches
exports.getBatches = async (req, res) => {
  try {
    const where = {};
    if (req.unitId) {
      where.unit_id = req.unitId;
    }

    const batches = await prisma.salaryBatch.findMany({
      where,
      include: {
        section: { select: { name: true } },
        block: { select: { name: true } }
      },
      orderBy: { id: 'desc' }
    });

    const formatted = batches.map(b => ({
      id: b.id,
      unit_id: b.unit_id,
      section_id: b.section_id,
      section_name: b.section?.name || '—',
      block_id: b.block_id,
      block_name: b.block?.name || 'All Blocks',
      start_date: b.start_date,
      end_date: b.end_date,
      total_workers: b.total_workers,
      total_pcs: b.total_pcs,
      total_salary: Number(b.total_salary),
      processed_date: b.processed_date
    }));

    res.json(formatted);
  } catch (err) {
    console.error('Error fetching salary batches:', err);
    res.status(500).json({ message: err.message });
  }
};

// 4. Get Single Salary Batch Details (with items & style/process breakdown)
exports.getBatchById = async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const batch = await prisma.salaryBatch.findUnique({
      where: { id },
      include: {
        section: { select: { name: true } },
        block: { select: { name: true } },
        items: true
      }
    });

    if (!batch) {
      return res.status(404).json({ message: 'স্যালারী ব্যাচ পাওয়া যায়নি' });
    }

    const formattedItems = batch.items
      .map(i => ({
        id: i.id,
        batch_id: i.batch_id,
        employee_id: i.employee_id,
        card_no: i.card_no,
        employee_name: i.employee_name,
        designation: i.designation || '—',
        block_name: i.block_name || 'Nil',
        total_pcs: i.total_pcs,
        production_wage: Number(i.production_wage),
        attendance_bonus: Number(i.attendance_bonus),
        prod_bonus: Number(i.prod_bonus),
        deduction: Number(i.deduction),
        net_payment: Number(i.net_payment),
        details: i.details_json ? JSON.parse(i.details_json) : []
      }))
      .sort((a, b) => a.card_no.localeCompare(b.card_no, undefined, { numeric: true, sensitivity: 'base' }));

    res.json({
      id: batch.id,
      unit_id: batch.unit_id,
      section_id: batch.section_id,
      section_name: batch.section?.name || '—',
      block_id: batch.block_id,
      block_name: batch.block?.name || 'All Blocks',
      start_date: batch.start_date,
      end_date: batch.end_date,
      total_workers: batch.total_workers,
      total_pcs: batch.total_pcs,
      total_salary: Number(batch.total_salary),
      processed_date: batch.processed_date,
      items: formattedItems
    });
  } catch (err) {
    console.error('Error fetching salary batch details:', err);
    res.status(500).json({ message: err.message });
  }
};

// 5. Update Bonus / Deduction for a Worker in a Saved Batch
exports.updateSalaryItem = async (req, res) => {
  try {
    const itemId = parseInt(req.params.itemId);
    const attendance_bonus = Math.max(0, Number(req.body.attendance_bonus) || 0);
    const prod_bonus = Math.max(0, Number(req.body.prod_bonus) || 0);
    const deduction = Math.max(0, Number(req.body.deduction) || 0);

    const existing = await prisma.salaryItem.findUnique({ where: { id: itemId } });
    if (!existing) {
      return res.status(404).json({ message: 'স্যালারী রেকর্ড পাওয়া যায়নি' });
    }

    const production_wage = Number(existing.production_wage) || 0;
    const net_payment = Math.max(0, Math.round(production_wage + attendance_bonus + prod_bonus - deduction));

    const updated = await prisma.$transaction(async (tx) => {
      const item = await tx.salaryItem.update({
        where: { id: itemId },
        data: {
          attendance_bonus,
          prod_bonus,
          deduction,
          net_payment
        }
      });

      const allItems = await tx.salaryItem.findMany({
        where: { batch_id: existing.batch_id },
        select: { net_payment: true }
      });

      const newBatchTotal = allItems.reduce((sum, x) => sum + Number(x.net_payment), 0);

      await tx.salaryBatch.update({
        where: { id: existing.batch_id },
        data: { total_salary: newBatchTotal }
      });

      return { item, newBatchTotal };
    });

    res.json({
      message: 'বোনাস ও কর্তন সফলভাবে আপডেট করা হয়েছে',
      item: {
        ...updated.item,
        production_wage: Number(updated.item.production_wage),
        attendance_bonus: Number(updated.item.attendance_bonus),
        prod_bonus: Number(updated.item.prod_bonus),
        deduction: Number(updated.item.deduction),
        net_payment: Number(updated.item.net_payment),
        details: updated.item.details_json ? JSON.parse(updated.item.details_json) : []
      },
      batch_total_salary: updated.newBatchTotal
    });
  } catch (err) {
    console.error('Error updating salary item:', err);
    res.status(500).json({ message: err.message });
  }
};

// 6. Delete a Salary Batch
exports.deleteBatch = async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await prisma.salaryBatch.delete({ where: { id } });
    res.json({ message: `স্যালারী ব্যাচ #${id} সফলভাবে মুছে ফেলা হয়েছে` });
  } catch (err) {
    console.error('Error deleting salary batch:', err);
    res.status(500).json({ message: err.message });
  }
};

// 7. Generate Batch Salary Sheet PDF
exports.generateBatchPdf = async (req, res) => {
  let browser = null;
  try {
    const id = parseInt(req.params.id);
    const batch = await prisma.salaryBatch.findUnique({
      where: { id },
      include: {
        section: { select: { name: true } },
        block: { select: { name: true } },
        items: true
      }
    });

    if (!batch) {
      return res.status(404).json({ message: 'স্যালারী ব্যাচ পাওয়া যায়নি' });
    }

    const { companyName, companyAddress } = await getCompanyHeaderInfo(batch.unit_id || req.unitId);

    const items = batch.items
      .map(i => ({
        ...i,
        production_wage: Number(i.production_wage),
        attendance_bonus: Number(i.attendance_bonus),
        prod_bonus: Number(i.prod_bonus),
        deduction: Number(i.deduction),
        net_payment: Number(i.net_payment)
      }))
      .sort((a, b) => a.card_no.localeCompare(b.card_no, undefined, { numeric: true, sensitivity: 'base' }));

    const sumPcs = items.reduce((s, i) => s + i.total_pcs, 0);
    const sumWage = items.reduce((s, i) => s + i.production_wage, 0);
    const sumAtt = items.reduce((s, i) => s + i.attendance_bonus, 0);
    const sumProdBonus = items.reduce((s, i) => s + i.prod_bonus, 0);
    const sumDed = items.reduce((s, i) => s + i.deduction, 0);
    const sumNet = items.reduce((s, i) => s + i.net_payment, 0);

    const rowsHtml = items.map((item, idx) => `
      <tr>
        <td style="text-align:center;">${idx + 1}</td>
        <td style="text-align:center;font-weight:700;">${item.card_no}</td>
        <td style="font-weight:600;">${item.employee_name}</td>
        <td style="text-align:center;">${item.designation || '—'}</td>
        <td style="text-align:center;">${item.block_name || 'Nil'}</td>
        <td style="text-align:right;font-weight:600;">${item.total_pcs.toLocaleString()}</td>
        <td style="text-align:right;">${item.production_wage.toFixed(2)}</td>
        <td style="text-align:right;">${item.attendance_bonus.toFixed(2)}</td>
        <td style="text-align:right;">${item.prod_bonus.toFixed(2)}</td>
        <td style="text-align:right;color:#b91c1c;">${item.deduction.toFixed(2)}</td>
        <td style="text-align:right;font-weight:700;">${item.net_payment.toLocaleString()}</td>
        <td style="width:90px;"></td>
      </tr>
    `).join('');

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8" />
        <style>
          body { font-family: Arial, Helvetica, sans-serif; color: #111827; margin: 0; padding: 18px 22px; font-size: 11px; }
          .header { text-align: center; margin-bottom: 14px; border-bottom: 2px solid #1e293b; padding-bottom: 10px; }
          .company { font-size: 18px; font-weight: 800; letter-spacing: 0.4px; margin: 0; }
          .address { font-size: 11px; color: #475569; margin: 3px 0 6px; }
          .title { font-size: 13px; font-weight: 700; text-transform: uppercase; background: #f1f5f9; display: inline-block; padding: 4px 14px; border-radius: 4px; border: 1px solid #cbd5e1; }
          .meta { display: flex; justify-content: space-between; margin: 10px 0 12px; font-size: 11px; }
          .meta strong { color: #0f172a; }
          table { width: 100%; border-collapse: collapse; }
          th, td { border: 1px solid #94a3b8; padding: 5px 6px; }
          th { background: #1e293b; color: #ffffff; font-size: 10.5px; font-weight: 700; text-align: center; }
          tr:nth-child(even) td { background: #f8fafc; }
          .total-row td { background: #e2e8f0 !important; font-weight: 800; font-size: 11.5px; }
          .signatures { display: flex; justify-content: space-between; margin-top: 46px; padding: 0 20px; }
          .sig-box { text-align: center; width: 170px; border-top: 1px solid #334155; padding-top: 5px; font-weight: 600; font-size: 11px; }
        </style>
      </head>
      <body>
        <div class="header">
          <div class="company">${companyName}</div>
          <div class="address">${companyAddress}</div>
          <div class="title">Production Salary Sheet — Batch #${batch.id}</div>
        </div>
        <div class="meta">
          <div><strong>Section:</strong> ${batch.section?.name || '—'} &nbsp;|&nbsp; <strong>Block / Line:</strong> ${batch.block?.name || 'All Blocks'}</div>
          <div><strong>Period:</strong> ${formatDateDDMMYYYY(batch.start_date)} to ${formatDateDDMMYYYY(batch.end_date)} &nbsp;|&nbsp; <strong>Total Workers:</strong> ${items.length}</div>
        </div>
        <table>
          <thead>
            <tr>
              <th style="width:32px;">SL</th>
              <th style="width:65px;">Card No</th>
              <th>Worker Name</th>
              <th style="width:75px;">Designation</th>
              <th style="width:65px;">Block</th>
              <th style="width:65px;">Total Pcs</th>
              <th style="width:80px;">Prod. Wage</th>
              <th style="width:72px;">Att. Bonus</th>
              <th style="width:72px;">Prod. Bonus</th>
              <th style="width:65px;">Deduction</th>
              <th style="width:85px;">Net Pay (BDT)</th>
              <th style="width:90px;">Signature</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
            <tr class="total-row">
              <td colspan="5" style="text-align:right;">GRAND TOTAL (${items.length} Workers)</td>
              <td style="text-align:right;">${sumPcs.toLocaleString()}</td>
              <td style="text-align:right;">${sumWage.toFixed(2)}</td>
              <td style="text-align:right;">${sumAtt.toFixed(2)}</td>
              <td style="text-align:right;">${sumProdBonus.toFixed(2)}</td>
              <td style="text-align:right;color:#b91c1c;">${sumDed.toFixed(2)}</td>
              <td style="text-align:right;">${sumNet.toLocaleString()}</td>
              <td></td>
            </tr>
          </tbody>
        </table>
        <div class="signatures">
          <div class="sig-box">Prepared By</div>
          <div class="sig-box">Checked By</div>
          <div class="sig-box">Accounts / HR</div>
          <div class="sig-box">Approved By</div>
        </div>
      </body>
      </html>
    `;

    const pdfBuffer = await renderHtmlToPdfBuffer(html, {
      format: 'A4',
      landscape: true,
      printBackground: true,
      margin: { top: '10mm', bottom: '12mm', left: '8mm', right: '8mm' }
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Length', pdfBuffer.length);
    res.setHeader('Content-Disposition', `inline; filename="SALARY_SHEET_BATCH_${batch.id}.pdf"`);
    res.end(pdfBuffer);
  } catch (err) {
    console.error('Error generating salary batch PDF:', err);
    res.status(500).json({ message: err.message });
  }
};

// 8. Generate Section Salary Summary PDF
exports.generateSectionSummaryPdf = async (req, res) => {
  let browser = null;
  try {
    const { start_date, end_date } = req.query;
    const { companyName, companyAddress } = await getCompanyHeaderInfo(req.unitId);

    const where = {};
    if (req.unitId) {
      where.unit_id = req.unitId;
    }
    if (start_date && end_date) {
      where.start_date = { gte: new Date(`${start_date}T00:00:00.000Z`) };
      where.end_date = { lte: new Date(`${end_date}T23:59:59.999Z`) };
    }

    const batches = await prisma.salaryBatch.findMany({
      where,
      include: {
        section: { select: { name: true } },
        block: { select: { name: true } }
      },
      orderBy: { id: 'asc' }
    });

    const totalWorkers = batches.reduce((s, b) => s + b.total_workers, 0);
    const totalPcs = batches.reduce((s, b) => s + b.total_pcs, 0);
    const totalSalary = batches.reduce((s, b) => s + Number(b.total_salary), 0);

    const rowsHtml = batches.length > 0
      ? batches.map((b, idx) => `
          <tr>
            <td style="text-align:center;">${idx + 1}</td>
            <td style="text-align:center;font-weight:700;">#${b.id}</td>
            <td style="font-weight:700;">${b.section?.name || '—'}</td>
            <td style="text-align:center;">${b.block?.name || 'All Blocks'}</td>
            <td style="text-align:center;">${formatDateDDMMYYYY(b.start_date)} – ${formatDateDDMMYYYY(b.end_date)}</td>
            <td style="text-align:right;">${b.total_workers.toLocaleString()}</td>
            <td style="text-align:right;">${b.total_pcs.toLocaleString()}</td>
            <td style="text-align:right;font-weight:700;">${Number(b.total_salary).toLocaleString()}</td>
          </tr>
        `).join('')
      : `<tr><td colspan="8" style="text-align:center;padding:20px;color:#64748b;">No processed salary batches found for the selected date range.</td></tr>`;

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8" />
        <style>
          body { font-family: Arial, Helvetica, sans-serif; color: #111827; margin: 0; padding: 20px 26px; font-size: 11.5px; }
          .header { text-align: center; margin-bottom: 16px; border-bottom: 2px solid #1e293b; padding-bottom: 10px; }
          .company { font-size: 19px; font-weight: 800; margin: 0; }
          .address { font-size: 11px; color: #475569; margin: 3px 0 8px; }
          .title { font-size: 13px; font-weight: 700; text-transform: uppercase; background: #f1f5f9; display: inline-block; padding: 5px 16px; border-radius: 4px; border: 1px solid #cbd5e1; }
          .meta { display: flex; justify-content: space-between; margin: 10px 0 14px; font-size: 11.5px; }
          table { width: 100%; border-collapse: collapse; }
          th, td { border: 1px solid #94a3b8; padding: 7px 8px; }
          th { background: #1e293b; color: #ffffff; font-size: 11px; text-align: center; }
          tr:nth-child(even) td { background: #f8fafc; }
          .total-row td { background: #e2e8f0 !important; font-weight: 800; font-size: 12px; }
          .signatures { display: flex; justify-content: space-between; margin-top: 60px; padding: 0 10px; }
          .sig-box { text-align: center; width: 150px; border-top: 1px solid #334155; padding-top: 5px; font-weight: 600; font-size: 11px; }
        </style>
      </head>
      <body>
        <div class="header">
          <div class="company">${companyName}</div>
          <div class="address">${companyAddress}</div>
          <div class="title">Section Wise Salary Summary Report</div>
        </div>
        <div class="meta">
          <div><strong>Period:</strong> ${start_date ? formatDateDDMMYYYY(start_date) : 'All'} to ${end_date ? formatDateDDMMYYYY(end_date) : 'All'}</div>
          <div><strong>Total Batches:</strong> ${batches.length}</div>
        </div>
        <table>
          <thead>
            <tr>
              <th style="width:36px;">SL</th>
              <th style="width:65px;">Batch</th>
              <th>Section</th>
              <th>Block / Line</th>
              <th>Date Range</th>
              <th style="width:75px;">Workers</th>
              <th style="width:85px;">Total Pcs</th>
              <th style="width:110px;">Total Salary (BDT)</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
            <tr class="total-row">
              <td colspan="5" style="text-align:right;">GRAND TOTAL</td>
              <td style="text-align:right;">${totalWorkers.toLocaleString()}</td>
              <td style="text-align:right;">${totalPcs.toLocaleString()}</td>
              <td style="text-align:right;">${totalSalary.toLocaleString()}</td>
            </tr>
          </tbody>
        </table>
        <div class="signatures">
          <div class="sig-box">Prepared By</div>
          <div class="sig-box">Checked By</div>
          <div class="sig-box">Accounts</div>
          <div class="sig-box">Approved By</div>
        </div>
      </body>
      </html>
    `;

    const pdfBuffer = await renderHtmlToPdfBuffer(html, {
      format: 'A4',
      landscape: false,
      printBackground: true,
      margin: { top: '12mm', bottom: '12mm', left: '10mm', right: '10mm' }
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Length', pdfBuffer.length);
    res.setHeader('Content-Disposition', `inline; filename="SECTION_SALARY_SUMMARY.pdf"`);
    res.end(pdfBuffer);
  } catch (err) {
    console.error('Error generating section salary summary PDF:', err);
    res.status(500).json({ message: err.message });
  }
};

// 8. Export Processed Salary Batch Production Summary as genuine .xlsx Excel file
exports.generateBatchExcel = async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const batch = await prisma.salaryBatch.findUnique({
      where: { id },
      include: {
        section: { select: { name: true } },
        block: { select: { name: true } },
        items: true
      }
    });

    if (!batch) {
      return res.status(404).json({ message: 'স্যালারী ব্যাচ পাওয়া যায়নি' });
    }

    const { companyName, companyAddress } = await getCompanyHeaderInfo(batch.unit_id || req.unitId);
    const sectionName = batch.section?.name || 'All Sections';
    const blockName = batch.block?.name || 'All Blocks';
    const periodStr = `${formatDateDDMMYYYY(batch.start_date)} to ${formatDateDDMMYYYY(batch.end_date)}`;

    const items = batch.items
      .map(i => ({
        ...i,
        total_pcs: Number(i.total_pcs) || 0,
        production_wage: Math.round(Number(i.production_wage) || 0),
        attendance_bonus: Number(i.attendance_bonus) || 0,
        prod_bonus: Number(i.prod_bonus) || 0,
        deduction: Number(i.deduction) || 0,
        net_payment: Math.round(Number(i.net_payment) || 0),
        details: i.details_json ? JSON.parse(i.details_json) : []
      }))
      .sort((a, b) => a.card_no.localeCompare(b.card_no, undefined, { numeric: true, sensitivity: 'base' }));

    // Sheet 1: Worker-wise Production & Salary Summary
    const summaryRows = [
      [{ v: companyName, s: 7 }],
      [{ v: companyAddress, s: 8 }],
      [{ v: `PRODUCTION & SALARY SUMMARY — Batch #${batch.id} | Section: ${sectionName} | Block: ${blockName} | Period: ${periodStr}`, s: 8 }],
      [],
      [
        { v: 'SL', s: 1 },
        { v: 'Card No', s: 1 },
        { v: 'Employee Name', s: 1 },
        { v: 'Designation', s: 1 },
        { v: 'Block', s: 1 },
        { v: 'Total Pcs', s: 1 },
        { v: 'Production Wage', s: 1 },
        { v: 'Attendance Bonus', s: 1 },
        { v: 'Prod. Bonus', s: 1 },
        { v: 'Deduction', s: 1 },
        { v: 'Net Payment (BDT)', s: 1 }
      ]
    ];

    let sumPcs = 0, sumWage = 0, sumAtt = 0, sumProdB = 0, sumDed = 0, sumNet = 0;

    items.forEach((it, idx) => {
      sumPcs += it.total_pcs;
      sumWage += it.production_wage;
      sumAtt += it.attendance_bonus;
      sumProdB += it.prod_bonus;
      sumDed += it.deduction;
      sumNet += it.net_payment;

      summaryRows.push([
        { v: idx + 1, s: 3 },
        { v: it.card_no, s: 2 },
        { v: it.employee_name || '—', s: 2 },
        { v: it.designation || '—', s: 2 },
        { v: it.block_name || 'Nil', s: 2 },
        { v: it.total_pcs, s: 3 },
        { v: it.production_wage, s: 4 },
        { v: it.attendance_bonus, s: 4 },
        { v: it.prod_bonus, s: 4 },
        { v: it.deduction, s: 4 },
        { v: it.net_payment, s: 4 }
      ]);
    });

    summaryRows.push([
      { v: '', s: 5 },
      { v: '', s: 5 },
      { v: `TOTAL (${items.length} Workers)`, s: 5 },
      { v: '', s: 5 },
      { v: '', s: 5 },
      { v: sumPcs, s: 6 },
      { v: sumWage, s: 6 },
      { v: sumAtt, s: 6 },
      { v: sumProdB, s: 6 },
      { v: sumDed, s: 6 },
      { v: sumNet, s: 6 }
    ]);

    // Sheet 2: Style & Process Breakdown per Worker
    const detailRows = [
      [{ v: `${companyName} — STYLE & PROCESS BREAKDOWN`, s: 7 }],
      [{ v: `Batch #${batch.id} | Section: ${sectionName} | Period: ${periodStr}`, s: 8 }],
      [],
      [
        { v: 'SL', s: 1 },
        { v: 'Card No', s: 1 },
        { v: 'Employee Name', s: 1 },
        { v: 'Style No', s: 1 },
        { v: 'Process / Type', s: 1 },
        { v: 'Qty (Pcs)', s: 1 },
        { v: 'Rate (TK)', s: 1 },
        { v: 'Amount (TK)', s: 1 }
      ]
    ];

    let dIdx = 0;
    let dTotalPcs = 0;
    let dTotalAmt = 0;
    items.forEach(it => {
      (it.details || []).forEach(det => {
        dIdx++;
        const qty = Number(det.pcs ?? det.qty ?? det.total_pcs ?? 0);
        const rate = Number(det.rate ?? 0);
        const amt = Number(det.amount ?? (qty * rate));
        dTotalPcs += qty;
        dTotalAmt += amt;
        detailRows.push([
          { v: dIdx, s: 3 },
          { v: it.card_no, s: 2 },
          { v: it.employee_name || '—', s: 2 },
          { v: det.style_no || '—', s: 2 },
          { v: det.process_name || '—', s: 2 },
          { v: qty, s: 3 },
          { v: rate, s: 4 },
          { v: amt, s: 4 }
        ]);
      });
    });

    detailRows.push([
      { v: '', s: 5 },
      { v: '', s: 5 },
      { v: 'GRAND TOTAL', s: 5 },
      { v: '', s: 5 },
      { v: '', s: 5 },
      { v: dTotalPcs, s: 6 },
      { v: '', s: 5 },
      { v: dTotalAmt, s: 6 }
    ]);

    const xlsxBuffer = buildXlsxBuffer([
      {
        name: 'Production Summary',
        colWidths: [6, 14, 26, 20, 14, 13, 16, 16, 14, 13, 18],
        rows: summaryRows
      },
      {
        name: 'Style-Process Details',
        colWidths: [6, 14, 24, 28, 30, 12, 12, 15],
        rows: detailRows
      }
    ]);

    const safeSection = sectionName.replace(/[^a-zA-Z0-9_-]/g, '_');
    const filename = `Production_Summary_${safeSection}_Batch_${batch.id}.xlsx`;

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Length', xlsxBuffer.length);
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.end(xlsxBuffer);
  } catch (err) {
    console.error('Error generating batch Excel:', err);
    res.status(500).json({ message: err.message });
  }
};
