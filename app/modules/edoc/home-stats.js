import { tabsOf, availableActions, NO_POST_TYPES } from './logic.js?v=20261225a';

/** 게시를 기다리는 문서: 승인이 끝났고 게시하는 종류이며, 내가 올렸거나 내가 게시할 수 있는 것 */
export const isPostWait = (d, me) => d.status === 'approved' && NO_POST_TYPES.indexOf(d.dtype) === -1 && (d.authorUid === me.uid || availableActions(d, me).some((a) => a.key === 'post'));
/** 지금 할 일: 결재 요청 · 반려(내 문서) · 게시 대기 · 수신함. 업무일지는 승인으로 끝나고 게시하지 않으므로 게시 대기에서 뺀다 */
export function todoCounts(docs, me) {
  let approve = 0; let rejected = 0; let postWait = 0; let inbox = 0;
  docs.forEach((d) => {
    const t = tabsOf(d, me);
    if (t.todo) approve++;
    if (d.authorUid === me.uid && d.status === 'rejected') rejected++;
    if (isPostWait(d, me)) postWait++;
    if (t.cc && d.status !== 'draft' && d.status !== 'rejected') inbox++;
  });
  return { approve, rejected, postWait, inbox };
}
