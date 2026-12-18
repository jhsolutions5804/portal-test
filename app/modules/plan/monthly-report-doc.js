import { monthlyMgmtHtml } from './monthly-mgmt-view.js?v=20261218t2';
import { esc } from '../../core/ui.js?v=20261218t2';

// Render the same authorized figures, excluding the snapshot history and controls.
export function reportDocument(state) {
  const template = document.createElement('template');
  template.innerHTML = monthlyMgmtHtml({ ...state, mgmt: null });
  const report = template.content;
  for (const node of report.querySelectorAll('button[aria-pressed="true"]')) node.replaceWith(node.textContent);
  for (const node of report.querySelectorAll('.jh-plan__bar,button')) node.remove();
  for (const node of report.querySelectorAll('a')) node.replaceWith(node.textContent);
  const title = esc(state.ym) + ' 월간 보고서';
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<title>JH SOLUTIONS · ${title}</title><style>
@page {size:A4 landscape;margin:12mm}
* {box-sizing:border-box}
body {margin:0 auto;padding:32px;max-width:1250px;font:14px/1.55 "Malgun Gothic",sans-serif;color:#192d44;font-variant-numeric:tabular-nums}
header {display:flex;align-items:center;justify-content:space-between;color:#195da6;border-bottom:2px solid;padding-bottom:8px}
h1 {font-size:1.45em;margin:0} h3 {margin:1em 0 .45em;font-size:1.15em;break-after:avoid}
table {border-collapse:collapse;width:100%;font-size:.9em;margin:6px 0}
th,td {padding:5px;border-bottom:1px solid #cbd7e4;text-align:left;overflow-wrap:anywhere}
th {background:#eaf2fb;color:#164875} tr,.jh-plan__sumcell {break-inside:avoid}
.jh-plan__num {text-align:right} .jh-field__hint {font-size:.9em;color:#475971}
.jh-plan__sum {display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin:6px 0}
.jh-plan__sumcell {border:1px solid #cbd7e4;padding:7px;display:grid}
.jh-plan__sumcell strong {font-size:1.15em} [data-tone=neg],[data-tone=warn],.jh-alert {color:#9b381e}
.jh-plan__chip {margin-left:4px;font-size:.88em}
@media print {body{padding:0;font-size:9pt}thead{display:table-header-group}tfoot{display:table-row-group}}
</style></head><body><header><b>JH SOLUTIONS</b><h1>${title}</h1></header>${template.innerHTML}</body></html>`;
}
