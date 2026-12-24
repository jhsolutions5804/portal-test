"""위탁 계약서 새 양식 — 실제 크로미움·실제 화면 코드(plan/index.js mountContracts)로 작성·내역 계산·저장·인쇄·예전 계약 수정을 눌러 확인한다. 서버 접근만 가짜. 공개 저장소라 가짜 값만 쓴다."""
import os, sys, json
_here = os.path.dirname(os.path.abspath(__file__))
_src = open(os.path.join(_here, 'plan-closing.test.py'), encoding='utf-8').read().split('\n')
_end = next(i for i, l in enumerate(_src) if l.startswith('pass_n = fail_n = 0'))
_ns = {'__name__': 'cfprefix'}
exec(compile('\n'.join(_src[:_end]).replace('__file__', repr(os.path.join(_here, 'plan-closing.test.py'))), 'prefix', 'exec'), _ns)
sync_playwright = _ns['sync_playwright']; BASE = _ns['BASE']
OLD = {'no': '2612001', 'kind': 'basic', 'parentId': '', 'title': '예전 계약', 'issuerId': 'sol', 'partnerId': 'sub', 'pjtId': '', 'issuer': {'company': '제이에이치솔루션'}, 'partner': {'company': '가짜하청'}, 'consignDate': '2026-12-01', 'scope': '예전 내용', 'site': '', 'startDate': '2026-12-05', 'endDate': '2026-12-10', 'delivery': '', 'inspection': '확인', 'supply': 1000, 'vatOverride': None, 'advance': '', 'progressPay': '', 'payMethod': '이체', 'payDue': '익월', 'materials': {'provided': False, 'detail': ''}, 'adjustment': '', 'defect': '', 'special': '', 'issuerSignedDate': '', 'partnerSignedDate': '', 'issuedDate': '', 'createdDate': '2026-12-01'}
DATA = {'gihoek_projects': {'q1': {'name': '현장1', 'code': 'A1', 'status': 'run', 'createdAt': {'seconds': 1}}},
  'gihoek_companies': {'sol': {'company': '제이에이치솔루션', 'ceo': '갑', 'bizno': '1', 'address': '가', 'roleSupplier': True, 'contacts': []}, 'sub': {'company': '가짜하청', 'ceo': '을', 'bizno': '2', 'address': '나', 'roleVendor': True, 'contacts': [], 'contracts': [dict(OLD, id='ct_old', status='issued'), dict(OLD, id='ct_draft', no='2612002', title='예전 작성 중', status='draft')]}},
  'gihoek_estimates': {}, 'gihoek_settlements': {}}
FAKE_FB = _ns['FAKE_FB'].replace(json.dumps(_ns['DATA']), json.dumps(DATA), 1)
_a = "if (r.__col === 'gihoek_estimates') DATA.gihoek_estimates[r.__id] = JSON.parse(JSON.stringify(v)); };"
assert json.dumps(DATA) in FAKE_FB and FAKE_FB.count(_a) == 1, '가짜 서버 자료 교체 실패'
FAKE_FB = FAKE_FB.replace(_a, "DATA[r.__col][r.__id] = Object.assign(DATA[r.__col][r.__id] || {}, JSON.parse(JSON.stringify(v))); };")
SHOT = os.environ.get('ROLE_SHOTS', ''); pass_n = fail_n = 0
def ok(c, m):
    global pass_n, fail_n
    if c: pass_n += 1; print('OK ' + m)
    else: fail_n += 1; print('FAIL ' + m)
with sync_playwright() as p:
    b = p.chromium.launch()
    def fresh(segs, width=1300):
        ctx = b.new_context(viewport={'width': width, 'height': 900}); pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'Failed to load resource' not in m.text else None)
        pg.route('**/core/firebase.js*', lambda r: r.fulfill(status=200, content_type='text/javascript', body=FAKE_FB)); pg.route('**/*.html', lambda r: r.fulfill(status=200, content_type='text/html', body=_ns['PAGE'].replace('mountClosing', 'mountContracts')))
        pg.goto(BASE + '/x.html'); pg.wait_for_function('window.__ready === true')
        pg.evaluate("(segs) => { window.__printed = []; window.open = () => ({ document: { write: (h) => window.__printed.push(h), close() {} } }); return window.__mount(document.getElementById('root'), { segs, q: {} }, { me: { admin: true, uid: 'u1', name: 'x' } }); }", segs); pg.wait_for_timeout(150)
        return pg, errs
    F = lambda k: '[data-cf="' + k + '"]'
    pg, errs = fresh(['new'])
    ok(pg.input_value(F('delayRate')) == '0.1' and '안전점검회의' in pg.input_value(F('safety')) and pg.locator(F('works.0.name')).count() == 1, '새 계약서에 현장·책임 조건과 별첨 3종 칸이 있다')
    pg.select_option(F('partnerId'), 'sub'); pg.fill(F('scope'), '설치'); pg.fill(F('site'), '현장'); pg.fill(F('startDate'), '2027-01-11'); pg.fill(F('endDate'), '2027-01-29'); pg.fill(F('inspection'), '함께 확인'); pg.fill(F('payMethod'), '이체'); pg.fill(F('payDue'), '익월 말')
    pg.fill(F('works.0.name'), '설치'); pg.fill(F('works.0.qty'), '10'); pg.fill(F('works.0.price'), '900000')
    ok(pg.input_value(F('works.0.price')) == '900,000' and pg.inner_text('[data-cw-amt="0"]') == '9,000,000' and '9,000,000원' in pg.inner_text('#ct-works-sum') and '다릅니다' in pg.inner_text('#ct-works-sum'), '★ 수량과 단가를 넣으면 금액과 합계가 바로 바뀐다')
    pg.click('[data-ct-act="work-add"]'); pg.fill(F('works.1.name'), '소모품'); pg.fill(F('works.1.qty'), '1'); pg.fill(F('works.1.price'), '1000000'); pg.click('[data-ct-act="work-add"]'); pg.click('[data-ct-act="work-del"][data-i="2"]')
    ok(pg.locator('[data-cw-amt]').count() == 2 and pg.input_value(F('works.0.name')) == '설치' and pg.input_value(F('scope')) == '설치', '줄을 더하고 지워도 적은 내용이 남는다')
    pg.click('[data-ct-act="work-fill"]'); ok(pg.input_value(F('supply')) == '10,000,000' and '다릅니다' not in pg.inner_text('#ct-works-sum'), '★ 내역 합계가 하도급대금에 들어간다')
    pg.fill(F('delayRate'), '200'); pg.click('[data-ct-act="save"]'); pg.wait_for_timeout(100); ok(pg.evaluate('window.__saved.length') == 0, '비율이 100을 넘으면 저장하지 않는다'); pg.fill(F('delayRate'), '0.1')
    pg.select_option(F('nightCost'), 'incl'); pg.fill(F('foreman'), '이가짜'); pg.select_option(F('tier'), 'sub'); pg.select_option(F('mainSupply'), 'client'); pg.select_option(F('payBond'), 'give')
    if SHOT: pg.screenshot(path=os.path.join(SHOT, 'contract-form.png'), full_page=True)
    pg.click('[data-ct-act="save"]'); pg.wait_for_timeout(250); sv = pg.evaluate('window.__saved'); k = [x for x in sv[-1]['data']['contracts'] if x['title'] == '하도급 계약'][0]
    ok(k['form'] == 2 and k['supply'] == 10000000 and len(k['works']) == 2 and k['nightCost'] == 'incl' and k['partner']['ceo'] == '을' and len(sv[-1]['data']['contracts']) == 3, '★ 새 칸까지 저장되고 다른 계약서는 그대로 남는다')
    tx = pg.inner_text('#root'); ok('실무 점검' in tx and '재하도급은 원칙적으로 금지' in tx and '무등록 업체 하도급' in tx, '★ 상세에 재하도급과 무등록 경고가 보인다'); pg.click('[data-ct-act="print"]'); h = pg.evaluate('window.__printed[0]'); ok('제19조 (기타)' in h and '별첨 1. 공사내역서' in h and '10,000,000' in h and '이가짜' in h and '서면 승낙: 기록 없음' in h and '발주처 또는 원도급사가 공급' in h, '★ 인쇄하면 19개 조와 별첨이 나온다'); ok(not errs, '화면 오류 없음 ' + str(errs[:2])); pg.close()
    pg, errs = fresh(['ct_old']); pg.click('[data-ct-act="print"]'); h = pg.evaluate('window.__printed[0]'); ok('제9조 (계약의 변경)' in h and '제19조' not in h, '★ 이미 발급한 예전 계약서는 예전 모양으로 인쇄된다')
    pg.click('[data-ct-act="change"]'); pg.wait_for_timeout(100); ok(pg.locator(F('works.0.name')).count() == 0, '예전 계약의 변경 계약은 예전 양식을 따른다'); ok(not errs, '화면 오류 없음 ' + str(errs[:2])); pg.close()
    pg, errs = fresh(['ct_draft', 'edit']); ok(pg.input_value(F('scope')) == '예전 내용' and pg.locator(F('works.0.name')).count() == 1 and pg.evaluate('window.__saved.length') == 0, '작성 중인 예전 계약을 수정하면 내용은 그대로, 새 칸이 생기고 저장 전에는 바뀌지 않는다'); pg.close()
    pg, errs = fresh(['new'], 390); ok(pg.evaluate('document.documentElement.scrollWidth <= innerWidth'), '휴대폰 너비에서 가로로 넘치지 않는다'); pg.close()
    b.close()
FLOOR = 14
if pass_n + fail_n < FLOOR: fail_n += 1; print('FAIL 시험이 끝까지 실행되지 않음(' + str(pass_n + fail_n) + '건 < ' + str(FLOOR) + ')')
print('\n' + ('실패 ' + str(fail_n) + '건 / 통과 ' + str(pass_n) if fail_n else '전부 통과 (' + str(pass_n) + '건)')); sys.exit(1 if fail_n else 0)
