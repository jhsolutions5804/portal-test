/* 영업기획 월간 보고서 경영 층 화면(대기열 1-2-8, 대표님 2026-10-22 ㅇㅇ) — 순수 HTML(저장·호출 없음). 시험: tests/plan-monthly-mgmt-view.test.mjs · 계산: monthly-mgmt.js · 틀: closing-view.js(같은 CSS 클래스).
 * st = { ym, rows(monthRows), totals(monthTotals), srv: { state: 'loading'|'ok'|'error'|'denied', notes } }. 영업기획 모듈 전체가 관리자 전용이라(manifest perm) 별도 권한 코드는 없다.
 * 원칙: 모르는 값은 숫자로 꾸미지 않고 이유를 보인다(마진율·수율이 null 이면 "—"와 이유). 매출 기준 = 완결 청구(1-2-3-a). 공통비는 반영하지 않는다(프로젝트 화면의 공통비 반영 이익에서 본다). */
import { esc } from '../../core/ui.js?v=20261221t10';
import { won, card, chip } from './ui.js?v=20261221t10';
const isO = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const fin = (v) => typeof v === 'number' && Number.isFinite(v);
const lb = (t) => ' data-label="' + esc(t) + '"'; // 폰 폭에서 표 행이 카드로 바뀔 때 칸 앞에 붙는 글자(CSS plan.css 의 jh-plan__table--cards) — 반드시 같은 열의 머리글과 같은 글자(시험이 모든 칸을 대조한다)
const tdA = (label, order) => lb(label) + ' style="order:' + order + '"'; // 추이 표: 폰 카드에서 이번 달이 맨 위에 오도록 월 칸의 표시 순서를 뒤집는다(PC 표 칸에는 효과 없음)
const money = (v) => (fin(v) ? won(v) : '—');
const pct = (v) => (fin(v) ? v.toFixed(1) + '%' : '—');
const ratio = (v) => (fin(v) ? v.toFixed(1) + '배' : '—');
const cell = (label, v, hint, tone) => '<div class="jh-plan__sumcell"><span class="jh-field__hint">' + esc(label) + '</span><strong' + (tone ? ' data-tone="' + tone + '"' : '') + '>' + v + '</strong>' + (hint ? '<span class="jh-field__hint">' + esc(hint) + '</span>' : '') + '</div>';
const why = (r, kind, loading) => { // 마진율·수율을 낼 수 없는 이유 — 숫자를 꾸미지 않고 사실을 적는다. 서버를 기다리는 중이면 "확인 못함"이 아니라 "불러오는 중"(곧 올 값을 못 찾았다고 오해하게 하지 않는다). 연결이 없으면 기다려도 안 오니 그대로
  if (r.status === 'nolink') return 'PJT 연결 없음'; if (r.status === 'nocost') return loading ? '원가 불러오는 중' : '원가 확인 못함';
  if (kind === 'margin') return fin(r.collected) && r.collected > 0 ? '' : '완결 청구 없음'; if (kind === 'yield') return !(fin(r.collected) && r.collected > 0) ? '완결 청구 없음' : (fin(r.ownLabor) && r.ownLabor > 0 ? '' : '노무 없음'); return '';
};
const metric = (r, kind, loading) => { const v = kind === 'margin' ? r.margin : r.laborYield; if (fin(v)) return kind === 'margin' ? pct(v) : ratio(v); const w = why(r, kind, loading); return '<span class="jh-field__hint">— ' + esc(w) + '</span>'; };
/* 누적 마진율(그 달까지 누계) - 마진율을 낼 수 없는 이유를 같은 방식으로 적는다 */
const cumWhy = (c, r, loading) => { if (r.status === 'nolink') return 'PJT 연결 없음'; if (r.status === 'nocost' || !isO(c) || c.status !== 'ok') return loading ? '원가 불러오는 중' : '원가 확인 못함'; return fin(c.collected) && c.collected > 0 ? '' : '누계 완결 없음'; };
/* 월 행이 연결 없음·원가 확인 못함이거나 서버가 ok 가 아니면 cum 에 값이 남아 있어도 그리지 않는다(컨트롤러도 비우지만 화면이 한 번 더 막는다 — 원가를 모르는 채 시점이 어긋난 숫자가 부풀려 나가지 않게) */
const cumMetric = (c, r, loading, srvOk) => (srvOk && r.status === 'ok' && isO(c) && c.status === 'ok' && fin(c.margin) ? pct(c.margin) : '<span class="jh-field__hint">— ' + esc(cumWhy(c, r, loading)) + '</span>');
const chips = (r, loading) => (r.status === 'nolink' ? chip('PJT 연결 없음', 'amber') : r.status === 'nocost' && !loading ? chip('원가 확인 못함', 'amber') : '') + (r.restated === true ? chip('전달 값 정정됨', 'amber') : '');
/* 2단계 추이 카드(최근 6개월 프로젝트 × 월) — 서버 byMonth(월별 값)로 만든 행렬을 그린다. 지표 전환(마진율 ↔ 노무 수율)은 서버를 부르지 않는다. 모르는 값은 "—"와 이유(title), 음수 마진은 붉게(data-tone="neg"), 합계는 원가를 모르는 프로젝트가 있으면 비운다 */
const monthNum = (ym) => String(ym).length === 7 ? Number(String(ym).slice(5)) + '월' : '';
const cellWhy = (c, metric) => { if (c.status === 'nolink') return 'PJT 연결 없음'; if (c.status === 'nocost') return '원가 확인 못함'; if (!(fin(c.collected) && c.collected > 0)) return '완결 청구 없음'; return metric === 'yield' && !(fin(c.ownLabor) && c.ownLabor > 0) ? '노무 없음' : ''; };
const trendCell = (c, metric, label, order) => { const v = metric === 'yield' ? c.laborYield : c.margin; if (fin(v)) return '<td class="jh-plan__num"' + tdA(label, order) + (metric === 'margin' && v < 0 ? ' data-tone="neg"' : '') + '>' + (metric === 'yield' ? ratio(v) : pct(v)) + '</td>'; const w = cellWhy(c, metric); return '<td class="jh-plan__num"' + tdA(label, order) + (w ? ' title="' + esc(w) + '"' : '') + '>—</td>'; };
const trendTotal = (t, metric, label, order) => { const v = metric === 'yield' ? t.laborYield : t.margin; const u = fin(t.unknown) ? t.unknown : 0; if (u > 0) return '<td class="jh-plan__num"' + tdA(label, order) + ' title="' + esc('원가를 모르는 프로젝트 ' + u + '개') + '">—</td>'; if (fin(v)) return '<td class="jh-plan__num"' + tdA(label, order) + (metric === 'margin' && v < 0 ? ' data-tone="neg"' : '') + '>' + (metric === 'yield' ? ratio(v) : pct(v)) + '</td>'; return '<td class="jh-plan__num"' + tdA(label, order) + ' title="완결 청구 없음">—</td>'; };
function trendCard(s) {
  const metric = s.metric === 'yield' ? 'yield' : 'margin'; const state = ['ok', 'loading', 'nodata', 'unavailable'].indexOf(s.trendState) >= 0 ? s.trendState : 'loading';
  const tgl = '<div class="jh-plan__line"><button type="button" class="jh-btn" data-variant="ghost" data-mm-act="metric:margin" aria-pressed="' + (metric === 'margin') + '">마진율</button><button type="button" class="jh-btn" data-variant="ghost" data-mm-act="metric:yield" aria-pressed="' + (metric === 'yield') + '">노무 수율</button></div>';
  const msg = (t) => '<div class="jh-plan__pad"><div class="jh-field__hint">' + esc(t) + '</div></div>';
  if (state === 'loading') return card('최근 6개월 추이', msg('월별 값을 불러오는 중입니다…'));
  if (state === 'nodata') return card('최근 6개월 추이', msg('서버가 아직 월별 값을 주지 않습니다(서버 업데이트 전). 위 표의 그 달 값은 정상입니다.'));
  if (state === 'unavailable') return card('최근 6개월 추이', msg('월별 값을 불러오지 못했습니다(원가를 확인할 수 없어 추이를 볼 수 없습니다).'));
  const t = isO(s.trend) ? s.trend : null; const months = t && Array.isArray(t.months) ? t.months.filter((m) => typeof m === 'string') : []; const rows = t && Array.isArray(t.rows) ? t.rows.filter((r) => isO(r) && Array.isArray(r.cells)) : []; const totals = t && Array.isArray(t.totals) ? t.totals : [];
  if (!t || !months.length) return card('최근 6개월 추이', msg('월별 값을 불러오는 중입니다…'));
  if (!rows.length) return card('최근 6개월 추이', msg('최근 ' + months.length + '개월에 청구도 원가도 없습니다(해당하는 프로젝트가 없습니다).'));
  const cur = typeof s.ym === 'string' ? s.ym : ''; const head = '<tr><th>프로젝트</th>' + months.map((m) => '<th class="jh-plan__num"' + (m === cur ? ' aria-current="date"' : '') + '>' + esc(monthNum(m)) + '</th>').join('') + '</tr>';
  const body = rows.map((r) => '<tr><td><a href="#/plan/projects/' + esc(r.id) + '">' + esc((r.code || '-') + (r.name ? ' ' + r.name : '')) + '</a> ' + (r.cells.some((c) => isO(c) && c.status === 'nolink') ? chip('PJT 연결 없음', 'amber') : '') + '</td>' + months.map((m, i) => trendCell(isO(r.cells[i]) ? r.cells[i] : {}, metric, monthNum(m), months.length - i)).join('') + '</tr>').join('');
  const foot = '<tr><td><strong>합계</strong></td>' + months.map((m, i) => trendTotal(isO(totals[i]) ? totals[i] : {}, metric, monthNum(m), months.length - i)).join('') + '</tr>';
  return card('최근 6개월 추이', '<div class="jh-plan__pad">' + tgl + '<div class="jh-plan__scroll"><table class="jh-plan__table jh-plan__table--cards"><thead>' + head + '</thead><tbody>' + body + foot + '</tbody></table></div><div class="jh-field__hint">그 달 완결 청구 기준, 월별 값은 서버가 준 그 달 값 그대로입니다(누계 차이가 아님). <span class="jh-plan__hover">칸에 마우스를 올리면 "—"의 이유가 보입니다.</span><span class="jh-plan__touch">"—" 칸 아래에 이유가 보입니다.</span></div></div>');
}
/* 3단계 원가 달성률 카드(누계, 선택한 달까지) — 목표 원가 = 견적 공급가액 × (1 − 목표 마진율), 달성률 = 실제 원가 ÷ 목표 원가(100% 이하 = 목표 원가 안). 색만으로 알리지 않는다("목표 안"·"초과" 글자). 모르는 값은 "—"와 이유, 서버 원가를 모르는 동안(loading·unavailable)은 ach 에 값이 남아 있어도 표를 그리지 않는다 */
const achWhy = (a) => (a.status === 'notarget' ? '목표 마진율 미입력' : a.status === 'badtarget' ? '목표 마진율이 100% 이상' : a.status === 'nolink' ? 'PJT 연결 없음' : a.status === 'nocost' ? '원가 확인 못함' : a.basis === 'budget' ? (a.over === true ? '실행예산 초과' : a.usingReserve === true ? '예비비 사용 중' : a.over === false ? '실행예산 안' : '—') : a.over === true ? '목표 원가 초과' : a.over === false ? '목표 안' : '—');
function achCard(s) {
  const state = ['ok', 'loading', 'unavailable'].indexOf(s.achState) >= 0 ? s.achState : 'loading'; const msg = (t) => '<div class="jh-plan__pad"><div class="jh-field__hint">' + esc(t) + '</div></div>';
  if (state === 'loading') return card('원가 달성률', msg('원가를 불러오는 중입니다…'));
  if (state === 'unavailable') return card('원가 달성률', msg('원가를 확인할 수 없어 달성률을 볼 수 없습니다(지급예정서만으로 계산하면 낮게 나와 목표 안으로 오해하게 됩니다).'));
  const rows = (Array.isArray(s.ach) ? s.ach : []).filter(isO);
  if (!rows.length) return card('원가 달성률', msg('견적이 있는 프로젝트가 없습니다(달성률은 견적 공급가액이 있어야 계산됩니다).'));
  /* 실행예산 기준 행(대기열 1-3-9 4단계): 기준 칸에 실행예산 rN / 목표 마진율을 구분 표기하고, 비목별 달성률을 프로젝트 이름 아래 작은 글씨로(초과는 글자로도 표시). 깨진 실행예산은 목표 마진율 기준 값으로 보이되 "실행예산 오류"를 붙인다 */
  const catHint = (a) => { if (a.basis !== 'budget' || !Array.isArray(a.byCat)) return ''; const parts = a.byCat.filter((c) => c.cat !== 'reserve').map((c) => esc(c.label) + ' ' + (fin(c.rate) ? c.rate + '%' : '—') + (c.over === true ? '(초과)' : '')); const res = a.byCat.find((c) => c.cat === 'reserve'); const rs = res && res.plan > 0 ? ' · 예비비 계획 ' + money(res.plan) : ''; const un = a.warnUnassigned ? ' · 비목 미배정 금액 있음(비목별 비교에서 빠집니다)' : ''; return '<div class="jh-field__hint" data-ach-cats>' + parts.join(' · ') + rs + un + '</div>'; };
  const basisChip = (a) => (a.basis === 'budget' ? chip('실행예산 r' + a.budgetRev, 'blue') : a.budgetBad ? chip('실행예산 오류 — 목표 마진율 기준', 'amber') : a.status === 'ok' ? chip('목표 마진율', 'gray') : ''); // 목표 마진율 기준 칩은 실제로 그 기준으로 계산된 줄에만 — 미입력·연결 없음 줄에는 이미 그 이유 칩이 있어 같이 붙으면 중복이다(실제 테섭 데이터를 폰 카드로 보고 줄임)
  const body = rows.map((a) => { const neg = a.over === true; const tone = neg ? ' data-tone="neg"' : ''; const tm = fin(a.target) ? a.target + '%' : (a.status === 'notarget' ? '미입력' : '—');
    return '<tr><td><a href="#/plan/projects/' + esc(a.id) + '">' + esc((a.code || '-') + (a.name ? ' ' + a.name : '')) + '</a> ' + (a.status === 'nolink' ? chip('PJT 연결 없음', 'amber') : a.status === 'notarget' ? chip('목표 마진율 미입력', 'amber') : '') + ' ' + basisChip(a) + catHint(a) + '</td><td class="jh-plan__num"' + lb('견적') + '>' + money(a.est) + '</td><td class="jh-plan__num"' + lb('목표 마진율') + '>' + esc(tm) + '</td><td class="jh-plan__num"' + lb('목표 원가') + '>' + money(a.targetCost) + '</td><td class="jh-plan__num"' + lb('실제 원가') + '>' + money(a.cost) + '</td><td class="jh-plan__num"' + lb('달성률') + tone + '>' + pct(a.rate) + '</td><td' + lb('판정') + tone + '>' + esc(achWhy(a)) + '</td></tr>'; }).join('');
  const bn = []; if (s.budgetState === 'error') bn.push('실행예산을 불러오지 못해 모든 프로젝트를 목표 마진율 기준으로만 표시합니다(실행예산이 있어도 반영되지 않았습니다).'); const nbad = Array.isArray(s.budgetBad) ? s.budgetBad.length : 0; if (nbad > 0) bn.push('읽을 수 없는 깨진 실행예산 ' + nbad + '개가 있습니다(해당 프로젝트는 목표 마진율 기준으로 표시합니다).');
  const bnote = bn.length ? '<div class="jh-alert" data-tone="warn" role="status">' + bn.map(esc).join('<br>') + '</div>' : '';
  return card('원가 달성률', '<div class="jh-plan__pad">' + bnote + '<div class="jh-plan__scroll"><table class="jh-plan__table jh-plan__table--cards"><thead><tr><th>프로젝트</th><th class="jh-plan__num">견적</th><th class="jh-plan__num">목표 마진율</th><th class="jh-plan__num">목표 원가</th><th class="jh-plan__num">실제 원가</th><th class="jh-plan__num">달성률</th><th>판정</th></tr></thead><tbody>' + body + '</tbody></table></div>'
    + '<div class="jh-field__hint">프로젝트 이름 옆에 "실행예산 rN"이 붙은 프로젝트는 목표 원가 = 프로젝트 화면에 저장한 실행예산의 총 계획(예비비 포함)입니다. 실제 원가의 세 부분이 곧 비목 실적입니다(외주 = 선택한 달까지 발행한 지급예정서, 자체 노무 = 자체 직접노무비, 현장경비). 판정은 실제 원가가 예비비를 뺀 계획 이하면 "실행예산 안", 예비비까지 쓰면 "예비비 사용 중", 총 계획을 넘으면 "실행예산 초과"입니다. 실행예산이 없는 프로젝트는 지금처럼 목표 마진율 기준입니다. 저장본(스냅샷)도 서버가 저장하는 시점의 같은 기준(실행예산이 있으면 실행예산, 없으면 목표 마진율)으로 계산해 저장합니다. 다만 이 기능을 적용하기 전에 저장된 저장본은 목표 마진율 기준입니다.</div>'
  + '<div class="jh-field__hint">(목표 마진율 기준) 목표 원가 = 견적 공급가액 × (1 − 목표 마진율), 실제 원가 = 선택한 달까지의 지급예정서 발행 + 현장경비 + 자체 직접노무비입니다. 달성률 100% 이하가 목표 원가 안입니다. 목표 마진율은 프로젝트 화면에서 입력합니다(비워 두면 달성률을 계산하지 않습니다).</div>'
    + '<div class="jh-field__hint">한계: 공정율 대비 달성률은 아직 없습니다(공정율은 PJT 현장 층 데이터) — 달성률만으로는 원가를 많이 쓴 것이 공정이 그만큼 진행돼서인지 초과인지 구분하지 못합니다. 견적 개정이 여럿 유효하면 공급가액이 겹쳐 합쳐질 수 있습니다(기존 마진 화면과 같은 정의).</div></div>');
}
/* 4단계 스냅샷 저장 카드 — 서버가 직접 읽어 계산해 저장한다(화면은 월만 보낸다). 기능이 꺼져 있으면(mgmt.enabled 아님) 카드가 없다. 권한 없음이면 저장 버튼을 숨긴다. 목록·저장본은 상태가 ok 가 아니면 값이 남아 있어도 표를 그리지 않는다. 시각은 한국 시간 */
const fmtAt = (ms) => (fin(ms) ? new Date(ms + 9 * 3600000).toISOString().slice(0, 16).replace('T', ' ') : '—');
const okYm = (v) => typeof v === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(v);
/* 저장본(서버가 저장한 달성률)의 기준 표시 — 실행예산 기준이면 이름 옆 칩·판정 글자, 깨진 실행예산이면 오류 칩. 실행예산이 없던 예전 저장본은 아무것도 붙지 않는다(모양 그대로) */
const snapBasisChip = (a) => (!a ? '' : a.basis === 'budget' ? ' ' + chip('실행예산 r' + a.budgetRev, 'blue') : a.budgetBad ? ' ' + chip('실행예산 오류 — 목표 마진율 기준', 'amber') : '');
const snapJudge = (a) => (a && a.basis === 'budget' ? (a.over === true ? ' · 실행예산 초과' : a.usingReserve === true ? ' · 예비비 사용 중' : '') : '');
function snapCard(s) {
  const g = isO(s.mgmt) ? s.mgmt : null; if (!g || g.enabled !== true) return '';
  const listState = ['ok', 'loading', 'denied', 'error', 'idle'].indexOf(g.listState) >= 0 ? g.listState : 'idle'; const sv = isO(g.save) ? g.save : {}; const vw = isO(g.view) ? g.view : {};
  const ym = typeof s.ym === 'string' ? s.ym : ''; const saving = sv.state === 'saving';
  const btn = listState === 'denied' ? '' : '<button type="button" class="jh-btn" data-variant="primary" data-mm-act="mgmt:save"' + (saving ? ' disabled' : '') + '>' + (saving ? esc(ym) + ' 저장 중…' : esc(ym) + ' 스냅샷 저장') + '</button>';
  let res = ''; if (sv.state === 'ok') { const skipped = (Array.isArray(sv.skipped) ? sv.skipped : []).filter(isO); res = '<div class="jh-field__hint" role="status">' + esc(okYm(sv.ym) ? sv.ym : ym) + ' 저장됨: ' + (Number.isInteger(sv.saved) ? sv.saved : 0) + '개 프로젝트' + (skipped.length ? ' · 저장하지 않은 프로젝트: ' + skipped.map((k) => esc((k.code || '-') + ' ' + (k.name || '')) + (k.reason === 'nolink' ? '(PJT 연결 없음)' : '')).join(', ') : '') + '</div>'; }
  else if (sv.state === 'error') res = '<div class="jh-field__hint" role="alert" data-tone="neg">' + esc(typeof sv.message === 'string' && sv.message ? sv.message : '저장하지 못했습니다.') + '</div>';
  let list; if (listState === 'loading') list = '<div class="jh-field__hint">저장된 스냅샷을 불러오는 중입니다…</div>'; else if (listState === 'denied') list = '<div class="jh-field__hint">관리자만 볼 수 있습니다.</div>'; else if (listState === 'error') list = '<div class="jh-field__hint">저장된 스냅샷 목록을 불러오지 못했습니다.</div>'; else if (listState === 'idle') list = '';
  else { const rows = (Array.isArray(g.list) ? g.list : []).filter((m) => isO(m) && okYm(m.ym)); list = !rows.length ? '<div class="jh-field__hint">저장된 스냅샷이 없습니다.</div>' : '<div class="jh-plan__scroll"><table class="jh-plan__table jh-plan__table--cards"><thead><tr><th>월</th><th class="jh-plan__num">프로젝트</th><th class="jh-plan__num">버전</th><th>저장 시각</th><th></th></tr></thead><tbody>' + rows.map((m) => '<tr><td>' + esc(m.ym) + '</td><td class="jh-plan__num"' + lb('프로젝트') + '>' + (fin(m.projects) ? esc(m.projects) + '개' : '—') + '</td><td class="jh-plan__num"' + lb('버전') + '>' + (fin(m.version) ? 'v' + esc(m.version) : '—') + '</td><td' + lb('저장 시각') + '>' + esc(fmtAt(m.savedAtMs)) + '</td><td' + lb('') + '><button type="button" class="jh-btn" data-variant="ghost" data-mm-act="mgmt:view:' + esc(m.ym) + '">보기</button></td></tr>').join('') + '</tbody></table></div>'; }
  let view = ''; if (vw.state === 'loading') view = '<div class="jh-field__hint" data-snap-view>저장본을 불러오는 중입니다…</div>';
  else if (vw.state === 'error') view = '<div class="jh-field__hint" role="alert" data-tone="neg" data-snap-view>' + esc(typeof vw.message === 'string' && vw.message ? vw.message : '저장본을 불러오지 못했습니다.') + '</div>';
  else if (vw.state === 'ok') { const rows = (Array.isArray(vw.rows) ? vw.rows : []).filter(isO); const first = rows[0] || {};
    view = '<div data-snap-view><h4>' + esc(okYm(vw.ym) ? vw.ym : '') + ' 저장본' + (rows.length ? ' · v' + (fin(first.version) ? esc(first.version) : '-') + ' · ' + esc(fmtAt(first.savedAtMs)) : '') + ' <button type="button" class="jh-btn" data-variant="ghost" data-mm-act="mgmt:close">닫기</button></h4>' + (!rows.length ? '<div class="jh-field__hint">저장된 프로젝트가 없습니다.</div>' : '<div class="jh-plan__scroll"><table class="jh-plan__table jh-plan__table--cards"><thead><tr><th>프로젝트</th><th class="jh-plan__num">청구</th><th class="jh-plan__num">완결</th><th class="jh-plan__num">지급 발행</th><th class="jh-plan__num">지급 완료</th><th class="jh-plan__num">현장경비</th><th class="jh-plan__num">노무</th><th class="jh-plan__num">원가</th><th class="jh-plan__num">마진율</th><th class="jh-plan__num">노무 수율</th><th class="jh-plan__num">달성률</th></tr></thead><tbody>'
      + rows.map((r) => { const m = isO(r.month) ? r.month : {}; const a = isO(r.ach) ? r.ach : null; const neg = fin(m.margin) && m.margin < 0 ? ' data-tone="neg"' : ''; return '<tr><td>' + esc((r.code || '-') + (r.name ? ' ' + r.name : '')) + snapBasisChip(a) + '</td><td class="jh-plan__num"' + lb('청구') + '>' + money(m.invoiced) + '</td><td class="jh-plan__num"' + lb('완결') + '>' + money(m.collected) + '</td><td class="jh-plan__num"' + lb('지급 발행') + '>' + money(m.payIssued) + '</td><td class="jh-plan__num"' + lb('지급 완료') + '>' + money(m.paid) + '</td><td class="jh-plan__num"' + lb('현장경비') + '>' + money(m.direct) + '</td><td class="jh-plan__num"' + lb('노무') + '>' + money(m.ownLabor) + '</td><td class="jh-plan__num"' + lb('원가') + '>' + money(m.cost) + '</td><td class="jh-plan__num"' + lb('마진율') + neg + '>' + pct(m.margin) + '</td><td class="jh-plan__num"' + lb('노무 수율') + '>' + ratio(m.laborYield) + '</td><td class="jh-plan__num"' + lb('달성률') + '>' + (a ? pct(a.rate) + esc(snapJudge(a)) : '—') + '</td></tr>'; }).join('') + '</tbody></table></div>') + '</div>'; }
  return card('스냅샷 저장', '<div class="jh-plan__pad"><div class="jh-field__hint">서버가 장부·급여·견적·정산서를 직접 읽어 계산해 저장합니다(화면 숫자를 보내지 않습니다). 다시 저장하면 새 버전이 되고 이전 값은 이력에 남습니다(10개까지).</div><div class="jh-plan__line">' + btn + '</div>' + res + list + view
    + '<div class="jh-field__hint">저장본은 서버가 저장하는 순간 직접 계산한 값이라 위 화면과 시점 차이가 있을 수 있습니다(실행예산을 고치면 다시 저장해야 저장본에 반영됩니다). 그 달 실적이 있거나 원가 달성률이 계산되는 PJT 연결 프로젝트만 저장합니다(목표 마진율이 없고 실적도 없는 프로젝트는 저장하지 않습니다).</div></div>');
}
function marginGraph(s) {
  const tr = s.trend;
  if (s.srv?.state !== 'ok' || s.trendState !== 'ok' || !tr?.months?.length) return '';
  const values = tr.months.map((_, i) => {
    const t = tr.totals?.[i];
    return t && !t.unknown && fin(t.margin) ? t.margin : null;
  });
  const low = Math.min(0, ...values.filter(fin)), high = Math.max(0, ...values.filter(fin));
  const y = v => 69 - 60 * (v - low) / (high - low || 1);
  const points = values.map((v,i) => {
    const x = 18 + i * 40;
    const line = fin(v) && fin(values[i-1]) ? `<line x1="${x-40}" y1="${y(values[i-1])}" x2="${x}" y2="${y(v)}" stroke="currentColor" stroke-width="2"/>` : '';
    return `<g><title>${esc(tr.months[i])} · ${pct(v)}</title>${line}${fin(v) ? `<circle cx="${x}" cy="${y(v)}" r="3"/>` : ''}<text x="${x}" y="88" text-anchor="middle">${Number(tr.months[i].slice(-2))}월</text></g>`;
  });
  return `<svg viewBox="0 0 236 96" role="img" aria-label="최근 6개월 마진율 ${values.map(pct).join(', ')}"><path d="M8 ${y(0)}h220" stroke="var(--c-line)"/>${points.join('')}</svg>`;
}

function summaryPanel(s, t, ct, ym, unknown, cumUnknown) {
  const invoices = (s.base?.settlements || []).filter(r => r.docType === 'invoice' && r.status !== 'void' && String(r.issueDate || '').startsWith(ym));
  const done = invoices.filter(r => r.status === 'done').length;
  const ok = !unknown && s.srv?.state === 'ok';
  const amount = n => fin(n) ? money(n) + '원' : '—';
  const row = (label,value) => `<div><span>${label}</span><b>${value}</b></div>`;
  return `<aside class="mm-summary">
    <section class="jh-card">월간 수금액<strong>${amount(t.collected)}</strong>
    ${row('당월 발행분 완결', done + ' / ' + invoices.length + '건')}
    <progress aria-label="당월 발행분 완결" max="${invoices.length || 1}" value="${done}"></progress>
    ${row('청구 발행',amount(t.invoiced))}${row('지급예정서 발행',amount(t.payIssued))}${row('원가',ok ? amount(t.cost) : '—')}</section>
    <section class="jh-card">월간 마진율<strong>${ok ? pct(t.margin) : '—'}</strong>
    ${marginGraph(s)}${row('누적 마진율',ok && !cumUnknown ? pct(ct.margin) : '—')}${row('노무 수율',ok ? ratio(t.laborYield) : '—')}</section>
  </aside>`;
}

export function monthlyMgmtHtml(st, forPrint = false, screen = null) {
  const s = isO(st) ? st : {}; const ym = typeof s.ym === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(s.ym) ? s.ym : ''; const [y, m] = ym ? ym.split('-') : ['', ''];
  const rows = (Array.isArray(s.rows) ? s.rows : []).filter(isO); const t = isO(s.totals) ? s.totals : {}; const srv = isO(s.srv) ? s.srv : { state: 'loading', notes: [] }; const notes = Array.isArray(srv.notes) ? srv.notes.filter((x) => typeof x === 'string' && x) : [];
  const nav = '<div class="jh-plan__bar"><span class="jh-plan__line"><button type="button" class="jh-btn" data-variant="ghost" data-mm-act="prev" aria-label="이전 달">‹</button><strong class="jh-plan__big">' + (ym ? y + '년 ' + Number(m) + '월' : '월 선택') + '</strong><button type="button" class="jh-btn" data-variant="ghost" data-mm-act="next" aria-label="다음 달">›</button></span></div>';
  const cumBy = new Map((Array.isArray(s.cum) ? s.cum : []).filter((c) => isO(c) && typeof c.id === 'string').map((c) => [c.id, c])); const ct = isO(s.cumTotals) ? s.cumTotals : {}; const cumUnknown = fin(ct.unknown) ? ct.unknown : 0;
  const loading = srv.state === 'loading'; const unknown = fin(t.unknown) ? t.unknown : 0, restated = fin(t.restated) ? t.restated : 0;
  if (typeof s.error === 'string' && s.error) return '<div class="jh-plan">' + card('월간 보고서(경영)', '<div class="jh-plan__pad">' + nav + '<div class="jh-alert" data-tone="danger" role="alert">' + esc(s.error) + '</div></div>') + '</div>'; // 기본 데이터를 못 읽었으면 알림과 월 이동만 — 없는 데이터로 숫자를 그리지 않는다
  const srvLine = srv.state === 'loading' ? '<div class="jh-field__hint">원가를 불러오는 중입니다… 청구·수금 금액은 먼저 보입니다.</div>'
    : srv.state === 'error' ? '<div class="jh-alert" data-tone="danger" role="alert">원가(서버 마진 집계)를 불러오지 못했습니다. <button type="button" class="jh-btn" data-variant="ghost" data-mm-act="reload">다시 불러오기</button></div>'
    : srv.state === 'denied' ? '<div class="jh-field__hint" data-tone="warn">원가는 재무회계 권한이 있는 계정만 볼 수 있습니다. 청구·수금 금액만 보입니다.</div>' : '';
  const csvBar = '<div class="jh-plan__line"><button type="button" class="jh-btn" data-variant="ghost" data-mm-act="csv"' + (loading ? ' disabled' : '') + '>엑셀 내려받기</button>'
    + '<button type="button" class="jh-btn jh-pc-only" data-variant="secondary" data-mm-act="file" title="현재 보고서를 브라우저에서 열 수 있는 HTML 파일로 저장"' + (loading ? ' disabled' : '') + '>파일 저장 (HTML)</button>'
    + '<button type="button" class="jh-btn jh-pc-only" data-variant="primary" data-mm-act="print"' + (loading ? ' disabled' : '') + '>인쇄 · PDF 저장</button></div>'; // 화면의 네 구역(그 달 실적·추이 두 지표·원가 달성률)을 한 파일로 — 원가를 처음 불러오는 중에는 비활성(원가가 빈 채로 나가지 않게)
  const warnings = (unknown ? '<div class="jh-field__hint" data-tone="warn">원가를 모르는 프로젝트 ' + unknown + '개(PJT 연결 없음 또는 서버 응답 없음)는 합계 마진율·수율에서 제외하지 않고 합계를 비웠습니다. 청구만 보이고 원가는 없는 프로젝트를 합치면 마진이 부풀려지기 때문입니다.</div>' : '')
    + (restated ? '<div class="jh-field__hint" data-tone="warn">전달 값이 정정된 프로젝트 ' + restated + '개: 과거 전표를 고쳐 누계가 줄어 그 달 원가가 음수로 나왔습니다(그대로 보입니다).</div>' : '');
  const head = '<div class="jh-plan__pad">' + nav + csvBar + srvLine
    + '<div class="jh-plan__sum">' + cell('청구 발행', money(t.invoiced) + '원', '발행일이 이 달') + cell('완결(수금)', money(t.collected) + '원', '매출로 보는 금액') + cell('지급예정서 발행', money(t.payIssued) + '원', '외주·노무') + cell('원가', unknown ? '—' : money(t.cost) + '원', unknown ? '원가를 모르는 프로젝트가 있어 합계를 내지 않습니다' : '지급 발행 + 현장경비 + 자체 직접노무비') + '</div>'
    + '<div class="jh-plan__sum">' + cell('마진율', unknown ? '—' : pct(t.margin), unknown ? '' : (fin(t.margin) ? '(완결 − 원가) ÷ 완결' : '완결 청구 없음')) + cell('누적 마진율', unknown || cumUnknown || srv.state !== 'ok' || !fin(ct.margin) ? '—' : pct(ct.margin), unknown || cumUnknown ? '' : (fin(ct.margin) ? '그 달까지 누계 — (누계 완결 − 누계 원가) ÷ 누계 완결' : (srv.state === 'ok' ? '누계 완결 없음' : (loading ? '원가 불러오는 중' : '원가 확인 못함')))) + cell('노무 수율', unknown ? '—' : ratio(t.laborYield), unknown ? '' : (fin(t.laborYield) ? '완결 ÷ 자체 직접노무비' : '완결 청구 또는 직접노무비 없음')) + cell('프로젝트', rows.length + '개') + '</div>'
    + warnings + '</div>';
  const body = rows.length ? rows.map((r) => '<tr><td><a href="#/plan/projects/' + esc(r.id) + '">' + esc((r.code || '-') + (r.name ? ' ' + r.name : '')) + '</a> ' + chips(r, loading) + '</td><td class="jh-plan__num"' + lb('청구 발행') + '>' + money(r.invoiced) + '</td><td class="jh-plan__num"' + lb('완결') + '>' + money(r.collected) + '</td><td class="jh-plan__num"' + lb('지급 발행') + '>' + money(r.payIssued) + '</td><td class="jh-plan__num"' + lb('현장경비') + '>' + money(r.direct) + '</td><td class="jh-plan__num"' + lb('자체 노무') + '>' + money(r.ownLabor) + '</td><td class="jh-plan__num"' + lb('원가') + '>' + money(r.cost) + '</td><td class="jh-plan__num"' + lb('마진율') + '>' + metric(r, 'margin', loading) + '</td><td class="jh-plan__num"' + lb('누적 마진율') + '>' + cumMetric(cumBy.get(r.id), r, loading, srv.state === 'ok') + '</td><td class="jh-plan__num"' + lb('노무 수율') + '>' + metric(r, 'yield', loading) + '</td></tr>').join('') : '';
  const table = '<div class="jh-plan__pad">' + (body ? '<div class="jh-plan__scroll"><table class="jh-plan__table jh-plan__table--cards"><thead><tr><th>프로젝트</th><th class="jh-plan__num">청구 발행</th><th class="jh-plan__num">완결</th><th class="jh-plan__num">지급 발행</th><th class="jh-plan__num">현장경비</th><th class="jh-plan__num">자체 노무</th><th class="jh-plan__num">원가</th><th class="jh-plan__num">마진율</th><th class="jh-plan__num">누적 마진율</th><th class="jh-plan__num">노무 수율</th></tr></thead><tbody>' + body + '</tbody></table></div>' : '<div class="jh-field__hint">이 달에 청구도 원가도 없는 달입니다(해당하는 프로젝트가 없습니다).</div>') + '</div>';
  const basis = ['매출은 완결 처리한 청구서만 셉니다(발행했지만 수금 전인 청구는 마진 분모에 들어가지 않습니다).', '그 달 원가는 서버 마진 집계(누계)의 "그 달까지"와 "전달까지" 차이입니다(증분).', '공통비는 반영하지 않았습니다. 공통비 반영 이익은 프로젝트 화면의 [공통비 반영해서 보기]에서 봅니다.'].concat(notes);
  const note = '<div class="jh-plan__pad">' + basis.map((n) => '<div class="jh-field__hint">· ' + esc(n) + '</div>').join('') + '</div>';
  if (screen && !forPrint) {
    const tabs = ['월간 실적','6개월 추이','원가 달성률','저장 이력 · 기준'];
    const buttons = tabs.map((label,i) => `<button type="button" aria-pressed="${screen.tab === i}" data-mm-view="${i}">${label}</button>`).join('');
    const detail = `<div class="mm-results"><div class="jh-plan__bar"><b>프로젝트별 실적 · ${rows.length}개</b><label>단위 원　<input type="checkbox" data-mm-full ${screen.full ? 'checked' : ''}> 전체 열</label></div>${table}</div>`;
    const content = [() => detail, () => trendCard(s), () => achCard(s), () => snapCard(s) + card('계산 기준과 주의', note)];
    return `<div class="mm-dashboard"><header class="jh-plan__bar"><div class="jh-plan__line"><h2>월간 보고서</h2>${nav}</div>${csvBar}</header>
      ${summaryPanel(s,t,ct,ym,unknown,cumUnknown)}
      <section class="jh-card mm-main"><div class="mm-tabs">${buttons}</div>${srvLine}${warnings}${content[screen.tab]()}</section></div>`;
  }
  return '<div class="jh-plan">' + card('월간 보고서(경영)', head) + card('프로젝트별 그 달 실적', table) + (forPrint ? '<div class="mm-analysis">' : '') + trendCard(s) + achCard(s) + (forPrint ? '</div>' : snapCard(s)) + card('계산 기준과 주의', note) + '</div>';
}
