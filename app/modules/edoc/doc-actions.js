/* 문서 처리 단추(승인·승인 후 게시·반려·회수·보완·게시·삭제)를 눌렀을 때 묻는 창 — 홈과 내 문서·전체 문서가 같이 쓴다. 서버 호출은 부르는 쪽(index.js)이 한다.
 * askAction(문서, 단추) → { go: 옮겨 갈 주소 } | { payload(서버에 보낼 값), msg(끝나고 알릴 말), gone(문서가 없어짐), decided(내 결재를 마침) } | null(취소) */
import { toast, esc } from '../../core/ui.js?v=20261224y';
import { confirmDialog, infoDialog } from '../../core/dialog.js?v=20261224y';

const opinion = (label, placeholder) => ({ label, placeholder, required: false });
export async function askAction(d, key) {
  if (key === 'edit' || key === 'print') return { go: '#/edoc/' + key + '/' + d.dtype + '/' + d.id };
  const ask = async (opts, done) => { const r = await confirmDialog(opts); return r.ok ? done(r) : null; }; const name = '"' + (d.title || '이 문서') + '"을(를) ';
  if (key === 'approve') return ask({ title: '승인', body: name + '승인합니다.' + (d.dtype === 'attend' ? '\n마지막 결재자가 승인하면 출퇴근 기록에 바로 반영됩니다.' : ''), confirmLabel: '승인', reason: opinion('결재 의견 (선택)', '작성자와 다음 결재자에게 전할 말이 있으면 적어 주세요') }, (r) => ({ payload: { action: 'approve', comment: r.reason }, msg: '승인했습니다.', decided: true }));
  if (key === 'approve_post') {
    const line = d.approvalLine || []; const cur = line.findIndex((s) => s.status === 'pending' && /^결재/.test(s.role)); const rest = line.filter((s, i) => i > cur && /^결재/.test(s.role) && s.status === 'pending').length;
    return ask({ title: '승인 후 게시(전결)', body: '내 단계를 승인하고 문서를 바로 게시합니다.' + (rest ? '\n남은 결재 ' + rest + '단계는 건너뜁니다(전결 생략으로 기록).' : ''), confirmLabel: '승인 후 게시', reason: opinion('결재 의견 (선택)', '남길 의견이 있으면 적어 주세요') }, (r) => ({ payload: { action: 'approve', post: true, comment: r.reason }, msg: '승인하고 게시했습니다.', decided: true }));
  }
  if (key === 'reject') return ask({ title: '반려', body: '반려하면 작성자가 수정해 다시 상신할 수 있습니다.', confirmLabel: '반려', variant: 'danger', reason: { label: '반려 사유', placeholder: '작성자가 알아볼 수 있게 구체적으로 적어 주세요', required: true } }, (r) => ({ payload: { action: 'reject', comment: r.reason }, msg: '반려했습니다.', decided: true }));
  if (key === 'recall') return ask({ title: '회수', body: '상신을 거두고 임시저장 상태로 되돌립니다. 이미 받은 결재 진행은 초기화됩니다.', confirmLabel: '회수' }, () => ({ payload: { action: 'recall' }, msg: '회수했습니다. 임시저장 상태입니다.' }));
  if (key === 'post') return ask({ title: '게시', body: '승인된 문서를 게시합니다.' + (d.dtype === 'leave' ? '\n연차는 회사 일정에 자동으로 등록됩니다.' : ''), confirmLabel: '게시' }, () => ({ payload: { action: 'post' }, msg: '게시했습니다.' }));
  if (key === 'delete') return ask({ title: '삭제', body: name + '삭제합니다. 삭제하면 복구할 수 없습니다.', confirmLabel: '삭제', variant: 'danger' }, () => ({ payload: { action: 'delete' }, msg: '삭제했습니다.', gone: true }));
  if (key === 'supplement') return askSupplement(d);
  return null;
}
/** 승인된 지출결의서의 품목 참고 링크 보완 — 서버가 금액·결재 상태는 그대로 두고 변경 내용을 이력에 남긴다 */
async function askSupplement(d) {
  const items = Array.isArray(d.items) ? d.items : []; const vals = items.map((it) => String(it.link || '')); let note = '';
  const onInput = (ev) => { const t = ev.target; if (!t || !t.getAttribute) return; const i = t.getAttribute('data-sup-i'); if (i != null) vals[Number(i)] = t.value.trim(); else if (t.hasAttribute('data-sup-note')) note = t.value.trim(); };
  for (;;) {
    document.addEventListener('input', onInput, true);
    const key2 = await infoDialog({ title: '지출결의서 보완 — 참고 링크', bodyHtml: '<div class="jh-field__hint">승인된 문서라 품목·수량·금액은 바꿀 수 없고 품목별 참고 링크만 추가·수정할 수 있습니다. 변경 내용은 이력에 남습니다.</div>' + items.map((it, i) => '<div class="jh-field"><label class="jh-field__label">' + (i + 1) + '. ' + esc(it.name || '품목') + '</label><input class="jh-input" type="text" data-sup-i="' + i + '" placeholder="https://" value="' + esc(vals[i]) + '"></div>').join('') + '<div class="jh-field"><label class="jh-field__label">보완 사유(선택)</label><input class="jh-input" type="text" maxlength="300" data-sup-note value="' + esc(note) + '"></div>', actions: [{ key: 'cancel', label: '취소', variant: 'ghost' }, { key: 'save', label: '저장', variant: 'primary' }] });
    document.removeEventListener('input', onInput, true);
    if (key2 !== 'save') return null;
    const links = []; items.forEach((it, i) => { if (vals[i] !== String(it.link || '')) links.push({ index: i, link: vals[i] }); });
    if (!links.length) { toast('바뀐 링크가 없습니다.'); continue; }
    const bad = links.find((l) => l.link && !/^https?:\/\/\S+$/.test(l.link)); if (bad) { toast((bad.index + 1) + '번 링크는 http:// 또는 https:// 로 시작해야 합니다.'); continue; }
    return { payload: { action: 'supplement', links, comment: note }, msg: '링크를 보완했습니다.' };
  }
}
