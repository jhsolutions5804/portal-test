import { INSURANCE_RATES, insuranceRates, PS_DOC_VER, PS_TRAVEL_PER_DAY, psPayDate, calcIncomeTax, techAllowance, nightHours, weeklyHolidayPay, holidayPay, attendanceData, travelItemAmount, travelTotal, travelFromTrips, travelSet, payslipCalc, payslipRecord } from '../app/modules/hr/payslip.js';
import { annualSalary } from '../app/modules/hr/offer.js';
import { monthlyStandardHours } from '../app/shared/worktime.js';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) { pass++; console.log('OK   ' + m); } else { fail++; console.log('FAIL ' + m); } };
const HOL = new Set(['2026-10-05', '2026-10-09']);   // 2026-10 소정근로: 평일 22일 − 공휴일 2일 = 20일 = 160h
ok(psPayDate('2026-10') === '2026-11-30' && psPayDate('2026-12') === '2027-01-31' && psPayDate('2026-01') === '2026-02-28' && psPayDate('2027-01') === '2027-02-28' && psPayDate('') === '' && psPayDate('abc') === '' && PS_DOC_VER === 'v8', '급여 지급일: 기준월의 다음 달 말일(연도 경계·2월), 양식 버전 v5');
ok(calcIncomeTax(1000000) === 0 && calcIncomeTax(1059999) === 0 && calcIncomeTax(1060000) === 1040 && calcIncomeTax(1200000) === 2990 && calcIncomeTax(2000000) === 19520 && calcIncomeTax(3000000) === 74350 && calcIncomeTax(4000000) === 195960 && calcIncomeTax(-5) === 0 && calcIncomeTax(null) === 0, '간이세액표 기본 조회(가족 1명·자녀 0·100%): 106만원 미만 0, 106만원 1,040, 120만원 2,990, 200만원 19,520, 300만원 74,350, 400만원 195,960, 음수·빈 값 0 — 옛 근사식(5구간 부양가족 1인)을 대체(표 전체 검증은 tax-table.test.mjs)');
ok(techAllowance({ certifications: ['a', ' ', 'b', null, ''] }, 50000) === 100000 && techAllowance({ certifications: [], hasCertification: true }, 60000) === 60000 && techAllowance({}, 50000) === 0 && techAllowance(null, 50000) === 0 && techAllowance({ certifications: ['x'] }) === 50000, '기술수당: 자격증 개수(빈 항목 제외) × 1개당 단가, 옛 hasCertification 은 1개, 단가 기본 5만원');
ok(nightHours('22:00', '06:00') === 8 && nightHours('07:00', '18:00') === 0 && nightHours('03:00', '11:00') === 3 && nightHours('20:00', '02:00') === 4 && nightHours('18:00', '23:30') === 1.5 && nightHours('', '06:00') === 0 && nightHours('05:00', '07:00') === 1 && nightHours('21:00', '07:00') === 8, '★ 야간근로(22~06시) 시간: 자정 넘김·새벽대 근무·부분 겹침 모두');
ok(JSON.stringify(holidayPay(10000, [{ workHours: 8 }, { workHours: 10 }, { workHours: 0 }])) === JSON.stringify({ holidayPay: Math.round(10000 * 8 * 1.5) + Math.round(10000 * 8 * 1.5) + Math.round(10000 * 2 * 2.0), holidayHours: 18 }) && holidayPay(10000, []).holidayPay === 0 && holidayPay(0, [{ workHours: 8 }]).holidayHours === 0, '★ 휴일근로수당: 8h 이내 ×1.5, 초과분 ×2.0(정상임금 포함 총액), 기록 없으면 0');
// ── 근태 집계 ──
const rows = [{ date: '2026-10-01', workHours: 9, checkIn: '07:00', checkOut: '18:00' }, { date: '2026-10-02', workHours: 8, checkIn: '22:00', checkOut: '06:00', isBusinessTrip: true, tripType: 'company_car' }, { date: '2026-10-03', workHours: 4, checkIn: '08:00', checkOut: '12:00' }, { date: '2026-10-05', workHours: 6, checkIn: '08:00', checkOut: '14:00' }];
const leaves = [{ authorName: '김가나', status: 'approved', leaveType: '연차(유급)', startDate: '2026-10-06', endDate: '2026-10-06' }, { authorName: '김가나', status: 'posted', leaveType: '병가(무급)', startDate: '2026-10-07', endDate: '2026-10-07' }];
const ad = attendanceData(rows, leaves, '김가나', '2026-10', HOL);
ok(ad.attHours === 17 && ad.holidayRecords.length === 2 && ad.holidayRecords[0].date === '2026-10-03' && ad.attDates.size === 4 && ad.nightHours === 8 && ad.leaveHours === 8 && ad.businessTrips.length === 1 && ad.businessTrips[0].tripType === 'company_car' && ad.leaveDocs === leaves, '★ 근태 집계: 평일 근무 17h(휴일 근무 2건은 따로), 야간 8h, 유급휴가 8h(무급 제외), 출장 기록, 출근 날짜');
// ── 주휴수당 ──
const wd = (ds) => ds; const att = new Set(); for (let d = 1; d <= 31; d++) { const ds = '2026-10-' + String(d).padStart(2, '0'); const dow = new Date(ds + 'T00:00:00').getDay(); if (dow !== 0 && dow !== 6 && !HOL.has(ds)) att.add(ds); }
const w1 = weeklyHolidayPay(10000, 2026, 10, att, [], '김가나', 12345, HOL); ok(w1.estimated === false && w1.totalWeeks === 5 && w1.qualifyingWeeks === 5 && w1.weeklyPay === Math.round(10000 * 8 * 4.345) && w1.missedWeeks === 0 && w1.weekDetails.length === 5, '★ 주휴수당: 소정근로일을 모두 채운 주 5개 × 시급×8 (10월 5주)');
const att2 = new Set(att); att2.delete('2026-10-14'); const w2 = weeklyHolidayPay(10000, 2026, 10, att2, [], '김가나', 0, HOL); const w3 = weeklyHolidayPay(10000, 2026, 10, att2, [{ authorName: '김가나', status: 'approved', leaveType: '병가(무급)', startDate: '2026-10-14', endDate: '2026-10-14' }], '김가나', 0, HOL); const w4 = weeklyHolidayPay(10000, 2026, 10, att2, [{ authorName: '이다라', status: 'approved', startDate: '2026-10-14', endDate: '2026-10-14' }, { authorName: '김가나', status: 'pending', startDate: '2026-10-14', endDate: '2026-10-14' }], '김가나', 0, HOL);
ok(w2.qualifyingWeeks === 4 && w2.weeklyPay === Math.round(10000 * 8 * 4.345) - 10000 * 8 && w2.missedWeeks === 1 && w2.weekDetails.filter((x) => !x.allPresent).length === 1 && w3.qualifyingWeeks === 5 && w4.qualifyingWeeks === 4, '하루 결근한 주는 주휴수당 제외, 승인된 휴가(유급·무급 불문)로 덮이면 개근으로 인정, 타인·미승인 휴가는 무효');
const w5 = weeklyHolidayPay(10000, 2026, 10, new Set(), [], 'x', 358723.4, HOL); ok(w5.estimated === true && w5.weeklyPay === 358723 && w5.qualifyingWeeks === null && weeklyHolidayPay(10000, 2026, 10, null, [], 'x', 0, HOL).estimated === true, '출퇴근 기록이 그 달에 전혀 없으면 고정값(시급×8×4.345)으로 추정');
// ── 여비교통비 ──
const items = [{ type: 'personal_near', days: 3 }, { type: 'personal_far', days: 2 }, { type: 'company_car', days: 4 }, { type: 'longtrip', tripCount: 2, perTrip: 55000 }, { type: '', amount: 12345 }, null];
ok(travelItemAmount(items[0]) === 30000 && travelItemAmount(items[1]) === 40000 && travelItemAmount(items[2]) === 40000 && travelItemAmount(items[3]) === 110000 && travelItemAmount(items[4]) === 12345 && travelItemAmount(null) === 0 && travelTotal(items) === 30000 + 40000 + 40000 + 110000 + 12345 && PS_TRAVEL_PER_DAY.personal_near === 10000, '여비교통비: 개인차량 근거리 1만/일, 원거리 2만/일, 회사차량 1만/일, 장거리 왕복횟수×1회 비용, 직접입력');
ok(JSON.stringify(travelFromTrips([{ tripType: 'company_car' }, { tripType: 'company_car' }, { tripType: 'longtrip' }, {}])) === JSON.stringify([{ type: 'company_car', days: 2 }, { type: 'longtrip', tripCount: 1, perTrip: 0 }, { type: 'personal_near', days: 1 }]) && travelFromTrips([]).length === 0 && travelSet({ type: 'x', days: 1 }, 'days', '-3').days === 0 && travelSet({ type: 'x' }, 'type', 'longtrip').type === 'longtrip' && travelSet({ days: 1 }, 'days', '4').days === 4, '근태의 출장 기록 → 이동유형별 항목(장거리는 1회 비용 0), 항목 수정(음수는 0, 원본은 그대로)');
// ── 급여 계산 ──
const H = 12000; const S = annualSalary(H); const std = monthlyStandardHours(2026, 10, HOL); const base = { hourly: H, wageType: 'noncomprehensive', month: '2026-10', holidaySet: HOL, workerName: '김가나', attDates: att, leaveDocs: [], holidayRecords: [], nightHours: 0, hasContract: true };
ok(std === 160, '소정근로시간(2026-10, 공휴일 2일 제외) 160h');
const c1 = payslipCalc(Object.assign({}, base, { attHours: 160, leaveHours: 0 }));
ok(c1.sal.basic === S.basic && c1.sal.fixedOt === 0 && c1.sal.otHours === 0 && c1.sal.shortHours === 0 && c1.sal.weekly === S.weekly && c1.sal.total === S.basic + S.weekly && c1.totalPay === c1.sal.total && c1.sal.standardHours === 160 && c1.sal.actualHours === 160, '★ 소정근로시간을 정확히 채움: 기본근로수당 100%(시급×173.8), 연장 0, 주휴 5주');
const c2 = payslipCalc(Object.assign({}, base, { attHours: 170, leaveHours: 0 })); ok(c2.sal.otHours === 10 && c2.sal.fixedOt === Math.round(12000 * 10 * 1.5) && c2.sal.basic === S.basic && c2.sal.shortHours === 0, '★ 10시간 초과: 연장근로수당 = 시급 × 10h × 1.5 = 180,000원, 기본근로수당은 그대로');
const c3 = payslipCalc(Object.assign({}, base, { attHours: 140, leaveHours: 4 })); ok(c3.sal.shortHours === 16 && c3.sal.shortDeduct === 0 && c3.sal.basic === S.basic && c3.sal.fixedOt === 0 && c3.sal.actualHours === 144, '★ 부족(근무 140+휴가 4=144h → 16h 부족): 기본근로수당에서 시급 × 16h 차감, 연장 0');
const c4 = payslipCalc(Object.assign({}, base, { attHours: 0, leaveHours: 0, attDates: new Set() })); ok(c4.sal.basic === S.basic && c4.sal.weeklyEstimated === true && c4.sal.weekly === S.weekly, '기록이 전혀 없으면: 소정 전체 160h 부족 차감, 주휴는 고정값으로 추정(근태 미사용 폴백)');
const c5 = payslipCalc(Object.assign({}, base, { attHours: 160, nightHours: 8, holidayRecords: [{ date: '2026-10-03', workHours: 10 }] })); ok(c5.sal.fixedNight === 0 && c5.sal.nightHours === 8 && c5.sal.holidayPay === Math.round(12000 * 8 * 1.5) + Math.round(12000 * 2 * 2.0) && c5.sal.holidayHours === 10 && c5.sal.total === S.basic + S.weekly + c5.sal.holidayPay, '야간근로수당 = 시급 × 야간 시간 × 0.5, 휴일근로수당은 급여 합계에 포함');
const cc = payslipCalc(Object.assign({}, base, { wageType: 'comprehensive', fixedOT: 300000, fixedNight: 100000, attHours: 150, nightHours: 5 })); ok(cc.sal.isComprehensive && cc.sal.fixedOt === 300000 && cc.sal.fixedNight === 100000 && cc.sal.shortHours === 10 && cc.sal.basic === S.basic, '포괄임금제: 연장·야간은 계약서 고정액, 부족분은 그대로 기본근로수당에서 차감');
const c6 = payslipCalc(Object.assign({}, base, { attHours: 160, bonus: 100000, specialBonus: 50000, extraPay: 30000, techAllowance: 100000, travelAllowance: 70000, dormitory: 80000 }));
const tp = c6.sal.total + 100000 + 50000 + 30000 + 100000; const hh = Math.round(tp * 0.03595); const it = calcIncomeTax(tp);
ok(c6.totalPay === tp && c6.pension === Math.round(tp * 0.0475) && c6.health === hh && c6.ltcare === Math.round(hh * 0.1314) && c6.employ === Math.round(tp * 0.009) && c6.incomeTax === it && c6.localTax === Math.floor(it * 0.1 / 10) * 10 && c6.dormitory === 80000 && c6.totalDeduct === c6.pension + c6.health + c6.ltcare + c6.employ + 80000 + it + c6.localTax && c6.netPay === tp - c6.totalDeduct + 70000, '★ 공제·실수령: 지급계(급여+상여+특별+특근+기술)로 그 급여 월(2026-10)의 법정 요율 — 국민연금 4.75%·건강 3.595%·장기요양(건보료×13.14%)·고용 0.9%·간이세액·지방소득세 10%, 여비교통비는 4대보험 제외 후 실수령에만 더함');
const c7 = payslipCalc(Object.assign({}, base, { attHours: 160, o: { basic: 1000000, fixedOt: 0, weekly: 0, pension: 1, localTax: 2 } })); ok(c7.sal.basic === 1000000 && c7.sal.weekly === 0 && c7.sal.total === 1000000 + c7.sal.fixedNight + c7.sal.holidayPay && c7.pension === 1 && c7.localTax === 2 && c7.health === Math.round(c7.totalPay * 0.03595), '직접 고친 값(오버라이드)은 해당 항목만 대체하고 나머지는 자동 계산');
const c8 = payslipCalc({ month: '2026-10', hourly: 0, attHours: 100 }); ok(c8.sal.total === 0 && c8.totalPay === 0 && c8.netPay === 0 && payslipCalc({}).netPay === 0 && payslipCalc(null).sal.basic === 0, '연봉계약서(시급)가 없으면 급여 0, 입력이 비어 있어도 오류 없음');
const c9 = payslipCalc(Object.assign({}, base, { month: '', attHours: 100 })); ok(c9.sal.standardHours === 209, '기준월이 없으면 소정근로시간 209h 기준');
const rec = payslipRecord({ name: '김가나', dept: '사업본부', rank: '대리', empNo: '25002', empType: 'field' }, { hourly: 12000 }, '2026-10', '2026-11-30', '신한 110-1', c6, [{ type: 'personal_near', days: 7 }], '2026-11-01T00:00:00.000Z');
ok(rec.month === '2026-10' && rec.payDate === '2026-11-30' && rec.bankAccount === '신한 110-1' && rec.name === '김가나' && rec.empNo === '25002' && rec.hourly === 12000 && rec.basic === c6.sal.basic && rec.grossPay === c6.totalPay && rec.netPay === c6.netPay && rec.pension === c6.pension && rec.bonus === 100000 && rec.techAllowance === 100000 && rec.travelAllowance === 70000 && rec.travelItems.length === 1 && rec.tplVer === 'v8' && rec.savedAt === '2026-11-01T00:00:00.000Z' && rec.total === c6.sal.total && typeof rec.holidayPay === 'number' && payslipRecord(null, null, '2026-10', '', '', c6, null).hourly === 0, '★ 저장 문서: 구포털과 같은 필드(급여 항목·지급계 grossPay·공제·실수령·여비교통비 항목·양식 v7)');
// ───────── 4대보험 연도별 요율(2026-10-13~) ─────────
const r24 = insuranceRates('2024-12'), r25 = insuranceRates('2025-06'), r26a = insuranceRates('2026-01'), r26b = insuranceRates('2026-10'), r27 = insuranceRates('2027-03');
ok(INSURANCE_RATES.length === 3 && r24.pension === 0.045 && r24.health === 0.03545 && r24.ltcare === 0.1281 && r25.ltcare === 0.1295 && r25.pension === 0.045 && r26a.pension === 0.0475 && r26a.health === 0.03595 && r26a.ltcare === 0.1314 && r26a.employ === 0.009 && r26b === r26a && r27 === r26a && insuranceRates('') === r26a && insuranceRates('abc') === r26a && insuranceRates('2019-03') === r24, '★ 연도별 4대보험 요율: 2024년까지(이식 값)·2025년(장기요양 12.95%)·2026년(국민연금 4.75%·건강 3.595%·장기요양 13.14%)을 급여 월로 고르고, 월이 없으면 최신');
const base3 = { hourly: 12000, hasContract: true, wageType: 'noncomprehensive', holidaySet: new Set(), attDates: new Set(), leaveDocs: [], holidayRecords: [], nightHours: 0, attHours: 160, workerName: 'x' };
const m25 = payslipCalc(Object.assign({}, base3, { month: '2025-06', bonus: 0 })), m26 = payslipCalc(Object.assign({}, base3, { month: '2026-06' })), m24 = payslipCalc(Object.assign({}, base3, { month: '2024-06' }));
ok(m26.pension === Math.round(m26.totalPay * 0.0475) && m25.pension === Math.round(m25.totalPay * 0.045) && m26.health === Math.round(m26.totalPay * 0.03595) && m25.health === Math.round(m25.totalPay * 0.03545) && m26.ltcare === Math.round(m26.health * 0.1314) && m25.ltcare === Math.round(m25.health * 0.1295) && m24.ltcare === Math.round(m24.health * 0.1281) && m26.rates.pension === 0.0475 && m25.rates.ltcare === 0.1295 && m26.totalDeduct === m26.pension + m26.health + m26.ltcare + m26.employ + m26.incomeTax + m26.localTax && m25.totalDeduct === m25.pension + m25.health + m25.ltcare + m25.employ + m25.incomeTax + m25.localTax, '★ 같은 급여 조건이라도 월에 따라 요율이 다름: 2026-06 은 2026 요율, 2025-06 은 2025 요율, 2024-06 은 옛 값 — 결과에 사용한 요율(rates)을 함께 돌려줌');
const g300 = payslipCalc({ hourly: 0, hasContract: true, month: '2026-10', bonus: 3000000 }); ok(g300.totalPay === 3000000 && g300.pension === 142500 && g300.health === 107850 && g300.health === 107850 && Math.abs(g300.ltcare - 14171) <= 1 && g300.employ === 27000, '검증 값(월 300만원, 2026): 국민연금 142,500·건강 107,850·장기요양 약 14,171·고용 27,000 — 공개 계산 예시와 일치');
const recV = payslipRecord({ name: '김가나' }, { hourly: 12000 }, '2026-10', '2026-11-30', '', m26, []); ok(recV.insRates && recV.insRates.pension === 0.0475 && recV.tplVer === 'v8' && payslipRecord(null, null, '2026-10', '', '', m26, null).insRates.health === 0.03595, '저장 문서에 사용한 요율(insRates)과 양식 v7 을 기록');

// ── 소득세: 근사식에서 현행 간이세액표(소득세법 시행령 별표 2)로 교체(대기열 1-3 첫 항목, 대표님 2026-10-23). 표 값은 별표 PDF 에서 직접 읽은 것, 지방소득세는 소득세의 10%(10원 미만 절사)
const taxBase = { month: '2026-10', hourly: 0, hasContract: true, bonus: 3000000, wageType: 'noncomprehensive' };   // 지급계 3,000,000원(상여만)
const t1 = payslipCalc(taxBase), t4 = payslipCalc(Object.assign({}, taxBase, { taxFamily: 4 }));
ok(calcIncomeTax(3000000) === 74350 && calcIncomeTax(3000000, { family: 4 }) === 26690 && calcIncomeTax(4000000, { family: 4 }) === 91670 && calcIncomeTax(4000000) === 195960 && calcIncomeTax(2000000) === 19520, '★ 간이세액표 조회(옵션 없으면 가족 1명·자녀 0·100%): 월 300만원 1명 74,350 · 4명 26,690, 월 400만원 1명 195,960 · 4명 91,670, 월 200만원 1명 19,520 (옛 근사식은 300만원에 30,000, 400만원에 180,000 이었다)');
ok(t1.totalPay === 3000000 && t1.incomeTax === 74350 && t1.localTax === 7430, '★ 급여 계산: 월 300만원·가족 정보 없음(1명) = 소득세 74,350 · 지방소득세 7,430(74,350 × 10% = 7,435 → 10원 미만 절사)');
ok(t4.incomeTax === 26690 && t4.localTax === 2660, '★ 공제대상 가족 4명(taxFamily) = 소득세 26,690 · 지방소득세 2,660(2,669 → 2,660)');
const tk = payslipCalc(Object.assign({}, taxBase, { taxFamily: 4, taxChildren: 2 }));
ok(tk.incomeTax === 0 && tk.localTax === 0, '★ 가족 4명·8~20세 자녀 2명(2026-10): 26,690 − 45,830 가 음수라 0원');
const tk2 = payslipCalc(Object.assign({}, taxBase, { bonus: 4000000, taxFamily: 4, taxChildren: 2 }));
ok(tk2.incomeTax === 91670 - 45830 && tk2.localTax === 4580, '월 400만원·가족 4명·자녀 2명(2026-10): 91,670 − 45,830 = 45,840 · 지방소득세 4,580(4,584 → 4,580)');
const tk3 = payslipCalc(Object.assign({}, taxBase, { month: '2026-02', bonus: 4000000, taxFamily: 4, taxChildren: 2 }));
ok(tk3.incomeTax === 91670 - 29160 && tk3.localTax === 6250, '★ 같은 조건 2026-02 급여월은 옛 자녀 공제(29,160): 91,670 − 29,160 = 62,510 · 지방소득세 6,250 — 자녀 공제액은 2026-03 지급분부터 올랐다');
const t80 = payslipCalc(Object.assign({}, taxBase, { taxRate: 80 })), t120 = payslipCalc(Object.assign({}, taxBase, { taxRate: 120 }));
ok(t80.incomeTax === 59480 && t80.localTax === 5940 && t120.incomeTax === 89220 && t120.localTax === 8920, '★ 원천징수 비율 80%: 74,350 × 0.8 = 59,480 · 지방 5,940 / 120%: 89,220 · 지방 8,920');
const to = payslipCalc(Object.assign({}, taxBase, { taxFamily: 4, o: { incomeTax: 1000 } }));
ok(to.incomeTax === 1000 && to.localTax === 2660, '★ 직접 고친 소득세(1,000)는 소득세만 대체하고 지방소득세는 표(자동값) 기준 그대로 — 기존 동작(오버라이드는 해당 항목만) 유지');
ok(payslipCalc(Object.assign({}, taxBase, { taxFamily: 0, taxChildren: -2, taxRate: 95 })).incomeTax === 74350 && payslipCalc(Object.assign({}, taxBase, { taxFamily: '4' })).incomeTax === 26690 && payslipCalc(Object.assign({}, taxBase, { taxFamily: undefined, taxChildren: null, taxRate: '' })).incomeTax === 74350, '이상한 가족·자녀·비율 값(0·음수·95%·빈 값)은 기본(1명·0명·100%), 글자 "4" 는 숫자로');
ok(payslipCalc(Object.assign({}, taxBase, { month: '', taxChildren: 2, taxFamily: 4, bonus: 4000000 })).incomeTax === 91670 - 45830, '급여월이 없으면 현행(2026판) 자녀 공제');
{ const lo = payslipCalc({ month: '2026-10', hourly: 0, hasContract: true, bonus: 1000000 }); ok(lo.incomeTax === 0 && lo.localTax === 0, '월 100만원은 소득세 0(1,060천원 미만)'); }
{ const hi = payslipCalc(Object.assign({}, taxBase, { bonus: 12000000, taxFamily: 1 })); ok(hi.incomeTax === 1507400 + Math.round(2000000 * 0.98 * 0.35) + 25000 && hi.localTax === Math.floor(hi.incomeTax * 0.1 / 10) * 10, '월 1,200만원(10,000천원 초과 첫 식): 1,507,400 + 2,000천원×98%×35% + 25,000 · 지방소득세는 10원 미만 절사'); }
for (const f of [1, 2, 3, 4, 5]) { const a = payslipCalc(Object.assign({}, taxBase, { bonus: 3500000, taxFamily: f })); ok(a.totalDeduct === a.pension + a.health + a.ltcare + a.employ + a.incomeTax + a.localTax && a.netPay === 3500000 - a.totalDeduct, '공제 합계와 실수령에 새 소득세가 반영된다(가족 ' + f + '명): 합계 = 연금·건강·장기요양·고용·소득세·지방소득세'); }
ok(payslipCalc({ month: '2026-10', hourly: 0, hasContract: true, bonus: 3500000 }).incomeTax === 127220 && payslipCalc({ month: '2026-10', hourly: 0, hasContract: true, bonus: 3500000, taxFamily: 4 }).incomeTax === 49340, '월 350만원: 1명 127,220(옛 근사식 105,000 은 과소) · 4명 49,340(옛 105,000 은 과다) — 대기열 statutory-alignment 의 비교 예시와 같다');

// ── 급여 작성 화면(view.js payslipCalcOf)이 근로자 명부의 공제대상 가족·자녀·원천징수 비율을 소득세 계산에 실제로 넘긴다 — 이 고리가 끊기면 모든 직원이 가족 1명으로 계산된다(조용한 실패)
const VW = await import('../app/modules/hr/view.js');
const PD = await import('../app/modules/hr/payslip-doc.js');
const mkSt = (w, bonus, month) => ({ pAnnual: { hourly: 0, wageType: 'noncomprehensive', fixedOT: 0, fixedNight: 0 }, pW: w, pMonth: month || '2026-10', pAtt: { attHours: 0, leaveHours: 0, nightHours: 0, attDates: new Set(), leaveDocs: [], holidayRecords: [] }, pHol: new Set(), pIn: { bonus: bonus || 3000000, specialBonus: 0, extraPay: 0, techAllowance: 0, dormitory: 0 }, pTravelTotal: 0, pO: {} });
{ const r4 = VW.payslipCalcOf(mkSt({ name: 'x', taxFamily: 4, taxChildren: 0, taxRate: 100 })), r1 = VW.payslipCalcOf(mkSt({ name: 'x' }));
  ok(r4.incomeTax === 26690 && r4.localTax === 2660 && r1.incomeTax === 74350 && r1.localTax === 7430, '★ 급여 작성 화면: 근로자 명부의 공제대상 가족 4명(worker_private 에서 합쳐진 taxFamily)이 소득세에 반영된다(월 300만원: 4명 26,690 · 값이 없으면 1명 74,350)'); }
ok(VW.payslipCalcOf(mkSt(null)).incomeTax === 74350, '근로자를 아직 고르지 않았으면(pW 없음) 기본 가족 1명으로 계산하고 던지지 않는다');
ok(VW.payslipCalcOf(mkSt({ taxFamily: 4, taxChildren: 2 }, 4000000)).incomeTax === 91670 - 45830, '★ 화면 경로에서도 8~20세 자녀 공제: 월 400만원·가족 4명·자녀 2명 = 91,670 − 45,830 = 45,840');
ok(VW.payslipCalcOf(mkSt({ taxFamily: 4, taxChildren: 2 }, 4000000, '2026-02')).incomeTax === 91670 - 29160, '화면 경로에서도 급여월로 개정판 구분: 2026-02 는 옛 자녀 공제(29,160)');
ok(VW.payslipCalcOf(mkSt({ taxRate: 80 })).incomeTax === 59480 && VW.payslipCalcOf(mkSt({ taxRate: 120 })).incomeTax === 89220, '화면 경로에서도 원천징수 비율 80%·120%');
ok(VW.payslipCalcOf(mkSt({ taxFamily: '4', taxChildren: '0', taxRate: '100' })).incomeTax === 26690, '명부 값이 글자("4")로 저장돼 있어도 숫자로 읽는다');
ok(VW.payslipCalcOf(mkSt({ taxFamily: 99, taxChildren: 50, taxRate: 7 })).incomeTax >= 0, '이상한 값(가족 99·자녀 50·비율 7)도 던지지 않고 0 이상');

// ── 급여 작성 화면 공제 카드의 "소득세 계산에 쓴 값" 안내 — 명부에 공제대상 가족 수가 없으면 경고가 눈에 보인다(조용히 가족 1명으로 계산되는 사고 방지)
const mkSt2 = (w) => ({ pView: 'write', pWorkers: [Object.assign({ id: 'w1', name: '시험' }, w)], pWid: 'w1', pW: Object.assign({ id: 'w1', name: '시험' }, w), pAnnual: { hourly: 0, wageType: 'noncomprehensive', fixedOT: 0, fixedNight: 0 }, pMonth: '2026-10', pAtt: { attHours: 0, leaveHours: 0, nightHours: 0, attDates: new Set(), leaveDocs: [], holidayRecords: [], businessTrips: [] }, pHol: new Set(), pIn: { bonus: 3000000, specialBonus: 0, extraPay: 0, techAllowance: 0, dormitory: 0 }, pTravel: [], pTravelTotal: 0, pO: {}, pPerCert: 50000, pBank: '', pPayDate: '2026-11-30' });
const hint = (html) => { const m = html.match(/<div class="jh-field__hint" data-tax-basis([^>]*)>([^<]*)<\/div>/); return m ? { attrs: m[1], text: m[2] } : null; };
{ const h4 = hint(VW.payslipHtml2(mkSt2({ taxFamily: 4, taxChildren: 2, taxRate: 80 }))), h0 = hint(VW.payslipHtml2(mkSt2({})));
  ok(h4 && h4.text === '소득세(간이세액표) 계산에 쓴 값: 공제대상 가족 4명(그중 8~20세 자녀 2명) · 원천징수 80%' && !/data-warn/.test(h4.attrs), '★ 급여 작성 화면 공제 카드에 소득세 계산에 쓴 값이 보인다(가족 4명·자녀 2명·80%) — 경고 표시 없음');
  ok(h0 && /가족 1명으로 계산했습니다/.test(h0.text) && /data-warn/.test(h0.attrs) && !/⚠️/.test(h0.text) && !/color:|font-weight/.test(h0.attrs), '★ 명부에 공제대상 가족 수가 없으면(전원 비워 둠 — 대표님 2026-10-23 "공제대상 가족 수 비워놔 전부") 가족 1명으로 계산했다는 평범한 안내만 보인다 — 빨간 굵은 글씨·⚠️ 없음(직원 전원에게 매번 경고가 뜨는 소음 방지), 미입력 표시(data-warn)는 남는다'); }
ok(!/<script|onerror|javascript:|<img/i.test(VW.payslipHtml2(mkSt2({ taxFamily: '<img src=x onerror=alert(1)>' }))) && /가족 1명으로 계산했습니다/.test(hint(VW.payslipHtml2(mkSt2({ taxFamily: '<img src=x onerror=alert(1)>' }))).text), '명부 값에 HTML 이 들어 있어도(올바르지 않은 값 → 가족 1명 경고) 그 글자는 화면에 나오지 않는다 — 안내 문구에는 고정 문구와 정규화한 숫자만 들어가 사용자 입력이 섞이지 않는다');
ok(hint(VW.payslipHtml2(mkSt2({ taxFamily: 1 }))).text === '소득세(간이세액표) 계산에 쓴 값: 공제대상 가족 1명(본인) · 원천징수 100%' && !/data-warn/.test(hint(VW.payslipHtml2(mkSt2({ taxFamily: 1 }))).attrs), '본인만(가족 1명)을 입력했으면 경고가 아니다');
ok((VW.payslipHtml2(mkSt2({ taxFamily: 4 })).match(/data-tax-basis/g) || []).length === 1, '안내는 공제 카드에 한 번만');

// ── 수당 추가·삭제(2026-11-09): 주휴수당·초과근로수당 외의 수당은 그 달 급여명세서에서 추가·삭제·수정
{
  const base = { hourly: 12000, hasContract: true, wageType: 'noncomprehensive', month: '2026-10', attHours: 160, leaveHours: 0, holidaySet: HOL };
  const c0 = payslipCalc(Object.assign({}, base));
  const c1 = payslipCalc(Object.assign({}, base, { contractItems: [{ name: '프로젝트 참가수당', amount: 50000, ordinary: false, src: 'manual' }, { name: '직책수당', amount: 100000, ordinary: false }] }));
  ok(c1.totalPay === c0.totalPay + 150000 && c1.contractItemsTotal === 150000, '직접 넣은 수당과 계약서 항목은 모두 지급계에 합산된다');
  ok(c1.contractItems[0].src === 'manual' && c1.contractItems[1].src === undefined, '직접 넣은 수당만 src:manual 로 구분되고 계약서 항목은 기존 모양 그대로');
  const c2 = payslipCalc(Object.assign({}, base, { contractItems: [{ name: '', amount: 30000, src: 'manual' }, { name: '빈금액', amount: 0, src: 'manual' }] }));
  ok(c2.totalPay === c0.totalPay && c2.contractItems.length === 0, '이름이 없거나 금액이 0인 수당은 계산에서 빠진다');
  const rec = payslipRecord({ name: '가상', empNo: 'T1' }, { hourly: 12000 }, '2026-10', '2026-11-30', '', c1, []);
  ok(Array.isArray(rec.contractItems) && rec.contractItems.length === 2 && rec.contractItems[0].src === 'manual' && rec.contractItemsTotal === 150000 && rec.grossPay === c1.totalPay, '저장 문서에 수당 항목(구분 포함)과 합계가 남고 지급계에 반영된다');
  const html = PD.psHtml(Object.assign({}, rec, { tplVer: 'v7' }));
  ok(html.includes('프로젝트 참가수당') && html.includes('추가 지급 수당') && html.includes('직책수당') && html.includes('연봉계약서 지급 항목'), '명세서 서류에 직접 넣은 수당은 「추가 지급 수당」, 계약서 항목은 「연봉계약서 지급 항목」으로 표기');
  const mk = (items) => ({ pView: 'write', pWorkers: [{ id: 'w1', name: '가상' }], pWid: 'w1', pBank: '', pMonth: '2026-10', pPayDate: '2026-11-30', pW: { id: 'w1', name: '가상', certifications: ['a', 'b'] }, pAnnual: { hourly: 12000, wageType: 'noncomprehensive' }, pPerCert: 50000, pHol: HOL, pAtt: { attHours: 160, leaveHours: 0, nightHours: 0, attDates: new Set(), leaveDocs: [], holidayRecords: [], businessTrips: [] }, pIn: { bonus: '', specialBonus: '', extraPay: '', techAllowance: '', dormitory: '' }, pItems: items, pO: {}, pTravel: [], pTravelTotal: 0 });
  const cA = VW.payslipCalcOf(mk([{ name: '기술수당', amount: 100000, ordinary: false, src: 'tech' }, { name: '직책수당', amount: 70000, ordinary: false, src: 'manual' }]));
  const cB = VW.payslipCalcOf(mk([]));
  ok(cA.totalPay === cB.totalPay + 170000 && cA.techAllowance === 100000 && cA.extraPay === 0, '화면 계산: 기술수당 행은 기술수당으로, 나머지 수당은 수당 항목으로 합산되고 목록을 비우면 모두 빠진다');
  const htmlForm = VW.payslipHtml2(mk([{ name: '직책수당', amount: 70000, ordinary: false, src: 'manual' }]));
  ok(htmlForm.includes('data-p-act="item-add"') && htmlForm.includes('data-p-itdel="0"') && htmlForm.includes('data-p-it="0|name"') && !htmlForm.includes('data-p-in="extraPay"') && !htmlForm.includes('data-p-in="techAllowance"'), '작성 화면: 수당 추가·삭제·이름·금액 칸이 있고 옛 고정 칸(기타수당·기술수당)은 없다');
}

// ── 비과세 수당·마이너스·공제 직접 추가(2026-11-09, 본섭 구포털 2.28.0 이식)
{
  const base = { hourly: 12000, hasContract: true, wageType: 'noncomprehensive', month: '2026-10', attHours: 160, leaveHours: 0, holidaySet: HOL };
  const c0 = payslipCalc(Object.assign({}, base));
  const c1 = payslipCalc(Object.assign({}, base, { contractItems: [{ name: '직책수당', amount: 100000 }, { name: '식대', amount: 200000, taxFree: true, src: 'manual' }] }));
  ok(c1.contractItemsTotal === 100000 && c1.contractItemsFree === 200000 && c1.totalPay === c0.totalPay + 100000, '비과세 수당은 지급계·보험·소득세 기준에서 빠지고 과세 수당만 합산된다');
  ok(c1.netPay === c1.totalPay - c1.totalDeduct + 200000, '비과세 수당은 실지급액에만 더해진다(여비교통비와 같은 취급)');
  ok(c1.pension === Math.round(c1.totalPay * c1.rates.pension), '국민연금은 비과세 수당이 아니라 과세 지급계 기준');
  const c2 = payslipCalc(Object.assign({}, base, { contractItems: [{ name: '과지급 회수', amount: -50000, src: 'manual' }] }));
  ok(c2.totalPay === c0.totalPay - 50000 && c2.contractItems[0].amount === -50000, '마이너스 수당(정정·환수)도 받는다');
  const c3 = payslipCalc(Object.assign({}, base, { customDeduct: [{ name: '선지급 상계', amount: 30000 }, { name: '세금 환급', amount: -12000 }, { name: '', amount: 5000 }, { name: '빈금액', amount: 0 }] }));
  ok(c3.customDeduct.length === 2 && c3.customDeductTotal === 18000 && c3.totalDeduct === c0.totalDeduct + 18000 && c3.netPay === c0.netPay - 18000, '직접 추가 공제는 공제계에 합산(마이너스 = 환급), 이름 없는 줄·0원은 제외');
  const rec = payslipRecord({ name: '가상', empNo: 'T1' }, { hourly: 12000 }, '2026-10', '2026-11-30', '', Object.assign({}, c1, { customDeduct: c3.customDeduct, customDeductTotal: c3.customDeductTotal }), []);
  ok(rec.contractItemsFree === 200000 && rec.customDeduct.length === 2 && rec.customDeductTotal === 18000, '저장 문서에 비과세 합계와 공제 항목이 남는다');
  const rec0 = payslipRecord({ name: '가상', empNo: 'T1' }, { hourly: 12000 }, '2026-10', '2026-11-30', '', c0, []);
  ok(!('contractItems' in rec0) && !('customDeduct' in rec0) && !('contractItemsFree' in rec0), '수당·공제 항목이 없으면 새 필드를 넣지 않아 기존 저장 문서와 같다');
  const html = PD.psHtml(Object.assign({}, rec, { tplVer: 'v7' }));
  ok(html.includes('식대') && html.includes('비과세(지급계 제외)') && html.includes('선지급 상계') && html.includes('직접 추가 공제(환급)') && html.indexOf('선지급 상계') < html.indexOf('공제계</td>'), '서류: 비과세 표기, 직접 추가 공제 행(공제계 위), 환급은 +₩ 로 표기');
  const htmlNeg = PD.psHtml(Object.assign({}, rec, { tplVer: 'v7', contractItems: [{ name: '과지급 회수', amount: -50000, src: 'manual' }] }));
  ok(htmlNeg.includes('-₩50,000'), '서류: 마이너스 수당은 -₩ 로 표기');
}
// ── 2026-12-22 대표님 결정: 기본급 부족분 차감 폐지, 주휴는 월 고정(시급×8×4.345)에서 미개근 주만 차감 ──
{ const HN = new Set(); const h = 2000000 / (8 * 5 * 4.345); const S2 = annualSalary(h); const nov = new Set(); for (let d = 2; d <= 30; d++) { const ds = '2026-11-' + String(d).padStart(2, '0'); const dw = new Date(ds + 'T00:00:00').getDay(); if (dw !== 0 && dw !== 6) nov.add(ds); }
  const k = payslipCalc({ hourly: h, hasContract: true, wageType: 'noncomprehensive', month: '2026-11', holidaySet: HN, workerName: '김현경', attDates: nov, leaveDocs: [], holidayRecords: [], attHours: 149.2, leaveHours: 8, nightHours: 0.5 });
  ok(S2.basic === 2000000 && S2.weekly === 400000 && k.sal.standardHours === 168 && k.sal.shortHours > 10.7 && k.sal.basic === 2000000 && k.sal.weekly === 400000 && k.sal.weeklyTotalWeeks === 5 && k.sal.fixedNight === 0 && k.sal.nightHours === 0.5 && k.totalPay === 2400000, '★ 김현경 11월 재현(소정 168h·인정 157.2h·5주 개근·야간 0.5h 미결재): 기본 2,000,000 + 주휴 400,000 = ' + k.totalPay + ' (야간은 전자결재 승인분만)');
  const miss = new Set(nov); miss.delete('2026-11-11'); const k2 = payslipCalc({ hourly: h, hasContract: true, month: '2026-11', holidaySet: HN, workerName: 'x', attDates: miss, leaveDocs: [], holidayRecords: [], attHours: 150 });
  ok(k2.sal.weekly === Math.round(400000 - h * 8) && k2.sal.basic === 2000000, '하루 결근한 주가 1주: 주휴 400,000 − 1주분(시급×8) = ' + k2.sal.weekly + ', 기본급은 그대로');
  const z = weeklyHolidayPay(h, 2026, 11, new Set(['2026-11-30']), [], 'x', 400000, HN); ok(z.weeklyPay >= 0 && z.qualifyingWeeks === 1, '개근 주가 거의 없어도 주휴는 0원 아래로 내려가지 않음');
  const PD8 = await import('../app/modules/hr/payslip-doc.js'); const rec8 = payslipRecord({ name: '김현경' }, { hourly: h }, '2026-11', '2026-12-31', '', k, []); const html8 = PD8.psHtml(rec8);
  ok(rec8.tplVer === 'v8' && html8.includes(PD8.PS_V8_TEXT.basicNew) && html8.includes(PD8.PS_V8_TEXT.weeklyNew) && !html8.includes(PD8.PS_V8_TEXT.basicOld) && !html8.includes(PD8.PS_V8_TEXT.weeklyOld) && html8.includes(PD8.PS_V8_TEXT.nightNew) && !html8.includes(PD8.PS_V8_TEXT.nightOld), 'v8 명세서 산출식: 기본급 차감 없음·주휴 미개근 주 차감 문구로 바뀜');
  const html7 = PD8.psHtml(Object.assign({}, rec8, { tplVer: 'v7' })); ok(html7.includes(PD8.PS_V8_TEXT.basicOld) && html7.includes(PD8.PS_V8_TEXT.weeklyOld), '이미 저장된 v7 명세서는 옛 산출식 그대로(저장 서류 불변)');
}

// ── 퇴직자도 급여명세서를 만들고 조회할 수 있다(2026-12-25): 퇴직한 달 급여는 퇴직 처리 뒤에 지급하므로
{
  const W = [{ id: 'a', name: '재직갑', empNo: 'T1' }, { id: 'b', name: '퇴직을', empNo: 'T2', status: 'resigned', resignDate: '2026-09-16' }, { id: 'c', name: '퇴직병', empNo: 'T3', status: 'resigned', resignDate: '2026-11-25' }];
  const mk = (wid, month) => ({ pView: 'write', pWorkers: W, pWid: wid, pListWid: wid, pSlips: [], pBank: '', pMonth: month, pPayDate: '', pW: W.find((x) => x.id === wid) || null, pAnnual: { hourly: 12000, wageType: 'noncomprehensive' }, pPerCert: 50000, pHol: HOL, pAtt: { attHours: 160, leaveHours: 0, nightHours: 0, attDates: new Set(), leaveDocs: [], holidayRecords: [], businessTrips: [] }, pIn: {}, pItems: [], pDeducts: [], pO: {}, pTravel: [], pTravelTotal: 0 });
  const g = VW.psWorkerGroups(W); ok(g.active.map((x) => x.id).join() === 'a' && g.resigned.map((x) => x.id).join() === 'c,b', '목록은 재직자 먼저, 퇴직자는 최근 퇴직순');
  const h = VW.payslipHtml2(mk('', '2026-11')); ok(/<optgroup label="퇴직자"><option value="c">T3 · 퇴직병 · 퇴직 2026-11-25<\/option><option value="b">/.test(h) && h.indexOf('value="a"') < h.indexOf('<optgroup'), '작성 화면: 퇴직자가 따로 묶여 퇴직일과 함께 보인다');
  ok(!/optgroup/.test(VW.payslipHtml2(Object.assign(mk('', '2026-11'), { pWorkers: [W[0]] }))), '퇴직자가 없으면 묶음도 없다');
  ok(/data-tone="warn"[^>]*data-p-resign/.test(VW.payslipHtml2(mk('c', '2026-11'))) && /한 달 전액/.test(VW.psResignNote(W[2], '2026-11')), '월 중간에 퇴직한 달: 한 달 전액으로 계산된다는 확인 안내');
  ok(/이후의 달/.test(VW.psResignNote(W[2], '2026-12')) && /data-tone="info"/.test(VW.psResignNote(W[2], '2026-10')) && /data-tone="info"/.test(VW.psResignNote({ status: 'resigned', resignDate: '2026-11-30' }, '2026-11')), '퇴직 뒤의 달은 기준월 확인, 다 채운 달은 일반 안내');
  ok(VW.psResignNote(W[0], '2026-11') === '' && /퇴직일이 없으니/.test(VW.psResignNote({ status: 'resigned' }, '2026-11')), '재직자는 안내 없음, 퇴직일이 비면 명부 확인 안내');
  ok(JSON.stringify(VW.payslipCalcOf(mk('c', '2026-11'))) === JSON.stringify(VW.payslipCalcOf(Object.assign(mk('c', '2026-11'), { pW: Object.assign({}, W[2], { status: '', resignDate: '' }) }))), '퇴직 여부로 계산값이 달라지지 않는다');
  const l = VW.payslipListHtml(mk('b', '2026-11')); ok(/data-p-listworker="c"/.test(l) && /퇴직을 · 퇴직 2026-09-16/.test(l) && /퇴직을 급여명세서/.test(l), '조회 화면에서도 퇴직자를 골라 볼 수 있다');
  const { readFileSync } = await import('node:fs'); const src = readFileSync(new URL('../app/modules/hr/index.js', import.meta.url), 'utf8'); const fn = src.slice(src.indexOf('export async function mountPayslip'), src.indexOf('export async function mountContract')); ok(fn.length > 1000 && !/'resigned'/.test(fn), '명부를 읽을 때 퇴직자를 빼지 않는다');
}

console.log(fail ? '\n실패 ' + fail + '건 / 통과 ' + pass : '\n전부 통과 (' + pass + '건)'); if (fail) process.exit(1);
