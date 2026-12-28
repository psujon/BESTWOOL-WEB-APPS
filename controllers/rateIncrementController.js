const { prisma } = require('../db');

function calcNewRate(oldRate, incrementType, incrementValue, roundingMode) {
  const base = Number(oldRate) || 0;
  const val = Number(incrementValue) || 0;
  const raw = incrementType === 'FIXED'
    ? base + val
    : base + (base * val) / 100;
  const clamped = Math.max(0, raw);
  if (roundingMode === 'ROUND_INT') {
    return Math.round(clamped);
  }
  return Number(clamped.toFixed(2));
}

function parseDateOrNull(str) {
  if (!str) return null;
  const parts = String(str).slice(0, 10).split('-');
  if (parts.length === 3) {
    const d = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])));
    if (!isNaN(d.getTime())) return d;
  }
  const d = new Date(str);
  return isNaN(d.getTime()) ? null : d;
}

// 1. Apply Increment to selected piece_rates & save batch + items history
exports.applyIncrement = async (req, res) => {
  try {
    const {
      piece_rate_ids,
      increment_type = 'PERCENT',
      increment_value,
      rounding_mode = 'TWO_DECIMAL',
      skip_zero = true,
      note = '',
      target_start_date,
      target_end_date,
      section_id
    } = req.body;

    const ids = Array.isArray(piece_rate_ids)
      ? [...new Set(piece_rate_ids.map(x => parseInt(x, 10)).filter(n => !isNaN(n)))]
      : [];

    if (ids.length === 0) {
      return res.status(400).json({ message: 'কমপক্ষে একটি স্টাইল + প্রসেস সিলেক্ট করুন!' });
    }

    const incVal = Number(increment_value);
    if (isNaN(incVal) || incVal === 0) {
      return res.status(400).json({ message: 'সঠিক ইনক্রিমেন্ট মান (০ এর বেশি বা কম) দিন!' });
    }

    const incType = increment_type === 'FIXED' ? 'FIXED' : 'PERCENT';
    const roundMode = rounding_mode === 'ROUND_INT' ? 'ROUND_INT' : 'TWO_DECIMAL';
    const userId = req.user ? req.user.id : null;

    const existingRates = await prisma.pieceRate.findMany({
      where: { id: { in: ids } },
      select: {
        id: true,
        section_id: true,
        style_id: true,
        process_id: true,
        rate: true,
        effective_date: true
      }
    });

    if (existingRates.length === 0) {
      return res.status(404).json({ message: 'নির্বাচিত কোনো পিস রেট ডাটাবেসে পাওয়া যায়নি!' });
    }

    let skippedZeroCount = 0;
    const itemsToApply = [];
    let minDate = null;
    let maxDate = null;
    const uniqueSectionIds = new Set();

    for (const pr of existingRates) {
      const oldRate = Number(pr.rate) || 0;
      if (skip_zero && oldRate <= 0) {
        skippedZeroCount++;
        continue;
      }
      const newRate = calcNewRate(oldRate, incType, incVal, roundMode);
      if (newRate === oldRate) continue;

      const diffAmount = Number((newRate - oldRate).toFixed(2));
      itemsToApply.push({
        piece_rate_id: pr.id,
        section_id: pr.section_id,
        style_id: pr.style_id,
        process_id: pr.process_id,
        effective_date: pr.effective_date,
        old_rate: oldRate,
        new_rate: newRate,
        diff_amount: diffAmount
      });
      uniqueSectionIds.add(pr.section_id);
      if (pr.effective_date) {
        if (!minDate || pr.effective_date < minDate) minDate = pr.effective_date;
        if (!maxDate || pr.effective_date > maxDate) maxDate = pr.effective_date;
      }
    }

    if (itemsToApply.length === 0) {
      return res.status(400).json({
        message: skippedZeroCount > 0
          ? `সবগুলো নির্বাচিত আইটেমের রেট 0 থাকায় স্কিপ হয়েছে (${skippedZeroCount} টি)।`
          : 'কোনো রেট পরিবর্তন হয়নি!'
      });
    }

    const batchSectionId = section_id
      ? parseInt(section_id, 10)
      : (uniqueSectionIds.size === 1 ? [...uniqueSectionIds][0] : null);

    const startDateVal = parseDateOrNull(target_start_date) || minDate;
    const endDateVal = parseDateOrNull(target_end_date) || maxDate;

    const batch = await prisma.$transaction(async (tx) => {
      const createdBatch = await tx.rateIncrementBatch.create({
        data: {
          unit_id: req.unitId || null,
          section_id: batchSectionId,
          target_start_date: startDateVal,
          target_end_date: endDateVal,
          increment_type: incType,
          increment_value: incVal,
          rounding_mode: roundMode,
          note: note ? String(note).trim().slice(0, 255) : null,
          total_items: itemsToApply.length,
          status: 'Active',
          processed_by: userId,
          processed_date: new Date()
        }
      });

      await tx.rateIncrementItem.createMany({
        data: itemsToApply.map(it => ({
          batch_id: createdBatch.id,
          piece_rate_id: it.piece_rate_id,
          section_id: it.section_id,
          style_id: it.style_id,
          process_id: it.process_id,
          effective_date: it.effective_date,
          old_rate: it.old_rate,
          new_rate: it.new_rate,
          diff_amount: it.diff_amount,
          status: 'Active'
        }))
      });

      // Update piece_rates rows in chunks
      const CHUNK = 50;
      for (let i = 0; i < itemsToApply.length; i += CHUNK) {
        const slice = itemsToApply.slice(i, i + CHUNK);
        await Promise.all(
          slice.map(it =>
            tx.pieceRate.update({
              where: { id: it.piece_rate_id },
              data: {
                rate: it.new_rate,
                processed_by: userId,
                processed_date: new Date()
              }
            })
          )
        );
      }

      return createdBatch;
    });

    res.status(201).json({
      message: `সফলভাবে ${itemsToApply.length} টি স্টাইল+প্রসেস ইনক্রিমেন্ট করা হয়েছে! (ব্যাচ #${batch.id})`,
      batch,
      appliedCount: itemsToApply.length,
      skippedZeroCount
    });
  } catch (err) {
    console.error('Error applying rate increment:', err);
    res.status(500).json({ message: err.message });
  }
};

// 2. Get all Increment History Batches
exports.getBatches = async (req, res) => {
  try {
    const { section_id, status } = req.query;
    const where = {};
    if (section_id && section_id !== 'All' && section_id !== '') {
      where.section_id = parseInt(section_id, 10);
    }
    if (status && status !== 'All' && status !== '') {
      where.status = status;
    }

    const batches = await prisma.rateIncrementBatch.findMany({
      where,
      include: {
        section: { select: { id: true, name: true } },
        unit: { select: { id: true, name: true } },
        items: { select: { status: true } }
      },
      orderBy: { id: 'desc' }
    });

    const formatted = batches.map(b => {
      const activeCount = b.items.filter(it => it.status === 'Active').length;
      const revertedCount = b.items.filter(it => it.status === 'Reverted').length;
      return {
        id: b.id,
        unit_id: b.unit_id,
        unit_name: b.unit?.name || 'All Units',
        section_id: b.section_id,
        section_name: b.section?.name || 'Multiple Sections',
        target_start_date: b.target_start_date,
        target_end_date: b.target_end_date,
        increment_type: b.increment_type,
        increment_value: Number(b.increment_value),
        rounding_mode: b.rounding_mode,
        note: b.note || '',
        total_items: b.total_items,
        active_items: activeCount,
        reverted_items: revertedCount,
        status: b.status,
        processed_by: b.processed_by,
        processed_date: b.processed_date,
        reverted_date: b.reverted_date
      };
    });

    res.json(formatted);
  } catch (err) {
    console.error('Error fetching rate increment batches:', err);
    res.status(500).json({ message: err.message });
  }
};

// 3. Get Single Increment Batch with all Style + Process items
exports.getBatchById = async (req, res) => {
  try {
    const batchId = parseInt(req.params.batchId, 10);
    const batch = await prisma.rateIncrementBatch.findUnique({
      where: { id: batchId },
      include: {
        section: { select: { id: true, name: true } },
        unit: { select: { id: true, name: true } },
        items: {
          include: {
            section: { select: { name: true } },
            style: { select: { style_no: true, buyer: { select: { name: true } } } },
            process: { select: { process_name: true } }
          },
          orderBy: [
            { section: { name: 'asc' } },
            { style: { buyer: { name: 'asc' } } },
            { style: { style_no: 'asc' } },
            { process: { process_name: 'asc' } }
          ]
        }
      }
    });

    if (!batch) {
      return res.status(404).json({ message: 'ইনক্রিমেন্ট ব্যাচ পাওয়া যায়নি!' });
    }

    res.json({
      id: batch.id,
      section_name: batch.section?.name || 'Multiple Sections',
      unit_name: batch.unit?.name || 'All Units',
      target_start_date: batch.target_start_date,
      target_end_date: batch.target_end_date,
      increment_type: batch.increment_type,
      increment_value: Number(batch.increment_value),
      rounding_mode: batch.rounding_mode,
      note: batch.note || '',
      total_items: batch.total_items,
      status: batch.status,
      processed_date: batch.processed_date,
      reverted_date: batch.reverted_date,
      items: batch.items.map(it => ({
        id: it.id,
        batch_id: it.batch_id,
        piece_rate_id: it.piece_rate_id,
        section_name: it.section?.name || '—',
        buyer_name: it.style?.buyer?.name || '—',
        style_no: it.style?.style_no || '—',
        process_name: it.process?.process_name || '—',
        effective_date: it.effective_date,
        old_rate: Number(it.old_rate),
        new_rate: Number(it.new_rate),
        diff_amount: Number(it.diff_amount),
        status: it.status,
        reverted_at: it.reverted_at
      }))
    });
  } catch (err) {
    console.error('Error fetching rate increment batch detail:', err);
    res.status(500).json({ message: err.message });
  }
};

// 4. Revert Single Style + Process Item back to old_rate
exports.revertItem = async (req, res) => {
  try {
    const itemId = parseInt(req.params.itemId, 10);
    const userId = req.user ? req.user.id : null;

    const item = await prisma.rateIncrementItem.findUnique({
      where: { id: itemId },
      include: { style: { select: { style_no: true } }, process: { select: { process_name: true } } }
    });

    if (!item) {
      return res.status(404).json({ message: 'ইনক্রিমেন্ট আইটেম পাওয়া যায়নি!' });
    }
    if (item.status === 'Reverted') {
      return res.status(400).json({ message: 'এই আইটেমটি ইতিমধ্যে বাদ (Revert) করা হয়েছে!' });
    }

    // Guard: ensure no newer Active increment exists on this same piece_rate_id
    if (item.piece_rate_id) {
      const newerActive = await prisma.rateIncrementItem.findFirst({
        where: {
          piece_rate_id: item.piece_rate_id,
          status: 'Active',
          id: { gt: item.id }
        },
        select: { batch_id: true }
      });
      if (newerActive) {
        return res.status(400).json({
          message: `এই স্টাইল+প্রসেসে পরবর্তী ব্যাচ #${newerActive.batch_id}-এ আরেকটি ইনক্রিমেন্ট আছে। আগে ব্যাচ #${newerActive.batch_id} বাদ (Revert) করুন!`
        });
      }
    }

    const updatedBatchStatus = await prisma.$transaction(async (tx) => {
      // Restore old_rate in piece_rates
      if (item.piece_rate_id) {
        const exists = await tx.pieceRate.findUnique({ where: { id: item.piece_rate_id }, select: { id: true } });
        if (exists) {
          await tx.pieceRate.update({
            where: { id: item.piece_rate_id },
            data: { rate: item.old_rate, processed_by: userId, processed_date: new Date() }
          });
        }
      } else {
        await tx.pieceRate.updateMany({
          where: {
            section_id: item.section_id,
            style_id: item.style_id,
            process_id: item.process_id,
            effective_date: item.effective_date
          },
          data: { rate: item.old_rate, processed_by: userId, processed_date: new Date() }
        });
      }

      // Mark item as Reverted
      await tx.rateIncrementItem.update({
        where: { id: item.id },
        data: { status: 'Reverted', reverted_at: new Date() }
      });

      // Recalculate parent batch status
      const remainingActive = await tx.rateIncrementItem.count({
        where: { batch_id: item.batch_id, status: 'Active' }
      });

      const newStatus = remainingActive === 0 ? 'Reverted' : 'Partial';
      await tx.rateIncrementBatch.update({
        where: { id: item.batch_id },
        data: {
          status: newStatus,
          ...(newStatus === 'Reverted' ? { reverted_by: userId, reverted_date: new Date() } : {})
        }
      });

      return newStatus;
    });

    res.json({
      message: `${item.style?.style_no || ''} (${item.process?.process_name || ''}) এর ইনক্রিমেন্ট বাদ দিয়ে পুরোনো রেট ${Number(item.old_rate).toFixed(2)} ফিরিয়ে আনা হয়েছে!`,
      batchStatus: updatedBatchStatus
    });
  } catch (err) {
    console.error('Error reverting rate increment item:', err);
    res.status(500).json({ message: err.message });
  }
};

// 5. Revert Entire Batch back to old_rates
exports.revertBatch = async (req, res) => {
  try {
    const batchId = parseInt(req.params.batchId, 10);
    const userId = req.user ? req.user.id : null;

    const batch = await prisma.rateIncrementBatch.findUnique({
      where: { id: batchId },
      include: { items: { where: { status: 'Active' } } }
    });

    if (!batch) {
      return res.status(404).json({ message: 'ইনক্রিমেন্ট ব্যাচ পাওয়া যায়নি!' });
    }
    if (batch.items.length === 0) {
      return res.status(400).json({ message: 'এই ব্যাচের সব আইটেম ইতিমধ্যে বাদ (Revert) করা হয়েছে!' });
    }

    // Guard: check if any active piece_rate_id in this batch has a newer Active increment
    const prIds = batch.items.map(it => it.piece_rate_id).filter(Boolean);
    if (prIds.length > 0) {
      const newerConflict = await prisma.rateIncrementItem.findFirst({
        where: {
          piece_rate_id: { in: prIds },
          status: 'Active',
          batch_id: { gt: batchId }
        },
        select: { batch_id: true }
      });
      if (newerConflict) {
        return res.status(400).json({
          message: `এই ব্যাচের কিছু আইটেমে পরবর্তী ব্যাচ #${newerConflict.batch_id}-এ নতুন ইনক্রিমেন্ট আছে। আগে ব্যাচ #${newerConflict.batch_id} বাদ (Revert) করুন!`
        });
      }
    }

    await prisma.$transaction(async (tx) => {
      const CHUNK = 50;
      for (let i = 0; i < batch.items.length; i += CHUNK) {
        const slice = batch.items.slice(i, i + CHUNK);
        await Promise.all(
          slice.map(async (it) => {
            if (it.piece_rate_id) {
              const exists = await tx.pieceRate.findUnique({ where: { id: it.piece_rate_id }, select: { id: true } });
              if (exists) {
                await tx.pieceRate.update({
                  where: { id: it.piece_rate_id },
                  data: { rate: it.old_rate, processed_by: userId, processed_date: new Date() }
                });
              }
            } else {
              await tx.pieceRate.updateMany({
                where: {
                  section_id: it.section_id,
                  style_id: it.style_id,
                  process_id: it.process_id,
                  effective_date: it.effective_date
                },
                data: { rate: it.old_rate, processed_by: userId, processed_date: new Date() }
              });
            }
          })
        );
      }

      await tx.rateIncrementItem.updateMany({
        where: { batch_id: batchId, status: 'Active' },
        data: { status: 'Reverted', reverted_at: new Date() }
      });

      await tx.rateIncrementBatch.update({
        where: { id: batchId },
        data: {
          status: 'Reverted',
          reverted_by: userId,
          reverted_date: new Date()
        }
      });
    });

    res.json({
      message: `ব্যাচ #${batchId}-এর ${batch.items.length} টি স্টাইল+প্রসেসের ইনক্রিমেন্ট বাদ দিয়ে পুরোনো রেট ফিরিয়ে আনা হয়েছে!`
    });
  } catch (err) {
    console.error('Error reverting rate increment batch:', err);
    res.status(500).json({ message: err.message });
  }
};

// 6. Style-wise Current Rate & Chronological Increment/Rate History Report
exports.getStyleRateReport = async (req, res) => {
  try {
    const styleId = parseInt(req.params.styleId, 10);
    const { department_id, section_id, process_id } = req.query;

    if (isNaN(styleId)) {
      return res.status(400).json({ message: 'সঠিক স্টাইল নির্বাচন করুন!' });
    }

    const style = await prisma.style.findUnique({
      where: { id: styleId },
      include: { buyer: { select: { name: true } } }
    });

    if (!style) {
      return res.status(404).json({ message: 'স্টাইলটি পাওয়া যায়নি!' });
    }

    const extraFilter = {};
    if (section_id && section_id !== 'All' && section_id !== '') {
      extraFilter.section_id = parseInt(section_id, 10);
    } else if (department_id && department_id !== 'All' && department_id !== '') {
      extraFilter.section = { department_id: parseInt(department_id, 10) };
    }
    if (process_id && process_id !== 'All' && process_id !== '') {
      extraFilter.process_id = parseInt(process_id, 10);
    }

    const [pieceRates, incrementItems] = await Promise.all([
      prisma.pieceRate.findMany({
        where: { style_id: styleId, ...extraFilter },
        include: {
          section: { select: { id: true, name: true } },
          process: { select: { id: true, process_name: true } }
        },
        orderBy: [
          { section: { name: 'asc' } },
          { process: { process_name: 'asc' } },
          { effective_date: 'asc' },
          { id: 'asc' }
        ]
      }),
      prisma.rateIncrementItem.findMany({
        where: { style_id: styleId, ...extraFilter },
        include: {
          section: { select: { id: true, name: true } },
          process: { select: { id: true, process_name: true } },
          batch: {
            select: {
              id: true,
              increment_type: true,
              increment_value: true,
              note: true,
              processed_date: true,
              target_start_date: true,
              target_end_date: true
            }
          }
        },
        orderBy: [
          { effective_date: 'asc' },
          { id: 'asc' }
        ]
      })
    ]);

    // Count active increments per (section_id, process_id)
    const incCountMap = new Map();
    for (const it of incrementItems) {
      if (it.status === 'Active') {
        const k = `${it.section_id}|${it.process_id}`;
        incCountMap.set(k, (incCountMap.get(k) || 0) + 1);
      }
    }

    // Build latest (current) rate per (section_id, process_id)
    const currentMap = new Map();
    for (const pr of pieceRates) {
      const k = `${pr.section_id}|${pr.process_id}`;
      // Since pieceRates is ordered effective_date asc, id asc, later entries overwrite earlier ones
      currentMap.set(k, {
        piece_rate_id: pr.id,
        section_id: pr.section_id,
        section_name: pr.section?.name || '—',
        process_id: pr.process_id,
        process_name: pr.process?.process_name || '—',
        current_rate: Number(pr.rate) || 0,
        effective_date: pr.effective_date,
        active_increments: incCountMap.get(k) || 0
      });
    }

    const currentRates = Array.from(currentMap.values()).sort((a, b) => {
      const sCmp = a.section_name.localeCompare(b.section_name, undefined, { sensitivity: 'base' });
      if (sCmp !== 0) return sCmp;
      return a.process_name.localeCompare(b.process_name, undefined, { sensitivity: 'base' });
    });

    // Chronological increment timeline
    const incrementTimeline = incrementItems.map(it => ({
      id: it.id,
      batch_id: it.batch_id,
      section_name: it.section?.name || '—',
      process_name: it.process?.process_name || '—',
      effective_date: it.effective_date,
      old_rate: Number(it.old_rate),
      new_rate: Number(it.new_rate),
      diff_amount: Number(it.diff_amount),
      increment_type: it.batch?.increment_type || 'PERCENT',
      increment_value: it.batch ? Number(it.batch.increment_value) : 0,
      note: it.batch?.note || '',
      status: it.status,
      processed_date: it.batch?.processed_date || null,
      reverted_at: it.reverted_at
    }));

    // All chronological piece_rates entries with change vs previous entry for same section+process
    const prevRateByKey = new Map();
    const rateHistory = pieceRates.map(pr => {
      const k = `${pr.section_id}|${pr.process_id}`;
      const rateNum = Number(pr.rate) || 0;
      const prevRate = prevRateByKey.has(k) ? prevRateByKey.get(k) : null;
      const diff = prevRate !== null ? Number((rateNum - prevRate).toFixed(2)) : null;
      prevRateByKey.set(k, rateNum);
      return {
        id: pr.id,
        section_name: pr.section?.name || '—',
        process_name: pr.process?.process_name || '—',
        effective_date: pr.effective_date,
        prev_rate: prevRate,
        rate: rateNum,
        diff,
        processed_date: pr.processed_date
      };
    });

    res.json({
      style: {
        id: style.id,
        style_no: style.style_no,
        buyer_name: style.buyer?.name || '—',
        status: style.status
      },
      currentRates,
      incrementTimeline,
      rateHistory
    });
  } catch (err) {
    console.error('Error fetching style rate report:', err);
    res.status(500).json({ message: err.message });
  }
};
