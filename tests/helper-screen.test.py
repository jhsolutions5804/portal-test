"""포털 도우미(대기열 2-1-250) — 실제 크로미움에서 실제 index.html·boot.js 로 포털을 띄우고, 도우미 창에 문장을 쳐서 화면이 열리고 값이 채워지는지 본다. 서버 접근(core/firebase.js)만 가짜.
보는 것: 휴가 신청·PJT 일정 미리 채움(PC·폰), 잘못된 주소 값 무시, 권한 거절, 저장하지 않음, 단축키, 문의·건의 연결. 날짜는 2026-12-24(목)로 고정한다.
공개 저장소이므로 가짜 값만 쓴다. 크로미움이 없으면 건너뛴다. 이 파일은 파이썬 % 서식을 쓰지 않는다."""
import os, sys, json, http.server, socketserver, threading, urllib.parse
_here = os.path.dirname(os.path.abspath(__file__)); _path = os.path.join(_here, '_pjt_harness.py'); _src = open(_path, encoding='utf-8').read().split('\n')
_end = next(i for i, l in enumerate(_src) if l.startswith('CALLM = ')); _ns = {'__name__': 'helperprefix'}
exec(compile('\n'.join(_src[:_end]).replace('__file__', repr(_path)), 'prefix', 'exec'), _ns)
SHOTS = os.environ.get('HELPER_SHOTS', '')   # 폴더를 주면 화면 그림을 남긴다
class H(http.server.SimpleHTTPRequestHandler):   # 테섭과 같은 주소 모양(/portal-test/app/…)으로 내준다
    def __init__(s, *a, **k): super().__init__(*a, directory=os.path.join(_here, '..'), **k)
    def translate_path(s, p): return super().translate_path(p[len('/portal-test'):] if p.startswith('/portal-test/') else p)
    def log_message(s, *a): pass
class S(socketserver.ThreadingTCPServer): daemon_threads = True
srv = S(('127.0.0.1', 0), H); URL = 'http://127.0.0.1:' + str(srv.server_address[1]) + '/portal-test/app/index.html'; threading.Thread(target=srv.serve_forever, daemon=True).start()
pass_n = fail_n = 0
def ok(c, m, got=None):
    global pass_n, fail_n
    if c: pass_n += 1; print('OK ' + m)
    else: fail_n += 1; print('FAIL ' + m + ('' if got is None else ' — 실제: ' + json.dumps(got, ensure_ascii=False)))
USERS = {'boss': {'name': '관리자', 'admin': True}, 'staff': {'name': '담당', 'perms': {'pjt': True, 'edoc': True}}, 'plain': {'name': '직원', 'perms': {'edoc': True}}, 'guest': {'name': '참여자', 'perms': {}}}
USERS.update({'kim': {'name': '가나다'}, 'h1': {'name': '홍길동'}, 'h2': {'name': '홍길동'}})
for k in USERS: USERS[k].update(status='approved', dept='가상팀', rank='사원', empNo='T' + k)
USERS['kim']['rank'] = '과장'; USERS['h2'].update(rank='차장', dept='가상2팀')
GP = {'g1': {'name': 'P4 Ph2 설치', 'code': '9990001', 'status': 'run', 'linkPjt': 'p4ph2'}, 'g2': {'name': '가상 창고', 'code': '9990002', 'status': 'run'}}
REG = {'p4ph2': {'name': 'P4 Ph2', 'createdAt': {'seconds': 1}}, 'p4ph4': {'name': 'P4 Ph4', 'createdAt': {'seconds': 2}}, 'w1': {'name': '가상 W하늘동 보강', 'nicknames': '다리', 'createdAt': {'seconds': 3}}, 'sec': {'name': '비밀동 증설', 'createdAt': {'seconds': 4}, 'participants': {'teams': [], 'members': ['guest']}}, 'old': {'name': 'P4 Ph1', 'status': 'ended', 'createdAt': {'seconds': 5}}}
def fake(uid):
    s = _ns['FAKE_FB']; i = s.index('const DATA = '); j = s.index('; window.__saved', i)
    s = s[:i] + 'const DATA = ' + json.dumps({'portal_users': USERS, 'pjt_registry': REG, 'gihoek_projects': GP, 'pjt_registry/p4ph2/schedules': {}}) + s[j:]
    def rep(a, b):
        nonlocal s; assert a in s, a; s = s.replace(a, b)
    rep('export const onAuthStateChanged = () => {};', 'export const onAuthStateChanged = (a, cb) => { setTimeout(() => cb({ uid: ' + json.dumps(uid) + ', email: "t@example.com" }), 0); return () => {}; };')
    rep("export const addDoc = async () => ({ id: 'n1' });", "export const addDoc = async (c, v) => { window.__saved.push({ col: c.__col, add: v }); return { id: 'n1' }; };")
    return s
VAL = '() => Object.fromEntries([...document.querySelectorAll("[data-view=\'#/edoc/new\'] [data-input], #jh-root > * [data-input]")].filter((e) => e.offsetParent !== null).map((e) => [e.getAttribute("data-input"), e.value]))'
SC = '() => { const f = [...document.querySelectorAll(".jh-pjt__sform")].find((e) => e.offsetParent !== null); if (!f) return null; const o = Object.fromEntries([...f.querySelectorAll("[data-sc-f]")].map((e) => [e.dataset.scF, e.value])); o.tag = [...f.querySelectorAll("[data-sc-cat][aria-pressed=true]")].map((e) => e.dataset.scCat).join(); return o; }'
def run():
    with _ns['sync_playwright']() as p:
        b = p.chromium.launch(); errs = []
        def fresh(uid, hash_='#/home', w=1536, h=864, url=URL):
            cx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2 if SHOTS else 1, has_touch=w < 700, timezone_id='Asia/Seoul', locale='ko-KR'); pg = cx.new_page(); pg.set_default_timeout(8000); pg.on('pageerror', lambda e: errs.append(str(e)))
            pg.clock.install(time='2026-12-24T01:00:00Z'); pg.route('**/core/firebase.js*', lambda r: r.fulfill(status=200, content_type='text/javascript', body=fake(uid)))
            pg.goto(url + hash_); pg.wait_for_selector('#jh-hb', state='attached', timeout=15000); return pg
        def shot(pg, n):
            if SHOTS: pg.wait_for_timeout(200); pg.screenshot(path=os.path.join(SHOTS, n + '.png'))
        H_ = lambda pg: urllib.parse.unquote(pg.evaluate('location.hash')); LAST = lambda pg: pg.locator('.jh-hb__msg[data-who=bot]').last.inner_text(); saved = lambda pg: [x for x in pg.evaluate('window.__saved || []')]
        def say(pg, t):
            if not pg.locator('[data-hb-input]').is_visible(): pg.locator('[data-hb-toggle]').click()
            n = pg.locator('.jh-hb__msg[data-who=bot]').count(); pg.locator('[data-hb-input]').fill(t); pg.keyboard.press('Enter'); pg.wait_for_function('(n) => document.querySelectorAll(".jh-hb__msg[data-who=bot]").length > n', arg=n)
        def leave(pg): pg.wait_for_function('() => [...document.querySelectorAll("[data-input=startDate]")].some((e) => e.offsetParent !== null)'); return pg.evaluate(VAL)
        def sched(pg): pg.wait_for_function('() => [...document.querySelectorAll(".jh-pjt__sform")].some((e) => e.offsetParent !== null)'); pg.wait_for_timeout(150); return pg.evaluate(SC)
        Y = '연차(유급)'
        # ── PC: 창과 단축키
        pg = fresh('staff'); ok(pg.locator('.jh-hb__btn').inner_text().replace('\n', '').endswith('빠른 작성') and '✏' in pg.locator('.jh-hb__btn').inner_text() and pg.evaluate("document.querySelector('.jh-hb__head strong').textContent") == '빠른 작성', '「빠른 작성」 버튼이 보이고 창 제목도 같다'); g = pg.evaluate('() => { const r = (q) => document.querySelector(q).getBoundingClientRect(); const a = r(".jh-fb__btn"), h = r(".jh-hb__btn"), c = r(".jh-recent__tab"); return [c.bottom, a.top, a.bottom, h.top, h.bottom, innerHeight, a.right - h.right]; }')
        ok(g[0] <= g[1] and g[2] <= g[3] and g[4] <= g[5] and abs(g[6]) < 1, '문의·건의 바로 아래에 겹치지 않고 붙는다', g); shot(pg, 'pc-button')
        pg.keyboard.press('/'); ok(pg.locator('.jh-hb__panel').is_visible() and pg.evaluate('document.activeElement.hasAttribute("data-hb-input")') and pg.locator('[data-hb-input]').input_value() == '', '★ 단축키 / 로 열리고 입력칸에 커서가 있다'); shot(pg, 'pc-open')
        pg.keyboard.type('1/7'); ok(pg.locator('[data-hb-input]').input_value() == '1/7', '입력칸 안의 / 는 글자로 들어간다'); pg.keyboard.press('Escape'); ok(not pg.locator('.jh-hb__panel').is_visible(), 'Esc 로 닫힌다')
        # ── 휴가
        say(pg, '1/7 연차 등록해줘'); v = leave(pg); ok(H_(pg) == '#/edoc/new/leave' and [v.get(k) for k in ('leaveType', 'startDate', 'endDate', 'days')] == [Y, '2027-01-07', '2027-01-07', '1'], '★ 「1/7 연차 등록해줘」 → 휴가 신청 화면에 종류·시작일·종료일·일수', [H_(pg), v])
        ok(v.get('reason') == '' and not v.get('deputyUid') and saved(pg) == [], '★ 말하지 않은 사유·대리인은 비우고, 아무것도 저장하지 않는다', [v, saved(pg)]); ok('1월 7일(목) 연차 신청 화면을 열겠습니다' in LAST(pg) and pg.locator('.jh-hb').get_attribute('data-mini') == 'true', '옮긴 뒤 창은 답 한 줄로 작게 남는다', LAST(pg)); shot(pg, 'pc-leave')
        say(pg, '12/30~1/4 연차'); pg.wait_for_function('() => [...document.querySelectorAll("[data-input=startDate]")].some((e) => e.offsetParent !== null && e.value === "2026-12-30")'); v = pg.evaluate(VAL); ok(v['endDate'] == '2027-01-04' and v['days'] == '3' and '신정' in LAST(pg), '★ 연말→연초 기간: 신정·주말을 뺀 3일', [v, LAST(pg)])
        pg.locator('[data-input=reason]:visible').fill('쓰던 사유'); say(pg, '2/1 오후 반차'); ok('쓰시던 내용이 있습니다' in LAST(pg) and pg.locator('[data-input=reason]:visible').input_value() == '쓰던 사유', '★ 쓰던 신청서가 있으면 바로 덮지 않고 묻는다', LAST(pg))
        pg.get_by_role('button', name='그래도 열기').click(); pg.wait_for_function('() => [...document.querySelectorAll("[data-input=startDate]")].some((e) => e.offsetParent !== null && e.value === "2027-02-01")'); v = pg.evaluate(VAL); ok(v['leaveType'] == '반차-오후(유급)' and v['days'] == '0.5', '오후 반차 0.5일', v)
        say(pg, '1/7 반차'); ok(pg.locator('.jh-hb__msg').last.locator('.jh-hb__opts .jh-btn').all_text_contents() == ['오전 반차', '오후 반차'], '★ 오전·오후가 없으면 고르게 한다', LAST(pg)); pg.get_by_role('button', name='오전 반차', exact=True).last.click(); pg.wait_for_function('() => [...document.querySelectorAll("[data-input=leaveType]")].some((e) => e.offsetParent !== null && e.value.includes("오전"))'); ok(True, '고른 쪽으로 열린다')
        # ── 못 알아들음·준비 중
        say(pg, '점심 뭐 먹지'); ok('알아듣지 못했습니다' in LAST(pg) and '일정 등록' in LAST(pg) and pg.evaluate('JSON.parse(localStorage.getItem("jh_helper_unknown_v1_staff"))') == ['점심 뭐 먹지'], '★ 못 알아들으면 할 수 있는 일을 보여 주고, 문장은 이 기기에만 남긴다', LAST(pg)); shot(pg, 'pc-unknown')
        pg.get_by_role('button', name='이 문장을 알려 주기').click(); ok(pg.locator('[data-fb-text]').input_value() == '[빠른 작성에서 못 알아들음] 점심 뭐 먹지' and not pg.locator('.jh-hb__panel').is_visible() and saved(pg) == [], '「이 문장을 알려 주기」는 문의·건의 창을 채우기만 한다(보내기는 사람이)'); pg.locator('[data-hb-toggle]').click(); ok(pg.locator('.jh-fb__panel').count() == 0, '두 창이 겹쳐 열리지 않는다')
        # ── PJT 일정(PC: 프로젝트 홈 오른쪽 칸)
        say(pg, 'p4 ph2 일정 등록'); f = sched(pg); ok(H_(pg) == '#/pjt/p4ph2/home/schedule' and f['sdate'] == '' and f['text'] == '' and f['tag'] == 'admin', '★ 「p4 ph2 일정 등록」 → 그 프로젝트의 등록 창, 날짜는 빈칸', [H_(pg), f]); shot(pg, 'pc-sched')
        pg.locator('[data-sc-act=save]').click(); pg.wait_for_timeout(150); ok(saved(pg) == [] and pg.locator('.jh-pjt__sform').is_visible(), '★ 날짜를 비운 채로는 등록되지 않는다', saved(pg))
        say(pg, 'P4PH2 1/7 오후 3시~5시 자재 반입 일정 잡아줘'); pg.wait_for_function('() => [...document.querySelectorAll("[data-sc-f=sdate]")].some((e) => e.value === "2027-01-07")'); f = pg.evaluate(SC); ok([f[k] for k in ('text', 'tag', 'sdate', 'edate', 'sh', 'sm', 'eh', 'em')] == ['자재 반입', 'in', '2027-01-07', '2027-01-07', '15', '00', '17', '00'] and saved(pg) == [], '★ 날짜·시간·분류·내용이 채워지고 저장은 하지 않는다', f); ok('add=' not in H_(pg) and '2027-01-07' in H_(pg), '주소에 등록 값이 남지 않는다', H_(pg)); shot(pg, 'pc-sched-full')
        r = pg.evaluate('() => (JSON.parse(localStorage.getItem("jh_recent_v1_staff")) || []).map((x) => x.hash)'); ok(not [x for x in r if 'add=' in x], '최근 메뉴에도 남지 않는다', r)
        say(pg, 'ph2 1/8 회의'); pg.wait_for_selector('.jh-dialog'); pg.locator('.jh-dialog__actions [data-cancel]').click(); pg.wait_for_timeout(200); f = pg.evaluate(SC); ok(f['text'] == '자재 반입', '★ 쓰던 일정이 있으면 묻고, 취소하면 그대로 둔다', f)
        pg.locator('[data-sc-act=save]:visible').click(); pg.wait_for_function('() => window.__saved.length > 0'); s = saved(pg); ok(len(s) == 1 and s[0]['col'] == 'pjt_registry/p4ph2/schedules' and s[0]['add']['stime'] == '15:00' and s[0]['add']['tag'] == 'in', '사람이 [등록하기]를 눌러야 저장된다', s)
        say(pg, 'p4 일정 등록'); ok(pg.locator('.jh-hb__msg').last.locator('.jh-hb__opts .jh-btn').all_text_contents() == ['P4 Ph2', 'P4 Ph4'], '★ 여러 개면 후보 버튼(종료된 P4 Ph1 은 없다)', LAST(pg)); shot(pg, 'pc-choose'); pg.get_by_role('button', name='P4 Ph4', exact=True).last.click(); f = sched(pg); ok(H_(pg).startswith('#/pjt/p4ph4/'), '후보를 누르면 그 프로젝트로', H_(pg))
        say(pg, '다리 내일 회의 등록'); pg.wait_for_function('() => location.hash.includes("/w1/")'); f = sched(pg); ok(f['sdate'] == '2026-12-25' and f['tag'] == 'meeting', '「부르는 이름」으로도 찾는다', [H_(pg), f])
        h0 = H_(pg); say(pg, '비밀동 일정 등록'); ok(LAST(pg).startswith('권한이 없습니다') and H_(pg) == h0, '★ 참여하지 않은 프로젝트는 권한이 없다고 답하고 열지 않는다', LAST(pg)); pg.context.close()
        # ── 권한 없는 직원
        pg = fresh('plain'); h0 = H_(pg); say(pg, 'p4 ph2 일정 등록'); ok(LAST(pg).startswith('권한이 없습니다') and H_(pg) == h0 and not pg.locator('.jh-hb__chips').get_by_text('일정 등록').count(), '★ 일반 직원의 PJT 명령은 거절하고, 예시 단추에도 없다', LAST(pg)); say(pg, '연차 신청'); v = leave(pg); ok(v['startDate'] == '' and v['days'] == '', '일반 직원도 연차는 열린다 — 날짜를 말하지 않으면 빈칸', v); pg.context.close()
        pg = fresh('guest', '#/pjt/sec/schedule/2027-01-07?add=1&title=x'); pg.wait_for_timeout(1200); ok(pg.evaluate(SC) is None, '★ 조회 전용 참여자는 주소를 직접 쳐도 등록 창이 열리지 않는다', H_(pg)); pg.context.close()
        # ── 잘못된 주소 값
        q = urllib.parse.quote; pg = fresh('plain', '#/edoc/new/leave?leaveType=' + q('<b>가짜') + '&start=2027-02-30&end=zz&days=99'); v = leave(pg); ok(v['leaveType'] == Y and v['startDate'] == '' and v['endDate'] == '' and v['days'] == '', '★ 휴가: 잘못된 종류·날짜는 버리고, 일수 99 도 믿지 않는다', v); pg.context.close()
        pg = fresh('plain', '#/edoc/new/leave?leaveType=' + q(Y) + '&start=2027-01-08&end=2027-01-11&days=99'); v = leave(pg); ok(v['days'] == '2', '★ 휴가: 일수는 화면이 다시 센다(99 → 2)', v); pg.context.close()
        pg = fresh('plain', '#/edoc/new/leave'); v = leave(pg); ok(v['startDate'] != '' and v['days'] == '1', '값 없이 열면 원래 기본값 그대로', v); pg.context.close()
        pg = fresh('staff', '#/pjt/p4ph2/schedule/2027-13-45?add=1&title=' + q('<img src=x onerror=alert(1)>') + '&cat=zz&time=99:99&end=1999-01-01'); f = sched(pg); ok(f['sdate'] == '' and f['edate'] == '' and f['tag'] == 'admin' and f['sh'] == '00' and f['text'].startswith('<img') and pg.locator('.jh-pjt__sform img').count() == 0, '★ 일정: 잘못된 날짜·분류·시간은 버리고, 내용의 꺾쇠는 글자로만', [f, H_(pg)]); pg.context.close()
        pg = fresh('staff', '#/pjt/p4ph2/schedule/2027-01-07'); pg.wait_for_selector('.pp-home'); pg.wait_for_timeout(500); ok(pg.evaluate(SC) is None, 'add 값이 없으면 지금까지처럼 창이 열리지 않는다'); pg.context.close()
        # ── 사유·업무 대리인
        CC = '() => [...document.querySelectorAll("#edoc-line-section")].filter((e) => e.offsetParent !== null).map((e) => e.innerText).join()'; W = lambda pg, k, x: pg.wait_for_function('([k, x]) => [...document.querySelectorAll("[data-input=" + k + "]")].some((e) => e.offsetParent !== null && e.value === x)', arg=[k, x])
        pg = fresh('plain'); say(pg, '1/7 연차 등록해줘 사유는 병원 진료, 대리인은 가나다'); leave(pg); W(pg, 'reason', '병원 진료'); v = pg.evaluate(VAL); ok([v[k] for k in ('startDate', 'days', 'reason', 'deputyUid')] == ['2027-01-07', '1', '병원 진료', 'kim'] and '가나다' in pg.evaluate(CC) and saved(pg) == [], '★ 사유와 업무 대리인이 채워지고, 대리인은 결재선 참조에도 들어간다(저장은 안 함)', [v, pg.evaluate(CC)]); shot(pg, 'pc-leave-full')
        r = pg.evaluate('() => JSON.stringify([Object.values(localStorage), Object.values(sessionStorage), location.href])'); ok('병원' not in r and 'deputy' not in r, '★ 사유·대리인은 주소·최근 메뉴·작업 탭에 남지 않는다', r[:400])
        say(pg, '사유는 은행 업무'); ok('바꿀까요' in LAST(pg) and pg.evaluate(VAL)['reason'] == '병원 진료', '★ 이미 적힌 사유는 물어보고 바꾼다', LAST(pg)); pg.get_by_role('button', name='바꾸기', exact=True).last.click(); W(pg, 'reason', '은행 업무'); ok(pg.evaluate(VAL)['startDate'] == '2027-01-07', '날짜는 그대로 둔다')
        say(pg, '2/1 연차'); W(pg, 'startDate', '2027-02-01'); v = pg.evaluate(VAL); ok(v['reason'] == '' and v['deputyUid'] == '', '도우미가 채운 글은 쓰던 글로 치지 않는다(새 신청은 새로)', v)
        say(pg, '대리인은 홍길동'); ok('여러 명' in LAST(pg) and pg.locator('.jh-hb__msg').last.locator('.jh-hb__opts .jh-btn').count() == 2, '★ 이름이 같으면 누구인지 묻는다', LAST(pg)); shot(pg, 'pc-deputy-ask'); pg.get_by_role('button', name='홍길동 차장').last.click(); W(pg, 'deputyUid', 'h2'); say(pg, '사유는 집안일'); W(pg, 'reason', '집안일'); v = pg.evaluate(VAL); ok(v['startDate'] == '2027-02-01' and v['deputyUid'] == 'h2', '★ 화면을 연 뒤 이어서 말해도 채워진다', v)
        say(pg, '대리인은 최없음'); ok('찾지 못해' in LAST(pg) and pg.evaluate(VAL)['deputyUid'] == 'h2', '없는 이름은 바꾸지 않는다', LAST(pg)); pg.locator('[data-input=reason]:visible').fill('직접 쓴 사유'); say(pg, '3/2 연차'); ok('쓰시던 내용이 있습니다' in LAST(pg), '직접 쓴 글은 여전히 지킨다', LAST(pg)); pg.context.close()
        pg = fresh('plain'); say(pg, '사유는 병원'); ok('열려 있는 신청서가 없습니다' in LAST(pg), '열린 신청서가 없으면 새로 열지 묻는다', LAST(pg)); pg.get_by_role('button', name='휴가 신청 열기').click(); leave(pg); W(pg, 'reason', '병원'); ok(pg.evaluate(VAL)['startDate'] == '', '누르면 사유를 넣은 채 연다'); pg.context.close()
        pg = fresh('plain', '#/edoc/new/leave?fill=1&start=2027-01-07&end=2027-01-07&deputy=plain&reason=' + q('<img src=x>')); v = leave(pg); ok(v['deputyUid'] == '' and v['reason'] == '<img src=x>' and pg.locator('[data-view="#/edoc/new"] img[src=x]').count() == 0, '★ 본인·없는 사람은 대리인으로 넣지 않고, 꺾쇠는 글자로만', v)
        # ── 다른 결재 문서
        for t, path, want in [('어제 업무일지 ph2 내용은 배관 설치 완료', 'daily', {'date': '2026-12-23', 'pjtId': 'g1', 'todayWork': '배관 설치 완료'}), ('어제 식대 35,000원 지출결의 공통 목적은 현장 방문', 'spend', {'expDate': '2026-12-23', 'category': '식대', 'amount': '35000', 'pjtId': 'common', 'purpose': '현장 방문'}), ('구매품의 1/7 거래처는 가상상사', 'spend', {'dueDate': '2027-01-07', 'vendor': '가상상사'}), ('12/21 출근 8시 퇴근 18시 수정 사유는 깜빡함', 'attend', {'date': '2026-12-21', 'checkIn': '08:00', 'checkOut': '18:00', 'reason': '깜빡함'}), ('영문 재직증명서 2부 은행 제출용', 'cert', {'purpose': '은행 제출용', 'copies': '2', 'language': '영문(English)'}), ('주유 5만원 32.5리터 등록', 'drive', {'amount': '50000', 'liters': '32.5'}), ('퇴직 신청', 'resign', {'leaveKind': '퇴직'})]:
            say(pg, t)
            if '그래도 열기' in pg.locator('.jh-hb__msg').last.inner_text(): pg.get_by_role('button', name='그래도 열기').last.click()
            for k in want: W(pg, k, want[k])
            pg.wait_for_timeout(100); v = pg.evaluate(VAL); ok(H_(pg) == '#/edoc/new/' + path and all(v.get(k) == want[k] for k in want) and saved(pg) == [], '★ 「' + t + '」 → 작성 화면에 채움', [H_(pg), v, LAST(pg)]); shot(pg, 'pc-doc-' + path + '-' + str(len(want)))
        # ── 메뉴·프로젝트 화면
        say(pg, '조직도 열어줘'); pg.wait_for_function('() => location.hash.startsWith("#/company/org")'); ok(True, '★ 「조직도 열어줘」'); h0 = H_(pg); say(pg, '급여명세서 열어줘'); ok(LAST(pg).startswith('권한이 없습니다') and H_(pg) == h0, '★ 직원은 급여명세서 메뉴가 열리지 않는다', LAST(pg)); say(pg, '내 연차 며칠 남았어?'); pg.wait_for_function('() => location.hash === "#/edoc/home"'); ok('내 연차' in LAST(pg), '남은 연차는 전자결재 홈으로', LAST(pg)); pg.context.close()
        pg = fresh('boss'); say(pg, '급여명세서 열어줘'); pg.wait_for_function('() => location.hash.startsWith("#/hr/payslips")'); ok(True, '관리자는 열린다'); say(pg, 'ph2 어제 공사일보'); pg.wait_for_function('() => location.hash.includes("/p4ph2/") && location.hash.includes("2026-12-23")'); ok('report' in H_(pg), '★ 「ph2 어제 공사일보」 → 그날 일보', H_(pg)); shot(pg, 'pc-report'); say(pg, 'ph2 출역'); pg.wait_for_function('() => location.hash.startsWith("#/pjt/p4ph2/attend")'); ok(True, '「ph2 출역」'); pg.context.close()
        # ── 본섭 주소 모양(/app/…): 테섭 표시 없이 같은 창이 뜨고 채워진다
        pg = fresh('plain', url=URL.replace('/portal-test/', '/')); say(pg, '1/7 연차 사유는 병원 진료 대리인은 가나다'); v = leave(pg); W(pg, 'reason', '병원 진료'); ok(v['startDate'] == '2027-01-07' and '테섭' not in pg.locator('.jh-sidebar').inner_text() and saved(pg) == [], '★ 본섭 주소에서도 같은 창이 뜨고 값이 채워진다', v); pg.context.close()
        # ── 폰
        for w, h in [(390, 780), (280, 653)]:
            pg = fresh('staff', '#/home', w, h); g = pg.evaluate('() => { const r = (q) => document.querySelector(q).getBoundingClientRect(); const a = r(".jh-fb__btn"), h = r(".jh-hb__btn"); return [h.left, h.right, a.left, Math.abs(h.bottom - a.bottom)]; }'); ok(g[0] >= 0 and g[1] <= g[2] and g[3] < 3, '폰 ' + str(w) + ': 두 버튼이 겹치지 않고 나란하다', g); shot(pg, 'phone-button-' + str(w))
            pg.locator('[data-hb-toggle]').click(); g = pg.evaluate('() => { const r = document.querySelector(".jh-hb__panel").getBoundingClientRect(); return [r.left, r.right - innerWidth, r.top, document.documentElement.scrollWidth - innerWidth]; }'); ok(g[0] >= 0 and g[1] <= 0 and g[2] >= 0 and g[3] <= 0, '폰 ' + str(w) + ': 창이 화면 안에 들어온다', g); ok(pg.evaluate('document.querySelector(".jh-hb__log").scrollTop') == 0, '폰 ' + str(w) + ': 안내가 첫 줄부터 보인다'); shot(pg, 'phone-open-' + str(w))
            say(pg, '1/7~1/12 연차 사유는 여행 대리인 가나다'); v = leave(pg); ok(v['reason'] == '여행' and v['deputyUid'] == 'kim', '★ 폰 ' + str(w) + ': 사유·대리인', v); ok(v['endDate'] == '2027-01-12' and v['days'] == '4', '★ 폰 ' + str(w) + ': 휴가 미리 채움', v); pg.wait_for_timeout(200); y = pg.evaluate('() => document.querySelector("[data-input=leaveType]").getBoundingClientRect().top'); ok(0 <= y < h * .7, '폰 ' + str(w) + ': 채운 칸이 바로 보이게 내려 준다', y); shot(pg, 'phone-leave-' + str(w))
            say(pg, 'ph2 1/7 10:30 안전교육 일정 등록'); f = sched(pg); ok([f[k] for k in ('sdate', 'sh', 'sm', 'tag', 'text')] == ['2027-01-07', '10', '30', 'edu', '안전교육'] and H_(pg) == '#/pjt/p4ph2/schedule/2027-01-07' and saved(pg) == [], '★ 폰 ' + str(w) + ': 일정 등록 창', [f, H_(pg)]); shot(pg, 'phone-sched-' + str(w)); pg.context.close()
        ok(errs == [], '화면 오류 없음', errs[:5]); b.close()
try: run()
except Exception as e:
    if 'Executable doesn' in str(e): print('SKIP 크로미움 없음 — 건너뜀'); sys.exit(0)
    raise
print('\n' + ('실패 ' + str(fail_n) + '건 / ' if fail_n else '전부 통과 · ') + '통과 ' + str(pass_n) + '건'); sys.exit(1 if fail_n else 0)
