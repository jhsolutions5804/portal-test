"""도급사·협력사·우리 회사 구분 — 실제 크로미움·실제 화면 코드(plan/index.js)로 누르며 확인한다. 서버 접근(core/firebase.js)만 가짜이고 저장하면 가짜 자료에 합쳐진다. 공개 저장소라 가짜 값만 쓴다."""
import os, sys, json
_here = os.path.dirname(os.path.abspath(__file__))
_src = open(os.path.join(_here, 'plan-closing.test.py'), encoding='utf-8').read().split('\n')
_end = next(i for i, l in enumerate(_src) if l.startswith('pass_n = fail_n = 0'))
_ns = {'__name__': 'crprefix'}
exec(compile('\n'.join(_src[:_end]).replace('__file__', repr(os.path.join(_here, 'plan-closing.test.py'))), 'prefix', 'exec'), _ns)
sync_playwright = _ns['sync_playwright']; BASE = _ns['BASE']
DATA = {
  'gihoek_projects': {'q1': {'name': '현장1', 'code': 'A1', 'status': 'run', 'linkPjt': '', 'createdAt': {'seconds': 1}}},
  'gihoek_companies': {'eng': {'company': '제이에이치이엔지', 'roleSupplier': True, 'roleClient': True, 'contacts': []}, 'sol': {'company': '제이에이치솔루션', 'roleSupplier': True, 'contacts': []},
    'up': {'company': '가짜원청', 'ceo': '홍길동', 'roleClient': True, 'contacts': []}, 'sub': {'company': '가짜하청', 'roleVendor': True, 'contacts': []}, 'old': {'company': '옛하청', 'roleClient': True, 'contacts': [{'name': '김가짜', 'tel': '', 'email': ''}]}, 'both': {'company': '양쪽업체', 'roleClient': True, 'contacts': []}},
  'gihoek_estimates': {'E1': {'no': 'EST-1', 'title': '견적1', 'pjtId': 'q1', 'clientId': 'both', 'client': {'company': '양쪽업체'}, 'status': 'active', 'items': [{'name': '항목', 'qty': 1, 'price': 1000}], 'date': '2026-10-01'}},
  'gihoek_settlements': {k: {'docType': 'payment', 'no': k, 'recipientId': c, 'recipient': {'company': n}, 'status': 'done', 'baseMonth': '2026-11', 'issueDate': '2026-11-30', 'supply': 1000, 'vat': 100, 'total': 1100, 'amount': 1000, 'lines': []} for k, c, n in [('S1', 'old', '옛하청'), ('S2', 'both', '양쪽업체'), ('S3', 'eng', '제이에이치이엔지')]}, 'pjt_registry': {}}
FAKE_FB = _ns['FAKE_FB'].replace(json.dumps(_ns['DATA']), json.dumps(DATA), 1)
_a = "if (r.__col === 'gihoek_estimates') DATA.gihoek_estimates[r.__id] = JSON.parse(JSON.stringify(v)); };"
assert json.dumps(DATA) in FAKE_FB and FAKE_FB.count(_a) == 1, '가짜 서버 자료 교체 실패'
FAKE_FB = FAKE_FB.replace(_a, "DATA[r.__col][r.__id] = Object.assign(DATA[r.__col][r.__id] || {}, JSON.parse(JSON.stringify(v))); };").replace("getDocs = async (q) => mkSnap(DATA[q.__col])", "getDocs = async (q) => { if (window.__deny === q.__col) throw new Error('denied'); return mkSnap(DATA[q.__col]); }")
assert '__deny' in FAKE_FB
SHOT = os.environ.get('ROLE_SHOTS', '')
pass_n = fail_n = 0
def ok(c, m):
    global pass_n, fail_n
    if c: pass_n += 1; print('OK ' + m)
    else: fail_n += 1; print('FAIL ' + m)
with sync_playwright() as p:
    b = p.chromium.launch()
    def fresh(fn, segs=(), deny='', width=1300):
        ctx = b.new_context(viewport={'width': width, 'height': 900}, device_scale_factor=2 if SHOT else 1); pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'Failed to load resource' not in m.text else None)
        pg.route('**/core/firebase.js*', lambda r: r.fulfill(status=200, content_type='text/javascript', body=FAKE_FB))
        pg.route('**/*.html', lambda r: r.fulfill(status=200, content_type='text/html', body=_ns['PAGE'].replace('mountClosing', fn)))
        pg.goto(BASE + '/x.html'); pg.wait_for_function('window.__ready === true')
        pg.evaluate("([segs, deny]) => { window.__deny = deny; return window.__mount(document.getElementById('root'), { segs, q: {} }, { me: { admin: true, uid: 'u1', name: 'x' } }); }", [list(segs), deny]); pg.wait_for_timeout(200)
        return pg, errs
    txt = lambda pg: pg.inner_text('#root')
    opts = lambda pg, sel: pg.evaluate("(s) => [...document.querySelectorAll(s + ' option')].map((o) => o.textContent)", sel)
    val = lambda pg, sel: pg.eval_on_selector(sel, 'e => e.selectedOptions[0] ? e.selectedOptions[0].textContent : ""')
    def shot(pg, n):
        if SHOT: pg.screenshot(path=os.path.join(SHOT, n + '.png'))
    saved = lambda pg: pg.evaluate('window.__saved')
    print('── 도급사 화면과 우리 회사 관리')
    pg, errs = fresh('mountCompanies'); t = txt(pg); shot(pg, 'clients')
    ok('가짜원청' in t and '가짜하청' not in t and '제이에이치' not in t, '★ 도급사 화면에는 도급사만 있고 협력사·우리 회사는 없다')
    pg.click('[data-pc-act="new"]'); ok(pg.is_checked('[data-pc-role="roleClient"]') and not pg.is_checked('[data-pc-role="roleVendor"]') and not pg.is_checked('[data-pc-role="roleSupplier"]'), '도급사 등록은 도급사 구분이 켜져 있다'); pg.click('[data-pc-act="cancel"]')
    pg.click('[data-pc-act="own"]'); t = txt(pg); shot(pg, 'own'); ok('제이에이치이엔지' in t and '제이에이치솔루션' in t and '가짜원청' not in t, '★ 우리 회사 관리에는 솔루션·이엔지만 있다')
    pg.click('[data-pc-open="eng"]'); pg.wait_for_timeout(100); ok('← 우리 회사 목록' in txt(pg), '우리 회사를 수정하면 돌아가는 곳도 우리 회사 목록'); pg.click('[data-pc-act="cancel"]'); ok('제이에이치솔루션' in txt(pg), '취소하면 우리 회사 목록으로 돌아온다')
    pg.click('[data-pc-act="clients"]'); ok('가짜원청' in txt(pg), '도급사 화면으로 돌아온다'); ok(not errs, '화면 오류 없음 ' + str(errs[:2])); pg.close()
    print('── 협력사 화면의 구분 확인 필요')
    pg, errs = fresh('mountPartners'); t = txt(pg); shot(pg, 'partners')
    ok('구분 확인 필요 2곳' in t and '가짜하청' in t and '가짜원청' not in t and '제이에이치' not in t and saved(pg) == [], '★ 지급 이력이 있는 미지정 업체 2곳을 알려 주고, 열기만 해서는 아무것도 저장하지 않는다')
    pg.click('[data-pc-fix="old"]'); pg.wait_for_selector('.jh-dialog'); pg.locator('.jh-dialog button', has_text='취소').click(); pg.wait_for_timeout(150); ok(saved(pg) == [], '확인 창에서 취소하면 저장하지 않는다')
    pg.click('[data-pc-fix="old"]'); pg.locator('.jh-dialog button', has_text='지정').click(); pg.wait_for_timeout(250)
    ok([(s['id'], s['data']) for s in saved(pg)] == [('old', {'roleVendor': True, 'roleClient': False})] and '구분 확인 필요 1곳' in txt(pg), '★ 확인하면 구분 두 값만 저장되고 목록에서 정리된다 — ' + str(saved(pg)))
    pg.click('[data-pc-fix="both"]'); pg.locator('.jh-dialog button', has_text='지정').click(); pg.wait_for_timeout(250)
    ok(saved(pg)[1]['data'] == {'roleVendor': True, 'roleClient': True} and '구분 확인 필요' not in txt(pg) and '도급사 겸함' in txt(pg), '★ 견적 이력이 있는 곳은 도급사·협력사 둘 다로 지정된다'); ok(not errs, '화면 오류 없음 ' + str(errs[:2])); pg.close()
    pg, errs = fresh('mountPartners', deny='gihoek_settlements'); ok('가짜하청' in txt(pg) and '불러오지 못해' in txt(pg), '문서 이력을 못 읽어도 협력사 목록은 보인다'); pg.close()
    print('── 문서별 받는 곳과 기본 발신자')
    pg, errs = fresh('mountPayout', ['new', 'q1']); R = '[data-is-f="recipientId"]'; pg.select_option('[data-is-f="method"]', 'manual'); pg.wait_for_timeout(150)
    ok(opts(pg, R) == ['— 협력사 선택 —', '가짜하청', '양쪽업체 · 구분 확인 필요', '옛하청 · 구분 확인 필요'] and val(pg, '[data-is-f="senderId"]') == '제이에이치솔루션', '★ 지급예정서: 협력사와 지급 이력 업체만, 발신자는 솔루션 — ' + str(opts(pg, R)))
    pg.select_option(R, 'old'); pg.wait_for_timeout(150); shot(pg, 'payout'); ok(val(pg, R).startswith('옛하청') and '협력사 담당자' in txt(pg) and '김가짜' in pg.inner_html('#root'), '정리 전 업체도 고르면 유지되고 담당자를 고를 수 있다')
    pg.select_option('[data-is-it="0:pjtId"]', 'q1'); pg.fill('[data-is-it="0:name"]', '작업'); pg.fill('[data-is-it="0:price"]', '1000'); pg.keyboard.press('Tab'); pg.click('[data-is-act="publish"]'); pg.wait_for_timeout(300)
    for _ in range(3):
        d = pg.locator('.jh-dialog button[data-variant="primary"], .jh-dialog button[data-variant="danger"]')
        if d.count(): d.last.click(); pg.wait_for_timeout(300)
    sv = [s for s in saved(pg) if s['col'] == 'gihoek_settlements']; ok(len(sv) == 1 and sv[0]['data']['recipientId'] == 'old' and sv[0]['data']['sender']['company'] == '제이에이치솔루션', '★ 구분을 정리하기 전 업체에도 지급예정서가 발행된다 — ' + str([(s['data'].get('recipientId'), s['data'].get('total')) for s in sv])); ok(not errs, '화면 오류 없음 ' + str(errs[:2])); pg.close()
    pg, errs = fresh('mountBilling', ['new', 'q1']); ok(opts(pg, R)[1:] and '가짜하청' not in opts(pg, R) and not any('제이에이치' in o for o in opts(pg, R)) and val(pg, '[data-is-f="senderId"]') == '제이에이치이엔지', '★ 청구서: 도급사만, 발신자는 이엔지 — ' + str(opts(pg, R))); pg.close()
    pg, errs = fresh('mountEstimates', ['new']); o = opts(pg, '[data-es-f="clientId"]'); shot(pg, 'estimate'); ok(any('가짜원청' in x for x in o) and not any('제이에이치' in x or '가짜하청' in x for x in o) and val(pg, '[data-es-f="issuerId"]') == '제이에이치이엔지', '★ 견적서: 도급사만, 발행처는 이엔지 — ' + str(o)); ok(not errs, '화면 오류 없음 ' + str(errs[:2])); pg.close()
    pg, errs = fresh('mountPayout', ['S3']); ok('제이에이치이엔지' in txt(pg), '★ 받는 곳이 우리 회사인 옛 지급예정서도 그대로 열린다'); pg.close()
    pg, errs = fresh('mountContracts', ['new']); ok(any('가짜하청' in x for x in opts(pg, '[data-cf="partnerId"]')) and not any('가짜원청' in x or '제이에이치' in x for x in opts(pg, '[data-cf="partnerId"]')) and '제이에이치솔루션' in val(pg, '[data-cf="issuerId"]'), '위탁 계약서: 협력사만, 원사업자는 솔루션'); pg.close()
    pg, errs = fresh('mountPartners', width=390); ok(pg.evaluate('document.documentElement.scrollWidth <= innerWidth'), '휴대폰 너비에서 가로로 넘치지 않는다'); shot(pg, 'partners-m'); pg.close()
    b.close()
FLOOR = 23
if pass_n + fail_n < FLOOR: fail_n += 1; print('FAIL 시험이 끝까지 실행되지 않음(' + str(pass_n + fail_n) + '건 < ' + str(FLOOR) + ')')
print('\n' + ('실패 ' + str(fail_n) + '건 / 통과 ' + str(pass_n) if fail_n else '전부 통과 (' + str(pass_n) + '건)')); sys.exit(1 if fail_n else 0)
