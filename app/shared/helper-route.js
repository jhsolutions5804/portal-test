/* 포털 도우미(대기열 2-1-250) — 문장 하나를 알맞은 해석기로 보낸다(순수 함수). 순서: 사유·대리인 떼기 → 결재 문서 → 프로젝트 화면 → 메뉴 열기 → 휴가·일정(helper-parse) → 메뉴 이름만 말한 경우.
 * 목록이 필요하면 { status:'need', need:'projects'|'docProjects'|'people' } 를 돌려주고, 창(helper-bot.js)이 읽어서 다시 부른다. */
import { parseCommand, tidy, LEAVE_WORDS, POS, lastAt } from './helper-parse.js?v=20261228d';
import { takeReason, takeDeputy, hasDeputy, personLabel, docWordOf, parseDoc } from './helper-docs.js?v=20261228d';
import { parseMenu, parseProjectView, VIEW } from './helper-menu.js?v=20261228d';

const plain = (status, intent, say, more) => Object.assign({ status, intent, say, notes: [], options: [] }, more);
const HOME = '#/edoc/home';
/** 메뉴 이름이 아닌 물음 → 답이 있는 화면 */
const ASKS = [
  [/연차|휴가|반차/, /남[은았]|잔여|며칠|몇\s*(?:일|개)|얼마|현황|보여|조회|확인|열어/, '남은 연차는 전자결재 홈의 「내 연차」에서 보실 수 있습니다. 화면을 열겠습니다.'],
  [/근로\s*시간|근무\s*시간|일한\s*시간/, /./, '이번 달 근로시간은 전자결재 홈에서 보실 수 있습니다. 화면을 열겠습니다.'],
  [/결재\s*(?:할|대기|온)|승인\s*(?:할|대기)|결재함/, /./, '결재할 문서는 전자결재 홈에 있습니다. 화면을 열겠습니다.']
];
export function helperParse(text, ctx0) {
  const ctx = Object.assign({ can: {}, menus: [], menusAll: [] }, ctx0); const src0 = tidy(text); const can = ctx.can; if (!src0) return parseCommand('', ctx);
  const site = /일정|회의|교육|반입|점검/.test(src0) && !LEAVE_WORDS.some((w) => w[0].test(src0)) && !docWordOf(src0);   // 현장 일정 문장의 「대리인 교육」 같은 말은 건드리지 않는다
  const reason = site ? { rest: src0, reason: '' } : takeReason(src0); let src = reason.rest; const extra = {}; if (reason.reason) extra.reason = reason.reason; const extraNotes = []; let deputy = null;
  if (!site && hasDeputy(src) && can.leave) {
    if (!ctx.people) return plain('need', 'leave', '', { need: 'people' }); deputy = takeDeputy(src, ctx.people); src = deputy.rest;
    if (deputy.state === 'one') extra.deputy = deputy.people[0].uid; else if (deputy.state === 'missing') extraNotes.push(deputy.name ? '직원 목록에서 「' + deputy.name + '」을(를) 찾지 못해 대리인은 비워 두었습니다.' : '대리인 이름을 알아듣지 못해 비워 두었습니다.');
  }
  const c = Object.assign({}, ctx, { extra }); const word = LEAVE_WORDS.find((w) => w[0].test(src)); const doc = docWordOf(src); const view = VIEW.test(src) && lastAt(POS, src) === -1;
  // 이미 열어 둔 신청서에 이어서 말한 경우: 「대리인은 홍길동」 「사유는 병원」
  if (!word && !doc && (extra.reason || deputy) && !/일정|회의|교육|반입/.test(src)) {
    if (!can.leave) return plain('denied', 'fill', '권한이 없습니다. 전자결재를 쓸 수 있는 계정이 아닙니다.');
    if (deputy && deputy.state === 'many') return plain('ask', 'fill', '「' + deputy.name + '」(으)로 찾은 직원이 여러 명입니다. 누구인가요?', { options: deputy.people.slice(0, 8).map((p) => ({ label: personLabel(p), fill: Object.assign({}, extra, { deputy: p.uid }) })) });
    if (!extra.reason && !extra.deputy) return plain('unknown', 'fill', extraNotes[0]);
    const what = [extra.reason ? '사유 「' + extra.reason + '」' : '', extra.deputy ? '업무 대리인 ' + personLabel(deputy.people[0]) : ''].filter(Boolean).join(', '); return plain('fill', 'fill', '채웠습니다: ' + what, { fill: extra, notes: extraNotes });
  }
  if (doc) {
    if (view) { const m = parseMenu(src, c, true); if (m && m.status !== 'denied') return m; }
    if (/취소|삭제|철회|회수/.test(src)) return plain('unsupported', doc[0], '이미 쓴 문서의 취소·삭제는 전자결재 「내 문서」에서 해 주세요.', { options: can.leave ? [{ label: '내 문서 열기', hash: '#/edoc/box?tab=mine' }] : [] });
    if (!can.leave) return plain('denied', doc[0], '권한이 없습니다. 전자결재를 쓸 수 있는 계정이 아닙니다.');
    if (view && !/열어|화면/.test(src)) return plain('open', doc[0], '쓰신 ' + doc[2] + ' 목록을 열겠습니다.', { hash: '#/edoc/box?tab=mine&type=' + doc[0] });
    return parseDoc(src, doc, c);
  }
  if (!word) { const p = parseProjectView(src, c); if (p) return p; }
  if (can.leave) { const a = ASKS.find((x) => x[0].test(src) && x[1].test(src)); if (a && lastAt(POS, src) === -1) { const m = view ? parseMenu(src, c, true) : null; return m && m.status === 'open' ? m : plain('open', 'menu', a[2], { hash: HOME }); } }
  if (/공수|출역/.test(src)) {
    const m = parseMenu(src, c, true); if (m && m.status === 'open') return m;
    if (can.myteam) return plain('open', 'manday', '내 팀 공수표를 열겠습니다.', { hash: '#/myteam/main' });
    if (can.pjt && ctx.projects) { const l = ctx.projects.filter((x) => x.allowed); if (l.length) return plain('ask', 'manday', '어느 프로젝트의 출역·공수를 열까요?', { options: l.slice(0, 12).map((x) => ({ label: x.name, hash: '#/pjt/' + encodeURIComponent(x.id) + '/attend' })) }); }
    return plain('denied', 'manday', '공수표는 팀장이나 프로젝트 참여자만 열 수 있습니다.');
  }
  if (/회사\s*일정/.test(src)) { const m = ctx.menus.find((x) => x.label === '회사 일정'); if (m) return plain('open', 'menu', '회사 일정 달력을 열겠습니다. 등록 권한이 있으면 달력에서 바로 등록하실 수 있습니다.', { hash: m.hash }); }
  if (view) { const m = parseMenu(src, c, false); if (m) return m; }
  let r = parseCommand(src, c); if (r.status === 'needProjects') return plain('need', r.intent, '', { need: 'projects' });
  if (r.status === 'unknown' || r.status === 'unsupported') { const m = parseMenu(src, c, true); if (m) return m; return r; }
  if (r.intent === 'leave') {
    if (deputy && deputy.state === 'many' && r.status === 'open') return Object.assign({}, r, { status: 'ask', say: '「' + deputy.name + '」(으)로 찾은 직원이 여러 명입니다. 업무 대리인이 누구인가요?', hash: '', options: deputy.people.slice(0, 8).map((p) => { const one = parseCommand(src, Object.assign({}, c, { extra: Object.assign({}, extra, { deputy: p.uid }) })); return { label: personLabel(p), hash: one.hash }; }) });
    const put = [extra.reason ? '사유 「' + extra.reason + '」' : '', extra.deputy ? '업무 대리인 ' + personLabel(deputy.people[0]) : ''].filter(Boolean); r = Object.assign({}, r, { notes: (put.length ? [put.join(', ') + ' — 함께 넣습니다.'] : []).concat(extraNotes, r.notes) });
    if (deputy && deputy.state === 'many') r.notes.unshift('「' + deputy.name + '」(으)로 찾은 직원이 여러 명이라 대리인은 화면에서 골라 주세요.');
  }
  return r;
}
