// 근로자 연명부 엑셀·CSV 일괄 등록(4-7-102) — 순수 규칙 시험. 가짜 이름·번호만 쓴다(공개 저장소).
import { planImport, parseCsv, findHeader, toDay, toGender, toJuminDigits, maskDigits, templateRows, COLUMNS, MAX_ROWS } from '../app/modules/pjt/roster-import.js';
import { parseJumin } from '../app/modules/pjt/roster.js';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) { pass++; console.log('OK   ' + m); } else { fail++; console.log('FAIL ' + m); } };
// 검증번호가 맞는 가짜 주민번호 만들기
const jm = (front7, body5) => { const d = front7 + body5; const w = [2, 3, 4, 5, 6, 7, 8, 9, 2, 3, 4, 5]; let s = 0; for (let i = 0; i < 12; i++) s += +d[i] * w[i]; return d + ((11 - (s % 11)) % 10); };
const J1 = jm('9001021', '23456'), J2 = jm('0503154', '12345');
ok(parseJumin(J1).valid && parseJumin(J1).checksumOk && parseJumin(J2).birth === '2005-03-15' && parseJumin(J2).gender === '여', '(준비) 시험용 가짜 주민번호가 검증을 통과');
const H = COLUMNS.map((c) => c.label);
const MASTERS = [{ id: '옛사람_19700101', name: '옛사람', birth: '1970-01-01', leaderId: '', resigned: false }, { id: '김팀장_19800101', name: '김팀장', birth: '1980-01-01', leaderId: '', resigned: false }, { id: '박팀장_19810101', name: '박팀장', birth: '1981-01-01', leaderId: '', resigned: true }, { id: 'w7', name: '기존인', birth: '1990-01-02', leaderId: '김팀장_19800101', resigned: false }];
const plan = (rows, o) => planImport(rows, Object.assign({ masters: MASTERS }, o || {}));

// 칸 값 정리
ok(toDay('2026-12-01') === '2026-12-01' && toDay('2026.12.1') === '2026-12-01' && toDay('2026/1/5') === '2026-01-05' && toDay('20261201') === '2026-12-01' && toDay('2026년 12월 1일') === '2026-12-01' && toDay(46357) === '2026-12-01' && toDay('46357') === '2026-12-01', '날짜: 하이픈·점·빗금·8자리·한글·엑셀 일련번호');
ok(toDay('') === '' && toDay(null) === '' && toDay('2026-02-30') === null && toDay('어제') === null && toDay('12/01/2026') === null, '날짜: 빈 칸은 빈 값, 없는 날·알 수 없는 모양은 null');
ok(toGender('남') === '남' && toGender('M') === '남' && toGender('여성') === '여' && toGender('f') === '여' && toGender('') === '' && toGender('기타') === null, '성별');
ok(toJuminDigits('900102-1234567') === '9001021234567' && toJuminDigits(503154123456) === '0503154123456' && toJuminDigits('') === '' && maskDigits(J1) === J1.slice(0, 6) + '-' + J1[6] + '●●●●●●' && maskDigits('') === '', '주민번호: 숫자만·엑셀 숫자로 앞자리 0 이 빠진 12자리 복원·가림');
ok(parseCsv('﻿이름,전화\r\n"홍, 길동","010-1"\n"따옴""표",x').length === 3 && parseCsv('이름\n"a\nb"')[1][0] === 'a\nb' && parseCsv('a,"b ""c"""')[0][1] === 'b "c"', 'CSV: BOM·쉼표·따옴표·줄바꿈');
ok(findHeader([['제목'], ['', '성명', '휴대폰', '주민번호']]).at === 1 && JSON.stringify(findHeader([['', '성명', '휴대폰', '주민번호']]).map) === '{"1":"name","2":"phone","3":"jumin"}' && findHeader([['a', 'b']]) === null, '머리글: 앞 줄 제목 건너뜀, 업체 칸 이름(성명·휴대폰·주민번호)도 알아봄, "이름" 없으면 null');
ok(templateRows()[0].join() === H.join() && /^예시/.test(templateRows()[1][0]), '양식: 머리글 + 예시 줄');

// 계획
{ const r = plan([H, ['홍길동', '', '', '01012345678', '2026-12-01', '김팀장', J1], ['', '', '', '', '', '', ''], ['예시) 아무개', '1990-01-01']]);
  const a = r.rows[0]; ok(r.ok && r.counts.total === 1 && a.status === 'ok' && a.birth === '1990-01-02' && a.gender === '남' && a.phone === '010-1234-5678' && a.base.leaderId === '김팀장_19800101' && a.digits === J1 && a.id === '홍길동_19900102' && a.teamLabel === '김팀장 팀', '★ 주민번호로 생년월일·성별 자동, 소속 이름 → 재직 팀장 id, 빈 줄·예시 줄 건너뜀');
  ok(!JSON.stringify(r.rows.map((x) => [x.name, x.juminMasked, x.msgs])).includes(J1), '★ 화면용 값에는 주민번호 전체가 없음(가린 값만)'); }
{ const r = plan([H, ['기존인', '1990-01-02'], ['새사람', '1991-05-05', '여', '', '', '박팀장'], ['없는팀', '1991-05-06', '', '', '', '이팀장'], ['날짜틀림', '1991-13-01'], ['', '1991-01-01']]);
  const [a, b, c, d, e] = r.rows; ok(a.status === 'error' && /이미 명부에 있는/.test(a.msgs[0]), '★ 이미 명부에 있는 사람(같은 이름·생년월일)은 등록 안 함');
  ok(b.status === 'error' && /찾지 못했/.test(b.msgs[0]) && c.status === 'error', '★ 퇴사한 팀장·없는 팀장 이름은 오류(소속을 잘못 넣지 않음)');
  ok(d.status === 'error' && /생년월일/.test(d.msgs[0]) && e.status === 'error' && /이름/.test(e.msgs[0]), '날짜 오류·이름 없음은 오류');
  ok(r.counts.save === 0 && r.rows.every((x) => x.base === null && x.digits === ''), '오류 줄은 저장 값이 없음'); }
{ const r = plan([H, ['중복', '1992-02-02'], ['중복', '1992-02-02']]); ok(r.rows[0].status === 'ok' && r.rows[1].status === 'error' && /파일 안에 같은/.test(r.rows[1].msgs[0]), '★ 같은 파일 안 중복은 두 번째 줄이 오류'); }
{ const bad = J1.slice(0, 12) + ((+J1[12] + 1) % 10); const r = plan([H, ['검증틀림', '', '', '', '', '', bad], ['생일다름', '1990-01-03', '', '', '', '', J1.replace('900102', '900102')]]);
  ok(r.rows[0].status === 'warn' && /검증번호/.test(r.rows[0].msgs[0]) && r.rows[0].base && r.counts.save === 2, '★ 검증번호 불일치·생년월일 불일치는 경고(등록은 됨, 화면에 표시)');
  ok(r.rows[1].status === 'warn' && /다릅니다/.test(r.rows[1].msgs[0]), '입력한 생년월일과 주민번호 생년월일이 다르면 경고'); }
{ const r = plan([H, ['팀원A', '1995-01-01', '', '', '', '새팀장'], ['새팀장', '1985-01-01'], ['팀원B', '1995-01-02', '', '', '', '새팀장']]);
  ok(r.rows.every((x) => x.status === 'ok') && r.rows[0].base.leaderId === '새팀장_19850101' && r.rows[2].base.leaderId === '새팀장_19850101' && r.rows[1].base.leaderId === '', '★ 같은 파일 안 팀장(소속 빈칸 줄)을 앞·뒤 줄 모두 소속으로 연결'); }
{ const r = plan([H, ['팀원C', '1995-01-03', '', '', '', '망한팀장'], ['망한팀장', '1999-99-99']]); ok(r.rows[0].status === 'error' && /함께 등록하지 않/.test(r.rows[0].msgs.join()), '★ 파일 속 팀장 줄이 오류면 그 팀원도 등록 안 함(소속 없이 들어가지 않음)'); }
{ const r = plan([['성명', '휴대폰', '주민번호'], ['업체형', 1012345678, J2]]); ok(r.rows[0].status === 'ok' && r.rows[0].phone === '010-1234-5678' && r.rows[0].birth === '2005-03-15', '업체 양식(성명·휴대폰·주민번호만), 숫자로 저장된 전화번호(앞자리 0 빠짐)도 복원'); }
{ const r = plan([H, ['옛사람', '1970-01-01']]); ok(r.rows[0].status === 'error' && /이미 명부/.test(r.rows[0].msgs[0]), '★ 문서 id 가 이름_생년월일이 아닌 옛 명부(w7 등)도 이름·생년월일로 중복을 잡음(기존인 = w7)'); }
{ const r = plan([['a', 'b'], ['x', 'y']]); ok(!r.ok && /머리글/.test(r.error), '머리글이 없으면 안내'); }
{ const big = [H]; for (let i = 0; i <= MAX_ROWS; i++) big.push(['사람' + i, '1990-01-01']); const r = plan(big); ok(!r.ok && /200명까지/.test(r.error), '200명 넘으면 나눠 올리라고 안내'); }
{ const r = plan([H, ['주소연동', '1993-03-03']], { hrLinked: () => true }); ok(r.rows[0].info && !('address' in r.rows[0].info), '인사 명단과 연동되는 사람은 주소를 연명부에 쓰지 않음(한 명 등록과 같은 규칙)'); }
console.log(fail ? '\n실패 ' + fail + '건 / 통과 ' + pass : '\n전부 통과 (' + pass + '건)'); if (fail) process.exit(1);
