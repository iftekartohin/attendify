// Beautiful hand-built attendance PDF (no extra dependency).
// A4 landscape (room for Student ID + name + email), teal/amber identity,
// header, alternating rows, defaulter (<75%) highlighting, page footer.
// English labels only: built-in Helvetica cannot render Bangla glyphs,
// so non-Latin characters in names are replaced rather than broken.

const PAGE_W = 842;
const PAGE_H = 595;
const MARGIN = 42;
const CONTENT_W = PAGE_W - MARGIN * 2; // 758

const TEAL = '0.059 0.463 0.431'; // #0f766e
const TEAL_DARK = '0.075 0.306 0.302'; // #134e4a
const AMBER = '0.961 0.620 0.043'; // #f59e0b
const CREAM = '0.980 0.969 0.949';
const ROW_ALT = '0.937 0.980 0.969'; // soft teal tint
const RED_BG = '0.996 0.922 0.922';
const RED = '0.729 0.110 0.110';
const GREEN = '0.086 0.396 0.204';
const GREY = '0.49 0.45 0.38';
const DARK = '0.11 0.10 0.09';
const WHITE = '1 1 1';

const esc = (t) => String(t ?? '')
  .normalize('NFKD').replace(/[̀-ͯ]/g, '')
  .replace(/[^\x20-\x7E]/g, '?')
  .replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');

// Rough Helvetica text width for truncation / right alignment.
const textWidth = (t, size, bold = false) => String(t).length * size * (bold ? 0.56 : 0.52);
const truncate = (t, maxWidth, size, bold = false) => {
  let s = String(t ?? '');
  while (s.length > 1 && textWidth(s, size, bold) > maxWidth) s = s.slice(0, -1);
  return s === String(t ?? '') ? s : `${s.slice(0, -1)}...`;
};

const COLUMNS = [
  { key: 'index', label: '#', width: 28, align: 'center' },
  { key: 'studentId', label: 'Student ID', width: 85, align: 'left' },
  { key: 'name', label: 'Student name', width: 170, align: 'left' },
  { key: 'email', label: 'Email', width: 210, align: 'left' },
  { key: 'present', label: 'Present', width: 55, align: 'right' },
  { key: 'absent', label: 'Absent', width: 55, align: 'right' },
  { key: 'total', label: 'Total', width: 50, align: 'right' },
  { key: 'percentage', label: '%', width: 50, align: 'right' },
  { key: 'status', label: 'Status', width: 55, align: 'center' },
]; // widths sum to CONTENT_W (758)

function buildAttendancePdf({ course, teacherName, totalClasses, totalPeriods, students, dateRange, generatedAt }) {
  const rows = students.map((s, i) => ({
    index: String(i + 1),
    name: s.student?.name || '-',
    studentId: s.student?.studentId || '-',
    email: s.student?.email || '-',
    present: String(s.presentPeriods),
    absent: String(s.absentPeriods),
    total: String(totalPeriods),
    percentage: `${s.percentage}%`,
    status: totalPeriods === 0 ? '-' : (s.percentage < 75 ? 'Low' : 'Good'),
    defaulter: totalPeriods > 0 && s.percentage < 75,
  }));
  const avg = rows.length
    ? Math.round((students.reduce((sum, s) => sum + s.percentage, 0) / rows.length) * 100) / 100
    : 0;
  const defaulters = rows.filter((r) => r.defaulter).length;

  // Layout: page 1 has header + summary, later pages repeat table header.
  const ROW_H = 20;
  const firstPageRows = 13;
  const laterPageRows = 21;
  const pages = [];
  if (rows.length <= firstPageRows) pages.push(rows);
  else {
    pages.push(rows.slice(0, firstPageRows));
    for (let i = firstPageRows; i < rows.length; i += laterPageRows) {
      pages.push(rows.slice(i, i + laterPageRows));
    }
  }
  if (!pages.length) pages.push([]);

  const objects = [];
  const add = (body) => { objects.push(body); return objects.length; };
  const fontId = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const boldId = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');

  const pageIds = pages.map((pageRows, pi) => {
    const ops = [];
    const rect = (x, y, w, h, color) => ops.push(`${color} rg ${x} ${y} ${w} ${h} re f`);
    const text = (x, y, size, str, { bold = false, color = DARK } = {}) => {
      ops.push(`BT /${bold ? 'F2' : 'F1'} ${size} Tf ${color} rg ${x} ${y} Td (${esc(str)}) Tj ET`);
    };
    const rightText = (rightX, y, size, str, opts = {}) => {
      text(rightX - textWidth(str, size, opts.bold), y, size, str, opts);
    };
    const centerText = (cx, y, size, str, opts = {}) => {
      text(cx - textWidth(str, size, opts.bold) / 2, y, size, str, opts);
    };

    let y = PAGE_H - MARGIN;
    if (pi === 0) {
      // Header band
      rect(0, PAGE_H - 92, PAGE_W, 92, TEAL_DARK);
      rect(0, PAGE_H - 98, PAGE_W, 6, AMBER);
      text(MARGIN, PAGE_H - 48, 24, 'Attendify', { bold: true, color: WHITE });
      text(MARGIN, PAGE_H - 68, 11, 'Smart Campus Platform - Attendance Report', { color: '0.80 0.95 0.90' });
      rightText(PAGE_W - MARGIN, PAGE_H - 48, 13, course.courseCode, { bold: true, color: WHITE });
      rightText(PAGE_W - MARGIN, PAGE_H - 68, 10, `Generated: ${generatedAt}`, { color: '0.80 0.95 0.90' });

      y = PAGE_H - 128;
      text(MARGIN, y, 16, truncate(`${course.courseCode} - ${course.courseName}`, CONTENT_W, 16, true), { bold: true, color: TEAL_DARK });
      y -= 20;
      text(MARGIN, y, 10.5, `Teacher: ${teacherName || '-'}`, { color: GREY });
      rightText(PAGE_W - MARGIN, y, 10.5, dateRange ? `Class days: ${dateRange}` : 'Class days: -', { color: GREY });
      y -= 16;
      text(MARGIN, y, 9, 'One scan credits the full periods of that day (2-period day = 2 attendances). Late counts as present.', { color: GREY });

      // Summary cards
      y -= 58;
      const cards = [
        ['Students', String(rows.length)],
        ['Class days / periods', `${totalClasses} / ${totalPeriods}`],
        ['Average attendance', `${avg}%`],
        ['Below 75%', String(defaulters)],
      ];
      const cardW = (CONTENT_W - 18) / 4;
      cards.forEach(([label, value], i) => {
        const x = MARGIN + i * (cardW + 6);
        rect(x, y, cardW, 44, i === 3 && defaulters > 0 ? RED_BG : CREAM);
        rect(x, y + 41, cardW, 3, i === 3 && defaulters > 0 ? RED : TEAL);
        centerText(x + cardW / 2, y + 24, 15, value, { bold: true, color: i === 3 && defaulters > 0 ? RED : TEAL_DARK });
        centerText(x + cardW / 2, y + 10, 8, label, { color: GREY });
      });
      y -= 18;
    } else {
      text(MARGIN, y - 6, 13, `Attendance Report - ${course.courseCode} (continued)`, { bold: true, color: TEAL_DARK });
      y -= 34;
    }

    // Table header
    const headerY = y - 22;
    rect(MARGIN, headerY, CONTENT_W, 22, TEAL);
    let x = MARGIN;
    COLUMNS.forEach((col) => {
      const label = col.key === 'present' ? 'Present' : col.label;
      if (col.align === 'right') rightText(x + col.width - 8, headerY + 7, 9, label, { bold: true, color: WHITE });
      else if (col.align === 'center') centerText(x + col.width / 2, headerY + 7, 9, label, { bold: true, color: WHITE });
      else text(x + 8, headerY + 7, 9, label, { bold: true, color: WHITE });
      x += col.width;
    });
    // Sub-labels for period columns

    let rowY = headerY;
    if (!pageRows.length) {
      rowY -= ROW_H;
      rect(MARGIN, rowY, CONTENT_W, ROW_H, CREAM);
      centerText(PAGE_W / 2, rowY + 6, 10, 'No students enrolled yet.', { color: GREY });
    }
    pageRows.forEach((row, ri) => {
      rowY -= ROW_H;
      if (row.defaulter) rect(MARGIN, rowY, CONTENT_W, ROW_H, RED_BG);
      else if (ri % 2 === 1) rect(MARGIN, rowY, CONTENT_W, ROW_H, ROW_ALT);
      let cx = MARGIN;
      COLUMNS.forEach((col) => {
        const value = truncate(row[col.key], col.width - 14, 9.5, col.key === 'percentage');
        const opts = {
          bold: col.key === 'percentage' || col.key === 'status',
          color: col.key === 'percentage' || col.key === 'status'
            ? (row.defaulter ? RED : GREEN)
            : DARK,
        };
        if (col.align === 'right') rightText(cx + col.width - 8, rowY + 6, 9.5, value, opts);
        else if (col.align === 'center') centerText(cx + col.width / 2, rowY + 6, 9.5, value, opts);
        else text(cx + 8, rowY + 6, 9.5, value, opts);
        cx += col.width;
      });
    });

    // Legend + footer
    if (pi === pages.length - 1) {
      text(MARGIN, rowY - 22, 9, 'Present / Absent / Total are in periods.  Pink rows are below 75% attendance.', { color: GREY });
    }
    rect(0, 0, PAGE_W, 34, CREAM);
    text(MARGIN, 14, 9, 'Attendify - QR Code Based Smart Student Attendance', { color: GREY });
    rightText(PAGE_W - MARGIN, 14, 9, `Page ${pi + 1} of ${pages.length}`, { color: GREY });

    const stream = ops.join('\n');
    const contentId = add(`<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`);
    return add(`<< /Type /Page /Parent PAGES_ID /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Contents ${contentId} 0 R /Resources << /Font << /F1 ${fontId} 0 R /F2 ${boldId} 0 R >> >> >>`);
  });

  const pagesId = add(`<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`);
  const catalogId = add(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`);
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((body, i) => {
    offsets.push(Buffer.byteLength(pdf, 'binary'));
    pdf += `${i + 1} 0 obj\n${body.replace('PAGES_ID', `${pagesId} 0 R`)}\nendobj\n`;
  });
  const xrefAt = Buffer.byteLength(pdf, 'binary');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i += 1) pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefAt}\n%%EOF`;
  return Buffer.from(pdf, 'binary');
}

module.exports = { buildAttendancePdf };
