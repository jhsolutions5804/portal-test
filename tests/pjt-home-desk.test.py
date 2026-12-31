"""프로젝트 홈(PC, 2026-12-24) — 영업기획 홈과 같은 구성인지 실제 크로미움에서 실제 셸·화면으로 본다. 서버 접근(core/firebase.js)만 가짜.
보는 것: 한 화면에 들어오는지, 요약 카드의 숫자가 공정·출역 탭 화면의 값과 같은지, 카드·보기 전환·달력 누르기, 읽기 실패, 폰.
공개 저장소이므로 가짜 값만 쓴다. 준비는 pjt-menu.test.py 의 앞부분을 읽어 쓴다. 이 파일은 파이썬 % 서식을 쓰지 않는다."""
import os, sys, json, datetime
_p = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'pjt-menu.test.py'); _s = open(_p, encoding='utf-8').read(); _ns = {'__name__': 'homeprefix', '__file__': _p}
exec(compile(_s[:_s.index('\ndef run():')], 'prefix', 'exec'), _ns)
ok = _ns['ok']; ADMIN = _ns['ADMIN']; FAKE_FB = _ns['FAKE_FB']; BASE = _ns['BASE']; SHOTS = _ns['SHOTS']
T = (datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(hours=9)).date(); D = lambda n: (T + datetime.timedelta(days=n)).isoformat(); TODAY = D(0)
EXTRA = {'p1': dict(_ns['EXTRA']['p1'], startDate=D(-208), progressStructure={'unit': '대', 'stages': ['반입', '설치', '결선'], 'installCols': [], 'groups': [{'id': 'g1', 'name': '2F 가상구역', 'items': [{'id': str(i), 'name': str(800 + i)} for i in range(1, 11)]}, {'id': 'g2', 'name': '3F 가상구역', 'items': [{'id': str(i), 'name': str(900 + i)} for i in range(1, 6)]}]})}
PROG = {D(-9): {'groups': {'g1': {str(i) + '_반입': True for i in range(1, 11)}}}, D(-3): {'groups': {'g1': {str(i) + '_설치': True for i in range(1, 8)}, 'g2': {'1_반입': True, '1_설치': True, '1_결선': True}}}}
WK = {'w' + str(i): {'name': '가상근로자' + str(i), 'order': i, 'active': True, 'role': '팀장' if i == 1 else ''} for i in range(1, 7)}
ATT = {TODAY: {'checks': ['w1', 'w2', 'w3']}}; MD = {TODAY: {'md': {'w1': 1, 'w2': 1, 'w3': 0.5}}}
for n in range(1, T.day): ATT[D(-n)] = {'checks': ['w1', 'w2']}; MD[D(-n)] = {'md': {'w1': 1, 'w2': 1.5}}
SCH = {'s' + str(i): {'text': x, 'sdate': TODAY, 'edate': TODAY, 'stime': t, 'etime': '', 'tag': g, 'place': '가상 교육장 2층 대교육장'} for i, (x, t, g) in enumerate([('가상 안전 설명회', '', 'meeting'), ('가상 장비 감리검사', '', 'inspect'), ('가상 장비 점검 내방', '09:00', 'inspect'), ('가상 복합동 가동 시험', '10:00', 'inspect'), ('가상 취급작업 안전인증과정', '13:00', 'edu')])}
SCH.update({'m' + str(n): {'text': '가상 일정 ' + str(n), 'sdate': D(n), 'edate': D(n), 'stime': '09:00', 'tag': ['in', 'edu', 'safety'][n % 3]} for n in (-8, -5, -4, -2, 1, 2, 5)})
REPS = {D(-n): _ns['REPS']['2026-10-10'] for n in list(range(2, 9)) + [60, 90]}
def fake(break_=''):
    d = {'pjt_registry/p1/reports': REPS, 'pjt_registry/p1/schedules': SCH, 'pjt_registry/p1/progress_days': PROG, 'pjt_registry/p1/workers': WK, 'pjt_registry/p1/attendance': ATT, 'pjt_registry/p1/manday': MD}
    s = FAKE_FB.replace('window.__saved = [];', 'window.__saved = []; Object.assign(DATA.pjt_registry, ' + json.dumps(EXTRA) + '); Object.assign(DATA, ' + json.dumps(d) + ');', 1)
    return s.replace('export const getDocs = async (q) => ', 'export const getDocs = async (q) => { if (/' + break_ + '/.test(q.__col)) throw new Error("가짜 읽기 실패"); return ', 1).replace('mkSnap(DATA[q.__col]);', 'mkSnap(DATA[q.__col]); };', 1) if break_ else s
KPI = '() => [...document.querySelectorAll(".pp-home .jh-plan__kpi")].map((k) => [k.querySelector("strong").textContent.replace(/\\s+/g, ""), k.querySelector("small").textContent])'
BOX = '() => { const n = [...document.querySelectorAll(".jh-legacy__native")].find((x) => !x.hidden); const b = (q) => Math.round(document.querySelector(q).getBoundingClientRect().bottom); const cells = [...document.querySelectorAll(".pp-home .jh-cal__day")]; return { over: n.scrollHeight - n.clientHeight, wide: n.scrollWidth - n.clientWidth, foot: b(".pp-home footer"), rep: document.querySelector(".pp-rep") ? b(".pp-rep") : 0, day: b(".pp-day"), cal: b(".pp-home .jh-cal__grid"), cell: Math.min(...cells.map((c) => c.clientHeight)), num: cells.filter((c) => c.querySelector(".jh-cal__num").getBoundingClientRect().bottom > c.getBoundingClientRect().bottom).length, view: innerHeight, hit: cells.filter((c) => { const k = c.querySelector(".pp-count"); return k && k.getBoundingClientRect().width && k.getBoundingClientRect().left < c.querySelector(".jh-cal__num").getBoundingClientRect().right && c.querySelector(".jh-cal__num").getBoundingClientRect().width < c.clientWidth * .8; }).length }; }'
def run():
    with _ns['sync_playwright']() as p:
        b = p.chromium.launch(); errs = []
        def fresh(hash_, w, h, fb=None):
            pg = b.new_page(viewport={'width': w, 'height': h}, device_scale_factor=2 if SHOTS else 1); pg.on('pageerror', lambda e: errs.append(str(e)))
            pg.route('**/core/firebase.js*', lambda r: r.fulfill(status=200, content_type='text/javascript', body=fb or fake())); pg.route('**/x.html*', lambda r: r.fulfill(status=200, content_type='text/html', body=_ns['PAGE']))
            pg.goto(BASE + '/portal-test/x.html?' + json.dumps(ADMIN) + '#/pjt/home'); pg.wait_for_selector('.jh-legacy[data-dyn=ready]', state='attached'); pg.evaluate('(h) => { location.hash = h; }', hash_); pg.wait_for_selector('.jh-legacy__native:not([hidden]) :is(.pp-home, .jh-phome2, .jh-pjt__kpis, .jh-pa__top)', timeout=8000); pg.wait_for_timeout(350); return pg
        def shot(pg, n):
            if SHOTS: pg.screenshot(path=os.path.join(SHOTS, n + '.png'))
        md = 2.5 * T.day; f1 = lambda x: format(x, '.1f')
        for w, h in [(1836, 920), (1536, 730), (1366, 650), (2560, 1300), (1300, 760)]:
            pg = fresh('#/pjt/p1/home', w, h); g = pg.evaluate(BOX); shot(pg, 'desk-' + str(w))
            ok(g['wide'] <= 0 and g['num'] == 0 and g['hit'] == 0 and g['rep'] <= g['day'], '홈 ' + str(w) + '×' + str(h) + ': 옆으로 넘치지 않고 날짜·공사일보가 칸 안에 있다', g)
            ok(g['over'] <= 0 and g['foot'] <= g['view'], '★ 홈 ' + str(w) + '×' + str(h) + ': 달력·그날 일정·공사일보·기본정보가 스크롤 없이 한 화면에', g)
            pg.close()
        pg = fresh('#/pjt/p1/home', 1100, 760); pg.locator('.jh-trial button[value=original]').click(); pg.wait_for_timeout(300); g = pg.evaluate(BOX); ok(g['wide'] <= 0 and g['num'] == 0 and g['hit'] == 0 and g['rep'] <= g['day'], '왼쪽 메뉴가 펼쳐진 방식의 좁은 창(1100)에서도 넘치지 않는다', g); shot(pg, 'narrow'); pg.close()
        pg = fresh('#/pjt/p1/home', 1836, 920); k = pg.evaluate(KPI)
        ok(k == [['44.4%', '완료 1 / 15대'], [f1(md) + '공수', str(T.month) + '월 · ' + str(T.day) + '일 투입'], ['3명', '공수 2.5'], ['D+208', D(-208) + ' 시작']], '★ 요약 카드: 공정율(체크 20/45)·이달 공수·오늘 출역·공사 기간', k)
        for key, title in [('progress', '섹터별 공정율 (2)'), ('manday', '날짜별 공수 (' + str(T.day) + ')'), ('today', '오늘 출역 (3)'), ('term', '기본정보')]:
            pg.locator('[data-hm-kpi=' + key + ']').click(); t = pg.locator('.ph-work .jh-panel__head h3').first.text_content(); ok(title in t and pg.evaluate('document.activeElement.dataset.hmKpi') == key, '카드 "' + key + '" 를 누르면 목록이 열리고 키보드 자리가 남는다', t); shot(pg, 'open-' + key)
        pg.locator('[data-hm-kpi=""]').click(); ok(pg.locator('.pp-home .ph-calendar').is_visible(), '닫기를 누르면 달력으로 돌아온다')
        pg.locator('[data-hm-view=reports]').click(); n = pg.locator('.ph-box em').all_text_contents(); miss = len([1 for i in range(0, T.day) if D(-i) not in REPS]); ok(n == [str(len(REPS)), str(miss)], '★ 공사일보 보기: 최근 일보 | 출역은 있는데 일보가 없는 날', [n, miss]); shot(pg, 'reports')
        month = D(-90)[:7]
        pg.select_option('[data-report-month]', month)
        ok(pg.locator('.ph-box:first-child [data-hm-open]').count() == sum(k.startswith(month) for k in REPS), '공사일보 월별 조회')
        pg.select_option('[data-report-month]', '')
        pg.locator('[data-hm-view=calendar]').click(); pg.locator('[data-hm-day="' + D(-2) + '"]').click(); pg.wait_for_timeout(300); t = pg.locator('.pp-day').all_text_contents(); ok(len(t) == 2 and '가상 일정 -2' in t[0] and '작성됨' in t[1], '달력에서 날짜를 누르면 그날 일정과 공사일보가 함께 바뀐다', t)
        m = pg.locator('.pp-home .jh-cal__title').text_content(); pg.locator('[data-hm-nav="1"]').click(); m2 = pg.locator('.pp-home .jh-cal__title').text_content(); pg.locator('[data-hm-nav=today]').click(); ok(m != m2 and pg.locator('.pp-home [aria-current=date]').get_attribute('data-hm-day') == TODAY, '다음 달·오늘 이동', [m, m2]); pg.close()
        # 같은 데이터를 공정 탭·출역 탭 화면은 어떻게 보여 주는지 맞대 본다
        pg = fresh('#/pjt/p1/progress', 1836, 920); pg.wait_for_selector('.jh-pjt__kpis'); t = pg.locator('.jh-pjt__kpis').text_content(); ok('전체 공정율' in t and k[0][0] in t, '★ 홈의 공정율 = 공정 탭의 전체 공정율', [k[0], t[:80]]); pg.close()
        pg = fresh('#/pjt/p1/attend', 1836, 920); pg.wait_for_selector('.jh-pa__cardlist .jh-pa__people'); t = pg.locator('.jh-pa__people tr').last.text_content(); a = pg.locator('.jh-pa__top').text_content(); ok(f1(md) in t and '3명' in a.replace(' ', '') and '2.5' in a, '★ 홈의 이달 공수·오늘 출역 = 출역·공수 탭의 합계', [k[1], k[2], t, a]); pg.close()
        pg = fresh('#/pjt/p1/home', 1836, 920, fake('progress_days|manday')); k = pg.evaluate(KPI); ok([x[0] for x in k[:3]] == ['–', '–', '–'] and k[3][0] == 'D+208' and pg.locator('.pp-home .ph-calendar').is_visible(), '★ 공정·공수를 읽지 못해도 0으로 보이지 않고 달력은 그대로 나온다', k); pg.close()
        pg = fresh('#/pjt/p1/home', 390, 844); g = pg.evaluate('() => { const n = [...document.querySelectorAll(".jh-legacy__native")].find((x) => !x.hidden); const t = (q) => document.querySelector(q).getBoundingClientRect().top; return [n.scrollWidth - n.clientWidth, t(".jh-phome2__cal"), t(".jh-phome2__side"), t(".jh-phome2__infocard"), !!document.querySelector(".pp-home")]; }'); ok(g[0] <= 0 and g[1] < g[2] < g[3] and not g[4], '폰: 달력 → 일정·공사일보 → 기본정보를 세로로', g); shot(pg, 'phone')
        pg.set_viewport_size({'width': 1366, 'height': 768}); pg.wait_for_selector('.pp-home'); pg.wait_for_timeout(400); k = pg.evaluate(KPI); ok(k[0][0] == '44.4%', '창을 넓히면 PC 구성으로 바뀌고 요약 값도 채워진다', k); pg.close()
        ok(not errs, '화면 오류 없음', errs); b.close()
run()
pass_n = _ns['pass_n']; fail_n = _ns['fail_n']; FLOOR = 26
if pass_n + fail_n < FLOOR: fail_n += 1; print('FAIL 시험이 끝까지 실행되지 않음(' + str(pass_n + fail_n) + '건 < ' + str(FLOOR) + ')')
print('\n' + ('실패 ' + str(fail_n) + '건 / 통과 ' + str(pass_n) if fail_n else '전부 통과 (' + str(pass_n) + '건)')); sys.exit(1 if fail_n else 0)
