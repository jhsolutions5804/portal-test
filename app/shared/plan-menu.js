// PC 업무 분류. 각 화면에서 이미 권한을 확인한 항목만 전달한다.
export const planGroups = [
  ['홈', ['home']],
  ['영업관리', ['sales', 'projects', 'est', 'billing', 'payout']],
  ['경영분석', ['closing', 'monthly', 'acct']],
  ['거래처 관리', ['comp', 'partners', 'contracts', 'teamlabor']]
];

export function groupPlanItems(entries) {
  const permitted = new Map(entries);
  return planGroups.map(([label, keys]) => ({
    label, items: keys.filter(key => permitted.has(key)).map(key => [key, permitted.get(key)])
  })).filter(group => group.items.length);
}
