const { prisma } = require('../db');

exports.getAll = async (req, res) => {
  const { department_id, section_name, block_name, style_no, process_name, color_name, card_no, from_date, to_date, page, limit } = req.query;

  const isPaginated = page !== undefined || limit !== undefined;
  const currentPage = Math.max(1, parseInt(page, 10) || 1);
  const pageSize = Math.min(500, Math.max(1, parseInt(limit, 10) || 100));
  const skip = (currentPage - 1) * pageSize;

  // Max 31-day date range guard when neither style_no nor card_no is provided
  const hasStyle = !!(style_no && style_no.trim() !== '');
  const hasCard = !!(card_no && card_no.trim() !== '');
  if (!hasStyle && !hasCard) {
    if (!from_date || !to_date) {
      return res.status(400).json({
        message: 'স্টাইল নম্বর অথবা কার্ড নম্বর না দিলে সর্বোচ্চ ৩১ দিনের তারিখ রেঞ্জ (হইতে ও পর্যন্ত তারিখ) নির্ধারণ করা বাধ্যতামূলক!'
      });
    }
    const fromD = new Date(`${from_date}T00:00:00.000Z`);
    const toD = new Date(`${to_date}T00:00:00.000Z`);
    if (isNaN(fromD.getTime()) || isNaN(toD.getTime())) {
      return res.status(400).json({ message: 'সঠিক তারিখ প্রদান করুন!' });
    }
    if (fromD > toD) {
      return res.status(400).json({ message: 'হইতে তারিখ পর্যন্ত তারিখের চেয়ে বড় হতে পারে না!' });
    }
    const diffDays = Math.floor((toD - fromD) / (1000 * 60 * 60 * 24)) + 1;
    if (diffDays > 31) {
      return res.status(400).json({
        message: `স্টাইল নম্বর অথবা কার্ড নম্বর না দিলে সর্বোচ্চ ৩১ দিনের ডাটা দেখা যাবে (আপনি ${diffDays} দিন নির্বাচন করেছেন)। অনুগ্রহ করে ৩১ দিনের মধ্যে তারিখ দিন অথবা স্টাইল/কার্ড নম্বর নির্বাচন করুন।`
      });
    }
  }

  try {
    const where = {};

    if (card_no && card_no.trim() !== '') {
      const q = card_no.trim();
      const qInt = parseInt(q);
      where.employee = {
        OR: [
          { card_no: { contains: q } },
          { name: { contains: q } },
          ...(!isNaN(qInt) ? [{ id: qInt }] : [])
        ]
      };
    }

    if (block_name && block_name.trim() !== '') {
      const qBlock = block_name.trim();
      if (!where.employee) where.employee = {};
      where.employee.block = {
        name: { contains: qBlock }
      };
    }

    if (from_date || to_date) {
      where.production_date = {};
      if (from_date) {
        where.production_date.gte = new Date(`${from_date}T00:00:00.000Z`);
      }
      if (to_date) {
        where.production_date.lte = new Date(`${to_date}T23:59:59.999Z`);
      }
    }

    if (section_name && section_name.trim() !== '') {
      where.section = {
        name: { equals: section_name.trim() },
        ...(department_id && department_id.trim() !== '' ? { department_id: parseInt(department_id) } : {})
      };
    } else if (department_id && department_id.trim() !== '') {
      where.section = { department_id: parseInt(department_id) };
    }
    if (style_no && style_no.trim() !== '') {
      where.style = { style_no: { equals: style_no.trim() } };
    }
    if (process_name && process_name.trim() !== '') {
      where.process = { process_name: { equals: process_name.trim() } };
    }
    if (color_name && color_name.trim() !== '') {
      where.color = { color_name: { equals: color_name.trim() } };
    }

    if (req.unitId) {
      where.unit_id = req.unitId;
    }

    const [list, aggregate] = await Promise.all([
      prisma.production.findMany({
        where,
        take: pageSize,
        skip,
        include: {
          section: { select: { name: true } },
          style: { select: { style_no: true } },
          process: { select: { process_name: true } },
          color: { select: { color_name: true } },
          employee: {
            select: {
              id: true,
              card_no: true,
              name: true,
              designation: true,
              block: { select: { id: true, name: true, code: true } }
            }
          }
        },
        orderBy: { id: 'desc' }
      }),
      prisma.production.aggregate({
        where,
        _count: { id: true },
        _sum: { quantity: true }
      })
    ]);

    const userIds = [...new Set(list.map(p => p.processed_by).filter(Boolean))];
    const users = userIds.length > 0
      ? await prisma.user.findMany({
          where: { id: { in: userIds } },
          select: { id: true, name: true, username: true }
        })
      : [];
    const userMap = new Map(users.map(u => [u.id, u.name || u.username]));

    const result = list.map(p => ({
      ...p,
      card_no_id: p.card_no_id,
      card_no: p.employee?.card_no || String(p.card_no_id),
      display_card_no: p.employee?.card_no || String(p.card_no_id),
      emp_name: p.employee?.name || null,
      block_name: p.employee?.block?.name || null,
      section_name: p.section?.name || null,
      style_no: p.style?.style_no || null,
      process_name: p.process?.process_name || null,
      color_name: p.color?.color_name || null,
      processed_by_name: p.processed_by ? (userMap.get(p.processed_by) || `User #${p.processed_by}`) : '—',
      section: undefined,
      style: undefined,
      process: undefined,
      color: undefined,
      employee: undefined
    }));

    if (isPaginated) {
      const totalCount = aggregate._count.id || 0;
      const totalQuantity = aggregate._sum.quantity || 0;
      const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
      return res.json({
        data: result,
        pagination: {
          page: currentPage,
          limit: pageSize,
          totalCount,
          totalPages,
          totalQuantity
        }
      });
    }

    res.json(result);
  } catch (err) {
    console.error('Error fetching production records:', err);
    res.status(500).json({ message: err.message });
  }
};

exports.create = async (req, res) => {
  const { section_id, style_id, process_id, color_id, production_date, items, card_no_id, card_no, emp_id, quantity } = req.body;
  const userId = req.user ? req.user.id : null;

  if (!section_id || !style_id || !process_id || !production_date) {
    return res.status(400).json({ message: 'সেকশন, স্টাইল, প্রসেস ও প্রোডাকশন ডেট পূরণ করা বাধ্যতামূলক!' });
  }

  const pDate = new Date(production_date);
  const colId = color_id ? parseInt(color_id) : null;

  try {
    // Only fetch employees for cards that need card_no -> emp_id lookup (avoids loading entire employees table)
    const rawCardNos = [];
    if (Array.isArray(items) && items.length > 0) {
      for (const item of items) {
        if (!item.card_no_id && !item.emp_id && item.card_no) {
          rawCardNos.push(String(item.card_no).trim());
        }
      }
    } else if (!card_no_id && !emp_id && card_no) {
      rawCardNos.push(String(card_no).trim());
    }

    const empCardToIdMap = new Map();
    if (rawCardNos.length > 0) {
      const matchedEmployees = await prisma.employee.findMany({
        where: { card_no: { in: rawCardNos } },
        select: { id: true, card_no: true }
      });
      matchedEmployees.forEach(emp => {
        if (emp.card_no) {
          empCardToIdMap.set(emp.card_no.trim().toLowerCase(), emp.id);
        }
        empCardToIdMap.set(String(emp.id), emp.id);
      });
    }

    if (Array.isArray(items) && items.length > 0) {
      // Batch creation for multiple card entries
      const validItems = items.filter(item => (item.card_no_id || item.emp_id || item.card_no) && parseInt(item.quantity) > 0);

      if (validItems.length === 0) {
        return res.status(400).json({ message: 'কমপক্ষে ১ টি বৈধ কার্ড নম্বর ও কোয়ান্টিটি প্রয়োজন!' });
      }

      const recordsData = [];
      for (const item of validItems) {
        let empId = item.card_no_id || item.emp_id;
        if (!empId && item.card_no) {
          const rawCard = String(item.card_no).trim();
          empId = empCardToIdMap.get(rawCard.toLowerCase()) || parseInt(rawCard);
        }

        if (!empId || isNaN(parseInt(empId))) {
          return res.status(400).json({ message: `কার্ড নম্বর (${item.card_no || item.card_no_id}) এর সঠিক ইমপ্লয়ী আইডি পাওয়া যায়নি!` });
        }

        recordsData.push({
          unit_id: req.unitId || null,
          section_id: parseInt(section_id),
          style_id: parseInt(style_id),
          process_id: parseInt(process_id),
          color_id: colId,
          production_date: pDate,
          card_no_id: parseInt(empId),
          quantity: parseInt(item.quantity),
          status: 'Pending',
          requested_by: userId,
          requested_at: new Date()
        });
      }

      await prisma.pendingProduction.createMany({
        data: recordsData
      });

      res.status(201).json({ 
        message: `${validItems.length} টি কার্ড প্রোডাকশন এন্ট্রি অ্যাপ্রুভালের জন্য পেন্ডিং তালিকায় জমা হয়েছে!`,
        count: validItems.length
      });
    } else if ((card_no_id || emp_id || card_no) && quantity) {
      let resolvedEmpId = card_no_id || emp_id;
      if (!resolvedEmpId && card_no) {
        const rawCard = String(card_no).trim();
        resolvedEmpId = empCardToIdMap.get(rawCard.toLowerCase()) || parseInt(rawCard);
      }

      if (!resolvedEmpId || isNaN(parseInt(resolvedEmpId))) {
        return res.status(400).json({ message: 'সঠিক ইমপ্লয়ী কার্ড আইডি প্রদান করুন!' });
      }

      const created = await prisma.pendingProduction.create({
        data: {
          unit_id: req.unitId || null,
          section_id: parseInt(section_id),
          style_id: parseInt(style_id),
          process_id: parseInt(process_id),
          color_id: colId,
          production_date: pDate,
          card_no_id: parseInt(resolvedEmpId),
          quantity: parseInt(quantity),
          status: 'Pending',
          requested_by: userId,
          requested_at: new Date()
        }
      });
      res.status(201).json({
        ...created,
        message: 'প্রোডাকশন এন্ট্রি অ্যাপ্রুভালের জন্য পেন্ডিং তালিকায় জমা হয়েছে!'
      });
    } else {
      res.status(400).json({ message: 'কার্ড নম্বর ও কোয়ান্টিটি প্রদান করুন!' });
    }
  } catch (err) {
    console.error('Error creating production entry:', err);
    res.status(500).json({ message: err.message });
  }
};

exports.updateQuantity = async (req, res) => {
  const { id } = req.params;
  const { quantity } = req.body;
  const userId = req.user ? req.user.id : null;

  if (quantity === undefined || isNaN(parseInt(quantity)) || parseInt(quantity) < 0) {
    return res.status(400).json({ message: 'সঠিক প্রোডাকশন কোয়ান্টিটি প্রদান করুন!' });
  }

  try {
    const updated = await prisma.production.update({
      where: { id: parseInt(id) },
      data: {
        quantity: parseInt(quantity),
        processed_by: userId,
        processed_date: new Date()
      }
    });

    res.json(updated);
  } catch (err) {
    console.error('Error updating production quantity:', err);
    res.status(500).json({ message: err.message });
  }
};

exports.delete = async (req, res) => {
  const { id } = req.params;
  try {
    await prisma.production.delete({
      where: { id: parseInt(id) }
    });
    res.json({ message: 'Production record deleted successfully' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Singleton MSSQL Connection Pool + 5-minute Attendance TTL Cache
const mssql = require('mssql');
let sharedMssqlPool = null;
let sharedMssqlPoolPromise = null;
const attendanceCache = new Map(); // key: `${cardNo}|${workDate}` -> { payload, expiresAt }
const ATTENDANCE_CACHE_TTL_MS = 5 * 60 * 1000;

async function getSharedMssqlPool() {
  if (sharedMssqlPool && sharedMssqlPool.connected) {
    return sharedMssqlPool;
  }
  if (sharedMssqlPoolPromise) {
    return sharedMssqlPoolPromise;
  }

  const serverHost = process.env.MSSQL_SERVER || '10.10.2.2';
  const serverPort = parseInt(process.env.MSSQL_PORT || '4368', 10);
  const dbUser = process.env.MSSQL_USER || 'sa';
  const dbPassword = process.env.MSSQL_PASSWORD !== undefined ? process.env.MSSQL_PASSWORD : '';
  const dbName = process.env.MSSQL_DATABASE || 'garments_db';

  const basePoolOpts = { max: 10, min: 0, idleTimeoutMillis: 300000 };

  const configDirectPort = {
    user: dbUser,
    password: dbPassword,
    server: serverHost,
    port: serverPort,
    database: dbName,
    pool: basePoolOpts,
    options: { encrypt: false, trustServerCertificate: true, enableArithAbort: true },
    connectionTimeout: 10000,
    requestTimeout: 15000
  };

  const configInstanceFallback = {
    user: dbUser,
    password: dbPassword,
    server: serverHost,
    database: dbName,
    pool: basePoolOpts,
    options: {
      encrypt: false,
      trustServerCertificate: true,
      instanceName: process.env.MSSQL_INSTANCE || 'sql2012',
      enableArithAbort: true
    },
    connectionTimeout: 10000,
    requestTimeout: 15000
  };

  sharedMssqlPoolPromise = (async () => {
    try {
      const pool = await new mssql.ConnectionPool(configDirectPort).connect();
      pool.on('error', () => { sharedMssqlPool = null; });
      sharedMssqlPool = pool;
      return pool;
    } catch (directErr) {
      console.warn(`MSSQL direct port ${serverPort} failed: ${directErr.message}. Trying instance fallback...`);
      const pool = await new mssql.ConnectionPool(configInstanceFallback).connect();
      pool.on('error', () => { sharedMssqlPool = null; });
      sharedMssqlPool = pool;
      return pool;
    }
  })()
    .finally(() => {
      sharedMssqlPoolPromise = null;
    });

  return sharedMssqlPoolPromise;
}

// Check employee attendance ('P' or 'LT') from external MSSQL server (10.10.2.2)
exports.checkAttendance = async (req, res) => {
  const { card_no, work_date } = req.query;

  if (!card_no || !String(card_no).trim() || !work_date || !String(work_date).trim()) {
    return res.status(400).json({ message: 'কার্ড নম্বর ও তারিখ প্রদান করুন!' });
  }

  const cardNo = String(card_no).trim();
  const workDate = String(work_date).trim();
  const cacheKey = `${cardNo.toUpperCase()}|${workDate}`;

  // Fast path: return cached attendance result within 5-minute TTL
  const cached = attendanceCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return res.json(cached.payload);
  }

  const querySql = `
    SELECT emp_Attendance.att_status
    FROM emp_Attendance
    INNER JOIN emp_basic ON emp_Attendance.EMP_NO = emp_basic.emp_no
    WHERE emp_basic.emp_id = @cardNo AND Work_date = @workDate
  `;

  try {
    let pool = await getSharedMssqlPool();
    let result;
    try {
      result = await pool.request()
        .input('cardNo', mssql.VarChar, cardNo)
        .input('workDate', mssql.VarChar, workDate)
        .query(querySql);
    } catch (queryErr) {
      // Retry once with fresh pool if connection went stale
      if (sharedMssqlPool) {
        try { await sharedMssqlPool.close(); } catch (_) {}
        sharedMssqlPool = null;
      }
      pool = await getSharedMssqlPool();
      result = await pool.request()
        .input('cardNo', mssql.VarChar, cardNo)
        .input('workDate', mssql.VarChar, workDate)
        .query(querySql);
    }

    const rows = (result && Array.isArray(result.recordset)) ? result.recordset : [];
    const statuses = rows
      .map(r => (r.att_status !== null && r.att_status !== undefined ? String(r.att_status).trim().toUpperCase() : ''))
      .filter(Boolean);

    const matchedPresentStatus = statuses.find(s => s === 'P' || s === 'LT') || null;
    const isPresent = Boolean(matchedPresentStatus);
    const primaryStatus = matchedPresentStatus || statuses[0] || null;

    const payload = {
      present: isPresent,
      att_status: primaryStatus,
      card_no: cardNo,
      work_date: workDate,
      message: isPresent
        ? `${workDate} তারিখে কার্ড নং (${cardNo}) উপস্থিত আছে (${primaryStatus})`
        : `${workDate} তারিখে কার্ড নং (${cardNo}) এর হাজিরা নাই!${primaryStatus ? ` (স্ট্যাটাস: ${primaryStatus})` : ''}`
    };

    // Evict oldest entries if cache grows large
    if (attendanceCache.size > 5000) {
      attendanceCache.clear();
    }
    attendanceCache.set(cacheKey, { payload, expiresAt: Date.now() + ATTENDANCE_CACHE_TTL_MS });

    return res.json(payload);
  } catch (err) {
    console.error('Error checking MSSQL attendance:', err);
    return res.status(500).json({
      message: `হাজিরা ডাটাবেজ সার্ভারে (10.10.2.2) সংযোগ ব্যর্থ হয়েছে: ${err.message}`
    });
  }
};
