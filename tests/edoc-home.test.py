"""전자결재 개편(2026-12-24) — 실제 크로미움에서 실제 셸·메뉴 틀·화면을 열고 눌러 본다. 서버(core/firebase.js)만 가짜이며, 조회 조건(where)과 승인·반려(edocAct)는 흉내 낸다.
보는 것: 메뉴 6개, 홈에서 승인·반려 뒤 다음 문서로 이어지는지, 달력이 그대로 있는지, PC 에서 페이지가 내려가지 않는지, 직원이 남의 문서를 못 보는지, 폰 순서.
공개 저장소이므로 가짜 값만 쓴다. 크로미움이 없으면 건너뛴다."""
import os, sys, json, datetime
_here = os.path.dirname(os.path.abspath(__file__)); _path = os.path.join(_here, '_pjt_harness.py')
_src = open(_path, encoding='utf-8').read().split('\n'); _end = next(i for i, l in enumerate(_src) if l.startswith('CALLM = '))
_ns = {'__name__': 'prefix'}; exec(compile('\n'.join(_src[:_end]).replace('__file__', repr(_path)), 'prefix', 'exec'), _ns)
sync_playwright = _ns['sync_playwright']; BASE = _ns['BASE']; V = _ns['VER']; CSS = _ns['CSS'] % tuple([BASE] * _ns['CSS'].count('%s')); FB = _ns['FAKE_FB']
pass_n = fail_n = 0
def ok(c, m, got=None):
    global pass_n, fail_n
    if c: pass_n += 1; print('OK ' + m)
    else: fail_n += 1; print('FAIL ' + m + ('' if got is None else ' — 실제: ' + json.dumps(got, ensure_ascii=False)))
NOW = datetime.datetime(2026, 12, 24, 5, 0, tzinfo=datetime.timezone.utc)   # 목요일 14시(한국)
D = lambda n: str((NOW - datetime.timedelta(n)).date()); S = lambda n: {'seconds': int((NOW - datetime.timedelta(n)).timestamp())}
P = {'u1': ('가대표', '대표', '경영'), 'u5': ('나직원', '과장', '공무'), 'u6': ('다직원', '대리', '설계')}
def line(uid, done): return [{'role': '작성', 'uid': uid, 'name': P[uid][0], 'status': 'done'}, {'role': '결재', 'uid': 'u1', 'name': P['u1'][0], 'rank': '대표', 'status': 'approved' if done else 'pending'}]
def doc(uid, n, st, **x): return dict(authorUid=uid, authorName=P[uid][0], authorDept=P[uid][2], status=st, createdAt=S(n), date=D(n), approvalLine=line(uid, st in ('approved', 'posted')), viewerUids=['u1'], **x)
DATA = {'edoc_' + k: {} for k in ('daily', 'leave', 'resign', 'cert', 'purchase', 'expense', 'attend', 'drive')}
for n in (0, 1, 2, 3, 6, 7, 8): DATA['edoc_daily']['a%d' % n] = doc('u5', n, 'pending' if n < 3 else 'approved', todayWork='배관 점검 %d' % n, pjtName='가상현장')
for n in (1, 3, 6, 7): DATA['edoc_daily']['b%d' % n] = doc('u6', n, 'pending' if n < 3 else 'approved', todayWork='도면 검토 %d' % n, pjtName='가상현장')
DATA['edoc_purchase']['p1'] = doc('u6', 4, 'pending', vendor='가상상사', purpose='안전용품', item='안전모', qty=1, unitPrice=1000)
DATA['edoc_leave']['l1'] = doc('u6', 9, 'posted', leaveType='연차', startDate=D(2), endDate=D(2), days=1, reason='개인')
DATA['edoc_leave']['l2'] = doc('u6', 9, 'approved', leaveType='연차', startDate=D(-10), endDate=D(-10), days=1, reason='개인')
DATA['portal_users'] = {k: {'name': v[0], 'rank': v[1], 'dept': v[2], 'status': 'approved', 'empNo': k, 'admin': k == 'u1'} for k, v in P.items()}
DATA['edoc_settings'] = {'policy': {'required': ['u1'], 'proxy': []}, 'guides': {}, 'vehicles': {'list': []}}
def rep(a, b):
    global FB
    assert FB.count(a) == 1, a; FB = FB.replace(a, b)
rep('window.__saved = [];', 'window.__saved = []; window.__acts = []; for (const k of Object.keys(DATA)) if (k.startsWith("edoc_")) delete DATA[k]; Object.assign(DATA, ' + json.dumps(DATA, ensure_ascii=False) + ');')
rep('export const query = (c) => c;', 'export const query = (c, ...w) => ({ __col: c.__col, __w: w.filter((x) => x && x.f) });')
rep('export const where = () => ({});', "export const where = (f, op, v) => ({ f, op, v });")
rep('export const getDocs = async (q) => mkSnap(DATA[q.__col]);', "export const getDocs = async (q) => mkSnap(Object.fromEntries(Object.entries(DATA[q.__col] || {}).filter(([, d]) => (q.__w || []).every((w) => (w.op === 'array-contains' ? (d[w.f] || []).includes(w.v) : w.op === '==' ? d[w.f] === w.v : true)))));")
rep('export const httpsCallable = () => async () => ({ data: { ok: true } });', """export const httpsCallable = (f, name) => async (p) => {
  if (name !== 'edocAct') return { data: { ok: true } }; window.__acts.push(p); if (window.__fail) throw Object.assign(new Error(window.__fail), { code: 'failed-precondition' });
  const col = DATA['edoc_' + (p.type || p.dtype || p.docType)] || {}; const d = col[p.id || p.docId]; const op = p.action || p.act; if (d) { if (op === 'approve') { d.status = 'approved'; d.approvalLine[1].status = 'approved'; } if (op === 'reject') { d.status = 'rejected'; d.approvalLine[1].status = 'rejected'; d.rejectReason = p.reason || p.comment || ''; } }
  return { data: { ok: true, status: d && d.status } }; };""")
PAGE = '<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width">' + CSS + '''<div id=jh-root></div><script type=module>
import { MODULES } from "BASE/modules/index.js?v=VER"; import { renderShell } from "BASE/core/shell.js?v=VER"; import { workTabs } from "BASE/core/worktabs.js?v=VER"; import { parseHash, onChange } from "BASE/core/router.js?v=VER";
const me = JSON.parse(decodeURIComponent(location.search.slice(1))); const mods = MODULES.map((m) => Object.assign({ mount: m.mount }, m.manifest)).filter((m) => !m.perm || m.perm(me));
const shell = renderShell(document.getElementById('jh-root'), me, mods.filter((m) => m.nav !== false), { onLogout() {} }); workTabs.attach(document.getElementById('jh-worktabs')); const views = new Map();
const go = () => { const r = parseHash(); const mod = mods.find((m) => m.id === r.module); if (!mod) return; shell.showKeep(false); shell.setActive(mod.id); shell.setTitle(mod.title, mod.defaultHash); const k = r.module + '/' + (['new', 'edit', 'home', 'admin'].includes(r.segs[0]) ? r.segs[0] : 'box'); const full = location.hash;
  if (innerWidth > 899) { let v = views.get(k); if (!v) { v = shell.newView(k); views.set(k, v); } shell.showView(v); if (v.__h === full) return; v.__h = full; v.className = 'jh-main'; mod.mount(v, r, { me, setBadge() {} }); } else { shell.main.className = 'jh-main'; mod.mount(shell.main, r, { me, setBadge() {} }); } };
onChange(go); go(); window.__ready = true;
</script>'''.replace('BASE', BASE).replace('VER', V)
BOSS = {'admin': True, 'uid': 'u1', 'name': '가대표', 'rank': '대표', 'dept': '경영', 'perms': {}}
STAFF = {'admin': False, 'uid': 'u5', 'name': '나직원', 'rank': '과장', 'dept': '공무', 'perms': {'edoc': True}}
SCROLL = '[document.scrollingElement.scrollHeight - innerHeight, document.scrollingElement.scrollWidth - innerWidth]'
SPILL = """(() => { const V = [...document.querySelectorAll('.jh-main')].find((x) => !x.hidden && x.offsetWidth); const out = []; V.querySelectorAll('.jh-card, .eh-cal, .jh-plan__kpi, [data-do]').forEach((e) => { const r = e.getBoundingClientRect(); if (!r.width) return; if (r.right > innerWidth + 1 || r.left < -1 || (innerWidth > 899 && !e.closest('.jh-admin') && r.bottom > innerHeight + 1)) out.push([e.className, Math.round(r.left), Math.round(r.right), Math.round(r.bottom)]); }); return out; })()"""
def main():
    with sync_playwright() as p:
        b = p.chromium.launch(); errs = []
        def opened(hash_, w, h, me=BOSS, mode=None):
            c = b.new_context(viewport={'width': w, 'height': h}, timezone_id='Asia/Seoul'); pg = c.new_page(); pg.clock.set_fixed_time(NOW); pg.set_default_timeout(8000)
            pg.on('pageerror', lambda e: errs.append(str(e)))
            if mode: pg.add_init_script("localStorage.setItem('jh-menu-test-v2', %s)" % json.dumps(mode))
            pg.route('**/core/firebase.js*', lambda r: r.fulfill(status=200, content_type='text/javascript', body=FB)); pg.route('**/x.html*', lambda r: r.fulfill(status=200, content_type='text/html', body=PAGE))
            pg.goto(BASE + '/portal-test/x.html?' + json.dumps(me) + hash_); pg.wait_for_function('window.__ready'); return pg
        try:
            pg = opened('#/edoc/home', 1836, 900); pg.wait_for_selector('#eh-doc .jh-detail')
            title = lambda: pg.inner_text('#eh-doc .jh-detail__title'); sel = lambda: pg.get_attribute('#eh-list .is-selected', 'data-open'); num = lambda: pg.inner_text('[data-eh-kpi=todo] strong').split()[0]
            menu = pg.eval_on_selector_all('.jh-sidenav a, .jh-sidenav [data-href], [data-trial-source] a', 'e => [...new Set(e.map((x) => x.textContent.trim()))]')
            ok(menu == ['전자결재 홈', '내 문서', '전체 문서', '투입 확인', '내 이력서', '설정'], '★ 메뉴 6개', menu)
            box = pg.evaluate("['eh-list','eh-cal','eh-doc'].map((i) => { const r = document.getElementById(i).getBoundingClientRect(); return [r.left, r.right, r.top, r.bottom].map(Math.round); })")
            ok(box[0][1] <= box[1][0] and box[1][1] <= box[2][0] and len({x[2] for x in box}) == 1 and len({x[3] for x in box}) == 1, '★ 목록 | 달력 | 문서가 같은 높이로 나란히', box)
            ok(num() == '5' and pg.locator('#eh-list [data-open]').count() == 5, '결재할 문서 5건', num())
            search = pg.locator('[data-eh-find] input')
            search.fill('나직원'); search.press('Enter')
            ok(pg.locator('#eh-list [data-open]').count() == 3, '작성자 검색')
            search.fill('해당없음'); search.press('Enter')
            ok(not pg.locator('#eh-list [data-open]').count() and not pg.locator('#eh-doc [data-do]').count(), '빈 검색 결과에 결재 버튼 없음')
            pg.locator('[data-eh-clear]').click()
            ok(pg.locator('#eh-list [data-open]').count() == 5, '검색 해제')
            cal0 = pg.inner_text('#eh-cal'); ok('일지 2/2' in cal0 and '결재 대기' in cal0 and '연차 다직원' in cal0 and '작성 전 1' in cal0, '달력에 업무일지 작성 수·결재 대기·연차', cal0[-300:])
            a = sel(); pg.click('#eh-doc [data-do=approve]'); pg.click('[data-ok]'); pg.wait_for_function("a => { const e = document.querySelector('#eh-list .is-selected'); return e && e.dataset.open !== a; }", arg=a); pg.wait_for_function("document.querySelector('[data-eh-kpi=todo] strong').textContent.trim().startsWith('4')")
            ok(sel() != a and pg.locator('#eh-cal .jh-cal__day').count() >= 35 and '#/edoc/home' in pg.url, '★ 승인하면 다음 문서로 이어지고 달력·홈은 그대로', [a, sel(), pg.url])
            r = sel(); pg.click('#eh-doc [data-do=reject]'); pg.fill('#jh-confirm-reason', '금액을 다시 적어 주세요'); pg.click('[data-ok]'); pg.wait_for_function("document.querySelector('[data-eh-kpi=todo] strong').textContent.trim().startsWith('3')")
            acts = pg.evaluate('window.__acts'); ok(len(acts) == 2 and sel() != r and '금액을 다시' in json.dumps(acts, ensure_ascii=False), '★ 반려(사유)도 홈에서 끝나고 다음 문서로', acts)
            pg.evaluate("window.__fail = '문서 상태가 바뀌었습니다.'"); x = sel(); pg.click('#eh-doc [data-do=approve]'); pg.click('[data-ok]'); pg.wait_for_timeout(400); ok(num() == '3' and sel() == x and pg.locator('#eh-doc [data-do=approve]').is_enabled(), '서버가 거절하면 그 문서에 머물고 다시 누를 수 있다', [num(), sel()]); pg.evaluate('window.__fail = null')
            day = pg.locator('#eh-cal [data-eh-day="%s"]' % D(3)).first; day.click(); pg.wait_for_selector('.eh-dayhead'); t = pg.inner_text('#eh-list')
            ok('12월 21일 (월)' in t and pg.locator('#eh-list [data-open]').count() == 2 and pg.locator('#eh-cal .jh-cal__day').count() >= 35, '★ 날짜를 누르면 왼쪽만 그날 문서로', t[:120])
            pg.click('.eh-dayhead [data-eh-list]'); pg.click('[data-eh-period=two]'); ok(pg.locator('#eh-cal .jh-cal__day').count() == 14 and pg.locator('#eh-doc .jh-detail').count() == 1, '2주 보기로 바꿔도 문서 칸은 그대로')
            pg.click('[data-eh-period=month]'); pg.locator('#eh-list [data-bulk-all]').check(); n = pg.inner_text('[data-bulk-run]'); pg.click('[data-bulk-run]'); pg.click('[data-ok]'); pg.wait_for_function("+document.querySelector('[data-eh-kpi=todo] strong').textContent.trim().split(' ')[0].replace(/\\D/g,'') < 2")
            ok(n.startswith(('2건', '3건')), '업무일지 일괄 승인도 홈에서', n); pg.context.close()
            for w, h in ((1836, 900), (1366, 768), (1180, 768), (930, 700)):
                for mode in ('D', 'original'):
                    for hs in ('#/edoc/home', '#/edoc/box?tab=mine', '#/edoc/box?tab=all', '#/edoc/new', '#/edoc/new/daily', '#/edoc/new/spend', '#/edoc/admin'):
                        if (w, mode) != (1836, 'D') and hs in ('#/edoc/new', '#/edoc/admin') : continue
                        pg = opened(hs, w, h, BOSS, mode); pg.wait_for_selector('.eh-home, .eb-wrap .jh-split__detail > *, .jh-compose, .jh-newdoc, .jh-admin__cols'); pg.wait_for_timeout(150); got = pg.evaluate('[' + SCROLL + ',' + SPILL + ']'); ok(got[0] == [0, 0] and not got[1], '페이지 스크롤·잘림 없음 %dx%d %s %s' % (w, h, mode, hs), got); pg.context.close()
            pg = opened('#/edoc/doc/purchase/p1', 1366, 768); pg.wait_for_selector('#eh-doc .jh-detail__title'); pg.wait_for_function("document.querySelector('#eh-doc').textContent.includes('가상상사')"); ok('home' in pg.url and pg.locator('#eh-doc [data-do=approve]').count() == 1, '★ 알림에서 온 문서는 홈에서 바로 열리고 결재할 수 있다', pg.url); pg.context.close()
            pg = opened('#/edoc/box?tab=all', 1366, 768); pg.wait_for_selector('.eb-wrap .jh-detail__title'); pg.select_option('.jh-filters select >> nth=1', D(0)[:7]); pg.locator('.eb-wrap [data-rows] [data-open]').nth(2).click(); k = pg.locator('.eb-wrap [data-rows] [data-open]').nth(2).get_attribute('data-open'); pg.wait_for_function("k => document.querySelector('.eb-wrap .is-selected')?.dataset.open === k", arg=k); ok(pg.locator('.eb-wrap .jh-detail').count() == 1, '전체 문서: 달로 찾고 문서를 고르면 옆 칸에 내용'); pg.context.close()
            pg = opened('#/edoc/home', 1366, 768, STAFF); pg.wait_for_selector('#eh-doc .jh-detail'); t = pg.inner_text('.eh-home'); menu = pg.eval_on_selector_all('.jh-sidenav a, [data-trial-source] a', 'e => [...new Set(e.map((x) => x.textContent.trim()))]')
            ok('도면 검토' not in t and '가상상사' not in t and '일지 2/2' not in t and '일지 작성' in t and '설정' not in menu and '게시 문서' in menu, '★ 직원 홈: 본인 문서만, 남의 작성 여부는 보이지 않는다', menu)
            pg.click('#eh-cal [data-eh-day="%s"]' % D(1)); pg.wait_for_selector('.eh-dayhead'); keys = pg.eval_on_selector_all('#eh-list [data-open]', 'e => e.map((x) => x.dataset.open)'); ok(keys == ['daily/a1'], '★ 직원이 날짜를 눌러도 본인 문서만', keys); pg.context.close()
            pg = opened('#/edoc/box?tab=all', 1366, 768, STAFF); pg.wait_for_selector('.eb-wrap [data-rows] [data-open]'); keys = pg.eval_on_selector_all('.eb-wrap [data-rows] [data-open]', 'e => e.map((x) => x.dataset.open)'); ok(keys == ['leave/l1'], '★ 직원의 게시 문서: 게시된 문서만', keys); pg.context.close()
            pg = opened('#/edoc/home', 390, 844); pg.wait_for_selector('#eh-list [data-open]'); ys = pg.evaluate("['#eh-kpis','#eh-list','#eh-cal'].map((s) => document.querySelector(s).getBoundingClientRect().top)"); got = pg.evaluate('[document.scrollingElement.scrollWidth - innerWidth,' + SPILL + ']'); ok(ys == sorted(ys) and got[0] <= 0 and not got[1] and pg.locator('#eh-doc').count() == 0, '★ 폰: 카드 → 결재할 문서 → 달력 순서, 옆으로 넘치지 않는다', [ys, got])
            pg.click('#eh-cal [data-eh-day="%s"]' % D(3)); pg.wait_for_selector('.jh-dialog__body .eh-daylist'); ok(pg.locator('.eh-daylist .jh-docrow').count() == 2, '폰: 날짜를 누르면 그날 문서가 팝업으로'); pg.locator('.jh-dialog__actions .jh-btn').last.click()
            k = pg.locator('#eh-list [data-open]').first.get_attribute('data-open'); pg.locator('#eh-list [data-open]').first.click(); pg.wait_for_selector('[data-do=approve]'); u = pg.url; pg.click('[data-do=approve]'); pg.click('[data-ok]'); pg.wait_for_function("u => location.href !== u && document.querySelector('[data-do=approve]')", arg=u); ok(k in u and '/doc/' in pg.url and k not in pg.url, '★ 폰: 문서를 눌러 승인하면 다음 문서로', [u[-20:], pg.url[-20:]]); pg.context.close()
        except Exception as e: ok(False, '시험이 중단됨 → ' + str(e)[:700])
        ok(not errs, '화면 오류 없음', errs[:5]); b.close()
main(); print('\n%s %d건 통과%s' % ('실패' if fail_n else '전부 통과', pass_n, ' / 실패 %d건' % fail_n if fail_n else '')); sys.exit(1 if fail_n else 0)
