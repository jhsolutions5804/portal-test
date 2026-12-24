/* 프로젝트 공정율 불러오기(공용) — 날짜별 체크를 모두 읽어 계산한다(월간 공수 보기의 프로젝트별 진행률). 읽기 전용. 규칙은 progress.js·structure.js. */
import { db, collection, getDocs } from '../../core/firebase.js?v=20261224t';
import { pathsFor } from './adapter.js?v=20261224t';
import { structureFor } from './structure-store.js?v=20261224t';
import { toRuntime } from './structure.js?v=20261224t';
import { normalizeDay, stateAt, calcAll, stagesOf } from './progress.js?v=20261224t';
/** regDoc = pjt_registry 문서(+id), name = 프로젝트 이름, today = 'YYYY-MM-DD' → 섹터별·전체 계산(calcAll). strict 이면 체크를 읽지 못했을 때 0% 로 넘기지 않고 오류를 낸다 */
export async function loadProgress(regDoc, name, today, strict) {
    const P = pathsFor(regDoc.id || regDoc.key); const sr = structureFor(regDoc); const S = toRuntime(sr.S, name, stagesOf); const days = {};
    try { (await getDocs(collection(db, P.progress.days))).forEach((x) => { days[x.id] = normalizeDay(x.data()); }); } catch (e) { if (strict) throw e; /* 체크가 아직 없음 */ }
    const states = {}; S.groups.forEach((g) => { states[g.id] = stateAt(days, today, g.id); }); return calcAll(S, states);
}
/** 공정율(0~100)만. 계산 실패는 null */
export async function loadProgressPct(regDoc, name, today) {
  try { const pct = (await loadProgress(regDoc, name, today)).pct; return typeof pct === 'number' && isFinite(pct) ? pct : null; } catch (e) { return null; }
}
