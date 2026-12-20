const { Prisma } = require('@prisma/client');
const { prisma } = require('../db');

function get6MonthRange(rangeKey, refDate = new Date()) {
  const monthNamesEn = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthNamesBn = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'];
  
  let endYear, endMonth, startYear, startMonth;
  let label = '';
  
  if (rangeKey === 'prev_6') {
    const end = new Date(refDate.getFullYear(), refDate.getMonth() - 6, 1);
    endYear = end.getFullYear();
    endMonth = end.getMonth();
    const start = new Date(endYear, endMonth - 5, 1);
    startYear = start.getFullYear();
    startMonth = start.getMonth();
    label = 'বিগত ৬ মাস';
  } else if (rangeKey === 'prev_12') {
    const end = new Date(refDate.getFullYear(), refDate.getMonth() - 12, 1);
    endYear = end.getFullYear();
    endMonth = end.getMonth();
    const start = new Date(endYear, endMonth - 5, 1);
    startYear = start.getFullYear();
    startMonth = start.getMonth();
    label = 'পূর্ববর্তী ৬ মাস';
  } else if (rangeKey === '2026_h2') {
    startYear = 2026; startMonth = 6; endYear = 2026; endMonth = 11;
    label = '২০২৬ দ্বিতীয়ার্ধ';
  } else if (rangeKey === '2026_h1') {
    startYear = 2026; startMonth = 0; endYear = 2026; endMonth = 5;
    label = '২০২৬ প্রথমার্ধ';
  } else if (rangeKey === '2025_h2') {
    startYear = 2025; startMonth = 6; endYear = 2025; endMonth = 11;
    label = '২০২৫ দ্বিতীয়ার্ধ';
  } else if (rangeKey === '2025_h1') {
    startYear = 2025; startMonth = 0; endYear = 2025; endMonth = 5;
    label = '২০২৫ প্রথমার্ধ';
  } else if (rangeKey && rangeKey.startsWith('offset_')) {
    const offset = parseInt(rangeKey.split('_')[1], 10) || 0;
    const end = new Date(refDate.getFullYear(), refDate.getMonth() - (offset * 6), 1);
    endYear = end.getFullYear();
    endMonth = end.getMonth();
    const start = new Date(endYear, endMonth - 5, 1);
    startYear = start.getFullYear();
    startMonth = start.getMonth();
    label = offset === 0 ? 'চলতি ৬ মাস' : offset === 1 ? 'বিগত ৬ মাস' : `${offset * 6} মাস পূর্বে`;
  } else {
    // Default: 'last_6' (ends at refDate month)
    endYear = refDate.getFullYear();
    endMonth = refDate.getMonth();
    const start = new Date(endYear, endMonth - 5, 1);
    startYear = start.getFullYear();
    startMonth = start.getMonth();
    label = 'চলতি ৬ মাস';
  }
  
  const months = [];
  let curY = startYear;
  let curM = startMonth;
  for (let i = 0; i < 6; i++) {
    const mStr = String(curM + 1).padStart(2, '0');
    months.push({
      year: curY,
      monthIndex: curM,
      key: `${curY}-${mStr}`,
      shortName: monthNamesEn[curM],
      shortNameWithYear: `${monthNamesEn[curM]} '${String(curY).slice(2)}`,
      nameBn: monthNamesBn[curM],
      label: `${monthNamesEn[curM]} ${curY}`
    });
    curM++;
    if (curM > 11) {
      curM = 0;
      curY++;
    }
  }
  
  const startDate = new Date(startYear, startMonth, 1, 0, 0, 0, 0);
  const endDate = new Date(endYear, endMonth + 1, 0, 23, 59, 59, 999);
  
  return {
    rangeKey: rangeKey || 'last_6',
    label,
    fullLabel: `${label} (${months[0].nameBn} ${startYear} - ${months[5].nameBn} ${endYear})`,
    startDate,
    endDate,
    months
  };
}

exports.getStats = async (req, res) => {
  try {
    const today = new Date();
    const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 0, 0, 0, 0);
    const endOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 23, 59, 59, 999);

    const unitFilter = req.unitId ? {
      OR: [
        { unit_id: req.unitId },
        { section: { unit_id: req.unitId } }
      ]
    } : null;

    const prodTodayWhere = {
      production_date: {
        gte: startOfToday,
        lte: endOfToday
      }
    };
    if (unitFilter) {
      prodTodayWhere.AND = [unitFilter];
    }

    const empWhere = { status: 'Active' };
    if (unitFilter) {
      empWhere.AND = [unitFilter];
    }

    // Determine 6-Month Range for the Overview Chart
    const chartRange = req.query.chartRange || req.query.range || 'last_6';
    const rangeInfo = get6MonthRange(chartRange, today);

    const prodRangeWhere = {
      production_date: {
        gte: rangeInfo.startDate,
        lte: rangeInfo.endDate
      }
    };
    if (unitFilter) {
      prodRangeWhere.AND = [unitFilter];
    }

    const prodRecentWhere = unitFilter || {};

    const unitSql = req.unitId
      ? Prisma.sql`AND (p.unit_id = ${req.unitId} OR sec.unit_id = ${req.unitId})`
      : Prisma.empty;

    const [
      totalBuyers,
      totalStyles,
      todayProdAggregate,
      activeEmployeesCount,
      recentProd,
      recentStyles,
      monthlyBuyerAgg,
      dbBuyersList
    ] = await Promise.all([
      prisma.buyer.count(),
      prisma.style.count(),
      prisma.production.aggregate({
        _sum: { quantity: true },
        where: prodTodayWhere
      }),
      prisma.employee.count({ where: empWhere }),
      prisma.production.findMany({
        where: prodRecentWhere,
        take: 5,
        orderBy: { id: 'desc' },
        include: {
          section: { select: { name: true } },
          style: { select: { style_no: true } },
          employee: { select: { card_no: true, name: true } }
        }
      }),
      prisma.style.findMany({
        take: 5,
        orderBy: { id: 'desc' },
        include: {
          buyer: { select: { name: true } }
        }
      }),
      prisma.$queryRaw`
        SELECT
          YEAR(p.production_date) AS yr,
          MONTH(p.production_date) AS mo,
          b.name AS buyer_name,
          CAST(SUM(p.quantity) AS SIGNED) AS total_qty
        FROM production p
        LEFT JOIN styles st ON p.style_id = st.id
        LEFT JOIN buyers b ON st.buyer_id = b.id
        LEFT JOIN sections sec ON p.section_id = sec.id
        WHERE p.production_date >= ${rangeInfo.startDate}
          AND p.production_date <= ${rangeInfo.endDate}
          ${unitSql}
        GROUP BY YEAR(p.production_date), MONTH(p.production_date), b.name
      `,
      prisma.buyer.findMany({
        select: { name: true }
      })
    ]);

    const todayQty = todayProdAggregate._sum.quantity || 0;

    // Map buyer totals & monthly buckets from SQL-aggregated rows
    const buyerTotals = {};
    dbBuyersList.forEach(b => { buyerTotals[b.name] = 0; });

    let periodTotalQty = 0;
    const monthTotalsMap = new Map();
    const monthBuyerMap = new Map();

    for (const agg of monthlyBuyerAgg) {
      const qty = Number(agg.total_qty) || 0;
      const bName = agg.buyer_name;
      const ymKey = `${Number(agg.yr)}-${Number(agg.mo) - 1}`;

      periodTotalQty += qty;
      monthTotalsMap.set(ymKey, (monthTotalsMap.get(ymKey) || 0) + qty);

      if (bName) {
        if (buyerTotals[bName] !== undefined) {
          buyerTotals[bName] += qty;
        }
        const mbKey = `${ymKey}::${bName}`;
        monthBuyerMap.set(mbKey, (monthBuyerMap.get(mbKey) || 0) + qty);
      }
    }

    const sortedBuyers = Object.keys(buyerTotals).sort((a, b) => buyerTotals[b] - buyerTotals[a]);
    const topBuyers = sortedBuyers.slice(0, 4);

    // Build the 6-Month Chart Dataset in O(6 * topBuyers)
    const productionOverview = rangeInfo.months.map(m => {
      const ymKey = `${m.year}-${m.monthIndex}`;
      const row = {
        month: m.shortNameWithYear,
        monthKey: m.key,
        nameBn: m.nameBn,
        year: m.year,
        fullLabel: `${m.nameBn} ${m.year}`,
        total: monthTotalsMap.get(ymKey) || 0
      };
      topBuyers.forEach(b => {
        row[b] = monthBuyerMap.get(`${ymKey}::${b}`) || 0;
      });
      return row;
    });

    // Recent Activities list
    const activities = [
      ...recentProd.map(p => ({
        id: `prod-${p.id}`,
        user: p.employee?.card_no ? `কার্ড ${p.employee.card_no}` : (p.card_no_id ? `কার্ড ID #${p.card_no_id}` : 'কার্ড N/A'),
        action: `উৎপাদন এন্ট্রি: ${p.quantity} pcs (${p.section?.name || '—'} - ${p.style?.style_no || '—'})`,
        time: p.processed_date ? new Date(p.processed_date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'আজ'
      })),
      ...recentStyles.map(s => ({
        id: `style-${s.id}`,
        user: 'নতুন স্টাইল',
        action: `স্টাইল এন্ট্রি: #${s.style_no} (${s.buyer?.name || '—'})`,
        time: s.created_at ? new Date(s.created_at).toLocaleDateString() : 'সম্প্রতি'
      }))
    ].slice(0, 6);

    res.json({
      cards: [
        { title: 'TOTAL BUYERS', value: String(totalBuyers), change: 'নিবন্ধিত বায়িং হাউস', trend: 'up' },
        { title: 'ACTIVE STYLES', value: String(totalStyles), change: 'রানিং স্টাইল', trend: 'up' },
        { title: 'TODAY PRODUCTION', value: `${todayQty.toLocaleString()} pcs`, change: 'আজকের মোট উৎপাদন', trend: 'stable' },
        { title: 'ACTIVE EMPLOYEES', value: `${activeEmployeesCount} জন`, change: 'কারখানার স্টাফ', trend: 'up' }
      ],
      productionOverview,
      topBuyers,
      periodInfo: {
        rangeKey: rangeInfo.rangeKey,
        label: rangeInfo.label,
        fullLabel: rangeInfo.fullLabel,
        totalQty: periodTotalQty
      },
      recentActivities: activities
    });
  } catch (err) {
    console.error('Error fetching dashboard stats:', err);
    res.status(500).json({ message: err.message });
  }
};
