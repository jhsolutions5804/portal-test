/* 전자결재 사이드 내비게이션 구성(순수) — 영업기획·인사총무·재무회계·PJT 관리와 같은 공용 사이드 내비게이션(shared/sidenav.js, 너비 220px)을 쓴다.
 * 메뉴 6개(대표님 2026-12-24): 홈(결재·달력·고른 문서) / 내 문서 / 전체 문서 / 투입 확인 / 내 이력서 / 설정. 새 문서 작성은 홈·목록의 오른쪽 위 버튼, 임시저장·반려·참조는 내 문서의 칸. */
import { buildHash } from '../../core/router.js?v=20261224y';
export const URL_DEFAULTS = { tab: 'todo', type: 'all', status: 'all', page: '1', size: '20', ym: '', by: '' };   // 주소에서 생략하는 기본값
const box = (patch) => buildHash('edoc', '/box', patch, URL_DEFAULTS);
/** route: { segs, query } → { label, title, current, sections } */
export function edocSideCfg(me0, route) {
  const me = me0 || {};   // 로그인 정보가 없어도 안전하게
  const seg = (route && route.segs && route.segs[0]) || ''; const tab = ((route && route.query) || {}).tab || 'todo';
  const sections = [{ title: '결재', items: [
    { key: 'home', label: '전자결재 홈', href: '#/edoc/home', hint: '결재할 문서·달력·근로시간·연차' },
    { key: 'mine', label: '내 문서', href: box({ tab: 'mine' }), hint: '올린 문서·임시저장·반려·참조받은 문서' },
    { key: 'all', label: me.admin ? '전체 문서' : '게시 문서', href: box({ tab: 'all' }), hint: me.admin ? '종류·사람·달로 찾기' : '회사에 게시된 문서' }
  ] }];
  // 투입 확인·내 이력서는 사이드바에서 빼고 전자결재 메뉴로 옮겼다(2026-11-09 대표님) — 직원 본인이 응답·열람하는 문서성 화면. 두 모듈은 게스트에게 열려 있지 않다
  if (me0 && !me0.isGuest) sections.push({ title: '내 확인·열람', items: [{ key: 'deploy', label: '투입 확인', href: '#/deploy/list', hint: '프로젝트 투입 확인서에 응답' }, { key: 'myresume', label: '내 이력서', href: '#/myresume/view', hint: '본인 이력서 열람' }] });
  if (me.admin) sections.push({ title: '설정', items: [{ key: 'admin', label: '설정', href: '#/edoc/admin', hint: '결재 정책·기준 정보' }] });
  const current = seg === 'new' || seg === 'edit' ? '' : seg === 'admin' ? 'admin' : seg === 'home' ? 'home' : tab === 'mine' || tab === 'cc' ? 'mine' : tab === 'all' ? 'all' : 'home';   // 문서 상세는 보던 칸이 현재
  return { label: '전자결재 메뉴', title: '✍ 전자결재', current, sections };
}
