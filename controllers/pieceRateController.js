const { prisma } = require('../db');

exports.getAll = async (req, res) => {
  try {
    const { month, year, date, start_date, end_date, search, department_id, section_id, style_id, process_id, page, limit } = req.query;
    const isPaginated = page !== undefined || limit !== undefined;
    const currentPage = Math.max(1, parseInt(page, 10) || 1);
    const pageSize = Math.min(500, Math.max(1, parseInt(limit, 10) || 100));
    const skip = (currentPage - 1) * pageSize;
    const where = {};

    // Specific filters
    if (section_id && section_id.trim() !== '') {
      where.section_id = parseInt(section_id);
    } else if (department_id && department_id.trim() !== '') {
      where.section = { department_id: parseInt(department_id) };
    }

    if (style_id && style_id.trim() !== '') {
      where.style_id = parseInt(style_id);
    }

    if (process_id && process_id.trim() !== '') {
      where.process_id = parseInt(process_id);
    }

    // 1. Single Date filter (exact day: 00:00:00 to 23:59:59.999)
    if (date && date.trim() !== '') {
      const d = new Date(date.trim());
      if (!isNaN(d.getTime())) {
        const startOfDay = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
        const endOfDay = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
        where.effective_date = {
          gte: startOfDay,
          lte: endOfDay
        };
      }
    }
    // 2. Date Range filter (start_date and/or end_date)
    else if ((start_date && start_date.trim() !== '') || (end_date && end_date.trim() !== '')) {
      where.effective_date = {};
      if (start_date && start_date.trim() !== '') {
        const sd = new Date(start_date.trim());
        if (!isNaN(sd.getTime())) {
          where.effective_date.gte = new Date(sd.getFullYear(), sd.getMonth(), sd.getDate(), 0, 0, 0, 0);
        }
      }
      if (end_date && end_date.trim() !== '') {
        const ed = new Date(end_date.trim());
        if (!isNaN(ed.getTime())) {
          where.effective_date.lte = new Date(ed.getFullYear(), ed.getMonth(), ed.getDate(), 23, 59, 59, 999);
        }
      }
    }
    // 3. Month filter: e.g. '2026-11' or year & month
    else if (month && month.trim() !== '') {
      const parts = month.trim().split('-');
      if (parts.length === 2) {
        const y = parseInt(parts[0]);
        const m = parseInt(parts[1]);
        if (!isNaN(y) && !isNaN(m)) {
          const startOfMonth = new Date(y, m - 1, 1);
          const endOfMonth = new Date(y, m, 0, 23, 59, 59, 999);
          where.effective_date = {
            gte: startOfMonth,
            lte: endOfMonth
          };
        }
      }
    } else if (year) {
      const y = parseInt(year);
      if (!isNaN(y)) {
        where.effective_date = {
          gte: new Date(y, 0, 1),
          lte: new Date(y, 11, 31, 23, 59, 59, 999)
        };
      }
    }

    if (search && search.trim() !== '') {
      const q = search.trim();
      const orConditions = [
        { section: { name: { contains: q } } },
        { style: { style_no: { contains: q } } },
        { style: { buyer: { name: { contains: q } } } },
        { process: { process_name: { contains: q } } }
      ];
      const parsedNum = parseFloat(q);
      if (!isNaN(parsedNum)) {
        orConditions.push({ rate: parsedNum });
      }
      where.OR = orConditions;
    }

    const [list, totalCount] = await Promise.all([
      prisma.pieceRate.findMany({
        where,
        ...(isPaginated ? { take: pageSize, skip } : {}),
        include: {
          section: { select: { name: true } },
          style: { select: { style_no: true, buyer: { select: { name: true } } } },
          process: { select: { process_name: true } },
          color: { select: { color_name: true } }
        },
        orderBy: [
          { section: { name: 'asc' } },
          { style: { buyer: { name: 'asc' } } },
          { style: { style_no: 'asc' } },
          { process: { process_name: 'asc' } },
          { id: 'desc' }
        ]
      }),
      isPaginated ? prisma.pieceRate.count({ where }) : Promise.resolve(0)
    ]);

    const result = list.map(pr => ({
      ...pr,
      section_name: pr.section?.name || null,
      buyer_name: pr.style?.buyer?.name || null,
      style_no: pr.style?.style_no || null,
      process_name: pr.process?.process_name || null,
      color_name: pr.color?.color_name || null,
      section: undefined,
      style: undefined,
      process: undefined,
      color: undefined
    }));

    if (isPaginated) {
      return res.json({
        data: result,
        pagination: {
          page: currentPage,
          limit: pageSize,
          totalCount,
          totalPages: Math.max(1, Math.ceil(totalCount / pageSize))
        }
      });
    }

    res.json(result);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.create = async (req, res) => {
  const { section_id, style_id, process_id, color_id, rate, effective_date } = req.body;
  const userId = req.user ? req.user.id : null;
  try {
    const sId = parseInt(section_id);
    const stId = parseInt(style_id);
    const pId = parseInt(process_id);
    const cId = color_id ? parseInt(color_id) : null;

    // Check duplicate piece rate
    const whereClause = {
      section_id: sId,
      style_id: stId,
      process_id: pId
    };
    if (cId) {
      whereClause.color_id = cId;
    }

    const existing = await prisma.pieceRate.findFirst({
      where: whereClause
    });

    if (existing) {
      return res.status(400).json({ 
        message: 'ডুপ্লিকেট এন্ট্রি সম্ভব নয়! এই সেকশন, স্টাইল এবং প্রসেসের জন্য ইতোমধ্যে একটি পিস রেট এন্ট্রি বিদ্যমান রয়েছে।' 
      });
    }

    const pieceRate = await prisma.pieceRate.create({
      data: {
        section_id: sId,
        style_id: stId,
        process_id: pId,
        color_id: cId,
        rate: parseFloat(rate),
        effective_date: new Date(effective_date),
        processed_by: userId,
        processed_date: new Date()
      }
    });
    res.status(201).json(pieceRate);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.update = async (req, res) => {
  const { id } = req.params;
  const { section_id, style_id, process_id, color_id, rate, effective_date } = req.body;
  const userId = req.user ? req.user.id : null;
  try {
    const prId = parseInt(id);
    const existingPr = await prisma.pieceRate.findUnique({ where: { id: prId } });
    if (!existingPr) {
      return res.status(404).json({ message: 'পিস রেট রেকর্ড পাওয়া যায়নি!' });
    }

    const sId = section_id !== undefined ? parseInt(section_id) : existingPr.section_id;
    const stId = style_id !== undefined ? parseInt(style_id) : existingPr.style_id;
    const pId = process_id !== undefined ? parseInt(process_id) : existingPr.process_id;
    const cId = color_id !== undefined ? (color_id ? parseInt(color_id) : null) : existingPr.color_id;
    const newRate = rate !== undefined ? parseFloat(rate) : existingPr.rate;
    const newEffDate = effective_date ? new Date(effective_date) : existingPr.effective_date;

    // Check duplicate piece rate excluding current record
    const whereClause = {
      section_id: sId,
      style_id: stId,
      process_id: pId,
      NOT: { id: prId }
    };
    if (cId) {
      whereClause.color_id = cId;
    }

    const existing = await prisma.pieceRate.findFirst({
      where: whereClause
    });

    if (existing) {
      return res.status(400).json({ 
        message: 'ডুপ্লিকেট এন্ট্রি সম্ভব নয়! এই সেকশন, স্টাইল এবং প্রসেসের জন্য ইতোমধ্যে একটি পিস রেট এন্ট্রি বিদ্যমান রয়েছে।' 
      });
    }

    const pieceRate = await prisma.pieceRate.update({
      where: { id: prId },
      data: {
        section_id: sId,
        style_id: stId,
        process_id: pId,
        color_id: cId,
        rate: newRate,
        effective_date: newEffDate,
        processed_by: userId || existingPr.processed_by,
        processed_date: new Date()
      },
      include: {
        section: { select: { name: true } },
        style: { select: { style_no: true } },
        process: { select: { process_name: true } },
        color: { select: { color_name: true } }
      }
    });

    res.json({
      ...pieceRate,
      section_name: pieceRate.section?.name || null,
      style_no: pieceRate.style?.style_no || null,
      process_name: pieceRate.process?.process_name || null,
      color_name: pieceRate.color?.color_name || null,
      section: undefined,
      style: undefined,
      process: undefined,
      color: undefined
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.delete = async (req, res) => {
  const { id } = req.params;
  try {
    await prisma.pieceRate.delete({
      where: { id: parseInt(id) }
    });
    res.json({ message: 'Piece rate deleted successfully' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.bulkUpdateRates = async (req, res) => {
  try {
    const { items } = req.body;
    const userId = req.user ? req.user.id : null;

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'আপডেট করার জন্য কমপক্ষে একটি রেট প্রদান করুন!' });
    }

    const validUpdates = [];
    for (const item of items) {
      const id = parseInt(item.id, 10);
      const rateNum = parseFloat(item.rate);
      if (!isNaN(id) && !isNaN(rateNum) && rateNum >= 0) {
        validUpdates.push({ id, rate: rateNum });
      }
    }

    if (validUpdates.length === 0) {
      return res.status(400).json({ message: 'কোনো বৈধ রেট পাওয়া যায়নি!' });
    }

    const now = new Date();
    await prisma.$transaction(
      validUpdates.map(u =>
        prisma.pieceRate.update({
          where: { id: u.id },
          data: {
            rate: u.rate,
            processed_by: userId,
            processed_date: now
          }
        })
      )
    );

    res.json({
      message: `${validUpdates.length} টি পিস রেট সফলভাবে সংরক্ষণ করা হয়েছে!`,
      updatedCount: validUpdates.length
    });
  } catch (err) {
    console.error('Error in bulkUpdateRates:', err);
    res.status(500).json({ message: err.message });
  }
};

exports.bulkProcessProductionRates = async (req, res) => {
  try {
    const { department_id, section_id, start_date, end_date } = req.body;
    const userId = req.user ? req.user.id : null;

    if (!req.unitId) {
      return res.status(400).json({ message: 'বাল্ক প্রোডাকশন রেট প্রসেস করার আগে ন্যাববার থেকে একটি নির্দিষ্ট ইউনিট সিলেক্ট করুন!' });
    }

    if (!department_id || String(department_id).trim() === '' || !section_id || String(section_id).trim() === '') {
      return res.status(400).json({ message: 'ডিপার্টমেন্ট এবং সেকশন নির্বাচন করা বাধ্যতামূলক!' });
    }

    if (!start_date || !end_date) {
      return res.status(400).json({ message: 'শুরুর তারিখ এবং শেষ তারিখ প্রদান করা বাধ্যতামূলক!' });
    }

    const startDate = new Date(start_date + 'T00:00:00.000Z');
    const endDate = new Date(end_date + 'T23:59:59.999Z');

    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
      return res.status(400).json({ message: 'সঠিক তারিখ প্রদান করুন (YYYY-MM-DD)!' });
    }

    if (startDate > endDate) {
      return res.status(400).json({ message: 'শুরুর তারিখ শেষ তারিখের চেয়ে বড় হতে পারে না!' });
    }

    // Effective date will be start date as requested
    const targetEffectiveDate = new Date(start_date + 'T00:00:00.000Z');

    // 1. Filter production entries by Unit + Section + Date Range using SQL GROUP BY
    const prodWhere = {
      unit_id: req.unitId,
      section_id: parseInt(section_id),
      production_date: {
        gte: startDate,
        lte: endDate
      }
    };

    const groupedCombos = await prisma.production.groupBy({
      by: ['section_id', 'style_id', 'process_id'],
      where: prodWhere
    });

    const combos = groupedCombos
      .filter(p => p.section_id && p.style_id && p.process_id)
      .map(p => ({
        section_id: p.section_id,
        style_id: p.style_id,
        process_id: p.process_id
      }));

    if (combos.length === 0) {
      return res.status(404).json({
        message: 'নির্বাচিত ইউনিট, তারিখ, ডিপার্টমেন্ট ও সেকশনের মধ্যে প্রোডাকশন টেবিলে কোনো ডাটা পাওয়া যায়নি!'
      });
    }

    // 2. Single pre-fetch of all existing & prior piece rates for this section + matched styles
    const secIdInt = parseInt(section_id, 10);
    const uniqueStyleIds = [...new Set(combos.map(c => c.style_id))];
    const targetDateStr = start_date.slice(0, 10);
    const targetDayEnd = new Date(targetDateStr + 'T23:59:59.999Z');

    const existingRates = await prisma.pieceRate.findMany({
      where: {
        section_id: secIdInt,
        style_id: { in: uniqueStyleIds },
        effective_date: { lte: targetDayEnd }
      },
      select: {
        id: true,
        style_id: true,
        process_id: true,
        rate: true,
        effective_date: true
      },
      orderBy: [
        { effective_date: 'desc' },
        { id: 'desc' }
      ]
    });

    // Index prior rates (< startDate) and exact target-date rates (=== targetDateStr) in O(1) Maps
    const priorRateMap = new Map();
    const existingTargetMap = new Map();

    for (const pr of existingRates) {
      const key = `${pr.style_id}-${pr.process_id}`;
      const prDateStr = pr.effective_date ? new Date(pr.effective_date).toISOString().slice(0, 10) : '';

      if (prDateStr === targetDateStr) {
        if (!existingTargetMap.has(key)) {
          existingTargetMap.set(key, pr);
        }
      } else if (pr.effective_date < startDate) {
        if (!priorRateMap.has(key)) {
          priorRateMap.set(key, pr.rate !== null && pr.rate !== undefined ? parseFloat(pr.rate) : 0);
        }
      }
    }

    const now = new Date();
    const toCreate = [];
    const toUpdate = [];
    let existingCount = 0;
    let copiedFromPrevCount = 0;
    let zeroRateCount = 0;

    for (const combo of combos) {
      const key = `${combo.style_id}-${combo.process_id}`;
      const rateValue = priorRateMap.has(key) ? priorRateMap.get(key) : 0;

      if (rateValue > 0) {
        copiedFromPrevCount++;
      } else {
        zeroRateCount++;
      }

      const existingRecord = existingTargetMap.get(key);
      if (!existingRecord) {
        toCreate.push({
          section_id: combo.section_id,
          style_id: combo.style_id,
          process_id: combo.process_id,
          rate: rateValue,
          effective_date: targetEffectiveDate,
          processed_by: userId,
          processed_date: now
        });
      } else if (parseFloat(existingRecord.rate) === 0 && rateValue > 0) {
        toUpdate.push({ id: existingRecord.id, rate: rateValue });
      } else {
        existingCount++;
      }
    }

    // 3. Batch write all creates & updates inside a single transaction
    let createdCount = 0;
    let updatedCount = 0;

    if (toCreate.length > 0 || toUpdate.length > 0) {
      await prisma.$transaction(async (tx) => {
        if (toCreate.length > 0) {
          const resCreate = await tx.pieceRate.createMany({ data: toCreate });
          createdCount = resCreate.count;
        }
        if (toUpdate.length > 0) {
          const CHUNK = 50;
          for (let i = 0; i < toUpdate.length; i += CHUNK) {
            const slice = toUpdate.slice(i, i + CHUNK);
            await Promise.all(
              slice.map(u =>
                tx.pieceRate.update({
                  where: { id: u.id },
                  data: {
                    rate: u.rate,
                    processed_by: userId,
                    processed_date: now
                  }
                })
              )
            );
          }
          updatedCount = toUpdate.length;
        }
      });
    }

    res.json({
      message: `বাল্ক প্রোডাকশন রেট সফলভাবে প্রসেস হয়েছে! মোট ${combos.length}টি আইটেমের মধ্যে ${createdCount}টি নতুন রেট তৈরি হয়েছে।`,
      summary: {
        totalCombos: combos.length,
        created: createdCount,
        updated: updatedCount,
        alreadyExisting: existingCount,
        copiedFromPrev: copiedFromPrevCount,
        zeroRate: zeroRateCount,
        effectiveDate: start_date
      }
    });
  } catch (err) {
    console.error('Error in bulkProcessProductionRates:', err);
    res.status(500).json({ message: err.message });
  }
};
