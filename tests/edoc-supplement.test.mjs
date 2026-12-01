import fs from 'node:fs';
const VER = (fs.readFileSync(new URL('../app/modules/edoc/index.js', import.meta.url), 'utf8').match(/logic\.js\?v=([0-9a-z]+)/) || [])[1];
const L = await import('../app/modules/edoc/logic.js?v=' + VER);
/* 승인·게시된 지출결의서의 「보완(링크 수정)」 단추 노출 규칙(핫픽스 2026-12-01). 공개 저장소라 가짜 값만 쓴다. */
let pass = 0, fail = 0; const ok = (c, m) => { if (c) { pass++; console.log('OK   ' + m); } else { fail++; console.log('FAIL ' + m); } };
const doc = (o) => Object.assign({ dtype: 'expense', status: 'approved', authorUid: 'a', approvalLine: [], items: [{ name: '가', link: '' }] }, o || {});
const has = (d, me) => L.availableActions(d, me).some((x) => x.key === 'supplement');
ok(has(doc(), { uid: 'a' }), '★ 작성자 — 승인된 지출결의서에 보완 단추');
ok(has(doc({ status: 'posted' }), { uid: 'a' }), '게시된 문서도 보완 단추');
ok(has(doc(), { uid: 'z', admin: true }), '관리자도 보완 단추');
ok(!has(doc(), { uid: 'z' }), '남(일반 직원)은 없음');
for (const st of ['draft', 'pending', 'reviewing', 'rejected']) ok(!has(doc({ status: st }), { uid: 'a' }), st + ' 상태는 없음(수정·회수 경로가 따로 있음)');
ok(!has(doc({ dtype: 'purchase' }), { uid: 'a' }), '지출결의서가 아니면 없음');
ok(!has(doc({ items: [] }), { uid: 'a' }), '품목이 없으면 없음');
console.log('\n' + pass + ' passed, ' + fail + ' failed'); if (fail) process.exit(1);
