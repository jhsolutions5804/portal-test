/* 자유 입력 글 검사(화면용) — 금액·단가, 개인 연락처(전화·메일·주민번호) 모양 감지와 서버 오류 문구 정리.
 * 서버 portal-functions/functions/pjt-common.js 의 hasMoney·hasPersonal 과 같은 식(월간 보고서·마감 체크리스트가 쓴다).
 * 이력 기능 삭제(2026-12-02 대표님 결정) 때 shared/pjt-log.js 에서 이 부분만 옮겨 왔다. */
const MONEY = [/\d[\d,.]*\s*(?:원|만원|천원|억원|억|만\s*원)/, /[₩￦]\s*\d/, /(?:단가|금액|대금|견적가|계약금|공사비|기성금|청구액|지급액|인상|인하)[^\n]{0,8}\d/];
const PERSONAL = [/\b\d{6}[-\s]?[1-8]\d{6}\b/, /(?:\+82[-\s]?)?0\d{1,2}[-.\s]?\d{3,4}[-.\s]?\d{4}/, /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/];
export const hasMoney = (s) => MONEY.some((re) => re.test(String(s == null ? '' : s)));
export const hasPersonal = (s) => PERSONAL.some((re) => re.test(String(s == null ? '' : s)));
export function friendlyError(e) { const m = String((e && (e.message || e.details)) || '').replace(/^FirebaseError:\s*/, '').trim(); return m && m.length < 160 ? m : '처리하지 못했습니다. 잠시 후 다시 시도해 주세요.'; }
