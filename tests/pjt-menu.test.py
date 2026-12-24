"""PJT 관리 메뉴(2026-12-24 개편) — 실제 크로미움에서 실제 셸·메뉴 틀(renderShell·mountLegacy)·실제 화면을 열어 본다. 서버 접근(core/firebase.js)만 가짜.
보는 것: 메뉴 방식 4종과 폰의 이름·순서, 어느 프로젝트인지 나오는 상단 표시와 작업 탭, 권한별 메뉴, 메뉴에서 뺀 화면이 연명부에서 열리는지.
공개 저장소이므로 가짜 값만 쓴다. 크로미움이 없으면 건너뛴다. 이 파일은 파이썬 % 서식을 쓰지 않는다."""
import os, sys, json
_here = os.path.dirname(os.path.abspath(__file__)); _path = os.path.join(_here, '_pjt_harness.py')
_src = open(_path, encoding='utf-8').read().split('\n')
_end = next(i for i, l in enumerate(_src) if l.startswith('CALLM = '))
_ns = {'__name__': 'menuprefix'}
exec(compile('\n'.join(_src[:_end]).replace('__file__', repr(_path)), 'prefix', 'exec'), _ns)
sync_playwright = _ns['sync_playwright']; BASE = _ns['BASE']; FAKE_FB = _ns['FAKE_FB']; V = _ns['VER']; CSS = _ns['CSS'] % tuple([BASE] * _ns['CSS'].count('%s'))
SHOTS = os.environ.get('PJT_MENU_SHOTS', '')   # 폴더를 주면 화면 그림을 남긴다
pass_n = fail_n = 0
def ok(c, m, got=None):
    global pass_n, fail_n
    if c: pass_n += 1; print('OK ' + m)
    else: fail_n += 1; print('FAIL ' + m + ('' if got is None else ' — 실제: ' + json.dumps(got, ensure_ascii=False)))
PAGE = '<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width">' + CSS + '''<div id=jh-root></div><script type=module>
import "BASE/modules/index.js?v=VER";
import { renderShell } from "BASE/core/shell.js?v=VER"; import { workTabs } from "BASE/core/worktabs.js?v=VER";
import { mountLegacy } from "BASE/modules/legacy/frame.js?v=VER"; import { LEGACY_DEFS } from "BASE/modules/legacy/list.js?v=VER";
const me = JSON.parse(decodeURIComponent(location.search.slice(1))); const def = LEGACY_DEFS.find((d) => d.id === 'pjt');
const shell = renderShell(document.getElementById('jh-root'), me, LEGACY_DEFS.filter((d) => d.perm(me)).map((d) => ({ id: d.id, title: d.title, icon: d.icon, mobileTab: d.mobileTab, defaultHash: '#/' + d.id + '/home' })), { onLogout() {} });
workTabs.attach(document.getElementById('jh-worktabs'));
const go = () => { shell.showKeep(true); shell.setActive('pjt'); shell.setTitle('PJT 관리', '#/pjt/home'); mountLegacy(def, shell.keep, { module: 'pjt', segs: location.hash.split('/').slice(2).map(decodeURIComponent), query: {} }, { me }); };
addEventListener('hashchange', go); go(); window.__ready = true;
</script>'''.replace('BASE', BASE).replace('VER', V)
EXTRA = {'p1': {'name': '현장1 (가상 A동)', 'status': 'run', 'createdAt': {'seconds': 1}, 'site': '가상 신축현장', 'client': '가상 발주처', 'contractor': '가상 시공사', 'partner': '가상 도급사', 'content': 'FCU 설치공사', 'item': 'FCU', 'qty': 183, 'startDate': '2026-05-29'}}
REPS = {'2026-10-%02d' % d: {'fmt': 2, 'author': '작성자 과장', 'content': '3층 자재 반출과 배관 지지대 설치, 외곽 통로 정리 작업 진행 (가상 코어 41열 외곽 / 인력 양중장)', 'headcount': 1, 'manday': 1, 'equip': '', 'note': ''} for d in range(10, 17)}
SCHS = {'s1': {'text': '가상 자재 반입', 'sdate': '2020-01-01', 'edate': '2030-12-31', 'stime': '09:00', 'tag': 'in'}}   # 모든 날에 일정 점이 있게
FAKE_HOME = FAKE_FB.replace('window.__saved = [];', 'window.__saved = []; Object.assign(DATA.pjt_registry, ' + json.dumps(EXTRA) + '); DATA["pjt_registry/p1/reports"] = ' + json.dumps(REPS) + '; DATA["pjt_registry/p1/schedules"] = ' + json.dumps(SCHS) + ';', 1)
ADMIN = {'admin': True, 'uid': 'u1', 'name': '관리자'}; STAFF = {'admin': False, 'uid': 'u5', 'name': '직원', 'perms': {'pjt': True}}; GUEST = {'admin': False, 'uid': 'u2', 'name': '참여자', 'perms': {}, 'pjtKeys': ['p2']}
SCREENS = ['홈', '일정', '출역·공수', '공정', '공사일보', '현장 월간 보고서']; WORK = ['근로자', ['근로자 연명부', '전체 공수 집계']]
SECTIONS = '() => [...document.querySelectorAll(".jh-legacy__nav .jh-sidenav__sec")].map((s) => [s.querySelector(".jh-sidenav__head").textContent, [...s.querySelectorAll("a")].map((a) => a.textContent)])'
PANEL = '() => [...document.querySelector(".jh-trial-panel").children].map((s) => [s.querySelector("strong").textContent, [...s.querySelectorAll("a")].map((a) => a.textContent)])'
def run():
    with sync_playwright() as p:
        b = p.chromium.launch(); errs = []
        def fresh(me, hash_, width=1366, height=820, fb=FAKE_FB):
            pg = b.new_page(viewport={'width': width, 'height': height}, device_scale_factor=2 if SHOTS else 1)
            pg.on('pageerror', lambda e: errs.append(str(e)))
            pg.route('**/core/firebase.js*', lambda r: r.fulfill(status=200, content_type='text/javascript', body=fb))
            pg.route('**/x.html*', lambda r: r.fulfill(status=200, content_type='text/html', body=PAGE))
            pg.goto(BASE + '/portal-test/x.html?' + json.dumps(me) + hash_); pg.wait_for_selector('.jh-legacy[data-dyn=ready]', state='attached'); pg.wait_for_timeout(250); return pg
        def shot(pg, n):
            if SHOTS: pg.screenshot(path=os.path.join(SHOTS, n + '.png'))
        tog = lambda pg: pg.locator('.jh-trial-toggle')
        cap = lambda pg: tog(pg).text_content().strip(' ▾▴')
        def openp(pg):
            if not pg.locator('.jh-trial-panel').is_visible(): tog(pg).click()
        full = [['전체', ['전체 일정']], ['현장1', SCREENS + ['설정']], ['다른 프로젝트', ['현장2', '종료 프로젝트']], WORK]
        pg = fresh(ADMIN, '#/pjt/p1/attend')
        s = pg.evaluate(SECTIONS); ok(s == full, '★ 관리자: 전체 → 보는 프로젝트의 화면 → 다른 프로젝트·종료 프로젝트 → 근로자', s)
        ok(cap(pg) == '현장1 › 출역·공수', '★ 상단 표시에 프로젝트 이름과 화면 이름이 함께 나온다', cap(pg))
        openp(pg); s = pg.evaluate(PANEL); ok(s == full, '업무 탭(D) 메뉴 창도 같은 구성', s); shot(pg, 'menu-attend')
        pg.locator('.jh-trial-panel').get_by_text('현장2', exact=True).click(); pg.wait_for_timeout(300)
        ok(pg.evaluate('location.hash') == '#/pjt/p2/home' and cap(pg) == '현장2 › 홈', '다른 프로젝트를 누르면 그 프로젝트의 홈이 열린다', [pg.evaluate('location.hash'), cap(pg)])
        openp(pg); pg.locator('.jh-trial-panel').get_by_text('출역·공수', exact=True).click(); pg.wait_for_timeout(300)
        tabs = pg.evaluate('() => [...document.querySelectorAll(".jh-worktabs__tab")].map((a) => a.textContent.trim())')
        ok(tabs == ['현장1 · 출역·공수', '현장2 · 홈', '현장2 · 출역·공수'], '★ 작업 탭도 처음부터 프로젝트 이름이 나온다(두 프로젝트의 출역·공수가 구분됨)', tabs)
        for m in ['A', 'C', 'D']:
            pg.locator('.jh-trial button[value=' + m + ']').click(); openp(pg); s = pg.evaluate(PANEL); ok(s[1] == ['현장2', SCREENS + ['설정']] and s[2] == ['다른 프로젝트', ['현장1', '종료 프로젝트']], '메뉴 방식 ' + m + ' 구성', s)
        pg.locator('.jh-trial button[value=original]').click(); ok(pg.locator('.jh-legacy__nav').is_visible(), '기존 방식(왼쪽 메뉴)도 보인다'); shot(pg, 'menu-original'); pg.locator('.jh-trial button[value=D]').click()
        for h, c, t in [('#/pjt/home', '전체 일정', '전체 일정'), ('#/pjt/ended', '종료 프로젝트', '종료 프로젝트'), ('#/pjt/roster/_manday', '전체 공수 집계', '전체 공수 집계'), ('#/pjt/roster/_migrate', '미등록 인원 정리', '미등록 인원 정리'), ('#/pjt/p1/monthly', '현장1 › 현장 월간 보고서', '현장 월간 보고서')]:
            pg.evaluate('(h) => { location.hash = h; }', h); pg.wait_for_timeout(450); txt = pg.evaluate('() => [...document.querySelectorAll(".jh-legacy__native")].filter((x) => !x.hidden).map((x) => x.textContent).join()')
            ok(cap(pg) == c and t in txt and '마이그레이션' not in txt and '종료 PJT' not in txt, h + ' 주소 그대로 열림, 화면 이름도 같은 말', [cap(pg), txt[:120]]); shot(pg, 'screen-' + h.replace('#/pjt/', '').replace('/', '-'))
        pg.evaluate('() => { location.hash = "#/pjt/roster"; }'); pg.wait_for_timeout(450); link = pg.locator('.jh-legacy__native a:visible', has_text='미등록 인원 정리'); ok(link.count() == 1, '★ 연명부 화면에 "미등록 인원 정리" 버튼이 있다', link.count()); shot(pg, 'screen-roster')
        link.first.click(); pg.wait_for_timeout(400); ok(pg.evaluate('location.hash') == '#/pjt/roster/_migrate', '버튼을 누르면 정리 화면이 열린다'); pg.close()
        pg = fresh(STAFF, '#/pjt/p1/home'); s = pg.evaluate(SECTIONS); ok(s == [full[0], ['현장1', SCREENS], ['프로젝트', ['종료 프로젝트']], WORK], 'PJT 권한 직원: 설정 없음, 참여자가 정해진 현장2 는 안 보임', s); pg.close()
        pg = fresh(GUEST, '#/pjt/p2/attend'); s = pg.evaluate(SECTIONS); ok(s == [full[0], ['현장2', SCREENS], ['프로젝트', ['종료 프로젝트']]], '참여자: 지정된 프로젝트만, 근로자 구역 없음', s); pg.close()
        pg = fresh(ADMIN, '#/pjt/p1/attend', 390, 844); s = pg.evaluate(SECTIONS); box = pg.locator('.jh-legacy__nav [aria-current=page]').bounding_box()
        ok(s == full and box and box['x'] >= 0 and box['x'] + box['width'] <= 390, '★ 폰: 같은 구성이고 보는 화면(출역·공수)이 화면 안에 보인다', [s, box]); shot(pg, 'phone-attend')
        ok(not pg.locator('.jh-trial').is_visible() and not tog(pg).is_visible(), '폰에서는 테스트 메뉴 선택칸이 숨는다(제목을 밀어내지 않음)'); pg.close()
        # ── 프로젝트 화면 탭 줄(대표님 2026-12-24: 홈에서 다른 화면으로 넘어가기 어렵다)
        SUB = '() => [...document.querySelectorAll(".jh-legacy__subnav a")].filter((a) => a.offsetParent).map((a) => a.textContent)'
        pg = fresh(ADMIN, '#/pjt/p1/home', 1916, 960, FAKE_HOME); s = pg.evaluate(SUB); ok(s == SCREENS + ['설정'], '★ 프로젝트 홈 위에 화면 탭 줄이 보인다', s)
        for t, h in [('출역·공수', 'attend'), ('공정', 'progress'), ('공사일보', 'report'), ('현장 월간 보고서', 'monthly'), ('일정', 'schedule'), ('설정', 'settings'), ('홈', 'home')]:
            pg.locator('.jh-legacy__subnav').get_by_text(t, exact=True).click(); pg.wait_for_timeout(350); g = [pg.evaluate('location.hash'), pg.locator('.jh-legacy__subnav [aria-current=page]').text_content()]; ok(g == ['#/pjt/p1/' + h, t], '탭 "' + t + '" 한 번으로 이동', g)
            if h in ('attend', 'report'): shot(pg, 'tab-' + h)
        BOX = '() => { const r = (q) => { const b = document.querySelector(q).getBoundingClientRect(); return [Math.round(b.top), Math.round(b.bottom)]; }; const n = [...document.querySelectorAll(".jh-legacy__native")].find((x) => !x.hidden); return { cal: r(".jh-phome2__cal .jh-card"), info: r(".jh-phome2__infocard .jh-card"), side: r(".jh-phome2__side > .jh-card:last-child"), over: n.scrollHeight - n.clientHeight, wide: n.scrollWidth - n.clientWidth }; }'
        pg.close()
        for w, hh, fit in [(1916, 960, True), (1536, 730, True), (1366, 650, False), (2560, 1300, True)]:
            pg = fresh(ADMIN, '#/pjt/home', w, hh, FAKE_HOME); pg.evaluate('() => { location.hash = "#/pjt/p1/home"; }'); pg.wait_for_selector('.jh-phome2__info'); pg.wait_for_timeout(300); g = pg.evaluate(BOX); shot(pg, 'home-' + str(w))
            ok(g['info'][0] - g['cal'][1] <= 20 and abs(g['info'][1] - g['side'][1]) <= 2 and g['wide'] <= 0, '★ 홈 ' + str(w) + '×' + str(hh) + ': 달력 아래 바로 기본정보, 왼쪽과 오른쪽 끝이 맞는다', g)
            clip = pg.evaluate('() => { const c = [...document.querySelectorAll(".jh-phome2__cal .jh-pjt__calc:not([data-empty])")]; const e = document.createElement("span"); e.className = "jh-pjt__calhol"; e.textContent = "공휴일"; c[24].querySelector(".jh-pjt__calnum").after(e); return c.filter((x) => x.scrollHeight > x.clientHeight + 1).length; }'); ok(clip == 0, '홈 ' + str(w) + '×' + str(hh) + ': 공휴일 이름과 일정 점이 함께 있어도 달력 칸을 넘지 않는다', clip)
            if fit: ok(g['over'] <= 0, '★ 홈 ' + str(w) + '×' + str(hh) + ': 공사일보·기본정보까지 스크롤 없이 다 보인다', g)
            else: print('   (참고) ' + str(w) + '×' + str(hh) + ' 넘치는 높이 ' + str(g['over']))
            pg.close()
        pg = fresh(ADMIN, '#/pjt/home', fb=FAKE_HOME); s = pg.evaluate(SUB); ok(s == [], '프로젝트를 고르기 전에는 탭 줄이 없다', s)
        pg.evaluate('() => { location.hash = "#/pjt/p1/home"; }'); pg.wait_for_timeout(300); pg.locator('.jh-trial button[value=original]').click(); s = pg.evaluate(SUB); ok(s == [] and pg.locator('.jh-legacy__nav').is_visible(), '왼쪽 메뉴가 펼쳐진 방식에서는 같은 줄을 겹쳐 보이지 않는다', s); pg.close()
        pg = fresh(ADMIN, '#/pjt/p1/home', 390, 844, FAKE_HOME); s = pg.evaluate(SUB); g = pg.evaluate(BOX); ok(s == [] and g['wide'] <= 0 and g['cal'][1] < g['side'][0] < g['info'][0], '폰: 달력 → 일정·공사일보 → 기본정보 순서, 옆으로 넘치지 않는다', [s, g]); shot(pg, 'home-phone'); pg.close()
        pg = fresh(GUEST, '#/pjt/p2/home', fb=FAKE_HOME); s = pg.evaluate(SUB); ok(s == SCREENS, '참여자에게는 설정 탭이 없다', s); pg.close()
        ok(not errs, '화면 오류 없음', errs); b.close()
run()
FLOOR = 44
if pass_n + fail_n < FLOOR: fail_n += 1; print('FAIL 시험이 끝까지 실행되지 않음(' + str(pass_n + fail_n) + '건 < ' + str(FLOOR) + ')')
print('\n' + ('실패 ' + str(fail_n) + '건 / 통과 ' + str(pass_n) if fail_n else '전부 통과 (' + str(pass_n) + '건)')); sys.exit(1 if fail_n else 0)
