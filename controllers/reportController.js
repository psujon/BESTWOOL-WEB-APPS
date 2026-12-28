const { prisma } = require('../db');
const { renderHtmlToPdfBuffer } = require('../utils/pdfBrowser');

// Helper to get company profile or unit-specific branding
async function getCompanyHeaderInfo(unitId) {
  const companyProfile = await prisma.companyProfile.findFirst();
  let companyName = companyProfile?.company_name || 'Best Wool Sweaters Ltd. (Ext. & Warehouse)';
  let companyAddress = companyProfile?.address || 'Surabari, Kashimpur, Gazipur.';
  if (unitId) {
    const unit = await prisma.unit.findUnique({ where: { id: unitId } });
    if (unit) {
      companyName = unit.name;
      if (unit.address) companyAddress = unit.address;
    }
  }
  return { companyName, companyAddress, companyProfile };
}

// Helper to format month range for reports (e.g. "November-December 2026", "December 2026", "December 2025-January 2026")
function formatReportMonthRange(startDate, endDate) {
  const parseLocal = (str) => {
    if (!str) return null;
    const parts = String(str).slice(0, 10).split('-');
    if (parts.length === 3) {
      return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    }
    const d = new Date(str);
    return isNaN(d.getTime()) ? null : d;
  };

  const s = parseLocal(startDate);
  const e = parseLocal(endDate);

  if (s && e) {
    const sMonth = s.toLocaleString('en-US', { month: 'long' });
    const eMonth = e.toLocaleString('en-US', { month: 'long' });
    const sYear = s.getFullYear();
    const eYear = e.getFullYear();
    if (sYear === eYear && s.getMonth() === e.getMonth()) {
      return `${sMonth} ${sYear}`;
    }
    if (sYear === eYear) {
      return `${sMonth}-${eMonth} ${sYear}`;
    }
    return `${sMonth} ${sYear}-${eMonth} ${eYear}`;
  }
  const single = s || e || new Date();
  return single.toLocaleString('en-US', { month: 'long', year: 'numeric' });
}

// 1. Employee List Report Data (JSON)
exports.getEmployeeReport = async (req, res) => {
  try {
    const { section_id, status, search } = req.query;

    const where = {};

    if (section_id && section_id !== 'All') {
      where.section_id = parseInt(section_id);
    }

    if (status && status !== 'All') {
      where.status = status;
    }

    if (search && search.trim() !== '' && search !== 'All') {
      const cardList = search.split(',').map(s => s.trim()).filter(Boolean);
      if (cardList.length > 1) {
        where.card_no = { in: cardList };
      } else {
        const q = cardList[0];
        where.OR = [
          { name: { contains: q } },
          { card_no: { contains: q } },
          { designation: { contains: q } }
        ];
      }
    }

    if (req.unitId) {
      where.unit_id = req.unitId;
    }

    const employees = await prisma.employee.findMany({
      where,
      include: {
        section: { select: { name: true, code: true } }
      },
      orderBy: { id: 'desc' }
    });

    const formatted = employees.map(emp => ({
      ...emp,
      section_name: emp.section?.name || '—',
      section_code: emp.section?.code || '—',
      section: undefined
    }));

    const totalCount = formatted.length;
    const activeCount = formatted.filter(e => e.status === 'Active').length;
    const inactiveCount = formatted.filter(e => e.status === 'Inactive').length;

    res.json({
      summary: {
        totalCount,
        activeCount,
        inactiveCount
      },
      data: formatted
    });
  } catch (err) {
    console.error('Error generating employee report:', err);
    res.status(500).json({ message: err.message });
  }
};

// 2. Server-side Puppeteer PDF Generation for Employee Report (Matching Image-1)
exports.generateEmployeePdf = async (req, res) => {
  let browser = null;
  try {
    const { section_id, block_id, status, search } = req.query;

    const { companyName, companyAddress } = await getCompanyHeaderInfo(req.unitId);

    const where = {};

    if (section_id && section_id !== 'All') {
      where.section_id = parseInt(section_id);
    }

    if (block_id && block_id !== 'All') {
      where.block_id = parseInt(block_id);
    }

    if (status && status !== 'All') {
      where.status = status;
    }

    if (search && search.trim() !== '' && search !== 'All') {
      const cardList = search.split(',').map(s => s.trim()).filter(Boolean);
      if (cardList.length > 1) {
        where.card_no = { in: cardList };
      } else {
        const q = cardList[0];
        where.OR = [
          { name: { contains: q } },
          { card_no: { contains: q } },
          { designation: { contains: q } }
        ];
      }
    }

    if (req.unitId) {
      where.unit_id = req.unitId;
    }

    const employees = await prisma.employee.findMany({
      where,
      include: {
        section: { select: { name: true, code: true } }
      },
      orderBy: { id: 'desc' }
    });

    let reportTitle = 'EMPLOYEE LIST';
    if (status === 'Active' || status === 'All' || !status) {
      reportTitle = 'ACTIVE EMPLOYEE LIST';
    } else if (status === 'Inactive') {
      reportTitle = 'INACTIVE EMPLOYEE LIST';
    }

    const rowsHtml = employees.map((emp, index) => `
      <tr>
        <td style="border: 1px solid #000; padding: 5px 8px; text-align: center; font-size: 8.5pt;">${index + 1}</td>
        <td style="border: 1px solid #000; padding: 5px 8px; text-align: center; font-weight: bold; font-size: 8.5pt;">${emp.card_no || ''}</td>
        <td style="border: 1px solid #000; padding: 5px 8px; text-align: left; font-size: 8.5pt;">${emp.name || ''}</td>
        <td style="border: 1px solid #000; padding: 5px 8px; text-align: left; font-size: 8.5pt;">${emp.designation || ''}</td>
        <td style="border: 1px solid #000; padding: 5px 8px; text-align: left; font-size: 8.5pt;">${emp.section?.name || ''}</td>
        <td style="border: 1px solid #000; padding: 5px 8px; text-align: center; font-size: 8.5pt;"></td>
      </tr>
    `).join('');

    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>${reportTitle} - ${companyName}</title>
        <style>
          @page {
            size: A4 portrait;
            margin: 12mm 10mm 12mm 10mm;
          }
          body {
            font-family: Arial, Helvetica, sans-serif;
            color: #000;
            background: #fff;
            margin: 0;
            padding: 10px;
          }
          .header {
            text-align: center;
            margin-bottom: 22px;
          }
          .company-name {
            font-size: 15pt;
            font-weight: bold;
            letter-spacing: 0.2px;
            margin-bottom: 4px;
          }
          .company-address {
            font-size: 8.5pt;
            font-weight: bold;
            letter-spacing: 0.5px;
            margin-bottom: 18px;
          }
          .report-title {
            font-size: 10pt;
            font-weight: bold;
            text-decoration: underline;
            letter-spacing: 0.8px;
            display: inline-block;
          }
          table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 5px;
          }
          th {
            border: 1px solid #000;
            padding: 6px 8px;
            font-weight: bold;
            font-size: 8pt;
            text-transform: uppercase;
            background-color: #fff;
          }
          td {
            border: 1px solid #000;
            padding: 5px 8px;
          }
        </style>
      </head>
      <body>
        <div class="header">
          <div class="company-name">${companyName}</div>
          <div class="company-address">${companyAddress}</div>
          <div class="report-title">${reportTitle}</div>
        </div>

        <table>
          <thead>
            <tr>
              <th style="width: 6%; text-align: center;">SL</th>
              <th style="width: 16%; text-align: center;">CARDNO</th>
              <th style="width: 32%; text-align: left;">EMP_NAME</th>
              <th style="width: 20%; text-align: left;">DESIGNATION</th>
              <th style="width: 16%; text-align: left;">SECTION</th>
              <th style="width: 10%; text-align: center;">REMARKS</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml.length > 0 ? rowsHtml : `<tr><td colSpan="6" style="text-align:center; padding: 20px;">No record found</td></tr>`}
          </tbody>
        </table>
      </body>
      </html>
    `;

    const pdfBuffer = await renderHtmlToPdfBuffer(htmlContent, {
      format: 'A4',
      printBackground: true,
      margin: { top: '12mm', right: '10mm', bottom: '12mm', left: '10mm' }
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Length', pdfBuffer.length);
    res.setHeader('Content-Disposition', `inline; filename="${reportTitle.replace(/ /g, '_')}.pdf"`);
    res.end(pdfBuffer);
  } catch (err) {
    console.error('Puppeteer PDF generation error:', err);
    res.status(500).json({ message: err.message });
  }
};

// 3. Monthly Production Sheet Puppeteer PDF Exporter (Matching Image-2)
exports.generateMonthlyProductionPdf = async (req, res) => {
  let browser = null;
  try {
    const { section_id, block_id, style_id, startDate, endDate, search } = req.query;

    const { companyName, companyAddress } = await getCompanyHeaderInfo(req.unitId);

    const where = {};
    if (section_id && section_id !== 'All') where.section_id = parseInt(section_id);
    if (style_id && style_id !== 'All') where.style_id = parseInt(style_id);
    if (search && search !== 'All' && search.trim() !== '') {
      const cardList = search.split(',').map(s => s.trim()).filter(Boolean);
      if (cardList.length === 1) {
        where.employee = { ...(where.employee || {}), card_no: cardList[0] };
      } else if (cardList.length > 1) {
        where.employee = { ...(where.employee || {}), card_no: { in: cardList } };
      }
    }
    if (block_id && block_id !== 'All') {
      where.employee = { ...(where.employee || {}), block_id: parseInt(block_id) };
    }
    if (startDate || endDate) {
      where.production_date = {};
      if (startDate) where.production_date.gte = new Date(startDate);
      if (endDate) where.production_date.lte = new Date(`${endDate}T23:59:59.999Z`);
    }

    if (req.unitId) {
      where.unit_id = req.unitId;
    }

    // SQL-aggregated production totals per (section, card_no, style, process, production_date)
    const groupedProds = await prisma.production.groupBy({
      by: ['section_id', 'card_no_id', 'style_id', 'process_id', 'production_date'],
      where,
      _sum: { quantity: true }
    });

    const sectionIds = [...new Set(groupedProds.map(g => g.section_id).filter(Boolean))];
    const uniqueEmpIds = [...new Set(groupedProds.map(g => g.card_no_id).filter(Boolean))];
    const uniqueStyleIds = [...new Set(groupedProds.map(g => g.style_id).filter(Boolean))];
    const uniqueProcIds = [...new Set(groupedProds.map(g => g.process_id).filter(Boolean))];

    const [secList, empList, styleList, procList] = await Promise.all([
      sectionIds.length > 0
        ? prisma.section.findMany({ where: { id: { in: sectionIds } }, select: { id: true, name: true } })
        : [],
      uniqueEmpIds.length > 0
        ? prisma.employee.findMany({
            where: { id: { in: uniqueEmpIds } },
            select: { id: true, card_no: true, name: true, block: { select: { name: true } } }
          })
        : [],
      uniqueStyleIds.length > 0
        ? prisma.style.findMany({ where: { id: { in: uniqueStyleIds } }, select: { id: true, style_no: true } })
        : [],
      uniqueProcIds.length > 0
        ? prisma.process.findMany({ where: { id: { in: uniqueProcIds } }, select: { id: true, process_name: true } })
        : []
    ]);

    const secInfoMap = new Map(secList.map(s => [s.id, s.name]));
    const empInfoMap = new Map(empList.map(e => [e.id, e]));
    const styleInfoMap = new Map(styleList.map(s => [s.id, s.style_no]));
    const procInfoMap = new Map(procList.map(p => [p.id, p.process_name]));

    // Fetch target section name dynamically
    let defaultSectionName = 'All Sections';
    if (section_id && section_id !== 'All') {
      const targetSec = await prisma.section.findUnique({ where: { id: parseInt(section_id) }, select: { name: true } });
      if (targetSec) defaultSectionName = targetSec.name;
    } else if (secList[0]?.name) {
      defaultSectionName = secList[0].name;
    }

    const monthStr = formatReportMonthRange(startDate, endDate);
    const printDateStr = new Date().toLocaleDateString('en-GB');

    // Group production entries PER CARD NO (each worker gets their own separate sheet)
    const workerMap = new Map();
    for (const grp of groupedProds) {
      const emp = empInfoMap.get(grp.card_no_id);
      const empId = emp?.id || grp.card_no_id;
      const empCardNo = emp?.card_no || String(empId);
      if (!workerMap.has(empId)) {
        workerMap.set(empId, {
          empCardNo,
          empName: emp?.name || '—',
          sectionName: secInfoMap.get(grp.section_id) || defaultSectionName,
          blockName: emp?.block?.name || 'Nil',
          groupedMap: new Map()
        });
      }
      const worker = workerMap.get(empId);
      const dateIso = grp.production_date ? new Date(grp.production_date).toISOString().slice(0, 10) : '';
      const key = `${grp.style_id}-${grp.process_id}`;
      if (!worker.groupedMap.has(key)) {
        worker.groupedMap.set(key, {
          dateIsoSet: new Set(),
          styleNo: styleInfoMap.get(grp.style_id) || '—',
          processName: procInfoMap.get(grp.process_id) || '—',
          totalQuantity: 0
        });
      }
      const entry = worker.groupedMap.get(key);
      if (dateIso) entry.dateIsoSet.add(dateIso);
      entry.totalQuantity += Number(grp._sum.quantity) || 0;
    }

    const workers = Array.from(workerMap.values()).sort((a, b) =>
      a.empCardNo.localeCompare(b.empCardNo, undefined, { numeric: true, sensitivity: 'base' })
    );

    const totalWorkers = workers.length;

    const pagesHtml = totalWorkers > 0
      ? workers.map((w, idx) => {
        const rows = Array.from(w.groupedMap.values())
          .map(grp => {
            const sortedDates = Array.from(grp.dateIsoSet).sort();
            const dayList = [];
            const seenDays = new Set();
            for (const d of sortedDates) {
              const dayNum = String(parseInt(d.slice(8, 10), 10));
              if (!seenDays.has(dayNum)) {
                seenDays.add(dayNum);
                dayList.push(dayNum);
              }
            }
            return {
              dateDisplay: dayList.length > 0 ? dayList.join(', ') : '—',
              styleNo: grp.styleNo,
              processName: grp.processName,
              totalQuantity: grp.totalQuantity
            };
          })
          .sort((a, b) => {
            const sCmp = a.styleNo.localeCompare(b.styleNo, undefined, { numeric: true, sensitivity: 'base' });
            if (sCmp !== 0) return sCmp;
            return a.processName.localeCompare(b.processName, undefined, { sensitivity: 'base' });
          });
        const totalQty = rows.reduce((acc, r) => acc + r.totalQuantity, 0);
        const rowsHtml = rows.map(grp => `
            <tr>
              <td style="border: 1px solid #000; padding: 2.5px 5px; text-align: left; font-size: 7pt;">${grp.dateDisplay}</td>
              <td style="border: 1px solid #000; padding: 2.5px 5px; text-align: left; font-size: 7pt; font-weight: bold;">${grp.styleNo}</td>
              <td style="border: 1px solid #000; padding: 2.5px 5px; text-align: left; font-size: 7pt;">${grp.processName}</td>
              <td style="border: 1px solid #000; padding: 2.5px 5px; text-align: right; font-size: 7pt;">${grp.totalQuantity.toFixed(2)}</td>
              <td style="border: 1px solid #000; padding: 2.5px 5px; text-align: center; font-size: 7pt;"></td>
            </tr>
          `).join('');

        return `
            <div class="worker-sheet ${idx < totalWorkers - 1 ? 'page-break' : ''}">
              <table class="data-table">
                <thead>
                  <tr class="repeat-header-row">
                    <th colSpan="5" style="border: none; padding: 0 0 8px 0; font-weight: normal; text-transform: none; text-align: left; background: #fff;">
                      <div class="header">
                        <div class="company-name">${companyName}</div>
                        <div class="company-address">${companyAddress}</div>
                        <div style="position: relative;">
                          <div class="sheet-title-box">PRODUCTION SHEET</div>
                          <div class="date-top-right">Print :                 </div>
                        </div>
                      </div>

                      <div class="double-divider"></div>

                      <table class="meta-table">
                        <tr>
                          <td style="width: 55%; border: none;"><span class="field-label">NAME :</span> <span class="field-value meta-lg">${w.empName}</span></td>
                          <td style="width: 45%; border: none;"><span class="field-label">MACHINE NO. :</span> <span class="field-value">___________</span></td>
                        </tr>
                        <tr>
                          <td style="border: none;"><span class="field-label">SECTION :</span> <span class="field-value meta-lg">${w.sectionName}</span></td>
                          <td style="border: none;"><span class="field-label">CARDNO :</span> <span class="field-value meta-lg">${w.empCardNo}</span></td>
                        </tr>
                        <tr>
                          <td style="border: none;"><span class="field-label">SUPERVISOR :</span> <span class="field-value">___________</span> &nbsp; <span class="field-label">BLOCK :</span> <span class="field-value" style="min-width:60px;">${w.blockName}</span></td>
                          <td style="border: none;"><span class="field-label">MONTH :</span> <span class="field-value meta-lg">${monthStr}</span></td>
                        </tr>
                      </table>
                    </th>
                  </tr>
                  <tr>
                    <th style="width: 18%; text-align: left;">DATE OF ISSUE</th>
                    <th style="width: 30%; text-align: left;">STYLE NO</th>
                    <th style="width: 30%; text-align: left;">PROCESS / TYPE</th>
                    <th style="width: 12%; text-align: right;">QTY</th>
                    <th style="width: 10%; text-align: center;">REMARKS</th>
                  </tr>
                </thead>
                <tbody>
                  ${rowsHtml}
                  <tr class="total-row">
                    <td colSpan="3" style="text-align: right; border-right: none; padding: 3.5px 5px;">Total :</td>
                    <td style="text-align: right; border-left: none; padding: 3.5px 5px;">${totalQty.toFixed(0)} pcs</td>
                    <td style="border-left: none;"></td>
                  </tr>
                </tbody>
              </table>

              <div class="worker-sign">Worker Signature</div>
            </div>
          `;
      }).join('')
      : `
        <div class="header">
          <div class="company-name">${companyName}</div>
          <div class="company-address">${companyAddress}</div>
          <div class="sheet-title-box">PRODUCTION SHEET</div>
        </div>
        <div style="text-align:center; padding: 40px; font-size: 11pt; border: 1px solid #000; margin-top: 20px;">
          নির্বাচিত ফিল্টার ও তারিখে কোনো প্রোডাকশন ডাটা পাওয়া যায়নি (No production data found).
        </div>
      `;

    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>PRODUCTION SHEET - ${companyName}</title>
        <style>
          @page {
            size: A4 portrait;
            margin: 12mm 12mm 24mm 12mm;
          }
          body {
            font-family: Arial, Helvetica, sans-serif;
            color: #000;
            background: #fff;
            margin: 0;
            padding: 0;
          }
          .worker-sheet {
            box-sizing: border-box;
          }
          .page-break {
            page-break-after: always;
            break-after: page;
          }
          .header {
            text-align: center;
            margin-bottom: 10px;
          }
          .company-name {
            font-size: 15pt;
            font-weight: bold;
            margin-bottom: 3px;
          }
          .company-address {
            font-size: 9.5pt;
            margin-bottom: 12px;
          }
          .sheet-title-box {
            display: inline-block;
            border: 1.5px solid #000;
            padding: 4px 24px;
            font-size: 11pt;
            font-weight: bold;
            letter-spacing: 0.8px;
          }
          .date-top-right {
            float: right;
            font-size: 8.5pt;
            font-weight: normal;
            margin-top: 8px;
          }
          .double-divider {
            border-top: 1px solid #000;
            border-bottom: 1px solid #000;
            height: 2px;
            margin: 12px 0 10px 0;
            clear: both;
          }
          .meta-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 10px;
            font-size: 9.5pt;
          }
          table.data-table table.meta-table td,
          .meta-table td {
            border: none;
            padding: 3.5px 2px;
            vertical-align: bottom;
            font-size: 9.5pt;
          }
          .field-label {
            font-weight: bold;
          }
          .field-value {
            border-bottom: 1px solid #000;
            display: inline-block;
            min-width: 120px;
            padding-left: 5px;
          }
          .field-value.meta-lg {
            font-size: 11pt;
            font-weight: bold;
          }
          table.data-table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 0;
          }
          table.data-table thead {
            display: table-header-group;
          }
          table.data-table tr {
            page-break-inside: avoid;
            break-inside: avoid;
          }
          table.data-table th {
            border: 1.5px solid #000;
            padding: 3.5px 5px;
            font-size: 7pt;
            font-weight: bold;
            text-transform: uppercase;
            background-color: #fff;
          }
          table.data-table td {
            border: 1px solid #000;
            padding: 2.5px 5px;
            font-size: 7pt;
          }
          table.data-table tr.zero-rate-row td {
            background-color: #fee2e2;
            color: #b91c1c;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          .total-row td {
            border: 1.5px solid #000;
            font-weight: bold;
            font-size: 7.5pt;
          }
          .worker-sign {
            margin-top: 40px;
            float: right;
            text-align: center;
            font-size: 9pt;
            border-top: 1px solid #000;
            width: 160px;
            padding-top: 4px;
          }
          .footer-signs {
            margin-top: auto;
            padding-top: 24px;
            width: 100%;
            display: flex;
            justify-content: space-between;
            align-items: flex-end;
            font-size: 8.5pt;
            clear: both;
          }
          .sign-line {
            border-top: 1px solid #000;
            width: 120px;
            text-align: center;
            padding-top: 4px;
          }
        </style>
      </head>
      <body>
        ${pagesHtml}
      </body>
      </html>
    `;

    const pdfBuffer = await renderHtmlToPdfBuffer(htmlContent, {
      format: 'A4',
      printBackground: true,
      displayHeaderFooter: true,
      headerTemplate: '<div></div>',
      footerTemplate: `
        <div style="width: 100%; padding: 0 12mm 4mm 12mm; font-family: Arial, Helvetica, sans-serif; font-size: 8.5pt; color: #000; display: flex; justify-content: space-between; align-items: flex-end; box-sizing: border-box;">
          <div style="border-top: 1px solid #000; width: 120px; text-align: center; padding-top: 4px;">Supervisor</div>
          <div>Page <span class="pageNumber"></span> of <span class="totalPages"></span></div>
          <div style="border-top: 1px solid #000; width: 120px; text-align: center; padding-top: 4px;">In-Charge</div>
        </div>
      `,
      margin: { top: '12mm', right: '12mm', bottom: '24mm', left: '12mm' }
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Length', pdfBuffer.length);
    res.setHeader('Content-Disposition', `inline; filename="MONTHLY_PRODUCTION_SHEET.pdf"`);
    res.end(pdfBuffer);
  } catch (err) {
    console.error('Puppeteer Monthly Production PDF error:', err);
    res.status(500).json({ message: err.message });
  }
};

// 4. Monthly Production Wages Sheet Puppeteer PDF Exporter (Matching Image-3)
exports.generateMonthlyWagesPdf = async (req, res) => {
  let browser = null;
  try {
    const { section_id, block_id, style_id, startDate, endDate, search } = req.query;

    const { companyName, companyAddress } = await getCompanyHeaderInfo(req.unitId);

    const where = {};
    if (section_id && section_id !== 'All') where.section_id = parseInt(section_id);
    if (style_id && style_id !== 'All') where.style_id = parseInt(style_id);
    if (search && search !== 'All' && search.trim() !== '') {
      const cardList = search.split(',').map(s => s.trim()).filter(Boolean);
      if (cardList.length === 1) {
        where.employee = { ...(where.employee || {}), card_no: cardList[0] };
      } else if (cardList.length > 1) {
        where.employee = { ...(where.employee || {}), card_no: { in: cardList } };
      }
    }
    if (block_id && block_id !== 'All') {
      where.employee = { ...(where.employee || {}), block_id: parseInt(block_id) };
    }
    if (startDate || endDate) {
      where.production_date = {};
      if (startDate) where.production_date.gte = new Date(startDate);
      if (endDate) where.production_date.lte = new Date(`${endDate}T23:59:59.999Z`);
    }

    if (req.unitId) {
      where.unit_id = req.unitId;
    }

    // SQL-aggregated production totals per (section, card_no, style, process)
    const groupedProds = await prisma.production.groupBy({
      by: ['section_id', 'card_no_id', 'style_id', 'process_id'],
      where,
      _sum: { quantity: true }
    });

    const sectionIds = [...new Set(groupedProds.map(i => i.section_id).filter(Boolean))];
    const uniqueEmpIds = [...new Set(groupedProds.map(i => i.card_no_id).filter(Boolean))];
    const uniqueStyleIds = [...new Set(groupedProds.map(i => i.style_id).filter(Boolean))];
    const uniqueProcIds = [...new Set(groupedProds.map(i => i.process_id).filter(Boolean))];

    const [secList, empList, styleList, procList] = await Promise.all([
      sectionIds.length > 0
        ? prisma.section.findMany({ where: { id: { in: sectionIds } }, select: { id: true, name: true } })
        : [],
      uniqueEmpIds.length > 0
        ? prisma.employee.findMany({
            where: { id: { in: uniqueEmpIds } },
            select: { id: true, card_no: true, name: true, block: { select: { name: true } } }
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
    const pieceRates = (sectionIds.length > 0 && uniqueStyleNos.length > 0)
      ? await prisma.pieceRate.findMany({
          where: {
            section_id: { in: sectionIds },
            style: { style_no: { in: uniqueStyleNos } }
          },
          select: {
            section_id: true,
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

    const secInfoMap = new Map(secList.map(s => [s.id, s.name]));
    const empInfoMap = new Map(empList.map(e => [e.id, e]));
    const styleInfoMap = new Map(styleList.map(s => [s.id, s.style_no]));
    const procInfoMap = new Map(procList.map(p => [p.id, p.process_name]));

    const normKey = s => String(s || '').trim().toUpperCase();
    const endDateObj = endDate ? new Date(`${endDate}T23:59:59.999Z`) : new Date();
    const pieceRateMap = new Map();
    const fallbackRateMap = new Map();
    const nameRateMap = new Map();
    const nameFallbackRateMap = new Map();
    for (const r of pieceRates) {
      const prKey = `${r.section_id}-${r.style_id}-${r.process_id}`;
      const nameKey = `${r.section_id}|${normKey(r.style?.style_no)}|${normKey(r.process?.process_name)}`;
      const rateVal = Number(r.rate) || 0;
      if (!fallbackRateMap.has(prKey) || (fallbackRateMap.get(prKey) <= 0 && rateVal > 0)) {
        fallbackRateMap.set(prKey, rateVal);
      }
      if ((!pieceRateMap.has(prKey) || (pieceRateMap.get(prKey) <= 0 && rateVal > 0)) && r.effective_date <= endDateObj) {
        pieceRateMap.set(prKey, rateVal);
      }
      if (!nameFallbackRateMap.has(nameKey) || (nameFallbackRateMap.get(nameKey) <= 0 && rateVal > 0)) {
        nameFallbackRateMap.set(nameKey, rateVal);
      }
      if ((!nameRateMap.has(nameKey) || (nameRateMap.get(nameKey) <= 0 && rateVal > 0)) && r.effective_date <= endDateObj) {
        nameRateMap.set(nameKey, rateVal);
      }
    }

    let defaultSectionName = 'All Sections';
    if (section_id && section_id !== 'All') {
      const targetSec = await prisma.section.findUnique({ where: { id: parseInt(section_id) }, select: { name: true } });
      if (targetSec) defaultSectionName = targetSec.name;
    } else if (secList[0]?.name) {
      defaultSectionName = secList[0].name;
    }

    const monthStr = formatReportMonthRange(startDate, endDate);
    const printDateStr = new Date().toLocaleDateString('en-GB');

    // Group production entries PER CARD NO (each worker gets their own separate wages sheet)
    const workerMap = new Map();
    for (const grp of groupedProds) {
      const emp = empInfoMap.get(grp.card_no_id);
      const empId = emp?.id || grp.card_no_id;
      const empCardNo = emp?.card_no || String(empId);
      if (!workerMap.has(empId)) {
        workerMap.set(empId, {
          empCardNo,
          empName: emp?.name || '—',
          sectionName: secInfoMap.get(grp.section_id) || defaultSectionName,
          blockName: emp?.block?.name || 'Nil',
          groupedWagesMap: new Map()
        });
      }
      const worker = workerMap.get(empId);
      const styleNo = styleInfoMap.get(grp.style_id) || '—';
      const processName = procInfoMap.get(grp.process_id) || '—';
      const key = `${grp.style_id}-${grp.process_id}`;
      const prKey = `${grp.section_id}-${grp.style_id}-${grp.process_id}`;
      const nameKey = `${grp.section_id}|${normKey(styleNo)}|${normKey(processName)}`;
      let rate = pieceRateMap.get(prKey) || 0;
      if (rate <= 0) rate = nameRateMap.get(nameKey) || 0;
      if (rate <= 0) rate = fallbackRateMap.get(prKey) || 0;
      if (rate <= 0) rate = nameFallbackRateMap.get(nameKey) || 0;

      if (!worker.groupedWagesMap.has(key)) {
        worker.groupedWagesMap.set(key, {
          styleNo,
          processName,
          rate,
          totalPcs: 0
        });
      }
      worker.groupedWagesMap.get(key).totalPcs += Number(grp._sum.quantity) || 0;
    }

    const workers = Array.from(workerMap.values()).sort((a, b) =>
      a.empCardNo.localeCompare(b.empCardNo, undefined, { numeric: true, sensitivity: 'base' })
    );

    const totalWorkers = workers.length;

    const pagesHtml = totalWorkers > 0
      ? workers.map((w, idx) => {
        const groupedWagesList = Array.from(w.groupedWagesMap.values()).sort((a, b) => {
          const sCmp = a.styleNo.localeCompare(b.styleNo, undefined, { numeric: true, sensitivity: 'base' });
          if (sCmp !== 0) return sCmp;
          return a.processName.localeCompare(b.processName, undefined, { sensitivity: 'base' });
        });

        let totalPcs = 0;
        let totalAmount = 0;

        const rowsHtml = groupedWagesList.map(item => {
          const amount = item.totalPcs * item.rate;
          totalPcs += item.totalPcs;
          totalAmount += amount;
          const isZeroRate = !item.rate || Number(item.rate) <= 0;
          return `
              <tr${isZeroRate ? ' class="zero-rate-row"' : ''}>
                <td style="border: 1px solid #000; padding: 2.5px 5px; font-weight: bold; font-size: 7pt;">${item.styleNo}</td>
                <td style="border: 1px solid #000; padding: 2.5px 5px; font-size: 7pt;">${item.processName}</td>
                <td style="border: 1px solid #000; padding: 2.5px 5px; text-align: right; font-size: 7pt;">${item.totalPcs.toFixed(2)}</td>
                <td style="border: 1px solid #000; padding: 2.5px 5px; text-align: right; font-size: 7pt;">${item.rate.toFixed(2)}</td>
                <td style="border: 1px solid #000; padding: 2.5px 5px; text-align: right; font-size: 7pt; font-weight: bold;">${amount.toFixed(2)}</td>
              </tr>
            `;
        }).join('');

        return `
            <div class="worker-sheet ${idx < totalWorkers - 1 ? 'page-break' : ''}">
              <table class="data-table">
                <thead>
                  <tr class="repeat-header-row">
                    <th colSpan="5" style="border: none; padding: 0 0 8px 0; font-weight: normal; text-transform: none; text-align: left; background: #fff;">
                      <div class="header">
                        <div class="company-name">${companyName}</div>
                        <div class="company-address">${companyAddress}</div>
                        <div style="position: relative;">
                          <div class="sheet-title-box">PRODUCTION WAGES SHEET</div>
                          <div class="date-top-right">Print Date : ${printDateStr}</div>
                        </div>
                      </div>

                      <div class="double-divider"></div>

                      <table class="meta-table">
                        <tr>
                          <td style="width: 50%; border: none;"><span class="field-label">CARD NO. :</span> <span class="field-value meta-lg">${w.empCardNo}</span></td>
                          <td style="width: 50%; border: none;"><span class="field-label">MACHINE NO. :</span> <span class="field-value">___________</span></td>
                        </tr>
                        <tr>
                          <td style="border: none;"><span class="field-label">NAME :</span> <span class="field-value meta-lg">${w.empName}</span></td>
                          <td style="border: none;"><span class="field-label">MONTH :</span> <span class="field-value meta-lg">${monthStr}</span></td>
                        </tr>
                        <tr>
                          <td style="border: none;"><span class="field-label">SECTION :</span> <span class="field-value meta-lg">${w.sectionName}</span> &nbsp; <span class="field-label">Block :</span> <span class="field-value" style="min-width:40px;">${w.blockName}</span></td>
                          <td style="border: none;"><span class="field-label">ATTENDANCE :</span> <span class="field-value">___________</span></td>
                        </tr>
                        <tr>
                          <td style="border: none;"><span class="field-label">SUPERVISOR :</span> <span class="field-value">___________</span></td>
                          <td style="border: none;"><span class="field-label">IN-CHARGE :</span> <span class="field-value">___________</span></td>
                        </tr>
                      </table>
                    </th>
                  </tr>
                  <tr>
                    <th style="width: 31%; text-align: left;">STYLE</th>
                    <th style="width: 29%; text-align: left;">PROCESS / TYPE</th>
                    <th style="width: 15%; text-align: right;">NO. OF PCS</th>
                    <th style="width: 12%; text-align: right;">RATE</th>
                    <th style="width: 13%; text-align: right;">AMOUNT</th>
                  </tr>
                </thead>
                <tbody>
                  ${rowsHtml}
                  <tr class="total-row">
                    <td colSpan="2" style="text-align: right; border-right: none; padding: 3.5px 5px;">Total :</td>
                    <td style="text-align: right; border-left: none; border-right: none; padding: 3.5px 5px;">${totalPcs.toFixed(2)} pcs</td>
                    <td style="border-left: none; border-right: none;"></td>
                    <td style="text-align: right; border-left: none; padding: 3.5px 5px;">${totalAmount.toFixed(2)}</td>
                  </tr>
                </tbody>
              </table>

              <table class="summary-calc-table">
                <tr>
                  <td style="width: 15%;">PROD. WAGE</td>
                  <td style="width: 18%; text-align: center;">${Math.round(totalAmount)}</td>
                  <td style="width: 17%;">ATTN. BONUS</td>
                  <td style="width: 17%;"></td>
                  <td style="width: 16%;">PRODN. BONUS</td>
                  <td style="width: 17%;"></td>
                </tr>
                <tr>
                  <td>NO. WORK</td>
                  <td></td>
                  <td>MIN. WAGES ADJ.</td>
                  <td></td>
                  <td>GROSS PAY</td>
                  <td></td>
                </tr>
              </table>

              <div class="worker-sign">Worker Signature</div>
            </div>
          `;
      }).join('')
      : `
        <div class="header">
          <div class="company-name">${companyName}</div>
          <div class="company-address">${companyAddress}</div>
          <div class="sheet-title-box">PRODUCTION WAGES SHEET</div>
        </div>
        <div style="text-align:center; padding: 40px; font-size: 11pt; border: 1px solid #000; margin-top: 20px;">
          নির্বাচিত ফিল্টার ও তারিখে কোনো ওয়েজেস/প্রোডাকশন ডাটা পাওয়া যায়নি (No wages data found).
        </div>
      `;

    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>PRODUCTION WAGES SHEET - ${companyName}</title>
        <style>
          @page {
            size: A4 portrait;
            margin: 12mm 12mm 24mm 12mm;
          }
          body {
            font-family: Arial, Helvetica, sans-serif;
            color: #000;
            background: #fff;
            margin: 0;
            padding: 0;
          }
          .worker-sheet {
            box-sizing: border-box;
          }
          .page-break {
            page-break-after: always;
            break-after: page;
          }
          .header {
            text-align: center;
            margin-bottom: 10px;
          }
          .company-name {
            font-size: 15pt;
            font-weight: bold;
            margin-bottom: 3px;
          }
          .company-address {
            font-size: 9.5pt;
            margin-bottom: 12px;
          }
          .sheet-title-box {
            display: inline-block;
            border: 1.5px solid #000;
            padding: 4px 24px;
            font-size: 11pt;
            font-weight: bold;
            letter-spacing: 0.8px;
          }
          .date-top-right {
            float: right;
            font-size: 8.5pt;
            margin-top: 8px;
          }
          .double-divider {
            border-top: 1px solid #000;
            border-bottom: 1px solid #000;
            height: 2px;
            margin: 12px 0 10px 0;
            clear: both;
          }
          .meta-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 10px;
            font-size: 9pt;
          }
          table.data-table table.meta-table td,
          .meta-table td {
            border: none;
            padding: 3px 2px;
            vertical-align: bottom;
            font-size: 9pt;
          }
          .field-label {
            font-weight: bold;
          }
          .field-value {
            border-bottom: 1px solid #000;
            display: inline-block;
            min-width: 110px;
            padding-left: 4px;
          }
          .field-value.meta-lg {
            font-size: 11pt;
            font-weight: bold;
          }
          table.data-table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 0;
          }
          table.data-table thead {
            display: table-header-group;
          }
          table.data-table tr {
            page-break-inside: avoid;
            break-inside: avoid;
          }
          table.data-table th {
            border: 1.5px solid #000;
            padding: 3.5px 5px;
            font-size: 7pt;
            font-weight: bold;
            text-transform: uppercase;
            background-color: #fff;
          }
          table.data-table td {
            border: 1px solid #000;
            padding: 2.5px 5px;
            font-size: 7pt;
          }
          table.data-table tr.zero-rate-row td {
            background-color: #fee2e2;
            color: #b91c1c;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          .total-row td {
            border: 1.5px solid #000;
            font-weight: bold;
            font-size: 7.5pt;
          }
          table.summary-calc-table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 12px;
            font-size: 8pt;
            font-weight: bold;
          }
          table.summary-calc-table td {
            border: 1.5px solid #000;
            padding: 4px 6px;
          }
          .worker-sign {
            margin-top: 35px;
            border-top: 1px solid #000;
            width: 150px;
            text-align: center;
            font-size: 8.5pt;
            padding-top: 4px;
          }
          .footer-signs {
            margin-top: auto;
            padding-top: 24px;
            width: 100%;
            display: flex;
            justify-content: space-between;
            align-items: flex-end;
            font-size: 8.5pt;
          }
          .sign-line {
            border-top: 1px solid #000;
            width: 110px;
            text-align: center;
            padding-top: 4px;
          }
        </style>
      </head>
      <body>
        ${pagesHtml}
      </body>
      </html>
    `;

    const pdfBuffer = await renderHtmlToPdfBuffer(htmlContent, {
      format: 'A4',
      printBackground: true,
      displayHeaderFooter: true,
      headerTemplate: '<div></div>',
      footerTemplate: `
        <div style="width: 100%; padding: 0 12mm 4mm 12mm; font-family: Arial, Helvetica, sans-serif; font-size: 8.5pt; color: #000; display: flex; justify-content: space-between; align-items: flex-end; box-sizing: border-box;">
          <div style="border-top: 1px solid #000; width: 100px; text-align: center; padding-top: 4px;">Checked By</div>
          <div style="border-top: 1px solid #000; width: 100px; text-align: center; padding-top: 4px;">Prod. Manager</div>
          <div>Page <span class="pageNumber"></span> of <span class="totalPages"></span></div>
          <div style="border-top: 1px solid #000; width: 100px; text-align: center; padding-top: 4px;">AC Signature</div>
          <div style="border-top: 1px solid #000; width: 100px; text-align: center; padding-top: 4px;">Authorized By</div>
        </div>
      `,
      margin: { top: '12mm', right: '12mm', bottom: '24mm', left: '12mm' }
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Length', pdfBuffer.length);
    res.setHeader('Content-Disposition', `inline; filename="MONTHLY_PRODUCTION_WAGES_SHEET.pdf"`);
    res.end(pdfBuffer);
  } catch (err) {
    console.error('Puppeteer Monthly Wages PDF error:', err);
    res.status(500).json({ message: err.message });
  }
};

// 5. Monthly Production Statement Puppeteer PDF Exporter (Matching Image-4)
exports.generateMonthlyProductionStatementPdf = async (req, res) => {
  let browser = null;
  try {
    const { section_id, startDate, endDate } = req.query;

    if (!section_id || section_id === 'All') {
      return res.status(400).send('<html><body style="font-family:sans-serif; text-align:center; padding:50px; color:#e11d48;"><h2>সেকশন নির্বাচন করা বাধ্যতামূলক! (Section is required)</h2><p>দয়া করে ফিল্টার প্যানেল থেকে সেকশন সিলেক্ট করুন।</p></body></html>');
    }
    if (!startDate || !endDate) {
      return res.status(400).send('<html><body style="font-family:sans-serif; text-align:center; padding:50px; color:#e11d48;"><h2>তারিখ (হতে ও পর্যন্ত) নির্বাচন করা বাধ্যতামূলক! (Date range is required)</h2><p>দয়া করে ফিল্টার প্যানেল থেকে তারিখের রেঞ্জ সিলেক্ট করুন।</p></body></html>');
    }

    const { companyName, companyAddress } = await getCompanyHeaderInfo(req.unitId);

    const start = new Date(startDate);
    const end = new Date(`${endDate}T23:59:59.999Z`);

    const prodWhere = {
      section_id: parseInt(section_id),
      production_date: { gte: start, lte: end }
    };
    const prevProdWhere = {
      section_id: parseInt(section_id),
      production_date: { lt: start }
    };
    const boWhere = { section_id: parseInt(section_id) };

    if (req.unitId) {
      prodWhere.unit_id = req.unitId;
      prevProdWhere.unit_id = req.unitId;
      boWhere.unit_id = req.unitId;
    }

    // Fetch section, SQL-aggregated present production, buyer orders, and SQL-aggregated previous production in parallel
    const [sec, presentProdAgg, buyerOrders, prevProdAgg] = await Promise.all([
      prisma.section.findUnique({ where: { id: parseInt(section_id) }, select: { name: true } }),
      prisma.production.groupBy({
        by: ['style_id', 'process_id'],
        where: prodWhere,
        _sum: { quantity: true }
      }),
      prisma.buyerOrder.findMany({
        where: boWhere,
        select: { style_id: true, process_id: true, order_quantity: true }
      }),
      prisma.production.groupBy({
        by: ['style_id', 'process_id'],
        where: prevProdWhere,
        _sum: { quantity: true }
      })
    ]);

    const sectionName = sec ? sec.name : 'Auto Winding';

    // Fetch only the unique styles (with buyer) & processes referenced in present period
    const presentStyleIds = [...new Set(presentProdAgg.map(r => r.style_id).filter(Boolean))];
    const presentProcIds = [...new Set(presentProdAgg.map(r => r.process_id).filter(Boolean))];
    const [presentStyles, presentProcs] = await Promise.all([
      presentStyleIds.length > 0
        ? prisma.style.findMany({
            where: { id: { in: presentStyleIds } },
            select: { id: true, style_no: true, buyer_id: true, buyer: { select: { name: true } } }
          })
        : [],
      presentProcIds.length > 0
        ? prisma.process.findMany({
            where: { id: { in: presentProcIds } },
            select: { id: true, process_name: true }
          })
        : []
    ]);
    const stLookup = new Map(presentStyles.map(s => [s.id, s]));
    const prLookup = new Map(presentProcs.map(p => [p.id, p]));

    // Index buyer orders and previous production sums in O(1) Maps
    const orderByStyleProcess = new Map();
    const orderByStyle = new Map();
    for (const o of buyerOrders) {
      const spKey = `${o.style_id}-${o.process_id}`;
      if (!orderByStyleProcess.has(spKey)) orderByStyleProcess.set(spKey, Number(o.order_quantity) || 0);
      if (!orderByStyle.has(o.style_id)) orderByStyle.set(o.style_id, Number(o.order_quantity) || 0);
    }

    const prevProdMap = new Map();
    for (const row of prevProdAgg) {
      prevProdMap.set(`${row.style_id}-${row.process_id}`, Number(row._sum.quantity) || 0);
    }

    // Group present period production by (buyer, style, process)
    const statementMap = new Map();

    presentProdAgg.forEach(row => {
      const stObj = stLookup.get(row.style_id);
      const prObj = prLookup.get(row.process_id);
      const key = `${stObj?.buyer_id || 0}-${row.style_id}-${row.process_id}`;
      if (!statementMap.has(key)) {
        statementMap.set(key, {
          buyerId: stObj?.buyer_id || 0,
          buyerName: stObj?.buyer?.name || 'BEST WOOL SWEATERS',
          styleId: row.style_id,
          styleNo: stObj?.style_no || 'MEPI',
          processId: row.process_id,
          processName: prObj?.process_name || '100% OR COTTON 2/40',
          presentSalaryQty: 0
        });
      }
      statementMap.get(key).presentSalaryQty += Number(row._sum.quantity) || 0;
    });

    // If present list is empty, also check if buyer orders exist for this section so the report isn't blank
    if (statementMap.size === 0) {
      const secOrders = await prisma.buyerOrder.findMany({
        where: { section_id: parseInt(section_id) },
        include: {
          buyer: { select: { name: true } },
          style: { select: { style_no: true } },
          process: { select: { process_name: true } }
        }
      });
      secOrders.forEach(ord => {
        const key = `${ord.buyer_id}-${ord.style_id}-${ord.process_id}`;
        if (!statementMap.has(key)) {
          statementMap.set(key, {
            buyerId: ord.buyer_id,
            buyerName: ord.buyer?.name || 'BEST WOOL SWEATERS',
            styleId: ord.style_id,
            styleNo: ord.style?.style_no || 'MEPI',
            processId: ord.process_id,
            processName: ord.process?.process_name || '100% OR COTTON 2/40',
            presentSalaryQty: 0
          });
        }
      });
    }

    const statementList = Array.from(statementMap.values());
    const monthStr = startDate ? new Date(startDate).toLocaleString('default', { month: 'short', year: 'numeric' }) : 'Jul 2026';
    const currentDateStr = new Date().toLocaleDateString('en-GB');

    let sumOrder = 0;
    let sumTotalProd = 0;
    let sumPrev = 0;
    let sumPresent = 0;
    let sumTotalSal = 0;
    let sumMainProd = 0;
    let sumBalance = 0;

    const rowsHtml = statementList.map(item => {
      // 1. Match Buyer Order Quantity from indexed buyer_orders Map (O(1))
      const spKey = `${item.styleId}-${item.processId}`;
      const orderQty = orderByStyleProcess.has(spKey)
        ? orderByStyleProcess.get(spKey)
        : (orderByStyle.get(item.styleId) || 0);

      // 3. Previous Salary Qty: SQL-aggregated production quantity before start date (O(1))
      const prevSalaryQty = prevProdMap.get(spKey) || 0;

      // 4. Present Salary Qty (within selected date range)
      const presentSalaryQty = item.presentSalaryQty || 0;

      // 5. Total Salary Qty = Previous Salary Qty + Present Salary Qty
      const totalSalaryQty = prevSalaryQty + presentSalaryQty;

      // 2. Total Production Qty = Previous Salary Qty + Present Salary Qty
      const totalProdQty = prevSalaryQty + presentSalaryQty;

      // 6. Main Prod Qty = present salary quantity
      const mainProdQty = presentSalaryQty;

      // 7. Balance Qty = orderQty - totalProdQty
      const balanceQty = orderQty > 0 ? Math.max(0, orderQty - totalProdQty) : 0;

      sumOrder += orderQty;
      sumTotalProd += totalProdQty;
      sumPrev += prevSalaryQty;
      sumPresent += presentSalaryQty;
      sumTotalSal += totalSalaryQty;
      sumMainProd += mainProdQty;
      sumBalance += balanceQty;

      return `
        <tr>
          <td style="border: 1px solid #000; padding: 2.5px 4px; font-size: 6.5pt; text-align: left;">${item.buyerName}</td>
          <td style="border: 1px solid #000; padding: 2.5px 4px; font-size: 6.5pt; font-weight: bold; text-align: left;">${item.styleNo}</td>
          <td style="border: 1px solid #000; padding: 2.5px 4px; font-size: 6.5pt; text-align: left;">${item.processName}</td>
          <td style="border: 1px solid #000; padding: 2.5px 4px; font-size: 6.5pt; text-align: right;">${orderQty.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
          <td style="border: 1px solid #000; padding: 2.5px 4px; font-size: 6.5pt; text-align: right;">${totalProdQty.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
          <td style="border: 1px solid #000; padding: 2.5px 4px; font-size: 6.5pt; text-align: right;">${prevSalaryQty.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
          <td style="border: 1px solid #000; padding: 2.5px 4px; font-size: 6.5pt; text-align: right;">${presentSalaryQty.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
          <td style="border: 1px solid #000; padding: 2.5px 4px; font-size: 6.5pt; text-align: right;">${totalSalaryQty.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
          <td style="border: 1px solid #000; padding: 2.5px 4px; font-size: 6.5pt; text-align: right;">${mainProdQty.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
          <td style="border: 1px solid #000; padding: 2.5px 4px; font-size: 6.5pt; text-align: right;">${balanceQty.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
        </tr>
      `;
    }).join('');

    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>MONTHLY PRODUCTION STATEMENT - ${companyName}</title>
        <style>
          @page {
            size: A4 landscape;
            margin: 10mm 10mm 10mm 10mm;
          }
          body {
            font-family: Arial, Helvetica, sans-serif;
            color: #000;
            background: #fff;
            margin: 0;
            padding: 5px;
          }
          .header {
            text-align: center;
            margin-bottom: 12px;
          }
          .company-name {
            font-size: 15pt;
            font-weight: bold;
            margin-bottom: 3px;
          }
          .company-address {
            font-size: 8.5pt;
            font-weight: bold;
            margin-bottom: 14px;
            letter-spacing: 0.3px;
          }
          .sheet-title-box {
            display: inline-block;
            border: 1.5px solid #000;
            padding: 5px 30px;
            font-size: 13pt;
            font-weight: bold;
            letter-spacing: 0.5px;
          }
          .meta-row {
            width: 100%;
            margin-top: 15px;
            margin-bottom: 8px;
            display: flex;
            justify-content: space-between;
            font-size: 9pt;
            font-weight: bold;
          }
          table.data-table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 4px;
          }
          table.data-table th {
            border: 1px solid #000;
            padding: 3.5px 3px;
            font-size: 6.5pt;
            font-weight: bold;
            text-align: center;
            background-color: #fff;
            vertical-align: middle;
          }
          table.data-table td {
            border: 1px solid #000;
            padding: 2.5px 4px;
            font-size: 6.5pt;
          }
          .total-row td {
            border: 1px solid #000;
            font-weight: bold;
            font-size: 7pt;
          }
          .footer-signs {
            margin-top: 70px;
            width: 100%;
            display: flex;
            justify-content: space-between;
            font-size: 8.5pt;
            font-weight: bold;
            text-align: center;
          }
          .sign-line {
            border-top: 1px solid #000;
            width: 13%;
            padding-top: 4px;
          }
          .page-num {
            text-align: center;
            margin-top: 15px;
            font-size: 8pt;
          }
        </style>
      </head>
      <body>
        <div class="header">
          <div class="company-name">${companyName}</div>
          <div class="company-address">${companyAddress}</div>
          <div>
            <div class="sheet-title-box">MONTHLY PRODUCTION STATEMENT</div>
          </div>
        </div>

        <div class="meta-row">
          <div>Section: ${sectionName}</div>
          <div>Month of : ${monthStr}</div>
          <div>Date: ${currentDateStr}</div>
        </div>

        <table class="data-table">
          <thead>
            <tr>
              <th style="width: 10%;">BuyerName</th>
              <th style="width: 20%;">StyleName</th>
              <th style="width: 15%;">Process</th>
              <th style="width: 7.5%;">Order<br>Quantity</th>
              <th style="width: 8%;">Total Prod.<br>Qty</th>
              <th style="width: 8%;">Previous<br>Salary Qty</th>
              <th style="width: 8%;">Present<br>Salary Qty</th>
              <th style="width: 8%;">Total Salary<br>Quantity</th>
              <th style="width: 8%;">Main Prod.<br>Quantity</th>
              <th style="width: 7.5%;">Balance<br>Quantity</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml.length > 0 ? rowsHtml : `
              <tr>
                <td colSpan="10" style="text-align:center; padding: 20px; font-size: 9pt;">কোনো প্রোডাকশন স্টেটমেন্ট ডাটা পাওয়া যায়নি</td>
              </tr>
            `}
            <tr class="total-row">
              <td colSpan="3" style="text-align: left; padding: 4px;">Sub-Total :</td>
              <td style="text-align: right; padding: 4px;">${sumOrder.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
              <td style="text-align: right; padding: 4px;">${sumTotalProd.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
              <td style="text-align: right; padding: 4px;">${sumPrev.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
              <td style="text-align: right; padding: 4px;">${sumPresent.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
              <td style="text-align: right; padding: 4px;">${sumTotalSal.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
              <td style="text-align: right; padding: 4px;">${sumMainProd.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
              <td style="text-align: right; padding: 4px;">${sumBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
            </tr>
            <tr class="total-row">
              <td colSpan="3" style="text-align: left; padding: 4px;">Grand-Total :</td>
              <td style="text-align: right; padding: 4px;">${sumOrder.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
              <td style="text-align: right; padding: 4px;">${sumTotalProd.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
              <td style="text-align: right; padding: 4px;">${sumPrev.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
              <td style="text-align: right; padding: 4px;">${sumPresent.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
              <td style="text-align: right; padding: 4px;">${sumTotalSal.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
              <td style="text-align: right; padding: 4px;">${sumMainProd.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
              <td style="text-align: right; padding: 4px;">${sumBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
            </tr>
          </tbody>
        </table>

        <div class="footer-signs">
          <div class="sign-line">Prepared by</div>
          <div class="sign-line">Incharge</div>
          <div class="sign-line">APM</div>
          <div class="sign-line">PM</div>
          <div class="sign-line">AGM</div>
          <div class="sign-line">GM</div>
        </div>

        <div class="page-num">Page 1 of 1</div>
      </body>
      </html>
    `;

    const pdfBuffer = await renderHtmlToPdfBuffer(htmlContent, {
      format: 'A4',
      landscape: true,
      printBackground: true,
      margin: { top: '10mm', right: '10mm', bottom: '10mm', left: '10mm' }
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Length', pdfBuffer.length);
    res.setHeader('Content-Disposition', `inline; filename="MONTHLY_PRODUCTION_STATEMENT.pdf"`);
    res.end(pdfBuffer);
  } catch (err) {
    console.error('Puppeteer Monthly Production Statement PDF error:', err);
    res.status(500).json({ message: err.message });
  }
};

// 6. Monthly Rate Sheet Puppeteer PDF Exporter (Buyer, Style, Process, Rate from piece_rates table)
exports.generateMonthlyRateSheetPdf = async (req, res) => {
  let browser = null;
  try {
    const { section_id, department_id, startDate, endDate } = req.query;

    if (!section_id || section_id === 'All') {
      return res.status(400).send('<html><body style="font-family:sans-serif; text-align:center; padding:50px; color:#e11d48;"><h2>সেকশন নির্বাচন করা বাধ্যতামূলক! (Section is required)</h2><p>দয়া করে ফিল্টার প্যানেল থেকে সেকশন সিলেক্ট করুন।</p></body></html>');
    }

    const { companyName, companyAddress } = await getCompanyHeaderInfo(req.unitId);

    let sectionName = '—';
    const sec = await prisma.section.findUnique({ where: { id: parseInt(section_id) } });
    if (sec) sectionName = sec.name;

    // Build filter strictly on piece_rates table
    const whereRate = { section_id: parseInt(section_id) };
    if (department_id && department_id !== 'All') {
      whereRate.section = { department_id: parseInt(department_id) };
    }
    if ((startDate && startDate.trim() !== '') || (endDate && endDate.trim() !== '')) {
      whereRate.effective_date = {};
      if (startDate && startDate.trim() !== '') {
        const parts = startDate.trim().slice(0, 10).split('-');
        if (parts.length === 3) {
          whereRate.effective_date.gte = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]), 0, 0, 0, 0);
        }
      }
      if (endDate && endDate.trim() !== '') {
        const parts = endDate.trim().slice(0, 10).split('-');
        if (parts.length === 3) {
          whereRate.effective_date.lte = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]), 23, 59, 59, 999);
        }
      }
    }

    // Fetch filtered piece rates directly from piece_rates table (latest effective_date first)
    const pieceRates = await prisma.pieceRate.findMany({
      where: whereRate,
      include: {
        style: {
          select: {
            style_no: true,
            buyer: { select: { name: true } }
          }
        },
        process: { select: { process_name: true } }
      },
      orderBy: [
        { effective_date: 'desc' },
        { id: 'desc' }
      ]
    });

    // Deduplicate by (style_id, process_id) keeping the latest effective_date rate
    const rateGroupMap = new Map();
    for (const pr of pieceRates) {
      const key = `${pr.style_id}-${pr.process_id}`;
      if (!rateGroupMap.has(key)) {
        rateGroupMap.set(key, {
          buyerName: pr.style?.buyer?.name || '—',
          styleNo: pr.style?.style_no || '—',
          processName: pr.process?.process_name || '—',
          rate: Number(pr.rate) || 0
        });
      }
    }

    const rateList = Array.from(rateGroupMap.values()).sort((a, b) => {
      const bCmp = a.buyerName.localeCompare(b.buyerName, undefined, { sensitivity: 'base' });
      if (bCmp !== 0) return bCmp;
      const sCmp = a.styleNo.localeCompare(b.styleNo, undefined, { numeric: true, sensitivity: 'base' });
      if (sCmp !== 0) return sCmp;
      return a.processName.localeCompare(b.processName, undefined, { sensitivity: 'base' });
    });

    const monthStr = formatReportMonthRange(startDate, endDate);
    const currentDateStr = new Date().toLocaleDateString('en-GB');

    const rowsHtml = rateList.map((item, index) => {
      const isZeroRate = !item.rate || Number(item.rate) <= 0;
      return `
      <tr${isZeroRate ? ' class="zero-rate-row"' : ''}>
        <td style="border: 1px solid #000; padding: 2.5px 5px; text-align: center; font-size: 7pt;">${index + 1}</td>
        <td style="border: 1px solid #000; padding: 2.5px 5px; text-align: left; font-size: 7pt;">${item.buyerName}</td>
        <td style="border: 1px solid #000; padding: 2.5px 5px; text-align: left; font-size: 7pt; font-weight: bold;">${item.styleNo}</td>
        <td style="border: 1px solid #000; padding: 2.5px 5px; text-align: left; font-size: 7pt;">${item.processName}</td>
        <td style="border: 1px solid #000; padding: 2.5px 5px; text-align: right; font-size: 7pt; font-weight: bold;">${item.rate.toFixed(2)}</td>
      </tr>
    `;
    }).join('');

    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>PIECE RATE SHEET - ${companyName}</title>
        <style>
          @page {
            size: A4 portrait;
            margin: 12mm 10mm 22mm 10mm;
          }
          body {
            font-family: Arial, Helvetica, sans-serif;
            color: #000;
            background: #fff;
            margin: 0;
            padding: 0;
          }
          .header {
            text-align: center;
            margin-bottom: 10px;
          }
          .company-name {
            font-size: 15pt;
            font-weight: bold;
            margin-bottom: 3px;
          }
          .company-address {
            font-size: 9pt;
            margin-bottom: 10px;
          }
          .sheet-title-box {
            display: inline-block;
            border: 1.5px solid #000;
            padding: 4px 26px;
            font-size: 11pt;
            font-weight: bold;
            letter-spacing: 0.8px;
          }
          .meta-table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 10px;
            margin-bottom: 4px;
            font-size: 9pt;
            font-weight: bold;
          }
          table.data-table table.meta-table td,
          .meta-table td {
            border: none;
            padding: 2px 0;
            font-size: 9pt;
            font-weight: bold;
          }
          table.data-table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 0;
          }
          table.data-table thead {
            display: table-header-group;
          }
          table.data-table tr {
            page-break-inside: avoid;
            break-inside: avoid;
          }
          table.data-table th {
            border: 1.5px solid #000;
            padding: 3.5px 5px;
            font-size: 7pt;
            font-weight: bold;
            text-transform: uppercase;
            background-color: #fff;
          }
          table.data-table td {
            border: 1px solid #000;
            padding: 2.5px 5px;
            font-size: 7pt;
          }
          table.data-table tr.zero-rate-row td {
            background-color: #fee2e2;
            color: #b91c1c;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
        </style>
      </head>
      <body>
        <table class="data-table">
          <thead>
            <tr class="repeat-header-row">
              <th colSpan="5" style="border: none; padding: 0 0 6px 0; font-weight: normal; text-transform: none; text-align: left; background: #fff;">
                <div class="header">
                  <div class="company-name">${companyName}</div>
                  <div class="company-address">${companyAddress}</div>
                  <div>
                    <div class="sheet-title-box">SECTION PIECE RATE SHEET</div>
                  </div>
                </div>

                <table class="meta-table">
                  <tr>
                    <td style="text-align: left; width: 25%; white-space: nowrap; border: none;">Section : ${sectionName}</td>
                    <td style="text-align: center; width: 50%; white-space: nowrap; border: none;">Month : ${monthStr} &nbsp;|&nbsp; Total : ${rateList.length}</td>
                    <td style="text-align: right; width: 25%; white-space: nowrap; border: none;">Print Date : ${currentDateStr}</td>
                  </tr>
                </table>
              </th>
            </tr>
            <tr>
              <th style="width: 6%; text-align: center;">SL</th>
              <th style="width: 16%; text-align: left;">BUYER</th>
              <th style="width: 32%; text-align: left;">STYLE NO</th>
              <th style="width: 34%; text-align: left;">PROCESS / TYPE</th>
              <th style="width: 12%; text-align: right;">RATE (TK)</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml.length > 0 ? rowsHtml : `
              <tr>
                <td colSpan="5" style="text-align:center; padding: 20px; font-size: 9pt;">কোনো পিস রেট ডাটা পাওয়া যায়নি</td>
              </tr>
            `}
          </tbody>
        </table>
      </body>
      </html>
    `;

    const pdfBuffer = await renderHtmlToPdfBuffer(htmlContent, {
      format: 'A4',
      printBackground: true,
      displayHeaderFooter: true,
      headerTemplate: '<div></div>',
      footerTemplate: `
        <div style="width: 100%; padding: 0 10mm 4mm 10mm; font-family: Arial, Helvetica, sans-serif; font-size: 8pt; color: #000; display: flex; justify-content: space-between; align-items: flex-end; box-sizing: border-box;">
          <div style="border-top: 1px solid #000; width: 95px; text-align: center; padding-top: 3px;">Prepared By</div>
          <div style="border-top: 1px solid #000; width: 95px; text-align: center; padding-top: 3px;">In-Charge</div>
          <div>Page <span class="pageNumber"></span> of <span class="totalPages"></span></div>
          <div style="border-top: 1px solid #000; width: 95px; text-align: center; padding-top: 3px;">Manager</div>
          <div style="border-top: 1px solid #000; width: 95px; text-align: center; padding-top: 3px;">Authorized By</div>
        </div>
      `,
      margin: { top: '12mm', right: '10mm', bottom: '22mm', left: '10mm' }
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Length', pdfBuffer.length);
    res.setHeader('Content-Disposition', `inline; filename="SECTION_PIECE_RATE_SHEET.pdf"`);
    res.end(pdfBuffer);
  } catch (err) {
    console.error('Puppeteer Piece Rate Sheet PDF error:', err);
    res.status(500).json({ message: err.message });
  }
};

// 7. Buyer Order PDF Exporter (Without Color)
exports.generateBuyerOrderPdf = async (req, res) => {
  let browser = null;
  try {
    const { buyer_id, section_id, style_id } = req.query;
    const where = {};

    if (buyer_id && buyer_id !== 'All') where.buyer_id = parseInt(buyer_id);
    if (section_id && section_id !== 'All') where.section_id = parseInt(section_id);
    if (style_id && style_id !== 'All') where.style_id = parseInt(style_id);
    if (req.unitId) where.unit_id = req.unitId;
    if (req.unitId) where.unit_id = req.unitId;

    const { companyName, companyAddress } = await getCompanyHeaderInfo(req.unitId);

    const list = await prisma.buyerOrder.findMany({
      where,
      include: {
        section: { select: { name: true } },
        buyer: { select: { name: true } },
        style: { select: { style_no: true } },
        process: { select: { process_name: true } }
      },
      orderBy: { id: 'desc' }
    });

    const totalOrderQty = list.reduce((acc, curr) => acc + curr.order_quantity, 0);
    const totalYarnReceived = list.reduce((acc, curr) => acc + (curr.yarn_received || 0), 0);
    const totalBalance = list.reduce((acc, curr) => acc + Math.max(0, curr.order_quantity - (curr.yarn_received || 0)), 0);
    const currentDateStr = new Date().toLocaleDateString('en-GB');

    const rowsHtml = list.map((item, index) => {
      const balance = Math.max(0, item.order_quantity - (item.yarn_received || 0));
      return `
        <tr>
          <td style="border: 1px solid #000; padding: 5px 6px; text-align: center; font-size: 8pt;">${index + 1}</td>
          <td style="border: 1px solid #000; padding: 5px 6px; font-size: 8pt;">${item.buyer?.name || '—'}</td>
          <td style="border: 1px solid #000; padding: 5px 6px; font-size: 8pt;">${item.section?.name || '—'}</td>
          <td style="border: 1px solid #000; padding: 5px 6px; font-size: 8pt; font-weight: bold;">${item.style?.style_no || '—'}</td>
          <td style="border: 1px solid #000; padding: 5px 6px; font-size: 8pt;">${item.process?.process_name || '—'}</td>
          <td style="border: 1px solid #000; padding: 5px 6px; text-align: right; font-size: 8pt; font-weight: bold;">${Number(item.order_quantity).toLocaleString()}</td>
          <td style="border: 1px solid #000; padding: 5px 6px; text-align: right; font-size: 8pt;">${Number(item.yarn_received || 0).toLocaleString()}</td>
          <td style="border: 1px solid #000; padding: 5px 6px; text-align: right; font-size: 8pt; font-weight: bold;">${Number(balance).toLocaleString()}</td>
        </tr>
      `;
    }).join('');

    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>BUYER ORDER REPORT - ${companyName}</title>
        <style>
          @page {
            size: A4 landscape;
            margin: 12mm 10mm 12mm 10mm;
          }
          body {
            font-family: Arial, Helvetica, sans-serif;
            color: #000;
            background: #fff;
            margin: 0;
            padding: 10px;
          }
          .header {
            text-align: center;
            margin-bottom: 12px;
          }
          .company-name {
            font-size: 15pt;
            font-weight: bold;
            margin-bottom: 3px;
          }
          .company-address {
            font-size: 9pt;
            margin-bottom: 14px;
          }
          .sheet-title-box {
            display: inline-block;
            border: 1.5px solid #000;
            padding: 5px 28px;
            font-size: 11pt;
            font-weight: bold;
            letter-spacing: 0.8px;
          }
          .meta-table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 15px;
            margin-bottom: 10px;
            font-size: 9.5pt;
            font-weight: bold;
          }
          table.data-table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 0;
          }
          table.data-table thead {
            display: table-header-group;
          }
          table.data-table tr {
            page-break-inside: avoid;
            break-inside: avoid;
          }
          table.data-table th {
            border: 1.5px solid #000;
            padding: 6px 6px;
            font-size: 8pt;
            font-weight: bold;
            text-transform: uppercase;
            background-color: #fff;
          }
          table.data-table td {
            border: 1px solid #000;
            padding: 5px 6px;
          }
          .total-row td {
            border: 1.5px solid #000;
            font-weight: bold;
            font-size: 8.5pt;
          }
          .footer-signs {
            margin-top: 80px;
            width: 100%;
            display: flex;
            justify-content: space-between;
            font-size: 8.5pt;
            font-weight: bold;
          }
          .sign-line {
            border-top: 1px solid #000;
            width: 120px;
            text-align: center;
            padding-top: 4px;
          }
          .page-num {
            text-align: center;
            margin-top: 15px;
            font-size: 8pt;
          }
        </style>
      </head>
      <body>
        <div class="header">
          <div class="company-name">${companyName}</div>
          <div class="company-address">${companyAddress}</div>
          <div>
            <div class="sheet-title-box">BUYER ORDER REPORT</div>
          </div>
        </div>

        <table class="meta-table">
          <tr>
            <td style="text-align: left; width: 33%;">Total Orders : ${list.length}</td>
            <td style="text-align: center; width: 34%;">Total Order Qty : ${totalOrderQty.toLocaleString()} pcs</td>
            <td style="text-align: right; width: 33%;">Date : ${currentDateStr}</td>
          </tr>
        </table>

        <table class="data-table">
          <thead>
            <tr>
              <th style="width: 5%; text-align: center;">SL</th>
              <th style="width: 18%; text-align: left;">BUYER</th>
              <th style="width: 14%; text-align: left;">SECTION</th>
              <th style="width: 15%; text-align: left;">STYLE NO</th>
              <th style="width: 20%; text-align: left;">PROCESS</th>
              <th style="width: 10%; text-align: right;">ORDER QTY</th>
              <th style="width: 10%; text-align: right;">YARN RECV</th>
              <th style="width: 8%; text-align: right;">BALANCE</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml.length > 0 ? rowsHtml : `
              <tr>
                <td colSpan="8" style="text-align:center; padding: 20px; font-size: 9pt;">কোনো বায়ার অর্ডার ডাটা পাওয়া যায়নি</td>
              </tr>
            `}
            <tr class="total-row">
              <td colSpan="5" style="text-align: right; padding: 5px;">Total :</td>
              <td style="text-align: right; padding: 5px;">${totalOrderQty.toLocaleString()}</td>
              <td style="text-align: right; padding: 5px;">${totalYarnReceived.toLocaleString()}</td>
              <td style="text-align: right; padding: 5px;">${totalBalance.toLocaleString()}</td>
            </tr>
          </tbody>
        </table>

        <div class="footer-signs">
          <div class="sign-line">Prepared By</div>
          <div class="sign-line">In-Charge</div>
          <div class="sign-line">Manager</div>
          <div class="sign-line">Authorized By</div>
        </div>

        <div class="page-num">Page 1 of 1</div>
      </body>
      </html>
    `;

    const pdfBuffer = await renderHtmlToPdfBuffer(htmlContent, {
      format: 'A4',
      landscape: true,
      printBackground: true,
      margin: { top: '12mm', right: '10mm', bottom: '12mm', left: '10mm' }
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Length', pdfBuffer.length);
    res.setHeader('Content-Disposition', `inline; filename="BUYER_ORDER_REPORT.pdf"`);
    res.end(pdfBuffer);
  } catch (err) {
    console.error('Puppeteer Buyer Order PDF error:', err);
    res.status(500).json({ message: err.message });
  }
};

// 8. Production Report Data (JSON)
exports.getProductionReport = async (req, res) => {
  try {
    const { section_id, style_id, startDate, endDate } = req.query;
    const where = {};

    if (section_id && section_id !== 'All') where.section_id = parseInt(section_id);
    if (style_id && style_id !== 'All') where.style_id = parseInt(style_id);
    if (startDate || endDate) {
      where.production_date = {};
      if (startDate) where.production_date.gte = new Date(startDate);
      if (endDate) where.production_date.lte = new Date(`${endDate}T23:59:59.999Z`);
    }

    if (req.unitId) {
      where.unit_id = req.unitId;
    }

    const list = await prisma.production.findMany({
      where,
      include: {
        section: { select: { name: true } },
        style: { select: { style_no: true, buyer: { select: { name: true } } } },
        process: { select: { process_name: true } },
        employee: { select: { id: true, card_no: true, name: true } }
      },
      orderBy: { id: 'desc' }
    });

    const totalQty = list.reduce((acc, curr) => acc + curr.quantity, 0);

    res.json({
      summary: {
        totalEntries: list.length,
        totalQty
      },
      data: list.map(item => ({
        ...item,
        card_no: item.employee?.card_no || String(item.card_no_id),
        emp_name: item.employee?.name || null,
        section_name: item.section?.name || '—',
        style_no: item.style?.style_no || '—',
        buyer_name: item.style?.buyer?.name || '—',
        process_name: item.process?.process_name || '—'
      }))
    });
  } catch (err) {
    console.error('Error generating production report:', err);
    res.status(500).json({ message: err.message });
  }
};

// 9. Buyer Order Report Data (JSON)
exports.getBuyerOrderReport = async (req, res) => {
  try {
    const { buyer_id, section_id, style_id } = req.query;
    const where = {};

    if (buyer_id && buyer_id !== 'All') where.buyer_id = parseInt(buyer_id);
    if (section_id && section_id !== 'All') where.section_id = parseInt(section_id);
    if (style_id && style_id !== 'All') where.style_id = parseInt(style_id);
    if (req.unitId) where.unit_id = req.unitId;

    const list = await prisma.buyerOrder.findMany({
      where,
      include: {
        section: { select: { name: true } },
        buyer: { select: { name: true } },
        style: { select: { style_no: true } },
        process: { select: { process_name: true } }
      },
      orderBy: { id: 'desc' }
    });

    const totalOrderQty = list.reduce((acc, curr) => acc + curr.order_quantity, 0);
    const totalYarnReceived = list.reduce((acc, curr) => acc + (curr.yarn_received || 0), 0);

    res.json({
      summary: {
        totalOrders: list.length,
        totalOrderQty,
        totalYarnReceived
      },
      data: list.map(item => ({
        ...item,
        section_name: item.section?.name || '—',
        buyer_name: item.buyer?.name || '—',
        style_no: item.style?.style_no || '—',
        process_name: item.process?.process_name || '—'
      }))
    });
  } catch (err) {
    console.error('Error generating buyer order report:', err);
    res.status(500).json({ message: err.message });
  }
};
