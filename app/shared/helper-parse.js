/* 포털 도우미(대기열 2-1-250) — 문장 해석기. 화면(DOM)·네트워크 없는 순수 함수만 둔다. AI 없이 정해진 규칙으로만 읽는다(대표님 2026-12-24).
 * 문장을 세 조각(대상·할 일·날짜/시간)으로 나눠 읽는다. 순서는 상관없다. 도우미는 저장하지 않는다 — 결과는 "열 화면의 주소"까지다.
 * 주소 값은 화면이 leavePrefill·schedulePrefill 로 다시 검사한다(잘못된 값은 버리고 빈칸). 창은 helper-bot.js. */
import { buildHash } from '../core/router.js?v=20261228d';
import { isWeekend } from './holidays.js?v=20261228d';

/* ── 날짜 도구 ── */
const pad = (n) => String(n).padStart(2, '0');
const DOW = '일월화수목금토';
const DAY = 86400000;
const ms = (k) => { const [y, m, d] = k.split('-').map(Number); return Date.UTC(y, m - 1, d); };
const keyOf = (t) => { const d = new Date(t); return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()); };
const plus = (k, n) => keyOf(ms(k) + n * DAY);
const dow = (k) => new Date(ms(k)).getUTCDay();
const span = (a, b) => Math.round((ms(b) - ms(a)) / DAY);
/** 실제로 있는 날짜인가(2027-02-30 은 아님) */
export const isRealDate = (k) => /^20\d{2}-\d{2}-\d{2}$/.test(String(k || '')) && keyOf(ms(k)) === k;
const make = (y, m, d) => { const k = y + '-' + pad(m) + '-' + pad(d); return isRealDate(k) ? k : ''; };
/** 연도 없는 월/일 → base 이후(그날 포함) 가장 가까운 날. 2/29 는 다음 윤년, 없는 날짜는 '' */
export function nearest(m, d, base) { const y0 = Number(base.slice(0, 4)); for (let y = y0; y < y0 + 9; y++) { const k = make(y, m, d); if (k && k >= base) return k; } return ''; }
const nextDow = (w, base) => plus(base, (w - dow(base) + 7) % 7);
const mondayOf = (k) => plus(k, -((dow(k) + 6) % 7));
const inMonth = (base, addMonths, d) => { const t = new Date(Date.UTC(Number(base.slice(0, 4)), Number(base.slice(5, 7)) - 1 + addMonths, 1)); return make(t.getUTCFullYear(), t.getUTCMonth() + 1, d); };
const MD = (k) => Number(k.slice(5, 7)) + '/' + Number(k.slice(8)) + '(' + DOW[dow(k)] + ')';
/** "1월 7일(목)" — 올해가 아니면 연도를 붙인다 */
export const dayText = (k, today) => (today && k.slice(0, 4) !== today.slice(0, 4) ? k.slice(0, 4) + '년 ' : '') + Number(k.slice(5, 7)) + '월 ' + Number(k.slice(8)) + '일(' + DOW[dow(k)] + ')';

/** 기간에서 근무일 수와 빠진 날(주말·공휴일). holidays = { 'YYYY-MM-DD': 이름 }(루트 holidays.js) */
export function workdays(start, end, holidays) {
  const off = []; let days = 0; const hol = holidays || {};
  for (let k = start; k <= end; k = plus(k, 1)) { if (hol[k]) off.push({ date: k, name: hol[k] }); else if (isWeekend(k)) off.push({ date: k, name: '' }); else days++; }
  return { days, off };
}
const offText = (off) => { const show = off.slice(0, 6).map((o) => MD(o.date) + (o.name ? ' ' + o.name : '')); return show.join(', ') + (off.length > 6 ? ' 외 ' + (off.length - 6) + '일' : ''); };

/** 받침에 맞는 조사: josa('안전', '으로', '로') → '안전으로'. 'ㄹ' 받침은 '로' */
export const josa = (w, a, b) => { const c = (w.charCodeAt(w.length - 1) - 0xac00) % 28; return w + (/[가-힣]$/.test(w) && c && !(a === '으로' && c === 8) ? a : b); };

/* ── 문장 조각 걷어 내기: 읽은 자리는 같은 길이의 빈칸으로 바꿔 나머지 조각과 섞이지 않게 한다 ── */
export const blank = (s, from, to) => s.slice(0, from) + ' '.repeat(to - from) + s.slice(to);
export const tidy = (text) => String(text == null ? '' : text).normalize('NFKC').replace(/[∼〜～]/g, '~').replace(/[–—−]/g, '-').replace(/\s+/g, ' ').trim().slice(0, 200);

/* ── 시간 ── */
const MER = '(오전|오후|아침|새벽|낮|저녁|밤)?\\s*';
const CLOCK = MER + '(?:(\\d{1,2})\\s*:\\s*(\\d{2})(?!\\d)|(\\d{1,2})\\s*시(?!간|공|험|설|스템)(?:\\s*(\\d{1,2})\\s*분|\\s*(반)(?![가-힣]))?)';
const TIME_RE = new RegExp('(?<![\\d/.:])' + CLOCK + '(?:\\s*(?:부터|에서|~|-)\\s*(?:~\\s*)?' + CLOCK + '(?:\\s*까지)?)?');
function clock(mer, h1, m1, h2, m2, half) {
  let h = Number(h1 != null ? h1 : h2); const m = h1 != null ? Number(m1) : half ? 30 : Number(m2 || 0); if (h > 24 || m > 59 || (h === 24 && m)) return null;
  let sure = h > 12 || h === 0 || (h1 != null && h1.length === 2 && h1[0] === '0');
  if (mer && h <= 12) { sure = true; if (mer === '오전' || mer === '아침' || mer === '새벽') h %= 12; else if (mer === '밤') h = h === 12 ? 0 : h < 6 ? h : h + 12; else h = (h % 12) + 12; }
  return { min: h * 60 + m, sure };
}
const hm = (min) => pad(Math.floor(min / 60)) + ':' + pad(min % 60);
/** 시간 조각을 읽는다 → { rest, start, end, nextDay, notes }. 오전·오후가 없는 1~6시는 오후로 본다(안내 문구를 남긴다) */
export function readTime(s) {
  const notes = []; const t = s.replace(/정오/g, '12:00').replace(/(?<![\d/.:])(\d{1,2})\s*([~-])\s*(\d{1,2}\s*시)(?!간)/, '$1시$2$3');   // 「3~5시」 → 「3시~5시」
  const m = TIME_RE.exec(t); if (!m) return { rest: t, start: '', end: '', nextDay: false, notes };
  const rest = blank(t, m.index, m.index + m[0].length);
  const a = clock(m[1], m[2], m[3], m[4], m[5], m[6]); if (!a) return { rest, start: '', end: '', nextDay: false, notes: ['시간을 알아듣지 못해 비워 두었습니다.'] };
  if (!a.sure && a.min < 7 * 60) { a.min += 720; notes.push(hm(a.min) + '(오후)로 넣었습니다. 오전이면 화면에서 바꿔 주세요.'); }
  let end = '', nextDay = false;
  if (m[8] != null || m[10] != null) {
    const b = clock(m[7], m[8], m[9], m[10], m[11], m[12]);
    if (b) { if (b.min <= a.min && !b.sure && b.min + 720 > a.min) b.min += 720; if (b.min <= a.min) nextDay = true; end = hm(b.min); }   // 9시~5시 → 17시, 22시~5시 → 다음 날 새벽
  }
  return { rest, start: hm(a.min), end, nextDay, notes };
}

/* ── 날짜 ── */
const REL = { 오늘: 0, 금일: 0, 내일: 1, 낼: 1, 명일: 1, 모레: 2, 내일모레: 2, 글피: 3, 어제: -1 };
const WEEK = { 지난: -1, 이번: 0, 금: 0, 다음: 1, 담: 1, 차: 1, 다다음: 2 };
const YEAR = { 작년: -1, 올해: 0, 금년: 0, 내년: 1 };
/* 각 규칙: [정규식, (묶음, 오늘, 기준일) → 날짜 | '' , 이름]. 기준일 = 기간의 끝을 읽을 때는 시작일, 아니면 오늘 */
const RULES = [
  [/^(20\d{2})\s*[-./년]\s*(\d{1,2})\s*[-./월]\s*(\d{1,2})(?!\d)\s*일?/, (m) => make(+m[1], +m[2], +m[3]), 'ymd'],
  [/^(\d{2})[-./](\d{1,2})[-./](\d{1,2})(?!\d)/, (m) => make(2000 + +m[1], +m[2], +m[3]), 'ymd'],
  [/^(작년|올해|금년|내년)\s*(\d{1,2})\s*[/월.]\s*(\d{1,2})(?!\d)\s*일?/, (m, today) => make(+today.slice(0, 4) + YEAR[m[1]], +m[2], +m[3]), 'ymd'],
  [/^(\d{1,2})\s*월\s*(\d{1,2})(?!\d)(?:\s*일)?/, (m, today, base) => nearest(+m[1], +m[2], base), 'md'],
  [/^(\d{1,2})\s*\/\s*(\d{1,2})(?![\d/])(?:\s*일(?![가-힣]))?/, (m, today, base) => nearest(+m[1], +m[2], base), 'md'],
  [/^(\d{1,2})\.(\d{1,2})(?![\d.]|\s*(?:일간|시간|톤|t\b|mm|m\b|개|대|%|배))/, (m, today, base) => nearest(+m[1], +m[2], base), 'md'],
  [/^(이번|다음|담|내)\s*달\s*(\d{1,2})\s*일/, (m, today) => inMonth(today, m[1] === '이번' ? 0 : 1, +m[2]), 'ymd'],
  [/^(지난|이번|다다음|다음|담|금|차)\s*주\s*([월화수목금토일])(?:요일|(?![가-힣]))/, (m, today) => plus(mondayOf(today), WEEK[m[1]] * 7 + ((DOW.indexOf(m[2]) + 6) % 7)), 'ymd'],
  [/^([월화수목금토일])요일/, (m, today, base) => nextDow(DOW.indexOf(m[1]), base), 'dow'],
  [/^(내일모레|오늘|금일|내일(?!정)|낼(?![가-힣])|명일|모레|글피|어제)/, (m, today) => plus(today, REL[m[1]]), 'ymd'],
  [/^(\d{1,2})\s*(일|주)\s*전(?![가-힣])/, (m, today) => plus(today, -m[1] * (m[2] === '주' ? 7 : 1)), 'ymd'],
  [/^(\d{1,2})\s*(일|주)\s*(?:뒤|후)(?!반)/, (m, today) => plus(today, +m[1] * (m[2] === '주' ? 7 : 1)), 'ymd']
];
const DAY_ONLY = /^(\d{1,2})\s*일(?!\s*(?:간|동안|치|짜리|차|정|반))/;   // "7일" — 기간의 끝이거나, 앞뒤로 날짜임이 드러날 때만
const pickDay = (d, base) => { for (let i = 0; i < 12; i++) { const k = inMonth(base, i, d); if (k && k >= base) return k; } return ''; };
function readAt(s, i, today, base, isEnd) {
  const t = s.slice(i); const prev = s[i - 1] || ' ';
  if (/\d/.test(t[0]) && /[\da-z/.:]/i.test(prev)) return null;   // 「ph2」의 2, 날짜 중간의 숫자
  for (const [re, fn, kind] of RULES) { const m = re.exec(t); if (m) return { from: i, to: i + m[0].length, key: fn(m, today, base), kind, raw: m[0].trim(), m }; }
  const d = DAY_ONLY.exec(t);
  if (d) { const after = t.slice(d[0].length); if (isEnd || /^\s*(?:에(?!서)|부터|까지|날|~|-|\()/.test(after) || /^\s*(?:오전\s*|오후\s*)?(?:연차|반차|휴가|병가|월차|일정|(?:[가-힣]{1,4}\s?)?(?:회의|교육|반입|점검|휴무))/.test(after)) return { from: i, to: i + d[0].length, key: pickDay(+d[1], base), kind: 'day', raw: d[0].trim(), m: d }; }
  if (isEnd) {
    const n = /^(\d{1,2})(?=\s*까지|에|$|\s+(?!시|층|명|개|대|톤|차))/.exec(t); if (n) return { from: i, to: i + n[0].length, key: pickDay(+n[1], base), kind: 'day', raw: n[0], m: n };   // 1/7~9
    const w = /^([월화수목금토일])(?![가-힣])/.exec(t); if (w) return { from: i, to: i + 1, key: nextDow(DOW.indexOf(w[1]), base), kind: 'dow', raw: w[0], m: w };   // 다음 주 월~수
  }
  return null;
}
/** 날짜 조각을 모두 읽는다 → { rest, list: [{ start, end }], notes, vague }. 기간의 끝은 시작일 이후에서 가장 가까운 날 */
export function readDates(s0, today) {
  let s = s0; const list = [], notes = []; let vague = false;
  for (let i = 0; i < s.length; i++) {
    const a = readAt(s, i, today, today, false); if (!a) continue;
    let to = a.to; const wd = /^\s*(?:\(\s*([월화수목금토일])(?:요일)?\s*\)|([월화수목금토일])요일)/.exec(s.slice(to)); if (wd && a.kind !== 'dow') { to += wd[0].length; if (a.key && DOW[dow(a.key)] !== (wd[1] || wd[2])) notes.push(MD(a.key) + '입니다. 적어 주신 요일과 다르니 날짜를 확인해 주세요.'); }
    let start = a.key, end = a.key; const sep = /^\s*(?:부터|에서|~|-)\s*(?:~\s*)?/.exec(s.slice(to)); let b = null;
    if (sep) {
      b = readAt(s, to + sep[0].length, today, start || today, true);
      if (b) {
        to = b.to; const w2 = /^\s*(?:\(\s*[월화수목금토일](?:요일)?\s*\)|[월화수목금토일]요일)/.exec(s.slice(to)); if (w2 && b.kind !== 'dow') to += w2[0].length; end = b.key;
        if (a.kind === 'md' && start && end && (b.kind === 'md' || b.kind === 'day')) {   // 올해 이미 시작해 오늘도 이어지는 기간(12/24 에 「12/23~12/26」)은 올해로 본다
          const s1 = make(+today.slice(0, 4), +a.m[1], +a.m[2]) || ''; const e1 = s1 && s1 < today ? (b.kind === 'md' ? nearest(+b.m[1], +b.m[2], s1) : pickDay(+b.m[1], s1)) : ''; if (e1 && e1 >= today && span(s1, e1) <= 31) { start = s1; end = e1; }
        }
      } else if (/부터/.test(sep[0])) to += sep[0].length;
    }
    const tail = /^\s*까지/.exec(s.slice(to)); if (tail) to += tail[0].length;
    if (!start) notes.push(a.raw + '은(는) 없는 날짜라 비워 두었습니다.');
    else if (b && (!end || end < start || span(start, end) > 92)) { notes.push(end ? '기간이 거꾸로이거나 너무 길어 종료일을 비워 두었습니다.' : b.raw + '은(는) 없는 날짜라 종료일을 비워 두었습니다.'); end = ''; }
    else if (!b && a.kind === 'md' && start.slice(0, 4) !== today.slice(0, 4) && span(today, start) > 180) notes.push('올해 ' + a.raw + '은(는) 지나서 ' + start.slice(0, 4) + '년으로 잡았습니다.');
    if (start) list.push({ start, end });
    for (let m; start && (m = /^\s*,\s*(\d{1,2})(?:\s*일)?(?=\s|,|$)/.exec(s.slice(to)));) { const k = pickDay(+m[1], start); if (k) list.push({ start: k, end: k }); to += m[0].length; }   // 「1/7, 8」 — 날짜가 둘이다
    s = blank(s, i, to); i = to - 1;
  }
  const dur = /(?:\d{1,2}\s*일\s*(?:간|동안)|(?:하루|이틀|사흘|나흘|일주일)(?:간|\s*동안)?)/.exec(s);
  if (dur) { s = blank(s, dur.index, dur.index + dur[0].length); if (!/^하루/.test(dur[0]) && list.length === 1 && list[0].start === list[0].end) { list[0].end = ''; notes.push('「' + dur[0].trim() + '」은 종료일을 화면에서 골라 주세요.'); } }
  const wk = /(?:이번|다음|다다음|담)\s*(?:주|달)(?:에)?(?=\s|$)/.exec(s); if (wk) { s = blank(s, wk.index, wk.index + wk[0].length); if (!list.length) { vague = true; notes.push('「' + wk[0].trim() + '」만으로는 날짜를 알 수 없어 비워 두었습니다.'); } }
  return { rest: s, list, notes, vague };
}

/* ── 할 일 사전 ── 휴가·일정 낱말. 다른 문서는 helper-docs.js, 메뉴 열기는 helper-menu.js */
export const LEAVE_WORDS = [
  [/예비군|민방위/, '예비군/민방위(유급)', '예비군/민방위'], [/병가/, '병가(무급)', '병가'], [/생리\s*휴가/, '생리휴가(무급)', '생리휴가'], [/배우자\s*출산/, '배우자출산휴가(유급)', '배우자출산휴가'], [/유산|사산/, '유산·사산휴가(유급)', '유산·사산휴가'],
  [/출산\s*(?:전후)?\s*휴가/, '출산전후휴가(유급)', '출산전후휴가'], [/육아\s*휴직/, '육아휴직(무급)', '육아휴직'], [/가족\s*돌봄/, '가족돌봄휴가(무급)', '가족돌봄휴가'], [/반차/, 'half', '반차'], [/연차|연가|월차|휴가/, '연차(유급)', '연차']
];
const HALF = { 오전: '반차-오전(유급)', 오후: '반차-오후(유급)' };
/** 일정 분류 추정 — PJT 일정 화면(pjt/schedule.js detectCat)과 같은 순서·같은 결과(시험이 맞대 본다) */
export const CAT_WORDS = [[/회의/, 'meeting', '회의'], [/교육|훈련/, 'edu', '교육'], [/반입|입고/, 'in', '반입'], [/설치|시공|FCU|EHU/, 'fcu', '설치'], [/휴무|휴일|휴가/, 'off', '휴무'], [/안전|점검|대피|소방|TBM/, 'safety', '안전'], [/품질|QC|공정회의|KISCO/, 'quality', '품질']];
export const catOf = (text) => { const c = CAT_WORDS.find((x) => x[0].test(text)); return c ? c[1] : 'admin'; };
export const POS = /등록|신청|추가|잡아|잡자|넣어|올려|작성|상신|만들|쓸게|쓸래|쓰고|써\s*줘|낼게|내\s*줘/g;
export const HARD = /취소|삭제|지워|철회|회수|수정|변경|바꿔|바꾸|옮겨|미뤄|연기|촉진|수당/g;
const SOFT = /조회|확인|보여|알려|남은|남았|잔여|며칠|몇|얼마|언제|누구|누가|어디|규정/g;
export const lastAt = (re, s) => { let at = -1; for (const m of s.matchAll(re)) at = m.index; return at; };

/* ── 프로젝트 찾기 ── */
const TOKEN = /[a-z]+\d*|\d+|[가-힣]+/g;
const tokensOf = (s) => [...String(s || '').normalize('NFKC').toLowerCase().matchAll(TOKEN)].map((m) => ({ t: m[0], from: m.index, to: m.index + m[0].length }));
const GENERIC = new Set(['현장', '공사', '프로젝트', 'pjt', '작업', '설치', '회의', '교육', '반입', '안전', '점검', '품질', '휴무', '자재', '신축', '일정', '등록', '오전', '오후', '연차', '반차', '휴가', '시공', '훈련', '입고', '설치공사']);
const useful = (t) => t.length >= 2 && !/^\d+$/.test(t) && !GENERIC.has(t);
const PARTICLE = /(?:에서|으로|에다|에|로|을|를|은|는|이|가|의|도)$/;
/** 「부르는 이름」 — 프로젝트 문서의 nicknames(쉼표로 여러 개인 글, 또는 목록) */
export const nicknamesOf = (p) => (Array.isArray(p && p.nicknames) ? p.nicknames : String((p && p.nicknames) || '').split(/[,\n]/)).map((x) => String(x || '').trim()).filter(Boolean);
function keysOf(p) {
  const keys = new Map(); const name = String(p.name || '');
  [name, name.replace(/\([^)]*\)/g, ' '), p.id].concat(nicknamesOf(p)).forEach((src) => { const ts = tokensOf(src).map((x) => x.t); for (let i = 0; i < ts.length; i++) for (let j = i; j < ts.length; j++) { const k = ts.slice(i, j + 1).join(''); keys.set(k, keys.get(k) || (i === 0 && j === ts.length - 1)); } });
  return keys;
}
/** 문장에서 프로젝트를 찾는다. projects = [{ id, name, nicknames?, allowed }] → { state: one|many|weak|denied|none, list, spans }
 *  대소문자·띄어쓰기·'-'·'_' 는 무시. 권한 없는 프로젝트는 후보에서 뺀다 — 그 프로젝트만 걸렸으면 denied(다른 프로젝트로 돌리지 않는다) */
export function findProjects(text, projects) {
  const masked = String(text || '').toLowerCase().replace(/일정|스케줄|등록|추가|신청/g, (x) => ' '.repeat(x.length)); const ts = tokensOf(masked); const hits = [];
  const forms = ts.map((x) => { const stem = /^[가-힣]/.test(x.t) ? x.t.replace(PARTICLE, '') : x.t; return stem.length >= 2 && stem !== x.t ? [x.t, stem] : [x.t]; });
  (projects || []).forEach((p) => {
    const keys = keysOf(p); const used = new Set(), spans = []; let score = 0, full = false;
    for (let n = Math.min(6, ts.length); n >= 1; n--) for (let i = 0; i + n <= ts.length; i++) {
      const idx = Array.from({ length: n }, (_, k) => i + k); if (idx.some((k) => used.has(k)) || !idx.some((k) => useful(forms[k][forms[k].length - 1]) || (n > 1 && !GENERIC.has(ts[k].t)))) continue;
      const head = ts.slice(i, i + n - 1).map((x) => x.t).join(''); const f = forms[i + n - 1].find((x) => keys.has(head + x)); if (f == null || (head + f).length < 2 || /^\d+$/.test(head + f)) continue;
      idx.forEach((k) => used.add(k)); score += (head + f).length; if (keys.get(head + f)) full = true; spans.push([ts[i].from, ts[i + n - 1].from + f.length]);
    }
    if (score) {
      const pre = (t) => (/^([a-z]+)\d+$/.exec(t) || [])[1]; const mine = [...keys.keys()].filter((k) => pre(k)); const clash = ts.some((x, k) => !used.has(k) && pre(x.t) && mine.some((m) => pre(m) === pre(x.t)));   // 「p4 ph3」인데 Ph2 만 있는 경우처럼 번호가 어긋나면 바로 열지 않는다
      hits.push({ p, score, full, clash, weak: false, spans }); return;
    }
    const parts = tokensOf(p.name).map((x) => x.t).filter((t) => /^[가-힣]/.test(t) && useful(t));
    ts.forEach((x, k) => { const u = forms[k][forms[k].length - 1]; if (!/^[가-힣]/.test(u) || !useful(u) || !parts.some((t) => t.indexOf(u) !== -1 || u.indexOf(t) === 0)) return; hits.push({ p, score: u.length, full: false, clash: false, weak: true, spans: [[x.from, x.from + u.length]] }); });
  });
  const strong = hits.filter((h) => !h.weak); let pool = strong.length ? strong : hits; if (!pool.length) return { state: 'none', list: [], spans: [] };
  const top = Math.max(...pool.map((h) => h.score)); pool = pool.filter((h) => h.score === top); if (pool.some((h) => h.full)) pool = pool.filter((h) => h.full);
  const open = pool.filter((h) => h.p.allowed); const spans = open.concat(pool).flatMap((h) => h.spans);
  if (!open.length) return strong.length && !pool.every((h) => h.clash) ? { state: 'denied', list: [], spans } : { state: 'none', list: [], spans: [] };
  const list = [...new Map(open.map((h) => [h.p.id, h.p])).values()]; if (list.length > 1) return { state: 'many', list, spans };
  return { state: open[0].weak || open[0].clash ? 'weak' : 'one', list, spans };
}

/* ── 일정 제목: 읽은 조각과 명령 말(일정 등록해 줘 …)을 걷어 낸 나머지 ── */
const CMD = '(?:(?:일정|스케줄)(?:을|를|도)?|(?:등록|신청|추가|작성)(?:을|를)?(?:\\s*(?:해\\s*줘요?|해\\s*주세요|해주라|할게요?|하자|해요?|부탁(?:해요?|드려요|드립니다)?|바랍니다))?|(?:잡아|넣어|올려|만들어|써)(?:\\s*(?:줘요?|주세요|놔|두자))?|잡자|부탁(?:해요?|드려요|드립니다)|해\\s*줘요?|해\\s*주세요|좀|새|새로)';
const CMD_HEAD = new RegExp('^' + CMD + '(?=\\s|$)\\s*'), CMD_TAIL = new RegExp('(?:^|\\s+|(?<=[가-힣a-zA-Z0-9)]))' + CMD + '$');
function titleOf(rest) {
  let s = rest.replace(/[.,!?~]+(?=\s|$)/g, ' ').replace(/(^|\s)(?:에서|에다|에|으로|로|을|를|은|는|이|가|의|부터|까지|도)(?=\s|$)/g, '$1').replace(/\s+/g, ' ').trim(), was;
  do { was = s; s = s.replace(CMD_HEAD, '').replace(CMD_TAIL, '').trim(); } while (s !== was);
  return s.replace(/([가-힣]{2,})(?:을|를)$/, '$1').slice(0, 100).trim();
}

/* ── 결과 만들기 ── */
export const leaveHash = (v) => buildHash('edoc', '/new/leave', { fill: '1', leaveType: v.leaveType, start: v.start, end: v.end, days: v.days ? String(v.days) : '', reason: v.reason, deputy: v.deputy });
export const scheduleHash = (id, v) => buildHash('pjt', '/' + encodeURIComponent(id) + '/schedule' + (v.date ? '/' + v.date : ''), { add: '1', end: v.end && v.end !== v.date ? v.end : '', time: v.time, timeEnd: v.timeEnd, cat: v.cat, title: v.title });

function leaveResult(s, word, dates, ctx) {
  const { today, holidays } = ctx; const x = ctx.extra || {}; const plusX = (v) => Object.assign(v, x.reason ? { reason: x.reason } : {}, x.deputy ? { deputy: x.deputy } : {}); const notes = dates.notes.slice(); let type = word[1], label = word[2]; const half = type === 'half';
  if (half) { const am = /오전/.test(s), pm = /오후/.test(s); if (am !== pm) { label = (am ? '오전' : '오후') + ' 반차'; type = HALF[am ? '오전' : '오후']; } }
  const needHalf = type === 'half';
  const build = (r, t) => {
    if (!r) return plusX({ leaveType: t, start: '', end: '', days: half ? 0.5 : '' });
    const end = half ? r.start : r.end; const w = end ? workdays(r.start, end, holidays) : { days: '', off: [] }; return plusX({ leaveType: t, start: r.start, end, days: half ? (w.days ? 0.5 : 0) : w.days, off: w.off });
  };
  const base = { intent: 'leave', notes, options: [] };
  if (dates.list.length > 1) return Object.assign(base, { status: 'ask', say: '날짜가 여러 개입니다. 신청서는 한 번에 한 장이라 하나를 골라 주세요.', options: dates.list.slice(0, 6).flatMap((r) => (needHalf ? ['오전', '오후'] : ['']).map((h) => ({ label: dayText(r.start, today) + (r.end && r.end !== r.start ? '~' + MD(r.end) : '') + ' ' + (h ? h + ' 반차' : label), hash: leaveHash(build(r, h ? HALF[h] : type)) }))) });
  const r = dates.list[0] || null; if (half && r && r.end !== r.start) notes.push('반차는 하루만 신청할 수 있어 ' + MD(r.start) + '로 넣었습니다.');
  const v = build(r, type);
  if (r && v.end && !v.days) return Object.assign(base, { status: 'off', values: v, say: (v.off.length > 1 ? '고르신 기간이 모두' : dayText(r.start, today) + '은') + ' 쉬는 날(' + (v.off.map((o) => o.name).find(Boolean) || '주말') + ')이라 ' + josa(label, '을', '를') + ' 쓰지 않아도 됩니다.', options: needHalf ? [] : [{ label: '그래도 화면 열기', hash: leaveHash(v) }] });
  if (needHalf) return Object.assign(base, { status: 'ask', say: (r ? dayText(r.start, today) + ' ' : '') + '오전 반차인가요, 오후 반차인가요?', options: ['오전', '오후'].map((h) => ({ label: h + ' 반차', hash: leaveHash(build(r, HALF[h])) })) });
  if (v.off && v.off.length && !half) { const t = offText(v.off); notes.push((/[가-힣]$/.test(t) ? josa(t, '은', '는') : t + '은') + ' 뺐습니다.'); }
  if (r && !holidays) notes.push('공휴일 자료를 읽지 못해 주말만 뺐습니다. 일수를 확인해 주세요.');
  if (!x.reason || !x.deputy) notes.push((!x.reason && !x.deputy ? '사유와 업무 대리인은' : x.reason ? '업무 대리인은' : '사유는') + ' 이어서 말씀하시거나 화면에서 적어 주세요.');
  const when = !r ? '' : dayText(r.start, today) + (v.end && v.end !== v.start ? '~' + dayText(v.end, today) : '') + ' '; const many = v.end && v.end !== v.start ? ' ' + v.days + '일' : '';
  return Object.assign(base, { status: 'open', values: v, hash: leaveHash(v), say: when + label + many + ' 신청 화면을 열겠습니다.' + (r || dates.notes.length ? '' : ' 날짜는 화면에서 골라 주세요.') });
}
function scheduleResult(rest, dates, time, found, ctx) {
  const { today } = ctx; const notes = dates.notes.concat(time.notes); let t = rest; found.spans.forEach(([a, b]) => { t = blank(t, a, b); });
  const title = titleOf(t), cat = catOf(title); const catName = (CAT_WORDS.find((c) => c[1] === cat) || [])[2];
  const val = (r) => ({ date: r ? r.start : '', end: r ? (time.nextDay && r.end === r.start ? plus(r.start, 1) : r.end) : '', time: time.start, timeEnd: time.end, cat, title });
  const one = dates.list[0] || null; const v = val(one); const mins = [time.start, time.end].filter((x) => x && Number(x.slice(3)) % 10); if (mins.length) notes.push('분은 10분 단위라 내림해서 넣습니다.');
  const what = [one ? dayText(one.start, today) + (v.end && v.end !== v.date ? '~' + MD(v.end) : '') : '', time.start ? time.start + (time.end ? '~' + time.end : '') : '', title ? '「' + title + '」' : ''].filter(Boolean).join(' ');
  const base = { intent: 'schedule', notes, values: v, options: [] }; const opts = (list) => list.slice(0, 12).map((p) => ({ label: p.name, hash: scheduleHash(p.id, v) }));
  if (found.state === 'denied') return Object.assign(base, { status: 'denied', say: '권한이 없습니다. 참여하는 프로젝트의 일정만 등록할 수 있습니다.', options: [] });
  if (found.state !== 'one') {
    const all = (ctx.projects || []).filter((p) => p.allowed); if (!all.length) return Object.assign(base, { status: 'denied', say: '일정을 등록할 수 있는 프로젝트가 없습니다.', options: [] });
    const say = found.state === 'many' ? '어느 프로젝트인가요?' : found.state === 'weak' ? '이 프로젝트가 맞나요?' : '어느 프로젝트의 일정인가요?'; return Object.assign(base, { status: 'ask', say, options: opts(found.list.length ? found.list : all) });
  }
  const p = found.list[0];
  if (dates.list.length > 1) return Object.assign(base, { status: 'ask', project: p.id, say: '날짜가 여러 개입니다. 하나를 골라 주세요.', options: dates.list.slice(0, 6).map((r) => ({ label: dayText(r.start, today) + (r.end && r.end !== r.start ? '~' + MD(r.end) : ''), hash: scheduleHash(p.id, val(r)) })) });
  if (!one && !dates.notes.length) notes.push('날짜는 화면에서 골라 주세요.');
  if (time.start && !time.end) notes.push('끝나는 시간은 화면에서 맞춰 주세요.');
  return Object.assign(base, { status: 'open', project: p.id, hash: scheduleHash(p.id, v), say: p.name + ' ' + (what ? what + ' ' : '') + '일정 등록 창을 열겠습니다.' + (catName && title ? ' 분류는 ' + josa(catName, '으로', '로') + ' 넣었습니다.' : '') });
}

/** 문장 → 결과. ctx = { today:'YYYY-MM-DD', holidays: {날짜:이름}|null, projects: [{ id, name, nicknames, allowed }]|undefined, can: { leave, schedule } }
 *  결과 status: open(hash 로 바로 이동) · ask(options 중 고르기) · off(쉬는 날) · denied(권한 없음) · needProjects(목록을 읽어 다시 부를 것) · unsupported(등록·신청이 아닌 요청) · unknown */
export function parseCommand(text, ctx) {
  const c = Object.assign({ can: {} }, ctx); const src = tidy(text); const none = (status, intent, say) => ({ status, intent: intent || '', say, notes: [], options: [] });
  if (!src) return none('unknown', '', '무엇을 도와드릴까요?');
  const word = LEAVE_WORDS.find((w) => w[0].test(src)); const sched = /일정|스케줄/.test(src); const cue = CAT_WORDS.some((x) => x[0].test(src)); const pos = lastAt(POS, src), hard = lastAt(HARD, src), soft = lastAt(SOFT, src);
  const wantSched = sched || (!word && (/회의|교육|반입/.test(src) || (cue && pos !== -1)));
  const time = readTime(src); const dates = readDates(time.rest, c.today);
  let found = null; const look = () => { if (!found) found = findProjects(dates.rest, c.projects); return found; };
  const unsupported = (intent) => none('unsupported', intent, '「빠른 작성」은 새로 등록·신청하는 화면만 열어 드립니다. 조회·수정·취소는 해당 화면에서 해 주세요.');
  if (word) {
    const both = sched && c.can.leave && c.can.schedule; if (both && !c.projects) return none('needProjects', 'schedule', '');
    if (hard !== -1 || soft > pos) return unsupported('leave');
    if (both && ['one', 'many', 'weak'].indexOf(look().state) !== -1) {   // 「p4 ph2 휴가 일정 등록」 — 휴가 신청인지 현장 일정인지 묻는다
      const l = leaveResult(dates.rest, word, dates, c), s = scheduleResult(dates.rest, dates, time, found, c); const opt = (r, name) => (r.hash ? [{ label: name, hash: r.hash }] : r.options.map((o) => ({ label: name + ' · ' + o.label, hash: o.hash })));
      return { status: 'ask', intent: '', say: '휴가 신청인가요, 프로젝트 일정 등록인가요?', notes: [], options: opt(l, word[2] + ' 신청').concat(opt(s, '일정 등록')).slice(0, 12) };
    }
    if (!c.can.leave) return none('denied', 'leave', '권한이 없습니다. 전자결재를 쓸 수 있는 계정이 아닙니다.');
    return leaveResult(src, word, dates, c);
  }
  if (wantSched || cue) {
    const lost = none('unknown', '', '무슨 뜻인지 알아듣지 못했습니다.'); if (!wantSched && !c.can.schedule) return lost;   // 「안전」「점검」 같은 낱말만 있으면 프로젝트 이름이 함께 있을 때만 일정으로 본다
    if (wantSched && Math.max(hard, soft) > pos) return unsupported('schedule');
    if (!c.can.schedule) return none('denied', 'schedule', '권한이 없습니다. PJT 일정은 PJT 권한이 있는 계정만 등록할 수 있습니다.');
    if (!c.projects) return none('needProjects', 'schedule', '');
    if (!wantSched && look().state === 'none') return lost; if (Math.max(hard, soft) > pos) return unsupported('schedule');
    return scheduleResult(dates.rest, dates, time, look(), c);
  }
  return none('unknown', '', '무슨 뜻인지 알아듣지 못했습니다.');
}

/* ── 화면 쪽 검사: 주소 값은 누구나 고칠 수 있으므로 화면이 다시 확인하고, 잘못된 값은 버린다 ── */
/** 주소로 받은 글: 줄바꿈·제어문자를 빼고 200자까지 */
export const cleanText = (v) => String(v || '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, 200);
/** 휴가 신청 화면의 미리 채울 값(대리인은 직원 목록이 있는 화면이 직접 확인한다). 주소에 도우미 값이 하나도 없으면 null(원래 기본값). 일수는 주소 값을 믿지 않고 다시 센다 */
export function leavePrefill(query, types, holidays) {
  const q = query || {}; if (!['leaveType', 'start', 'end', 'days'].some((k) => q[k]) && q.fill !== '1') return null;
  const leaveType = types.indexOf(q.leaveType) !== -1 ? q.leaveType : types[0]; const half = leaveType.indexOf('반차') !== -1; const startDate = isRealDate(q.start) ? q.start : '';
  const endDate = !startDate ? '' : half ? startDate : isRealDate(q.end) && q.end >= startDate && span(startDate, q.end) <= 366 ? q.end : '';
  const reason = q.fill === '1' ? cleanText(q.reason) : '';
  return Object.assign({ leaveType, startDate, endDate, days: half ? 0.5 : startDate && endDate ? workdays(startDate, endDate, holidays).days || '' : '' }, reason ? { reason } : {});
}
/** PJT 일정 등록 창의 미리 채울 값(add=1 일 때만). date = 주소의 날짜 칸, cats = 허용된 분류 */
export function schedulePrefill(query, date, cats) {
  const q = query || {}; if (q.add !== '1') return null; const sdate = isRealDate(date) ? date : ''; const edate = sdate && isRealDate(q.end) && q.end >= sdate && span(sdate, q.end) <= 366 ? q.end : sdate;
  const at = (v) => (/^(?:[01]\d|2[0-3]):[0-5]\d$|^24:00$/.test(String(v || '')) ? [v.slice(0, 2), v[3] + '0'] : null); const s = at(q.time), e = s && (at(q.timeEnd) || s);
  const text = String(q.title || '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, 100);
  return Object.assign({ text, tag: cats.indexOf(q.cat) !== -1 ? q.cat : 'admin', sdate, edate }, s ? { sh: s[0], sm: s[1], eh: e[0], em: e[1] } : {});
}
