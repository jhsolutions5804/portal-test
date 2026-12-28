/* 포털 도우미(대기열 2-1-250) — 「급여명세서 열어줘」처럼 메뉴를 여는 말과, 「p4 ph2 공사일보」처럼 프로젝트 화면을 여는 말을 읽는다. 순수 함수만.
 * 열 수 있는 메뉴 목록은 화면 왼쪽 메뉴를 만드는 함수에서 그대로 받는다(modules/index.js helperMenus) — 메뉴에 안 보이는 화면은 여기서도 열리지 않는다. */
import { findProjects, readDates, readTime, josa } from './helper-parse.js?v=20261228d';
import { pastOf } from './helper-docs.js?v=20261228d';

export const VIEW = /열어|열기|보여|볼래|보고\s*싶|보기|조회|확인|이동|들어가|가\s*줘|가자|어디|화면|메뉴|띄워/;
const VERBS = /열어\s*(?:줘요?|주세요|봐)?|열기|보여\s*(?:줘요?|주세요)?|볼래요?|보고\s*싶어요?|보기|조회(?:\s*해\s*(?:줘요?|주세요))?|확인(?:\s*해\s*(?:줘요?|주세요)|\s*할래)?|이동(?:\s*해\s*(?:줘요?|주세요))?|들어가\s*(?:줘|자)?|가\s*줘|가자|어디(?:에|서)?(?:\s*(?:있어요?|있나요|봐요?|보나요|봅니까|인가요))?|띄워\s*(?:줘|주세요)?|화면|메뉴|좀|해\s*줘요?|해\s*주세요|부탁(?:해요?|드려요|드립니다)|알려\s*(?:줘요?|주세요)/g;
const flat = (s) => String(s || '').normalize('NFKC').toLowerCase().replace(/[^0-9a-z가-힣]/g, '');
/** 같은 메뉴를 부르는 다른 말 → 메뉴 이름. 낱말을 보탤 때는 여기만 고친다 */
const ALIAS = [[/월급\s*명세서?|급여\s*명세(?!서)/g, '급여명세서'], [/(?:직원|근로자|사원)\s*명부/g, '근로자 명부'], [/회사\s*(?:규정|규칙)|사규|취업\s*규칙/g, '회사 내규'], [/연락처|전화\s*번호/g, '조직도'], [/이력서/g, '내 이력서'], [/세금\s*계산서|수금/g, '청구·수금'], [/전체\s*공수/g, '전체 공수 집계'], [/팀\s*공수표?/g, '내 팀 공수표'], [/캘린더/g, '달력']];
/** 메뉴 찾기 → { hits:[{ label, hash, group }], sure }. sure = 이름이 그대로 맞음 */
export function findMenus(text, menus) {
  let t = String(text || ''); ALIAS.forEach(([re, to]) => { if (t.replace(/\s/g, '').indexOf(to.replace(/\s/g, '')) === -1) t = t.replace(re, to); });
  const q = flat(t.replace(VERBS, ' ').replace(/([가-힣]{2,})(?:을|를|은|는|에|으로|로|이|가)(?=\s|$)/g, '$1')); if (q.length < 2) return { hits: [], sure: false };
  const all = (menus || []).map((m) => { const l = flat(m.label), g = flat(m.group); const own = l.length > 1 ? l : ''; return { m, l: own, g, full: g + l }; }).filter((x) => x.l);
  const pick = (f) => { const h = all.filter(f).map((x) => x.m); return [...new Map(h.map((m) => [m.hash, m])).values()]; };
  let h = pick((x) => x.l === q || x.full === q || x.l === flat(t)); if (h.length) return { hits: h, sure: true };
  h = pick((x) => x.l.length >= 3 && q.indexOf(x.l) !== -1); if (h.length) { const top = Math.max(...h.map((m) => flat(m.label).length)); h = h.filter((m) => flat(m.label).length === top); const g = h.filter((m) => q.indexOf(flat(m.group)) !== -1); return { hits: g.length ? g : h, sure: q.length - top <= 2 }; }
  h = pick((x) => x.l.indexOf(q) !== -1); return { hits: h, sure: false };
}
const optOf = (m, many) => ({ label: many ? m.group + ' › ' + m.label : m.label, hash: m.hash });
const openMenu = (m) => ({ status: 'open', intent: 'menu', hash: m.hash, say: m.group && m.group !== m.label ? m.group + ' › 「' + m.label + '」 화면을 열겠습니다.' : '「' + m.label + '」 화면을 열겠습니다.', notes: [], options: [] });
/** 메뉴 말 → 결과 또는 null. loose = 「열어·보여」가 없는 문장(이름이 그대로 맞을 때만 연다) */
export function parseMenu(src, ctx, loose) {
  const f = findMenus(src, ctx.menus); const strict = loose ? f.sure : true;
  if (f.hits.length && strict) { if (f.hits.length === 1) return openMenu(f.hits[0]); return { status: 'ask', intent: 'menu', say: '어느 화면인가요?', notes: [], options: f.hits.slice(0, 10).map((m) => optOf(m, true)) }; }
  const no = findMenus(src, ctx.menusAll); if (no.sure && no.hits.length) return { status: 'denied', intent: 'menu', say: '권한이 없습니다. 「' + no.hits[0].label + '」 화면은 이 계정에서 열 수 없습니다.', notes: [], options: [] };
  return null;
}

/* ── 프로젝트 아래의 화면 ── */
const SUBS = [['report', /공사\s*일보|작업\s*일보|(?:^|\s)일보/, '공사일보', true], ['attend', /출역|공수|출력\s*인원/, '출역·공수', true], ['progress', /공정(?!\s*회의)|진도|진척/, '공정', false], ['monthly', /월간\s*보고서?/, '현장 월간 보고서', false], ['schedule', /일정|스케줄/, '일정', true], ['settings', /설정/, '설정', false]];
/** 프로젝트 화면 말 → 결과, 프로젝트 목록이 필요하면 { status:'need' }, 해당이 없으면 null */
export function parseProjectView(src, ctx) {
  const view = VIEW.test(src); const sub = SUBS.find((x) => x[1].test(src)); const daily = sub && (sub[0] === 'report' || sub[0] === 'attend'); if (!daily && !view) return null; if (!ctx.can.pjt) return daily && sub[0] === 'report' ? { status: 'denied', intent: 'pjt', say: '권한이 없습니다. 참여하는 프로젝트의 화면만 열 수 있습니다.', notes: [], options: [] } : null;
  if (!ctx.projects) return { status: 'need', need: 'projects' };
  const d = readDates(readTime(src).rest, ctx.today); const text = sub ? d.rest.replace(sub[1], (x) => ' '.repeat(x.length)) : d.rest; const f = findProjects(text.replace(/열어|보여|화면|확인|조회|메뉴|이동|내\s/g, (x) => ' '.repeat(x.length)), ctx.projects);
  if (f.state === 'none' && !(sub && sub[0] === 'report')) return null; if (f.state === 'weak' && !sub) return null;
  if (sub && sub[0] === 'settings' && !ctx.can.admin) return { status: 'denied', intent: 'pjt', say: '권한이 없습니다. 프로젝트 설정은 관리자만 열 수 있습니다.', notes: [], options: [] };
  if (f.state === 'denied') return { status: 'denied', intent: 'pjt', say: '권한이 없습니다. 참여하는 프로젝트의 화면만 열 수 있습니다.', notes: [], options: [] };
  let day = sub && sub[3] && d.list[0] ? d.list[0].start : ''; if (day && sub[0] !== 'schedule') day = pastOf(day, ctx.today, src);
  const hash = (p) => '#/pjt/' + encodeURIComponent(p.id) + '/' + (sub ? sub[0] : 'home') + (day ? '/' + day : ''); const what = (sub ? sub[2] : '프로젝트 홈'); const when = day ? Number(day.slice(5, 7)) + '월 ' + Number(day.slice(8)) + '일 ' : '';
  const list = f.list.length ? f.list : ctx.projects.filter((p) => p.allowed); if (!list.length) return { status: 'denied', intent: 'pjt', say: '열 수 있는 프로젝트가 없습니다.', notes: [], options: [] };
  if (f.state !== 'one') return { status: 'ask', intent: 'pjt', say: '어느 프로젝트의 ' + josa(what, '을', '를') + ' 열까요?', notes: [], options: list.slice(0, 12).map((p) => ({ label: p.name, hash: hash(p) })) };
  return { status: 'open', intent: 'pjt', project: f.list[0].id, hash: hash(f.list[0]), say: f.list[0].name + ' ' + when + what + ' 화면을 열겠습니다.', notes: [], options: [] };
}
