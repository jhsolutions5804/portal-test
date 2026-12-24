"""왼쪽 메뉴가 두 줄인 화면(본섭의 기본 메뉴)에서 프로젝트 홈·출역·공수·전체 일정의 배치 — 실제 크로미움에서 실제 셸·화면으로 본다. 서버 접근(core/firebase.js)만 가짜.
같은 창이라도 본문이 440px쯤 좁다. 창 폭으로 배치를 정하면 달력이 찌그러지므로(2026-12-24) 본문 폭으로 정하는지 확인한다. 공개 저장소이므로 가짜 값만 쓴다."""
import os, sys, json
from concurrent.futures import ThreadPoolExecutor
_p = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'pjt-home-desk.test.py'); _s = open(_p, encoding='utf-8').read(); H = {'__name__': 'narrowprefix', '__file__': _p}
exec(compile(_s[:_s.index('\ndef run():')], 'prefix', 'exec'), H); _ns = H['_ns']; ok = H['ok']; FB = H['fake'](); SHOTS = H['SHOTS']
M = """() => { const n = [...document.querySelectorAll('.jh-legacy__native')].find((x) => !x.hidden), vis = (e) => e && e.offsetWidth > 0;
  const cells = [...n.querySelectorAll('.jh-cal__day, .jh-pa__calc')].filter(vis), k = [...n.querySelectorAll('.jh-plan__kpis button, .jh-plan__kpis > *')].filter(vis);
  return { trial: !!document.querySelector('.jh-app[data-trial]'), menu: Math.round(document.querySelector('.jh-sidenav').offsetWidth), wide: n.scrollWidth - n.clientWidth, over: n.scrollHeight - n.clientHeight, cells: cells.length, cell: Math.round(Math.min(...cells.map((c) => c.clientWidth))), high: Math.round(Math.max(0, ...k.map((x) => x.offsetHeight))),
    cards: vis(n.querySelector('.jh-pa__cards')), tabs: vis(n.querySelector('.jh-pa .jh-ro__ftabs')), tri: !!n.querySelector('[data-tri]'), body: (n.querySelector('#pa-body, #hm-body') || n).clientWidth }; }"""
def one(a):
    name, tab, w, h = a
    with _ns['sync_playwright']() as p:
        b = p.chromium.launch(); pg = b.new_page(viewport={'width': w, 'height': h}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.route('**/core/firebase.js*', lambda r: r.fulfill(status=200, content_type='text/javascript', body=FB)); pg.route('**/x.html*', lambda r: r.fulfill(status=200, content_type='text/html', body=_ns['PAGE']))
        pg.goto(H['BASE'] + '/x.html?' + json.dumps(H['ADMIN']) + '#/pjt/home'); pg.wait_for_selector('.jh-legacy[data-dyn=ready]', state='attached', timeout=9000); pg.evaluate('(h) => { location.hash = h; }', tab)
        pg.wait_for_selector('.jh-legacy__native:not([hidden]) :is(.pp-home .jh-cal__day, .jh-pa__calc, .po-home .jh-cal__day)', timeout=9000); pg.wait_for_timeout(500); g = pg.evaluate(M); g['hover'] = None
        if name == '홈': pg.mouse.move(w - 60, 40); pg.wait_for_timeout(600); off = pg.evaluate(M); pg.mouse.move(20, 300); pg.wait_for_timeout(600); on = pg.evaluate(M); g['hover'] = [off['tri'], on['tri'], off['cell'], on['cell'], on['wide'], on['over']]
        if SHOTS: pg.screenshot(path=os.path.join(SHOTS, 'narrow-' + name + str(w) + '.png'))
        b.close(); return a, g, errs
def run():
    J = [(n, t, w, h) for w, h in [(1200, 760), (1300, 760), (1366, 650), (1536, 730), (1920, 940)] for n, t in [('홈', '#/pjt/p1/home'), ('출역·공수', '#/pjt/p1/attend'), ('전체 일정', '#/pjt/home')]]
    with ThreadPoolExecutor(3) as ex: R = list(ex.map(one, J))
    for (n, t, w, h), g, errs in R:
        ok(not g['trial'] and g['menu'] >= 180 and not errs and g['wide'] <= 0 and g['over'] <= 0 and g['cells'] >= 28 and g['cell'] >= 34 and g['high'] <= 130, '★ ' + n + ' ' + str(w) + '×' + str(h) + ': 메뉴가 두 줄이어도 달력이 눌리지 않고 한 화면에', [g, errs])
        if n == '홈': ok(g['tri'] == (g['body'] >= 1200), '홈 ' + str(w) + ': 본문이 넓을 때만 공사일보까지 세 칸', g)
        if n == '홈': v = g['hover']; ok(v[0] == v[1] and min(v[2:4]) >= 30 and max(v[4:]) <= 0, '★ 홈 ' + str(w) + ': 왼쪽 메뉴에 마우스를 올려도 칸 수가 바뀌지 않는다', v)
        if n == '출역·공수': ok(g['cards'] == (g['body'] >= 880) and g['tabs'] != g['cards'], '출역·공수 ' + str(w) + ': 좁으면 요약 카드 대신 탭', g)
run()
pass_n = _ns['pass_n']; fail_n = _ns['fail_n']; FLOOR = 30
if pass_n + fail_n < FLOOR: fail_n += 1; print('FAIL 시험이 끝까지 실행되지 않음(' + str(pass_n + fail_n) + '건)')
print('\n전부 통과 (' + str(pass_n) + '건)' if not fail_n else '\n실패 ' + str(fail_n) + '건'); sys.exit(1 if fail_n else 0)
