import { monthlyMgmtHtml } from './monthly-mgmt-view.js?v=20261221t10';
import { esc } from '../../core/ui.js?v=20261221t10';

// Render the same authorized figures, excluding the snapshot history and controls.
export function reportDocument(state) {
  const template = document.createElement('template');
  template.innerHTML = monthlyMgmtHtml(state, true);
  const report = template.content;
  for (const node of report.querySelectorAll('button[aria-pressed="true"]')) node.replaceWith(node.textContent);
  for (const node of report.querySelectorAll('.jh-plan__bar,button')) node.remove();
  for (const node of report.querySelectorAll('a')) node.replaceWith(node.textContent);
  // Repeat project names so the ten-column figures remain readable on portrait paper.
  const results = report.querySelector('table');
  if (results?.tHead?.rows[0]?.cells.length === 10) {
    const parts = [['청구·지급 및 원가', [0,1,2,3,6]], ['원가 구성 및 수익성', [0,4,5,7,8,9]]];
    for (const [label, columns] of parts) {
      const table = results.cloneNode(true);
      table.createCaption().textContent = label;
      for (const row of table.rows) {
        Array.from(row.cells).forEach((cell,index) => { if (!columns.includes(index)) cell.remove(); });
      }
      results.before(table);
    }
    results.remove();
  }
  const title = esc(state.ym) + ' 월간 보고서';
  const analysis = report.querySelector('.mm-analysis');
  const heading = document.createElement('header');
  heading.innerHTML = '<b>JH SOLUTIONS</b><h1>' + title + ' · 추이 및 원가</h1>';
  analysis.prepend(heading);
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<title>JH SOLUTIONS · ${title}</title><style>
@page {size:A4 portrait;margin:12mm 10mm}
* {box-sizing:border-box}
body {margin:0 auto;padding:32px;max-width:1250px;font:14px/1.55 "Malgun Gothic",sans-serif;color:#192d44;font-variant-numeric:tabular-nums}
header {display:flex;align-items:center;justify-content:space-between;color:#195da6;border-bottom:2px solid;padding-bottom:8px}
h1 {font-size:1.45em;margin:0} h3 {margin:0 0 .65em;font-size:1.15em;break-after:avoid}
.jh-card {margin-top:6mm}
.mm-analysis {margin-top:12mm}
table + table {margin-top:4mm}
caption {text-align:left;color:#165799;font-weight:700;padding:3px 0;break-after:avoid}
.jh-panel__head {break-after:avoid}
th:first-child {width:23%}
table {border-collapse:collapse;width:100%;font-size:.9em;margin:6px 0}
th,td {padding:4px;border-bottom:1px solid #cbd7e4;text-align:left;overflow-wrap:anywhere}
th {background:#eaf2fb;color:#164875} tr,.jh-plan__sumcell {break-inside:avoid}
.jh-plan__num {text-align:right} .jh-field__hint {font-size:.9em;color:#475971}
.jh-plan__sum {display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin:6px 0}
.jh-plan__sumcell {border:1px solid #cbd7e4;padding:7px;display:grid}
.jh-plan__sumcell strong {font-size:1.15em} [data-tone=neg],[data-tone=warn],.jh-alert {color:#9b381e}
.jh-plan__chip {margin-left:4px;font-size:.88em}
@media print {.mm-analysis{break-before:page;margin-top:0}.mm-analysis .jh-card{break-inside:avoid}header,caption,thead{break-after:avoid}body{padding:0;font-size:9pt;line-height:1.4}th,td{padding:3px}thead{display:table-header-group}tfoot{display:table-row-group}}
</style></head><body><header><b>JH SOLUTIONS</b><h1>${title}</h1></header>${template.innerHTML}</body></html>`;
}
