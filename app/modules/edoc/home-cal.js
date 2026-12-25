/* 전자결재 홈 달력의 계산(순수 — 화면·네트워크 없이 시험 가능). 이미 불러온 문서(직원은 본인이 볼 수 있는 것만)로 날짜마다 업무일지 작성 수·결재 대기·연차를 센다.
 * 미작성 기준(대표님 2026-12-24): 최근 한 달 안에 업무일지를 쓴 사람만 세고, 종일 휴가·주말·공휴일은 뺀다. 공사일보에서 자동으로 올라온 일지는 작성 수에 넣지 않는다. */
import { docDay, tabsOf, isDriveLog, isSiteReport } from './logic.js?v=20261225b';
import { addDays } from '../../shared/cal-days.js?v=20261225b';

const OK_LEAVE = ['approved', 'posted'];
const isLog = (d) => d.dtype === 'daily' && !isSiteReport(d);
const leaveKind = (d) => { const t = String(d.leaveType || '').trim(); return /반차/.test(t) ? '반차' : !t || /^연차/.test(t) ? '연차' : '휴가'; };

/** 날짜로 바로 찾을 수 있게 한 번만 정리해 둔다. opt: { users(승인된 직원 명단), required(필수 결재자 uid), today, isOff(날짜) } */
export function dayIndex(docs, me, opt) {
  const o = opt || {}; const byDay = new Map(), logs = new Map(), writers = new Map(), waits = new Map(), leaves = [];
  const put = (m, k, v) => { if (!m.has(k)) m.set(k, []); m.get(k).push(v); };
  (docs || []).forEach((d) => {
    const mine = d.authorUid === me.uid; if (d.status === 'draft' && !mine) return;   // 남의 임시저장은 아직 올린 문서가 아니다
    const k = docDay(d); if (!k) return; put(byDay, k, d);
    if (tabsOf(d, me).todo) put(waits, k, d);
    if (isLog(d) && d.status !== 'draft' && d.authorUid) { put(logs, k, d); if (!writers.has(d.authorUid)) writers.set(d.authorUid, { name: d.authorName || '', days: new Set() }); writers.get(d.authorUid).days.add(k); }
    if (d.dtype === 'leave' && OK_LEAVE.indexOf(d.status) !== -1 && d.startDate) leaves.push({ uid: d.authorUid || '', name: d.authorName || d.name || '', from: d.startDate, to: d.endDate || d.startDate, kind: leaveKind(d), doc: d });
  });
  return { me, today: o.today || '', users: o.users ? new Set(o.users.map((u) => u.uid)) : null, required: new Set(o.required || []), isOff: o.isOff || (() => false), byDay, logs, writers, waits, leaves };
}
export const leavesOn = (ix, key) => ix.leaves.filter((l) => l.from <= key && key <= l.to && (!ix.isOff(key) || l.from === l.to));
/** 최근 한 달(그날 포함) 안에 업무일지를 쓴 적이 있는가 */
const wroteWithin = (w, key) => { const from = addDays(key, -30); for (const k of w.days) if (k >= from && k <= key) return true; return false; };

/** 그날의 업무일지: { done, expect, missing:[이름], self(본인 것만 세는가) }. expect 0 이면 셀 것이 없는 날 */
export function logsOn(ix, key) {
  const self = !ix.me.admin; const wrote = new Map(); (ix.logs.get(key) || []).forEach((d) => { if (!self || d.authorUid === ix.me.uid) wrote.set(d.authorUid, d.authorName || ''); });
  const away = new Set(leavesOn(ix, key).filter((l) => l.kind !== '반차').map((l) => l.uid)); const missing = [];
  if (key <= ix.today && !ix.isOff(key)) ix.writers.forEach((w, uid) => {
    if (self ? uid !== ix.me.uid : (ix.required.has(uid) || (ix.users && !ix.users.has(uid)))) return;   // 대표(필수 결재자)·퇴사자는 미작성으로 세지 않는다
    if (!wrote.has(uid) && !away.has(uid) && wroteWithin(w, key)) missing.push(w.name);
  });
  return { done: wrote.size, expect: wrote.size + missing.length, missing: missing.sort((a, b) => a.localeCompare(b, 'ko')), self };
}
/** 업무일지를 쓰는 사람인가(오늘 작성 안내를 보일지) */
export const writesLogs = (ix, uid) => { const w = ix.writers.get(uid); return !!w && wroteWithin(w, ix.today); };

/** 달력 칸에 적을 줄. two = 2주 보기(칸이 높아 이름을 다 적는다). tight = 칸의 좁은 정도: 0 다 적음 · 1 한 줄로 줄임 · 2 못 쓴 사람 수만 · 3 더 짧게 · 4 폰 */
export function dayLines(ix, key, two, tight) {
  const out = []; const l = logsOn(ix, key); const n = l.missing.length; const now = key === ix.today; const t = Number(tight) || 0;
  if (l.expect) {
    const tone = n ? (now ? 'warn' : 'bad') : 'ok'; const lack = now ? '작성 전' : '미작성'; const ratio = l.done + '/' + l.expect;
    out.push({ tag: 'log', tone, text: l.self ? (n ? (t > 2 ? lack : '일지 ' + lack) : t > 2 ? '작성' : '일지 작성') : !n ? (t > 3 ? '일지' : '일지 ') + ratio : two ? '일지 ' + ratio + ' · ' + lack + ' ' + l.missing.join(', ') : t > 3 && now ? '작성전' + n : t ? lack + ' ' + n + (t > 1 ? '' : ' (' + ratio + ')') : '일지 ' + ratio + ' · ' + lack + ' ' + n });
  }
  const w = (ix.waits.get(key) || []).length; if (w) out.push({ tag: 'wait', tone: 'wait', text: (t > 2 ? '대기 ' : '결재 대기 ') + w });
  const lv = leavesOn(ix, key);
  if (two || lv.length === 1) lv.forEach((x) => out.push({ tag: 'rest', tone: 'rest', text: (t > 2 && !two ? '' : x.kind + ' ') + x.name })); else if (lv.length) out.push({ tag: 'rest', tone: 'rest', text: '휴가 ' + (t ? lv.length + '명' : lv[0].name + ' 외 ' + (lv.length - 1)) });
  return out;
}
/** 그날 문서: 내가 결재할 것 → 업무일지 → 그 밖의 문서 → 그날 쉬는 사람의 휴가 신청 → 운행일지 */
export function dayDocs(ix, key) {
  const rows = (ix.byDay.get(key) || []).slice(); const seen = new Set(rows.map((d) => d.dtype + '/' + d.id));
  leavesOn(ix, key).forEach((l) => { const k = 'leave/' + l.doc.id; if (!seen.has(k)) { seen.add(k); rows.push(l.doc); } });
  const rank = (d) => (tabsOf(d, ix.me).todo ? 0 : isDriveLog(d) ? 4 : isLog(d) ? 1 : docDay(d) !== key ? 3 : 2);
  return rows.map((d, i) => [d, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map((x) => x[0]);
}
