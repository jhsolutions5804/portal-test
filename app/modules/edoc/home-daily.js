/* 날짜(한국 시각)와 오늘 쓴 내 업무일지 찾기 — 화면·네트워크 없이 시험한다 */
/** 한국 날짜(YYYY-MM-DD) — 기기 시간대와 상관없이 한국 시각 기준 */
export const kstKey = (ms) => new Date((typeof ms === 'number' ? ms : Date.now()) + 9 * 3600 * 1000).toISOString().slice(0, 10);
export const dayOfWeek = (key) => { const p = String(key || '').split('-').map(Number); return p.length === 3 && p.every((x) => isFinite(x)) ? new Date(Date.UTC(p[0], p[1] - 1, p[2])).getUTCDay() : 0; };
/** 내가 직접 쓴 업무일지. 남이 쓴 것·참조로 받은 것·공사일보에서 자동으로 올라온 것은 제외 */
export const dailyOf = (docs, me) => (docs || []).filter((d) => d && d.dtype === 'daily' && d.source !== 'pjt_report' && me && d.authorUid === me.uid);
/** 그 날짜의 내 업무일지(여럿이면 가장 나중에 만든 것) */
export const dailyToday = (docs, me, key) => dailyOf(docs, me).filter((d) => String(d.date || '').slice(0, 10) === key).sort((a, b) => (b._ms || 0) - (a._ms || 0))[0] || null;
