"""출역·공수와 공정(PC, 2026-12-24) — 화면이 아래로 내려가지 않고 칸마다 따로 내려가는지 실제 크로미움에서 실제 셸·화면으로 본다. 서버 접근(core/firebase.js)만 가짜.
출역·공수: 왼쪽 카드(이달 인원별·월별 누적·최근 7일·명단) | 달력 | 인원별 입력. 공정: 섹터 목록 | 체크표.
공개 저장소이므로 가짜 값만 쓴다. 준비는 pjt-home-desk.test.py 의 앞부분을 읽어 쓴다. 이 파일은 파이썬 % 서식을 쓰지 않는다."""
import os, sys, json
_p = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'pjt-home-desk.test.py'); _s = open(_p, encoding='utf-8').read(); H = {'__name__': 'paneprefix', '__file__': _p}
exec(compile(_s[:_s.index('\ndef run():')], 'prefix', 'exec'), H)
_ns = H['_ns']; ok = H['ok']; ADMIN = H['ADMIN']; BASE = H['BASE']; SHOTS = H['SHOTS']; TODAY = H['TODAY']; T = H['T']; D = H['D']
N = 26; WK = {'w' + str(i): {'name': '가상근로자' + str(i), 'order': i, 'active': i != 26, 'role': '반장' if i % 5 == 0 else ''} for i in range(1, N + 1)}
MD = dict(H['MD']); MD[D(-T.day - 3)] = {'md': {'w1': 2}}   # 지난달 기록 하나
GROUPS = [{'id': 'g' + str(g), 'name': '가상구역 ' + str(g), 'items': [{'id': str(i), 'name': str(g * 100 + i)} for i in range(1, 31)]} for g in range(1, 11)]
def fake():
    s = H['fake'](); reg = dict(H['EXTRA']['p1'], progressStructure={'unit': '대', 'stages': ['반입', '입고검사', '설치', '결선'], 'installCols': [], 'groups': GROUPS})
    s = s.replace('export const db = {};', 'Object.assign(DATA, ' + json.dumps({'pjt_registry/p1/workers': WK, 'pjt_registry/p1/manday': MD}) + '); DATA.pjt_registry.p1 = ' + json.dumps(reg) + '; window.__data = DATA; export const db = {};', 1)
    return s.replace('window.__saved.push({ col: r.__col, id: r.__id });', 'window.__saved.push({ col: r.__col, id: r.__id }); (DATA[r.__col] = DATA[r.__col] || {})[r.__id] = JSON.parse(JSON.stringify(v));', 1)
NAT = 'const n = [...document.querySelectorAll(".jh-legacy__native")].find((x) => !x.hidden), R = (q) => { const b = n.querySelector(q).getBoundingClientRect(); return { x: Math.round(b.left), r: Math.round(b.right), w: Math.round(b.width), y: Math.round(b.top), b: Math.round(b.bottom) }; }, base = { over: n.scrollHeight - n.clientHeight, wide: n.scrollWidth - n.clientWidth, bottom: Math.round(n.getBoundingClientRect().bottom) };'
ATT = '() => { ' + NAT + ' const cells = [...n.querySelectorAll(".jh-pa__month .jh-pjt__calc:not([data-empty])")]; const l = n.querySelector(".jh-pjt__list"); return { ...base, cards: R(".jh-pa__cards"), cal: R("#pa-panel"), input: R(".jh-pjt__main"), cell: Math.min(...cells.map((c) => c.clientHeight)), cut: cells.filter((c) => c.scrollHeight > c.clientHeight + 1).length, row: Math.max(0, ...[...l.querySelectorAll(".jh-pjt__row")].map((r) => Math.max(r.scrollWidth - r.clientWidth, r.offsetHeight - 60, ...[...r.querySelectorAll("strong")].map((x) => x.scrollWidth - x.clientWidth)))), people: Math.floor(n.querySelector(".jh-pa__cardlist").clientHeight / 29) - 2, inner: l.scrollHeight - l.clientHeight }; }'
PG = '() => { ' + NAT + ' const c = n.querySelector(".jh-pjt__cards"), p = n.querySelector(".jh-pjt__panebody"); return { ...base, cards: R(".jh-pjt__cards"), pane: R(".jh-pjt__pane"), ci: c.scrollHeight - c.clientHeight, pi: p.scrollHeight - p.clientHeight, ct: Math.round(c.scrollTop), pt: Math.round(p.scrollTop), th: R(".jh-pjt__pane thead th").y - R(".jh-pjt__panebody").y, sum: R(".jh-pjt__panebody").b - R(".jh-pjt__sumrow td").b, title: n.querySelector(".jh-pjt__pane h3").textContent }; }'
V = '.jh-legacy__native:not([hidden]) '
def run():
    with _ns['sync_playwright']() as p:
        b = p.chromium.launch(); errs = []
        def fresh(tab, w, h, mode=''):
            pg = b.new_page(viewport={'width': w, 'height': h}, device_scale_factor=2 if SHOTS else 1); pg.on('pageerror', lambda e: errs.append(str(e)))
            pg.route('**/core/firebase.js*', lambda r: r.fulfill(status=200, content_type='text/javascript', body=fake())); pg.route('**/x.html*', lambda r: r.fulfill(status=200, content_type='text/html', body=_ns['PAGE']))
            pg.goto(BASE + '/portal-test/x.html?' + json.dumps(ADMIN) + '#/pjt/p1/' + tab); pg.wait_for_selector(V + ('.jh-pa__calc' if tab == 'attend' else '.jh-pjt__group'), timeout=8000)
            if mode: pg.locator('.jh-trial button[value=' + mode + ']').click()
            pg.wait_for_timeout(450); return pg
        def shot(pg, n):
            if SHOTS: pg.screenshot(path=os.path.join(SHOTS, n + '.png'))
        for w, h, mode in [(1836, 920, ''), (1536, 730, ''), (1366, 650, ''), (2560, 1300, ''), (1600, 900, 'original')]:
            pg = fresh('attend', w, h, mode); g = pg.evaluate(ATT); shot(pg, 'attend-' + str(w)); tag = str(w) + '×' + str(h) + (' 펼친 메뉴' if mode else '')
            ok(g['over'] <= 0 and g['wide'] <= 0 and g['cards']['r'] <= g['cal']['x'] and g['cal']['r'] <= g['input']['x'] and g['bottom'] - g['cal']['b'] < 40, '★ 출역·공수 ' + tag + ': 카드 | 달력 | 인원별 입력이 한 화면에(페이지는 내려가지 않음)', g)
            ok(g['cut'] == 0 and g['row'] <= 0 and g['inner'] > 0 and g['people'] >= 3 and g['cal']['w'] > g['input']['w'], '달력 숫자·입력 줄이 잘리지 않고, 사람이 많으면 입력 칸 안에서만 내린다 ' + tag, g); pg.close()
            pg = fresh('progress', w, h, mode); g = pg.evaluate(PG); shot(pg, 'progress-' + str(w))
            ok(g['over'] <= 0 and g['wide'] <= 0 and g['ci'] > 0 and g['pi'] > 0 and g['cards']['r'] <= g['pane']['x'] and g['bottom'] - g['pane']['b'] < 40, '★ 공정 ' + tag + ': 섹터 목록과 체크표가 한 화면에서 따로 내려간다', g); pg.close()
        # 출역·공수: 카드의 값과 동작
        pg = fresh('attend', 1836, 920); c = pg.evaluate('() => [...document.querySelectorAll(".jh-pa__card")].map((x) => [x.dataset.card, x.textContent.replace(/\\s+/g, " ")])'); tot = 2.5 * T.day
        ok([x[0] for x in c] == ['people', 'cum', 'recent', 'manage'], '★ 왼쪽 카드 순서: 이달 인원별 → 월별 누적 → 최근 7일 → 명단 관리', [x[0] for x in c])
        f = lambda x: format(x, '.1f'); want_w1 = '가상근로자1' + str(T.day) + '일' + f(T.day); ok(want_w1 in c[0][1].replace(' ', '') and '합계' + f(tot) in c[0][1].replace(' ', ''), '★ 이달 인원별: 출역일·공수·합계', [want_w1, c[0][1][:120]]); ok('전체 합계' + f(tot + 2) in c[1][1] and f(tot) in c[1][1], '월별 누적: 이달과 전체 합계', c[1][1]); ok('투입 중 25명' in c[3][1] and '종료 1명' in c[3][1], '명단 카드: 투입·종료 인원', c[3][1])
        pg.evaluate('() => { document.querySelector(".jh-pjt__list").scrollTop = 300; }'); r = pg.locator('[data-pa-adj="w15:0.5"]'); r.click(); pg.wait_for_timeout(250); s = pg.evaluate('() => [document.querySelector(".jh-pjt__list").scrollTop, document.querySelector("[data-pa-md=w15]").value, window.__saved.map((x) => x.col.split("/").pop())]'); t = pg.locator('[data-card=people]').text_content(); ok(s[0] > 200 and s[1] == '0.5' and s[2] == ['attendance', 'manday'] and f(tot + .5) in t, '★ 아래쪽 사람의 공수를 고쳐도 목록이 맨 위로 튀지 않고, 저장되고, 왼쪽 합계도 바로 바뀐다', [s, t[-20:]])
        pg.locator('[data-card=cum] button').click(); pg.wait_for_timeout(200); ok('월 합계' in pg.locator('#pa-panel').text_content() and pg.locator('.jh-pa__back').is_visible(), '월별 누적 "자세히": 가운데에 사람 × 달 표'); shot(pg, 'attend-cum'); pg.locator('[data-card=manage] button').click(); ok(pg.locator('[data-pa-addsel]').is_visible() and pg.locator('[data-pa-end]').count() == 25, '★ 명단 관리 "열기": 투입·종료·역할 입력'); shot(pg, 'attend-manage'); pg.locator('.jh-pa__back').click(); ok(pg.locator('.jh-pa__month').is_visible(), '"달력으로"를 누르면 돌아온다')
        MDV = '() => { const x = window.__data["pjt_registry/p1/manday"]["' + TODAY + '"].md; return Object.values(x).map(Number); }'
        pg.locator('[data-pa-bulk]').fill('1.5'); pg.locator('[data-pa-act=bulk]').click(); pg.wait_for_timeout(300); v = pg.evaluate(MDV); ok(len(v) == 25 and set(v) == {1.5} and '37.5' in pg.locator('.jh-pa__top').text_content(), '★ 전원 적용: 투입 중 25명 모두 저장', v)
        pg.locator('[data-pa-tog=w2]').click(); pg.locator('.jh-dialog__panel button').last.click(); pg.wait_for_timeout(300); ok(pg.locator('[data-pa-tog=w2]').get_attribute('aria-pressed') == 'false' and '24명' in pg.locator('.jh-pa__top').text_content(), '★ 출역 체크 해제: 오른쪽과 위 합계가 같이 바뀐다')
        pg.locator('[data-card=manage] button').click(); r = pg.locator('[data-pa-role=w1]'); r.fill('가상역할'); r.press('Tab'); pg.wait_for_timeout(200); pg.locator('[data-pa-end=w25]').click(); pg.locator('.jh-dialog').get_by_role('button', name='투입 종료', exact=True).click(); pg.wait_for_timeout(400); w = pg.evaluate('() => window.__data["pjt_registry/p1/workers"]'); ok(w['w1'].get('role') == '가상역할' and w['w25'].get('active') is False and '투입 중 24명' in pg.locator('[data-card=manage]').text_content(), '★ 명단 관리: 역할 저장·투입 종료가 되고 왼쪽 카드 인원도 바뀐다', [w['w1'], w['w25'], pg.locator('[data-card=manage]').text_content()]); pg.locator('.jh-pa__back').click()
        y = D(-1) if T.day > 1 else TODAY; pg.locator('[data-pa-goday="' + y + '"]').click(); pg.wait_for_timeout(300); ok(pg.locator('[data-pa-date]').input_value() == y and pg.evaluate('location.hash').endswith(y), '달력 날짜를 누르면 오른쪽이 그날 입력으로 바뀐다'); pg.locator('[data-pa-act=mprev]').click(); pg.wait_for_timeout(300); ok(str((T.month - 2) % 12 + 1) + '월 인원별 공수' in pg.locator('[data-card=people]').text_content(), '달을 옮기면 인원별 카드도 그 달로'); pg.close()
        pg = fresh('attend', 390, 844); g = pg.evaluate('() => { ' + NAT + ' return [base.wide, R(".jh-pjt__main").y, R(".jh-pjt__side").y, n.querySelector(".jh-pa__cards").offsetHeight]; }'); ok(g[0] <= 0 and g[1] < g[2] and g[3] == 0 and pg.locator('[data-pa-tab=recent]').is_visible(), '폰: 지금처럼 입력이 맨 위, 그 아래 달력과 탭', g); shot(pg, 'attend-phone'); pg.close()
        # 공정: 따로 내려가고, 다시 그려도 자리를 지킨다
        pg = fresh('progress', 1836, 920); pg.evaluate('() => { document.querySelector(".jh-pjt__cards").scrollTop = 9999; }'); g = pg.evaluate(PG); ok(g['ct'] > 0 and g['pt'] == 0, '★ 섹터 목록만 내리면 체크표는 그대로', g)
        pg.locator('[data-pg-open=g10]').click(); pg.wait_for_timeout(150); g2 = pg.evaluate(PG); ok('가상구역 10' in g2['title'] and g2['ct'] == g['ct'] and g2['pt'] == 0, '★ 맨 아래 섹터를 눌러도 목록 자리는 그대로, 체크표는 맨 위부터', g2)
        pg.evaluate('() => { document.querySelector(".jh-pjt__panebody").scrollTop = 500; }'); g3 = pg.evaluate(PG); ok(g3['ct'] == g['ct'] and g3['pt'] == 500 and abs(g3['th']) <= 1 and abs(g3['sum']) <= 1, '★ 체크표만 내려가고 단계 이름 줄과 합계 줄은 붙어 있다', g3); shot(pg, 'progress-scroll')
        k = pg.evaluate('() => { const p = document.querySelector(".jh-pjt__panebody").getBoundingClientRect(); const b = [...document.querySelectorAll("[data-pg-ck]")].find((x) => x.getBoundingClientRect().top > p.top + 200); return b.dataset.pgCk; }'); pg.locator('[data-pg-ck="' + k + '"]').click(); pg.wait_for_timeout(250); g4 = pg.evaluate(PG); ok(g4['pt'] == 500 and g4['ct'] == g['ct'] and pg.locator('[data-pg-ck="' + k + '"]').get_attribute('data-state') == 'new', '★ 체크해도 두 칸 모두 보던 자리 그대로', [k, g4])
        pg.locator('[data-pg-open=g10]').click(); pg.wait_for_timeout(150); ok(pg.locator('.jh-pjt__pane').count() == 0 and pg.locator('.jh-pjt__group').count() == 10, '섹터를 닫으면 전처럼 카드를 넓게 펼친다'); pg.close()
        pg = fresh('progress', 390, 844); g = pg.evaluate('() => { ' + NAT + ' const c = n.querySelector(".jh-pjt__cards"); return [base.wide, c.scrollHeight - c.clientHeight, n.querySelectorAll(".jh-pjt__pane").length]; }'); ok(g[1] <= 0 and g[2] == 0, '폰: 전처럼 카드 안에 표가 펼쳐진다', g); shot(pg, 'progress-phone'); pg.close()
        ok(not errs, '화면 오류 없음', errs); b.close()
run()
pass_n = _ns['pass_n']; fail_n = _ns['fail_n']; FLOOR = 36
if pass_n + fail_n < FLOOR: fail_n += 1; print('FAIL 시험이 끝까지 실행되지 않음(' + str(pass_n + fail_n) + '건 < ' + str(FLOOR) + ')')
print('\n' + ('실패 ' + str(fail_n) + '건 / 통과 ' + str(pass_n) if fail_n else '전부 통과 (' + str(pass_n) + '건)')); sys.exit(1 if fail_n else 0)
