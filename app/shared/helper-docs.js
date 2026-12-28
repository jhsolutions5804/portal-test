/* 포털 도우미(대기열 2-1-250) — 휴가·일정 말고 다른 결재 문서(업무일지·지출결의·구매품의·근태 수정·재직증명서·운행일지·휴직/퇴직)와, 문장 속 「사유」·「업무 대리인」을 읽는다.
 * 화면(DOM)·네트워크 없는 순수 함수만 둔다. 여기서도 저장하지 않는다 — 작성 화면의 주소까지만 만들고, 화면이 docPrefill 로 다시 검사한다. */
import { buildHash } from '../core/router.js?v=20261228d';
import { readDates, readTime, findProjects, LEAVE_WORDS, blank, josa, isRealDate, cleanText } from './helper-parse.js?v=20261228d';

const DOWS = '일월화수목금토';
const md = (k) => Number(k.slice(5, 7)) + '월 ' + Number(k.slice(8)) + '일(' + DOWS[new Date(k + 'T00:00:00Z').getUTCDay()] + ')';
const gap = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
const hasLeave = (s) => LEAVE_WORDS.some((w) => w[0].test(s));

/* ── 사유 ── */
const COMMON = '개인\\s*(?:사정|용무|사유|일정)|병원\\s*(?:진료|검진|방문|예약|입원)?|건강\\s*검진|가족\\s*(?:행사|여행|모임)|집안\\s*(?:일|행사|사정)|경조사|결혼식|장례식?|이사|여행|은행\\s*업무|관공서\\s*방문|몸살|감기|컨디션\\s*난조';
const tail = (t) => { let s = t, was; do { was = s; s = s.replace(/[\s.,;!~]+$/, '').replace(/(?:\s|^|(?<=[가-힣]))(?:(?:으로|로)\s*)?(?:등록|신청|작성|상신|추가|입력|채워|넣어|적어|써|올려)\s*(?:해\s*)?(?:줘요?|주세요|주라|부탁(?:해요?|드려요|드립니다)?|할게요?|놔)?$/, '').replace(/(?:입니다|이에요|예요|이야|이고요?)$/, '').replace(/(?:\s*(?:부탁(?:해요?|드려요|드립니다)|해\s*줘요?|해\s*주세요))$/, ''); } while (s !== was); return s.trim(); };
const RANK = '사원|주임|대리|과장|차장|부장|팀장|실장|소장|이사|상무|전무|부사장|사장|대표|반장|프로|매니저';
const WHO = new RegExp('[\\s,]+[가-힣]{2,4}(?:\\s*(?:' + RANK + '))?(?:님)?(?:을|를)?\\s*(?:업무\\s*)?대리인(?=으로|로|\\s*(?:지정|등록|신청|해|$|[,.]))');   // 「… 병원 진료 홍길동 대리인으로」 — 이름부터는 사유가 아니다
/** 문장에서 사유를 떼어 낸다 → { rest, reason }. 「사유는 …」, 「… 때문에」, 흔한 사유 + 「(으)로」 */
export function takeReason(src) {
  const m = /(?:^|\s|,)(사유|이유)(?:\s*[:=]\s*|(?:는|은|란에|에)\s+|(?:는|은)(?=[가-힣])|\s+)(?=\S)/.exec(src);
  if (m) {
    const from = m.index + m[0].length; let t = src.slice(from); const head = src.slice(0, m.index); let end = t.length;
    const cut = (at) => { if (at > 0 && at < end) end = at; };
    const dep = /[\s,.]*(?:업무\s*)?대리인/.exec(t); if (dep) cut(dep.index);
    const who = WHO.exec(t); if (who) cut(who.index);
    if (!hasLeave(head)) { const w = /[\s,.]+(?=(?:\d{1,2}\s*[/월.]|\d{1,2}일|오늘|내일|모레|다음|이번|[월화수목금]요일|오전|오후|연차|반차|휴가|병가)[^]*$)/.exec(t); if (w && hasLeave(t.slice(w.index))) cut(w.index); }   // 「사유는 병원 1/7 연차」 — 뒤가 신청 내용이면 거기서 끊는다
    for (const c of t.matchAll(/[,;]\s*/g)) if (/등록|신청|대리|\d+\s*\/\s*\d+|부탁|해\s*줘/.test(t.slice(c.index))) { cut(c.index); break; }
    const kept = tail(t.slice(0, end)).replace(/^(?:은|는|을|를)\s+/, '').replace(/(?:으로|로)$/, (x, at, all) => (at >= 2 && !/(?:도로|경로|별로|진로)$/.test(all) ? '' : x)).slice(0, 200);
    if (kept && !/^(?:뭐|무엇|어떻게|어떤|누구|왜)/.test(kept)) return { rest: blank(src, m.index, from + end), reason: kept };
  }
  const b = /((?:[가-힣A-Za-z]+\s+){0,3}[가-힣A-Za-z]+?)(?:이|가)?\s*때문에/.exec(src);
  if (b) { const words = b[1].split(' ').filter((x) => x && !hasLeave(x) && !/^(?:오늘|내일|모레|오전|오후|다음|이번|주|달|[월화수목금토일]요일)$/.test(x)); if (words.length) return { rest: blank(src, b.index, b.index + b[0].length), reason: words.join(' ') }; }
  const c = new RegExp('(?:^|\\s)(' + COMMON + ')(?:으로|로|차)(?=\\s|,|$)').exec(src); if (c && hasLeave(src)) return { rest: blank(src, c.index, c.index + c[0].length), reason: c[1].trim() };
  return { rest: src, reason: '' };
}

/* ── 업무 대리인 ── people = [{ uid, name, rank, dept }] */
const DEPUTY = /(?:업무\s*)?대리인|업무\s*대리(?![가-힣])/;
export const hasDeputy = (s) => DEPUTY.test(s);
const NOTNAME = /^(?:지정|선택|입력|등록|신청|추가|없음|없이|나중|화면|연차|반차|휴가|부탁|오전|오후|내일|오늘|모레|다음|이번|사유|누구|업무)/;
function namesIn(t, people) {
  const hits = []; const flat = String(t);
  people.forEach((p) => { const n = String(p.name || '').trim(); if (n.length < 2) return; const at = flat.indexOf(n); if (at !== -1) hits.push({ p, at, len: n.length, how: 3 }); });
  let pool = hits.filter((h) => !hits.some((o) => o !== h && o.len > h.len && o.at <= h.at && o.at + o.len >= h.at + h.len));   // 「김민」과 「김민수」가 함께 걸리면 긴 쪽
  if (!pool.length) { const m = new RegExp('(?:^|\\s)([가-힣])\\s?(' + RANK + ')(?=님|\\s|$|[으을를은는이가,])').exec(flat); if (m) pool = people.filter((p) => p.name[0] === m[1] && String(p.rank || '').indexOf(m[2]) !== -1).map((p) => ({ p, at: m.index, len: m[0].length })); }   // 「김 과장」
  if (!pool.length) for (const m of flat.matchAll(/[가-힣]{2,}/g)) { const w = m[0].replace(/(?:으로|에게|한테|님|이|을|를|은|는|로)$/, ''); if (w.length < 2 || NOTNAME.test(w)) continue; const l = people.filter((p) => p.name.length >= 3 && p.name.slice(1) === w); if (l.length) { pool = l.map((p) => ({ p, at: m.index, len: w.length })); break; } }   // 성을 뺀 이름
  if (pool.length > 1) { const near = pool.filter((h) => (h.p.rank && new RegExp(h.p.name + '\\s*' + h.p.rank).test(flat)) || (h.p.dept && flat.indexOf(h.p.dept) !== -1)); if (near.length) pool = near; }
  return pool;
}
/** → { state: none|one|many|missing, people, name, rest }. 찾는 자리: 「대리인」 바로 뒤, 없으면 바로 앞 */
export function takeDeputy(src, people) {
  const m = DEPUTY.exec(src); if (!m) return { state: 'none', people: [], name: '', rest: src };
  const after = src.slice(m.index + m[0].length); const stop = /[,.;]|\s(?:사유|이유)|\s\d/.exec(after); const zoneA = after.slice(0, stop && stop.index > 0 ? stop.index : after.length);
  const before = src.slice(0, m.index); const zoneB = (/(?:[^\s,.;]+\s*){0,3}$/.exec(before) || [''])[0]; const list = people || [];
  let hit = namesIn(zoneA, list), zone = zoneA, base = m.index + m[0].length; if (!hit.length) { hit = namesIn(zoneB, list); if (hit.length) { zone = zoneB; base = before.length - zoneB.length; } }
  const uniq = [...new Map(hit.map((h) => [h.p.uid, h])).values()];
  if (uniq.length) {
    let to = Math.max(...uniq.map((h) => h.at + h.len)), from = Math.min(...uniq.map((h) => h.at)); const t = new RegExp('^\\s*(?:' + RANK + ')?(?:님)?(?:에게|한테|으로|로|을|를|이|은|는)?(?=\\s|$|[,.])').exec(zone.slice(to)); if (t) to += t[0].length;
    const rest = blank(blank(src, m.index, m.index + m[0].length), base + from, base + to).replace(/(^|\s)(?:은|는|이|을|를|으로|로|에)(?=\s|$)/g, (x) => ' '.repeat(x.length));
    return { state: uniq.length > 1 ? 'many' : 'one', people: uniq.map((h) => h.p), name: uniq[0].p.name, rest };
  }
  const pick = (z, last) => { const w = [...z.matchAll(/[가-힣]{2,}/g)].map((x) => x[0].replace(/(?:으로|님|을|를|은|는|로)$/, '')).filter((x) => x.length >= 2 && x.length <= 4 && !NOTNAME.test(x) && !hasLeave(x)); return (last ? w[w.length - 1] : w[0]) || ''; };
  const name = pick(zoneA.replace(/^\s*(?:은|는|이|을|를|으로|로)(?=\s)/, '')) || pick(zoneB, true); let rest = blank(src, m.index, m.index + m[0].length); if (name) { const at = rest.indexOf(name); if (at !== -1) rest = blank(rest, at, at + name.length); }
  return { state: 'missing', people: [], name, rest };
}
export const personLabel = (p) => p.name + (p.rank ? ' ' + p.rank : '') + (p.dept ? ' · ' + p.dept : '');

/* ── 결재 문서 ── */
/** 한국식 금액: 35,000원 · 5만원 · 3만5천원 · 1.5만원 → 원(정수) 또는 0. 「원」이 붙은 것만 읽는다 */
export function readAmount(s) {
  const m = /(?<![\d.,])(?:(\d+(?:\.\d+)?)\s*만)?\s*(?:(\d+(?:\.\d+)?)\s*천)?\s*(\d[\d,]*)?\s*원(?![가-힣]*\s*도급)/g; let best = 0;
  for (const x of String(s).matchAll(m)) { if (!x[1] && !x[2] && !x[3]) continue; const n = Math.round(Number(x[1] || 0) * 10000 + Number(x[2] || 0) * 1000 + Number(String(x[3] || '0').replace(/,/g, ''))); if (n > 0 && n <= 1000000000) { best = n; break; } }
  return best;
}
const CATS = [[/식대|식사|점심|저녁|간식|회식/, '식대'], [/교통비|택시|주차|톨게이트|톨비|통행료|KTX|기차|버스비/i, '교통비'], [/소모품|문구/, '소모품'], [/공구|자재/, '공구/자재'], [/접대/, '접대비']];
const won = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '원';
export const DOC_WORDS = [
  ['daily', /업무\s*일지|업무\s*보고서?(?![가-힣])/, '업무일지'], ['drive', /운행\s*(?:일지|기록)|주유\s*(?:기록|등록|일지)|주유(?=.*(?:등록|기록|적어|써))/, '차량 운행일지'], ['cert', /재직\s*증명/, '재직증명서'],
  ['spend', /지출\s*결의|지출\s*(?:신청|등록|올려)|경비\s*(?:신청|청구|처리)|비용\s*청구|구매\s*품의|구매\s*(?:결의|신청|요청)|품의서?/, '구매·지출 결의서'],
  ['attend', /근태\s*(?:기록\s*)?(?:수정|정정|요청)|출퇴근\s*(?:기록\s*)?(?:수정|정정)|(?:출근|퇴근)[^]*(?:수정|정정|누락|못\s*찍|안\s*찍|못\s*눌|안\s*눌|빠뜨|빠졌|깜빡|잊)/, '근태 기록 수정 요청'],
  ['resign', /(?:퇴직|휴직|사직|퇴사)\s*(?:원서?|서|신청|하고|할게)/, '휴직/퇴직']
];
export const docWordOf = (s) => (/육아\s*휴직/.test(s) ? null : DOC_WORDS.find((w) => w[1].test(s)) || null);
export const docHash = (type, v) => buildHash('edoc', '/new/' + type, Object.assign({ fill: '1' }, v));
/** 지난 일의 날짜: 연도 없는 날짜·요일은 앞으로가 아니라 가장 가까운 지난 날로 본다(12/28 에 「12/20」 → 올해 12/20). 「내일」처럼 앞날임을 밝힌 말은 그대로 둔다 */
export function pastOf(k, today, raw) {
  if (!k || k <= today || /20\d{2}|내년|내일|낼|모레|글피|다음|다다음|이번\s*주|뒤|후(?=\s|$)/.test(raw)) return k;
  if (/[월화수목금토일]요일/.test(raw) && !/\d\s*[/월.]\s*\d/.test(raw)) return new Date(Date.parse(k) - 7 * 86400000).toISOString().slice(0, 10);
  const y = Number(k.slice(0, 4)) - 1; const p = y + k.slice(4); return isRealDate(p) && p <= today ? p : k; }
const labeled = (s, words, all) => { const m = new RegExp('(?:^|\\s|,)(?:' + words + ')\\s*(?:은|는|:|=)\\s*(' + (all ? '.+' : '[^,;]+') + ')').exec(s); return m ? { text: tail(m[1]).slice(0, 200), from: m.index, to: m.index + m[0].length } : null; };
function clockOf(seg, wantPm) {   // 「출근 8시」의 시각. 오전·오후가 없으면 출근은 오전, 퇴근은 오후로 본다
  const t = readTime(seg); if (!t.start) return ''; let h = Number(t.start.slice(0, 2)); const said = /오전|오후|아침|새벽|낮|저녁|밤/.test(seg); if (!said) { if (!wantPm && t.notes.length && h >= 13) h -= 12; if (wantPm && h > 0 && h < 12 && !/0\d\s*:/.test(seg)) h += 12; }
  return h > 23 ? '' : String(h).padStart(2, '0') + t.start.slice(2);
}
function attendTimes(s) {
  const a = s.search(/출근/), b = s.search(/퇴근/); const out = { in: '', out: '' }; const cut = (i, j) => (i < 0 ? '' : s.slice(i + 2, j > i ? j : undefined));
  const first = Math.min(...[a, b].filter((x) => x >= 0)); const lead = first === Infinity ? '' : s.slice(0, first); const before = !!readTime(lead).start && /(?:시|분|반|\d)\s*(?:에)?\s*$/.test(lead);
  if (before) { if (a >= 0) out.in = clockOf(a < b || b < 0 ? s.slice(0, a) : s.slice(b + 2, a), false); if (b >= 0) out.out = clockOf(b < a || a < 0 ? s.slice(0, b) : s.slice(a + 2, b), true); }
  else { out.in = clockOf(cut(a, b), false); out.out = clockOf(cut(b, a), true); }
  return out;
}
/** 문서 문장 → 결과. ctx.docProjects = 작성 화면의 프로젝트 목록 [{ id, name, nicknames, allowed: true }], ctx.extra.reason = 앞에서 떼어 낸 사유 */
export function parseDoc(src, word, ctx) {
  const [type, , label] = word; const { today } = ctx; const reason = (ctx.extra && ctx.extra.reason) || ''; const notes = []; const v = {}; const got = [];
  const res = (status, say, more) => Object.assign({ status, intent: type, say, notes, options: [] }, more);
  let work = src; const body = type === 'daily' ? labeled(work, '금일\\s*업무|오늘\\s*(?:한\\s*일|업무)|내용|업무', true) : type === 'spend' ? labeled(work, '목적|내용') : type === 'cert' ? labeled(work, '용도|목적') : null; if (body) work = blank(work, body.from, body.to);
  const vendor = type === 'spend' ? labeled(work, '거래처|업체|공급업체') : null; if (vendor) work = blank(work, vendor.from, vendor.to);
  const attend = type === 'attend' ? attendTimes(work) : null; const t = readTime(work); const d = readDates(t.rest, today); let day = d.list[0] ? d.list[0].start : ''; if (d.list.length > 1) notes.push('날짜가 여러 개라 첫 날짜만 넣었습니다.');
  const wantProject = ['daily', 'spend', 'drive'].indexOf(type) !== -1; let project = null;
  if (wantProject) {
    const masked = d.rest.replace(word[1], (x) => ' '.repeat(x.length)); if (/(?:^|\s)공통(?=\s|$|으로)/.test(masked)) { v.pjt = 'common'; got.push('공통'); }
    else { if (!ctx.docProjects) return res('need', '', { need: 'docProjects' }); const f = findProjects(masked, ctx.docProjects); if (f.state === 'one') { project = f.list[0]; v.pjt = project.id; got.push(project.name); } else if (f.state === 'many' || f.state === 'weak') project = f.list; }
  }
  if (type === 'attend') {
    if (day) { day = pastOf(day, today, src); if (day === today) return res('open', '오늘 출퇴근은 출퇴근 기록 화면에서 바로 넣습니다. 그 화면을 열겠습니다.', { hash: '#/attendance/input' }); if (day > today || gap(day, today) > 60) { notes.push('지난 60일 안의 날짜만 요청할 수 있어 날짜를 비우지 않고 어제로 두었습니다. 화면에서 확인해 주세요.'); day = ''; } }
    if (day) { v.date = day; got.push(md(day)); } if (attend.in) { v.in = attend.in; got.push('출근 ' + attend.in); } if (attend.out) { v.out = attend.out; got.push('퇴근 ' + attend.out); }
    if (reason) v.reason = reason; if (!attend.in || !attend.out) notes.push('출근·퇴근 시각은 둘 다 화면에서 확인해 주세요.');
  } else if (type === 'daily' || type === 'drive') {
    if (day) { day = pastOf(day, today, src); if (type === 'daily' && day > today) notes.push('아직 오지 않은 날짜입니다. 확인해 주세요.'); v.date = day; got.unshift(md(day)); }
    if (type === 'daily' && body) { v.text = body.text; got.push('금일 업무'); }
    if (type === 'drive') { if (/주유/.test(src)) { v.rec = 'fuel'; const a = readAmount(src), l = /(\d+(?:\.\d+)?)\s*(?:리터|ℓ|L(?![a-z]))/i.exec(src); if (a) { v.amount = String(a); got.push(won(a)); } if (l) { v.liters = l[1]; got.push(l[1] + 'L'); } delete v.pjt; if (project && !Array.isArray(project)) got.splice(got.indexOf(project.name), 1); project = null; } else if (/정비|수리/.test(src)) v.rec = 'repair'; }
  } else if (type === 'spend') {
    v.kind = /구매|품의/.test(src) && !/지출/.test(src) ? 'purchase' : 'expense'; const a = readAmount(src); const cat = CATS.find((c) => c[0].test(src));
    if (day) { if (v.kind === 'expense') day = pastOf(day, today, src); v.date = day; got.unshift(md(day)); }
    if (v.kind === 'expense') { if (cat) { v.category = cat[1]; got.push(cat[1]); } if (a) { v.amount = String(a); got.push(won(a)); } } else if (a) notes.push('금액은 구매 품목의 단가 칸에 적어 주세요.');
    if (vendor) { v.vendor = vendor.text; got.push(vendor.text); } const why = (body && body.text) || reason; if (why) { v.text = why; got.push('목적'); }
  } else if (type === 'cert') {
    const c = /(\d{1,2})\s*(?:부|장|통)(?![가-힣])/.exec(src); if (c && +c[1] > 0) { v.copies = String(+c[1]); got.push(+c[1] + '부'); } if (/영문|영어/.test(src)) { v.language = 'en'; got.push('영문'); }
    const f = /([가-힣A-Za-z]{2,12})\s*제출\s*용?/.exec(src); const use = body ? body.text : f && !/증명/.test(f[1]) ? f[1] + ' 제출용' : ''; if (use) { v.text = use; got.push(use); }
  } else if (type === 'resign') { v.kind = /휴직/.test(src) ? '휴직' : '퇴직'; got.push(v.kind); if (day) { v.date = day; got.push(md(day)); } if (reason) v.reason = reason; }
  if (reason && (v.reason || (type === 'spend' && v.text === reason))) { if (v.reason) got.push('사유'); } else if (reason) notes.push('「' + reason + '」은(는) 넣을 칸이 없어 뺐습니다.');
  const name = type === 'spend' ? (v.kind === 'purchase' ? '구매품의' : '지출결의') : type === 'drive' && v.rec === 'fuel' ? '주유 기록' : label; const say = josa(name, '을', '를') + ' 쓰는 화면을 열겠습니다.' + (got.length ? ' ' + got.join(', ') + ' — 채워 두겠습니다.' : '');
  if (Array.isArray(project)) return res('ask', '어느 프로젝트인가요?', { values: v, options: project.slice(0, 12).map((p) => ({ label: p.name, hash: docHash(type, Object.assign({}, v, { pjt: p.id })) })) });
  return res('open', say, { values: v, hash: docHash(type, v) });
}

/* ── 화면 쪽 검사: 주소 값은 다시 확인하고, 잘못된 값은 버린다 ── */
/** 작성 화면에 넣을 값(칸 이름 그대로). fill=1 이 아니면 null. o = { projects: [{ id }], categories: [..], today } */
export function docPrefill(type, query, o) {
  const q = query || {}; if (q.fill !== '1') return null; const out = {}; const pid = q.pjt === 'common' || (o.projects || []).some((p) => p.id === q.pjt) ? q.pjt : ''; const day = isRealDate(q.date) ? q.date : ''; const text = cleanText(q.text), reason = cleanText(q.reason); const hm = (v) => (/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(v || '') ? v : ''); const num = (v, re) => (re.test(v || '') && Number(v) > 0 ? v : '');
  const put = (k, v) => { if (v) out[k] = v; };
  if (type === 'daily') { put('date', day); put('pjtId', pid); put('todayWork', text); }
  else if (type === 'drive') { if (q.rec === 'fuel' || q.rec === 'repair') out.rec = q.rec; put('date', day); if (!out.rec) put('pjtId', pid); if (out.rec === 'fuel') { put('amount', num(q.amount, /^\d{1,10}$/)); put('liters', num(q.liters, /^\d{1,4}(?:\.\d{1,2})?$/)); } }
  else if (type === 'spend') { out.kind = q.kind === 'purchase' ? 'purchase' : 'expense'; put(out.kind === 'expense' ? 'expDate' : 'dueDate', day); put('pjtId', pid); put('vendor', cleanText(q.vendor)); put('purpose', text); if (out.kind === 'expense') { if ((o.categories || []).indexOf(q.category) !== -1) out.category = q.category; put('amount', num(q.amount, /^\d{1,10}$/)); } }
  else if (type === 'attend') { if (day && day < o.today && gap(day, o.today) <= 60) out.date = day; put('checkIn', hm(q.in)); put('checkOut', hm(q.out)); put('reason', reason); }
  else if (type === 'cert') { put('purpose', text); if (q.language === 'en') out.language = '영문(English)'; if (/^[1-9]\d?$/.test(q.copies || '')) out.copies = Number(q.copies); }
  else if (type === 'resign') { if (q.kind === '휴직' || q.kind === '퇴직') out.leaveKind = q.kind; put('lastDate', day); put('reason', reason); }
  else return null;
  return out;
}
