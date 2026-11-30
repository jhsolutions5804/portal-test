/* 문서 종류별 상세 표시 정의 (읽기 전용 단계). fmt: text | multiline | date | money | days | list */
/** 프로젝트 표시(회계 처리용) — 없으면 표시 안 함 */
function pjtLine(d) { return d.pjtId ? [d.pjtCode, d.pjtName].filter(Boolean).join(' · ') : ''; }

/** 품목 줄 만들기 — 새 형식(items 배열)과 옛 형식(item·qty·unitPrice) 둘 다 */
function itemLines(d) {
  const won = (n) => Number(n).toLocaleString('ko-KR');
  if (Array.isArray(d.items) && d.items.length) {
    return d.items.map((r) => (r.name || '') + (r.qty ? ' × ' + r.qty : '') + (r.unitPrice ? ' @ ' + won(r.unitPrice) + '원' : '') + (r.qty && r.unitPrice ? ' = ' + won(r.qty * r.unitPrice) + '원' : '')).filter(Boolean);
  }
  if (d.item) return [d.item + (d.qty ? ' × ' + d.qty : '') + (d.unitPrice ? ' @ ' + won(d.unitPrice) + '원' : '')];
  return [];
}

/** 정비·수리·비용 항목 줄 — 이름(메모) — 금액 */
function carItemLines(d) {
  if (d.rec !== 'repair' || !Array.isArray(d.items)) return [];
  return d.items.map((r) => (r.name || '') + (r.memo ? ' (' + r.memo + ')' : '') + ' — ' + Number(r.amount || 0).toLocaleString('ko-KR') + '원').filter(Boolean);
}

export const FORMS = {
  daily: { rows: [
    { label: '프로젝트', get: d => [d.pjtCode, d.pjtName].filter(Boolean).join(' · ') },
    { label: '작성일', key: 'date', fmt: 'date' },
    { label: '금일 업무', key: 'todayWork', fmt: 'multiline' },
    { label: '명일 계획', key: 'tomorrowWork', fmt: 'multiline' },
    { label: '특이사항', key: 'issue', fmt: 'multiline' }
  ] },
  drive: { rows: [
    { label: '운행일자', get: d => (d.rec === 'fuel' || d.rec === 'repair' ? '' : d.date), fmt: 'date' },
    { label: '차량', get: d => [d.vehicleName, d.vehiclePlate ? '(' + d.vehiclePlate + ')' : ''].filter(Boolean).join(' ') },
    { label: '기록 종류', get: d => (d.rec === 'fuel' ? '주유' : d.rec === 'repair' ? '정비·수리·비용' : '') }, // 운행일지 문서의 주유·정비·기타 비용 기록(rec) — 해당 종류에만 값이 나오고 비면 줄이 숨겨진다
    { label: '일자', get: d => (d.rec === 'fuel' || d.rec === 'repair' ? d.date : ''), fmt: 'date' },
    { label: '주유소', get: d => (d.rec === 'fuel' ? d.station : '') },
    { label: '유종 · 방식', get: d => (d.rec === 'fuel' ? [d.fuelType, d.full === false ? '부분 주유' : '가득 주유'].filter(Boolean).join(' · ') : '') },
    { label: '누적주행거리', get: d => ((d.rec === 'fuel' || d.rec === 'repair') && d.odo ? Number(d.odo).toLocaleString('ko-KR') + ' km' : '') },
    { label: '주유량', get: d => (d.rec === 'fuel' && d.liters ? Number(d.liters).toLocaleString('ko-KR') + ' L (리터당 ' + Number(d.unitPrice || 0).toLocaleString('ko-KR') + '원)' : '') },
    { label: '주유금액', get: d => (d.rec === 'fuel' ? d.amount : ''), fmt: 'money' },
    { label: '세차비', get: d => (d.rec === 'fuel' && d.washFee ? d.washFee : ''), fmt: 'money' },
    { label: '정비 구분 · 장소', get: d => (d.rec === 'repair' ? [d.shopKind, d.place].filter(Boolean).join(' · ') : '') },
    { label: '항목', get: carItemLines, fmt: 'list' },
    { label: '합계 금액(원)', get: d => (d.rec === 'fuel' || d.rec === 'repair' ? d.cost : ''), fmt: 'money' },
    { label: '프로젝트', get: pjtLine },
    { label: '구분', key: 'kind' },
    { label: '출발 → 도착', get: d => [d.origin, d.destination].filter(Boolean).join(' → ') },
    { label: '계기판(km)', get: d => (d.odoStart != null && d.odoEnd != null ? Number(d.odoStart).toLocaleString('ko-KR') + ' → ' + Number(d.odoEnd).toLocaleString('ko-KR') : '') },
    { label: '주행거리', get: d => (d.distance != null ? Number(d.distance).toLocaleString('ko-KR') + ' km (업무용 ' + Number(d.bizKm || 0).toLocaleString('ko-KR') + ' km)' : '') },
    { label: '운행 목적', key: 'purpose', fmt: 'multiline' },
    { label: '비고', key: 'note', fmt: 'multiline' }
  ] },
  attend: { rows: [
    { label: '수정할 날짜', key: 'date', fmt: 'date' },
    { label: '출근', key: 'checkIn' },
    { label: '퇴근', get: d => (d.checkOut ? d.checkOut + (d.checkIn && d.checkOut <= d.checkIn ? ' (다음 날)' : '') : '') },
    { label: '근무시간', get: d => (d.workHours != null && d.workHours !== '' ? Number(d.workHours).toFixed(1) + (Number(d.breakMinutes) === 0 ? 'h (5시간 이하 — 휴게 제외 없음)' : 'h (휴게 ' + (Number(d.breakMinutes) || 0) + '분 제외)') : '') },
    { label: '외출', get: d => (Number(d.outingMinutes) > 0 ? Number(d.outingMinutes) + '분 (근무시간에서 제외)' : '') },
    { label: '휴게시간 정정', get: d => (d.breakOverride != null && d.breakOverride !== '' ? '직접 지정 ' + Number(d.breakOverride) + '분' : '') },
    { label: '사유', key: 'reason', fmt: 'multiline' },
    { label: '기록 반영', get: d => (d.applied ? '출퇴근 기록에 반영됨' : '승인되면 출퇴근 기록에 반영됩니다') }
  ] },
  leave: { rows: [
    { label: '휴가 종류', key: 'leaveType' },
    { label: '기간', get: d => (d.startDate ? d.startDate + (d.endDate && d.endDate !== d.startDate ? ' ~ ' + d.endDate : '') : ''), fmt: 'dateRange' },
    { label: '일수', key: 'days', fmt: 'days' },
    { label: '사유', get: d => d.reason || d.note || '', fmt: 'multiline' },
    { label: '업무 대리인', get: d => (d.deputyName ? d.deputyName + (d.deputyRank ? ' ' + d.deputyRank : '') : '') },
    { label: '비상연락처', key: 'contact' }
  ] },
  resign: { rows: [
    { label: '구분', key: 'leaveKind' },
    { label: '퇴직/휴직 예정일', key: 'lastDate', fmt: 'date' },
    { label: '복직 예정일', key: 'returnDate', fmt: 'date' },
    { label: '사유', key: 'reason', fmt: 'multiline' }
  ] },
  cert: { rows: [
    { label: '용도', key: 'purpose' },
    { label: '발급 언어', key: 'language' },
    { label: '부수', key: 'copies' }
  ] },
  purchase: { rows: [
    { label: '공급업체', key: 'vendor' },
    { label: '프로젝트', get: pjtLine },
    { label: '구매 목적', key: 'purpose', fmt: 'multiline' },
    { label: '필요일', key: 'dueDate', fmt: 'date' },
    { label: '품목', get: itemLines, fmt: 'list' },
    { label: '참고 링크', get: d => (d.refUrls && d.refUrls.length ? d.refUrls : (Array.isArray(d.items) ? d.items.map(r => r.link).filter(Boolean) : [])), fmt: 'list' }
  ] },
  expense: { rows: [
    { label: '지출일', key: 'expDate', fmt: 'date' },
    { label: '지출 구분', key: 'category' },
    { label: '금액(원)', key: 'amount', fmt: 'money' },
    { label: '거래처', key: 'vendor' },
    { label: '프로젝트', get: pjtLine },
    { label: '지출 목적', key: 'purpose', fmt: 'multiline' },
    { label: '증빙', key: 'receipt' },
    { label: '품목', get: itemLines, fmt: 'list' }
  ] }
};
