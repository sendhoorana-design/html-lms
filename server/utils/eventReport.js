// PDF report for Events (bug hunt): front page, evaluation page (per question, per bug) and the
// student's submitted code for every question. Reuses the letterhead/table helpers of reportPdf.
const { letterhead, drawRow, rowHeight, fmtDate, fmt, COURSE, M } = require('./reportPdf');

const b = 'Times-Bold';
const HEAD = '#D9E2F3';

function frontPage(doc, d) {
  doc.addPage();
  const W = doc.page.width - 2 * M;
  letterhead(doc, 'Event Report – Evaluation Result');
  const L = Math.round(W * 0.2);
  let y = doc.y + 4;
  const reg = d.student.register_no || d.student.username;
  const rows = [
    [{ text: 'Department', w: L, font: b }, { text: COURSE.department, w: W - L }],
    [{ text: 'Programme:', w: L, font: b }, { text: COURSE.programme, w: W * 0.28 }, { text: 'Semester:', w: W * 0.14, font: b }, { text: COURSE.semester, w: W * 0.12 }, { text: 'AY:', w: W * 0.08, font: b }, { text: COURSE.ay, w: W - L - W * 0.62 }],
    [{ text: 'Faculty Handling:', w: L, font: b }, { text: d.faculty || COURSE.faculty, w: W - L }],
    [{ text: 'Course Code & Title:', w: L, font: b }, { text: COURSE.course, w: W - L }],
    [{ text: 'Event:', w: L, font: b }, { text: d.event.title, w: W * 0.44 }, { text: 'Type:', w: W * 0.1, font: b }, { text: 'Bug Hunt (find & fix errors)', w: W * 0.26 }],
    [{ text: 'Time allowed:', w: L, font: b }, { text: `${d.event.time_limit_minutes || 60} Minutes`, w: W * 0.3 }, { text: 'Questions:', w: W * 0.14, font: b }, { text: String(d.event.questions.length), w: W - L - W * 0.44 }],
    [{ text: 'Student Name & Register No.:', w: L, font: b }, { text: `${d.student.full_name}  –  ${reg}`, w: W - L, font: b }],
    [{ text: 'Class:', w: L, font: b }, { text: d.student.section || '—', w: W * 0.3 }, { text: 'Submitted On:', w: W * 0.16, font: b }, { text: fmtDate(d.attempt.submitted_at), w: W - L - W * 0.46 }],
    [{ text: 'Marks Obtained:', w: L, font: b, fill: '#E9EEF7' }, { text: `${fmt(d.attempt.score)} / ${d.attempt.max_score}`, w: W - L, font: b, fill: '#E9EEF7' }]
  ];
  rows.forEach((r) => { y += drawRow(doc, r, y, 10); });
  doc.font('Times-Italic').fontSize(9.5).fillColor('#333')
    .text('Each question contains 2 bugs; 1 mark is awarded for every bug correctly fixed. Evaluation is automatic (static checks on the submitted code).', M, y + 10, { width: W });
}

function evaluationPage(doc, d) {
  doc.addPage();
  const W = doc.page.width - 2 * M;
  letterhead(doc, 'Evaluation – Question-wise Result');
  const reg = d.student.register_no || d.student.username;
  doc.font('Times-Roman').fontSize(10).fillColor('#000').text(`${d.student.full_name} (${reg})  |  ${d.event.title}`, M, doc.y, { width: W });
  let y = doc.y + 8;
  const cw = [W * 0.06, W * 0.22, W * 0.40, W * 0.10, W * 0.11, W * 0.11];
  const head = () => {
    y += drawRow(doc, [
      { text: 'Q.No', w: cw[0], font: b, align: 'center', fill: HEAD }, { text: 'Question', w: cw[1], font: b, fill: HEAD },
      { text: 'Bugs (Yes = fixed, No = not fixed)', w: cw[2], font: b, fill: HEAD }, { text: 'Fixed', w: cw[3], font: b, align: 'center', fill: HEAD },
      { text: 'Max', w: cw[4], font: b, align: 'center', fill: HEAD }, { text: 'Awarded', w: cw[5], font: b, align: 'center', fill: HEAD }
    ], y, 10);
  };
  head();
  d.event.questions.forEach((q, i) => {
    const r = (d.attempt.results || [])[i] || { bugs: [], marks: 0, max: (q.bugs || []).length };
    const bugs = (r.bugs || []).map((x, k) => `${x.passed ? 'Yes' : 'No'} – Bug ${k + 1}: ${x.label}`).join('\n');
    const cells = [
      { text: String(i + 1), w: cw[0], align: 'center' }, { text: q.title, w: cw[1] }, { text: bugs, w: cw[2] },
      { text: String(r.marks), w: cw[3], align: 'center' }, { text: String(r.max), w: cw[4], align: 'center' }, { text: String(r.marks), w: cw[5], align: 'center', font: b }
    ];
    if (y + rowHeight(doc, cells, 9.5) > doc.page.height - M - 14) { doc.addPage(); letterhead(doc, 'Evaluation – Question-wise Result (contd.)'); y = doc.y + 4; head(); }
    y += drawRow(doc, cells, y, 9.5);
  });
  y += drawRow(doc, [
    { text: '', w: cw[0] }, { text: 'TOTAL', w: cw[1], font: b }, { text: '', w: cw[2] }, { text: '', w: cw[3] },
    { text: String(d.attempt.max_score), w: cw[4], font: b, align: 'center' }, { text: fmt(d.attempt.score), w: cw[5], font: b, align: 'center' }
  ], y, 10);
}

function codePages(doc, d) {
  const W = doc.page.width - 2 * M;
  const LH = 9.6; const numW = 30; const codeW = W - numW - 8;
  const byIdx = new Map((d.attempt.answers || []).map((a) => [a.q_index, a.code]));
  let y = 0;
  const startPage = (cont) => { doc.addPage(); letterhead(doc, `Submitted Code${cont ? ' (contd.)' : ''}`); y = doc.y; };
  const header = (i, q, cont, r) => {
    doc.font(b).fontSize(10.5).fillColor('#000')
      .text(`Q${i + 1}. ${q.title}  |  ${d.student.full_name}  |  ${r.marks}/${r.max} marks${cont ? ' (contd.)' : ''}`, M, y, { width: W });
    y = doc.y + 4;
  };
  d.event.questions.forEach((q, i) => {
    const r = (d.attempt.results || [])[i] || { marks: 0, max: (q.bugs || []).length };
    if (i === 0 || y + 60 > doc.page.height - M - 14) startPage(i > 0); else y += 12;
    header(i, q, false, r);
    const lines = String(byIdx.get(i) || '').replace(/\t/g, '  ')
      .replace(/[^\x20-\x7E -ÿ–—‘’“”•…\r\n]/g, '?').split(/\r?\n/);
    doc.font('Courier').fontSize(8);
    const maxChars = Math.floor(codeW / doc.widthOfString('M'));
    lines.forEach((line, n) => {
      const parts = line.length ? line.match(new RegExp(`.{1,${maxChars}}`, 'g')) : [''];
      parts.forEach((part, k) => {
        if (y + LH > doc.page.height - M - 14) { startPage(true); header(i, q, true, r); doc.font('Courier').fontSize(8); }
        doc.font('Courier').fontSize(8).fillColor('#777').text(k === 0 ? String(n + 1) : '', M, y, { width: numW, align: 'right', lineBreak: false });
        doc.fillColor('#000').text(part, M + numW + 8, y, { width: codeW, lineBreak: false });
        y += LH;
      });
    });
  });
}

// d = { student:{full_name,username,register_no,section}, faculty, event:{title,time_limit_minutes,questions},
//       attempt:{score,max_score,results,answers,submitted_at} }
function addEventReport(doc, d) {
  frontPage(doc, d);
  evaluationPage(doc, d);
  codePages(doc, d);
}

// Score list for a whole class/event: rows = [{reg_no, full_name, section, status, score, max, submitted_at}]
function addEventScoreList(doc, rows, title) {
  const W = (doc.page ? doc.page.width : 842) - 2 * M;
  const cw = [W * 0.07, W * 0.18, W * 0.33, W * 0.1, W * 0.12, W * 0.1, W * 0.1];
  let y;
  const newPage = (cont) => {
    doc.addPage(); letterhead(doc, `Score List – ${title}${cont ? ' (contd.)' : ''}`); y = doc.y + 2;
    y += drawRow(doc, [
      { text: 'S.No', w: cw[0], font: b, align: 'center', fill: HEAD }, { text: 'Register Number', w: cw[1], font: b, fill: HEAD },
      { text: 'Student Name', w: cw[2], font: b, fill: HEAD }, { text: 'Class', w: cw[3], font: b, align: 'center', fill: HEAD },
      { text: 'Status', w: cw[4], font: b, fill: HEAD }, { text: 'Marks', w: cw[5], font: b, align: 'center', fill: HEAD },
      { text: 'Max', w: cw[6], font: b, align: 'center', fill: HEAD }
    ], y, 9.5, 17);
  };
  newPage(false);
  rows.forEach((r, i) => {
    const cells = [
      { text: String(i + 1), w: cw[0], align: 'center' }, { text: r.reg_no || '', w: cw[1] }, { text: r.full_name, w: cw[2] },
      { text: (r.section || '').replace(/^CSE\s*/i, ''), w: cw[3], align: 'center' }, { text: r.status === 'submitted' ? 'Submitted' : 'In progress', w: cw[4] },
      { text: r.status === 'submitted' ? String(r.score) : '—', w: cw[5], align: 'center', font: b }, { text: String(r.max), w: cw[6], align: 'center' }
    ];
    if (y + rowHeight(doc, cells, 9.5, 17) > doc.page.height - M - 10) newPage(true);
    y += drawRow(doc, cells, y, 9.5, 17);
  });
}

module.exports = { addEventReport, addEventScoreList };
