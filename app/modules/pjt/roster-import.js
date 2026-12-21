/* 근로자 연명부 — 엑셀(.xlsx)·CSV 일괄 등록(외주 인력용, 대기열 4-7-102, 대표님 2026-12-02 "만든다 · 주민번호까지만").
 * 순수 규칙만 둔다(화면·네트워크 없음 — tests/pjt-roster-import.test.mjs). 저장 규칙은 한 명씩 등록할 때와 같은 validateWorker 를 그대로 쓴다.
 * 받는 칸: 이름·생년월일·성별·전화번호·입사일·소속(팀장 이름)·주민(외국인)등록번호. 일당·은행·계좌는 받지 않는다(등록 뒤 한 명씩).
 * 파일은 브라우저에서만 읽고 어디에도 저장하지 않는다. 주민번호는 화면에 가려서 보이고, 저장은 서버(identityAct)가 암호화해서 한다. */
import { validateWorker, parseJumin, fmtPhone, fmtJumin } from './roster.js?v=20261221t10';

export const MAX_ROWS = 200;
/** 칸 이름(머리글) — 업체마다 이름이 달라서 비슷한 말을 함께 받는다. 띄어쓰기·별표·괄호는 무시하고 비교 */
export const COLUMNS = [
  { k: 'name', label: '이름', req: true, alias: ['이름', '성명', '성함', '근로자명', '근로자'] },
  { k: 'birth', label: '생년월일', alias: ['생년월일', '생일', '출생일'] },
  { k: 'gender', label: '성별', alias: ['성별'] },
  { k: 'phone', label: '전화번호', alias: ['전화번호', '휴대폰', '휴대폰번호', '휴대전화', '핸드폰', '연락처', '전화'] },
  { k: 'hireDate', label: '입사일', alias: ['입사일', '투입일', '입사일자', '투입일자', '등록일'] },
  { k: 'team', label: '소속(팀장 이름)', alias: ['소속', '소속팀', '팀', '팀장', '소속팀장', '팀장이름', '소속팀장이름'] },
  { k: 'jumin', label: '주민(외국인)등록번호', alias: ['주민등록번호', '주민번호', '외국인등록번호', '주민외국인등록번호', '등록번호'] }
];
const norm = (s) => String(s == null ? '' : s).replace(/[\s*·:()（）\[\]]/g, '').toLowerCase();
const ALIAS = new Map(); COLUMNS.forEach((c) => c.alias.forEach((a) => ALIAS.set(norm(a), c.k)));

/** 양식(CSV) 행 — 머리글 + 예시 1줄(예시 줄은 올려도 건너뛴다) */
export const templateRows = () => [COLUMNS.map((c) => c.label), ['예시) 홍길동', '1990-01-02', '남', '010-1234-5678', '2026-12-01', '김팀장', '900102-1234567']];

/** 간단한 CSV 읽기(큰따옴표·쉼표·줄바꿈 지원, 맨 앞 BOM 제거) → 행 배열 */
export function parseCsv(text) {
  const s = String(text || '').replace(/^﻿/, ''); const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (q) { if (ch === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; continue; }
    if (ch === '"') q = true; else if (ch === ',') { row.push(cell); cell = ''; } else if (ch === '\n' || ch === '\r') { if (ch === '\r' && s[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; } else cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

/** 머리글 줄 찾기(앞 10줄 안에서 "이름" 칸이 있는 첫 줄) → { at, map: { 칸번호: 키 } } 또는 null */
export function findHeader(rows) {
  for (let i = 0; i < Math.min(10, (rows || []).length); i++) {
    const map = {}; const seen = new Set();
    (rows[i] || []).forEach((v, j) => { const k = ALIAS.get(norm(v)); if (k && !seen.has(k)) { map[j] = k; seen.add(k); } });
    if (seen.has('name')) return { at: i, map };
  }
  return null;
}

const pad = (n) => String(n).padStart(2, '0');
const realDay = (y, m, d) => { const t = new Date(Date.UTC(y, m - 1, d)); return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d && y >= 1900 && y <= 2100; };
/** 날짜 칸 → 'YYYY-MM-DD' / '' (빈 칸) / null (알아볼 수 없음). 엑셀 날짜 일련번호·2026.12.01·2026/12/1·20261201 을 받는다 */
export function toDay(v) {
  if (v === '' || v == null) return '';
  if (typeof v === 'number' || /^\d{5}(\.\d+)?$/.test(String(v).trim())) {
    const n = Math.floor(Number(v)); if (n > 10000 && n < 80000) { const t = new Date(Date.UTC(1899, 11, 30) + n * 86400000); return t.getUTCFullYear() + '-' + pad(t.getUTCMonth() + 1) + '-' + pad(t.getUTCDate()); }
  }
  const s = String(v).trim(); let m = /^(\d{4})[-./년\s]+(\d{1,2})[-./월\s]+(\d{1,2})일?$/.exec(s) || /^(\d{4})(\d{2})(\d{2})$/.exec(s);
  if (!m) return null; const y = +m[1], mo = +m[2], d = +m[3]; return realDay(y, mo, d) ? y + '-' + pad(mo) + '-' + pad(d) : null;
}
/** 성별 → '남' | '여' | '' | null(알아볼 수 없음) */
export function toGender(v) {
  const s = String(v == null ? '' : v).trim().toLowerCase(); if (!s) return '';
  if (['남', '남자', '남성', 'm', 'male'].indexOf(s) !== -1) return '남'; if (['여', '여자', '여성', 'f', 'female'].indexOf(s) !== -1) return '여'; return null;
}
/** 주민번호 칸 → 숫자 13자리 문자열(엑셀이 숫자로 저장해 앞자리 0 이 빠진 12자리는 0 을 붙인다) */
export function toJuminDigits(v) {
  if (v === '' || v == null) return ''; let d = typeof v === 'number' ? String(Math.round(v)) : String(v).replace(/\D/g, '');
  if (typeof v === 'number' && d.length === 12) d = '0' + d; return d;
}
/** 전화번호: 엑셀이 숫자로 저장해 앞자리 0 이 빠진 값(1012345678)은 0 을 붙인다 */
export function toPhone(v) { if (v === '' || v == null) return ''; let d = String(v).replace(/\D/g, ''); if (typeof v === 'number' && /^1\d{8,9}$/.test(d)) d = '0' + d; return fmtPhone(d); }
/** 주민번호를 화면에 보일 때: 앞 7자리만(뒤 6자리는 가림) */
export const maskDigits = (d) => (d && d.length >= 7 ? fmtJumin(d).slice(0, 8) + '●●●●●●' : d ? '●'.repeat(d.length) : '');

/** 팀장 찾기: 기존 명부에서 재직 중인 팀장/독립(소속 없음) 중 이름이 같은 사람, 없으면 같은 파일에서 소속을 비워 둔 줄. 둘 이상이면 모호 */
function findLeader(name, masters, fileLeaders) {
  const n = String(name || '').trim(); if (!n) return { id: '' };
  const hits = (masters || []).filter((m) => !m.leaderId && !m.resigned && String(m.name || '').trim() === n);
  if (hits.length === 1) return { id: hits[0].id, label: hits[0].name + ' 팀' };
  if (hits.length > 1) return { error: '소속 "' + n + '" 과 이름이 같은 팀장이 ' + hits.length + '명입니다. 등록 뒤 한 명씩 소속을 골라 주세요.' };
  const fh = fileLeaders.filter((x) => x.name === n);
  if (fh.length === 1) return { id: '', file: n, label: n + ' 팀(이 파일)' };
  if (fh.length > 1) return { error: '소속 "' + n + '" 과 이름이 같은 사람이 파일에 ' + fh.length + '명입니다.' };
  return { error: '소속 "' + n + '" 팀장을 명부에서 찾지 못했습니다(재직 중인 팀장 이름과 같아야 합니다). 비워 두면 팀장/독립으로 등록됩니다.' };
}

/** 행 배열 → 등록 계획. o = { masters, hrLinked(name, birth) }
 *  반환 { ok, error?, header:[키…], rows:[{ line, name, birth, gender, phone, hireDate, teamLabel, juminMasked, status:'ok'|'warn'|'error'|'skip', msgs:[], id, base, info, digits }], counts } */
export function planImport(raw, o) {
  const opt = o || {}; const masters = opt.masters || []; const rows = (raw || []).map((r) => (Array.isArray(r) ? r : []));
  const h = findHeader(rows); if (!h) return { ok: false, error: '머리글 줄을 찾지 못했습니다. 첫 줄에 "이름" 칸이 있어야 합니다(양식을 받아 쓰면 맞습니다).', rows: [], counts: {} };
  const keys = Object.values(h.map); const body = [];
  for (let i = h.at + 1; i < rows.length; i++) {
    const r = rows[i]; const v = {}; Object.keys(h.map).forEach((j) => { const c = r[j]; v[h.map[j]] = typeof c === 'string' ? c.trim() : c; });
    const blank = Object.values(v).every((x) => x === '' || x == null); if (blank) continue;
    if (/^예시/.test(String(v.name || ''))) continue;
    body.push({ line: i + 1, v });
  }
  if (body.length > MAX_ROWS) return { ok: false, error: '한 번에 ' + MAX_ROWS + '명까지 올릴 수 있습니다(지금 ' + body.length + '명). 파일을 나눠 주세요.', rows: [], counts: {} };
  // 1차: 칸 값 정리
  const pre = body.map(({ line, v }) => {
    const msgs = []; const name = String(v.name == null ? '' : v.name).replace(/\s+/g, ' ').trim();
    const birth = toDay(v.birth); if (birth === null) msgs.push('생년월일을 알아볼 수 없습니다(예: 1990-01-02).');
    const hireDate = toDay(v.hireDate); if (hireDate === null) msgs.push('입사일을 알아볼 수 없습니다(예: 2026-12-01).');
    const gender = toGender(v.gender); if (gender === null) msgs.push('성별은 남·여로 적어 주세요.');
    const digits = toJuminDigits(v.jumin); const pj = digits ? parseJumin(digits) : null; if (digits && !pj.valid) msgs.push('주민(외국인)등록번호 형식이 올바르지 않습니다(13자리).');
    const phone = toPhone(v.phone);
    return { line, name, birth: birth || '', gender: gender || '', phone, hireDate: hireDate || '', team: String(v.team == null ? '' : v.team).trim(), digits, pj, msgs };
  });
  // 같은 파일 안의 팀장 후보(소속을 비워 둔 줄)
  const fileLeaders = pre.filter((p) => p.name && !p.team).map((p) => ({ name: p.name, id: '' }));
  const planned = []; const out = [];
  pre.forEach((p) => {
    const msgs = p.msgs.slice(); let status = 'ok'; let leader = { id: '' };
    if (p.team) { leader = findLeader(p.team, masters, fileLeaders); if (leader.error) msgs.push(leader.error); }
    let v = null;
    const bday = p.birth || (p.pj && p.pj.valid ? p.pj.birth : '');   // 기존 명부의 문서 id 가 이름_생년월일 모양이 아닌 사람(옛 이전분)도 있어 이름·생년월일로 한 번 더 본다
    if (!msgs.length && p.name && bday && masters.some((m) => String(m.name || '').trim() === p.name && m.birth === bday)) msgs.push('이미 명부에 있는 사람입니다(같은 이름·생년월일).');
    if (!msgs.length) {
      v = validateWorker({ name: p.name, birth: p.birth, gender: p.gender, hireDate: p.hireDate, phone: p.phone, jumin: p.digits ? fmtJumin(p.digits) : '', leaderId: leader.id || '', resignedDate: '' }, { editing: null, masters: masters.concat(planned), hrLinked: !!(opt.hrLinked && opt.hrLinked(p.name, p.birth || (p.pj && p.pj.birth) || '')) });
      if (!v.ok) msgs.push.apply(msgs, v.errors.map((e) => (/이미 등록/.test(e) ? (masters.some((m) => m.id === v.id) ? '이미 명부에 있는 사람입니다(같은 이름·생년월일).' : '이 파일 안에 같은 이름·생년월일이 두 번 있습니다.') : e)));
    }
    if (msgs.length) status = 'error';
    else { planned.push({ id: v.id, name: v.base.name, leaderId: v.base.leaderId }); const fl = fileLeaders.find((x) => x.name === p.name && !x.id); if (fl && !p.team) fl.id = v.id; if (v.confirms.length) { status = 'warn'; v.confirms.forEach((c) => msgs.push(c.replace(/\n그대로 저장할까요\?$/, ''))); } }
    out.push({ line: p.line, name: p.name, birth: (v && v.base && v.base.birth) || p.birth, gender: (v && v.base && v.base.gender) || p.gender, phone: p.phone, hireDate: p.hireDate, team: p.team, teamLabel: leader.label || (p.team ? p.team : '팀장/독립'), juminMasked: maskDigits(p.digits), status, msgs, fileTeam: leader.file || '', id: v ? v.id : '', base: v && status !== 'error' ? v.base : null, info: v && status !== 'error' ? v.info : null, digits: v && status !== 'error' ? v.digits : '' });
  });
  // 같은 파일 안에서 뒤에 나온 팀장을 앞줄이 가리킨 경우: 팀장 id 가 나중에 정해졌으니 다시 채운다
  out.forEach((r) => {
    if (!r.fileTeam || r.status === 'error') return; const fl = fileLeaders.find((x) => x.name === r.fileTeam);
    if (fl && fl.id) r.base.leaderId = fl.id; else { r.status = 'error'; r.msgs.push('팀장 "' + r.fileTeam + '" 줄에 문제가 있어 함께 등록하지 않습니다.'); r.base = null; r.info = null; r.digits = ''; }
  });
  const counts = { total: out.length, ok: out.filter((r) => r.status === 'ok').length, warn: out.filter((r) => r.status === 'warn').length, error: out.filter((r) => r.status === 'error').length };
  counts.save = counts.ok + counts.warn;
  return { ok: true, header: keys, rows: out, counts };
}
