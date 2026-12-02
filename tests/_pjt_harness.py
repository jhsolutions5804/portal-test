"""PJT 화면 크로미움 시험 공용 준비(정적 서버·가짜 firebase 모듈·페이지 틀) — tests/pjt-closeout.test.py 가 읽어 쓴다.
이력 "이력으로 올리기" 시험(pjt-report-tolog.test.py)에서 떼어 냄(2026-12-02 이력 기능 삭제). 직접 실행하는 시험이 아니다.
공개 저장소이므로 가짜 값만 쓴다."""
import http.server, threading, socketserver, sys, os, json, re
try:
    from playwright.sync_api import sync_playwright
except Exception:
    print('SKIP playwright 없음 — 건너뜀'); sys.exit(0)
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'app')
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(s, *a, **k): super().__init__(*a, directory=ROOT, **k)
    def log_message(s, *a): pass
httpd = socketserver.TCPServer(('127.0.0.1', 0), H); BASE = 'http://127.0.0.1:%d' % httpd.server_address[1]; threading.Thread(target=httpd.serve_forever, daemon=True).start()
VER = open(os.path.join(ROOT, 'modules', 'pjt', 'index.js'), encoding='utf-8').read().split('ui.js?v=')[1].split("'")[0]
DATA = {
    'pjt_registry': {'p1': {'name': '현장1', 'status': 'run', 'createdAt': {'seconds': 1}}, 'p2': {'name': '현장2', 'status': 'run', 'createdAt': {'seconds': 2}, 'participants': {'teams': [], 'members': ['u2']}}},   # p2 = 참여자로 지정된 일반 직원(u2, PJT 권한 없음)만 열 수 있다 → 조회 전용 화면
    'pjt_registry/p2/reports': {'2026-10-16': {'fmt': 2, 'author': '작성자', 'content': '작업', 'headcount': 1, 'manday': 1, 'equip': '', 'note': '조회 전용 계정이 보는 특이사항'}},
    'pjt_registry/p1/reports': {
        '2026-10-16': {'fmt': 2, 'author': '작성자', 'content': '덕트 설치', 'tomorrow': '5층', 'headcount': 3, 'manday': 1, 'equip': '', 'note': '3층 덕트 간섭 발견'},
        '2026-10-15': {'today': '배관 설치', 'count': 2, 'remarks': '4층 개구부 누락', 'author': '옛 작성자'},     # 옛 양식(fmt 없음)
        '2026-10-14': {'fmt': 2, 'author': '작성자', 'content': '작업', 'headcount': 1, 'manday': 1, 'equip': '', 'note': ''},   # 특이사항 없음
    },
}
FAKE_FB = """
const DATA = %s; window.__saved = [];
export const db = {}; export const auth = {}; export const storage = {}; export const functions = {};
export const collection = (d, ...p) => ({ __col: p.join('/') }); export const doc = (d, ...p) => ({ __col: p.slice(0, -1).join('/'), __id: p[p.length - 1] });
export const query = (c) => c; export const orderBy = () => ({}); export const limit = () => ({}); export const where = () => ({}); export const documentId = () => ({});
const mkSnap = (o) => { const docs = Object.entries(o || {}).map(([id, v]) => ({ id, data: () => JSON.parse(JSON.stringify(v)), exists: () => true })); return { docs, size: docs.length, empty: !docs.length, forEach: (f) => docs.forEach(f) }; };
export const getDocs = async (q) => mkSnap(DATA[q.__col]);
export const getDoc = async (r) => { const v = (DATA[r.__col] || {})[r.__id]; return { exists: () => v !== undefined, id: r.__id, data: () => (v === undefined ? undefined : JSON.parse(JSON.stringify(v))) }; };
export const setDoc = async (r, v) => { window.__saved.push({ col: r.__col, id: r.__id }); }; export const addDoc = async () => ({ id: 'n1' }); export const updateDoc = async () => {}; export const deleteDoc = async () => {};
export const writeBatch = () => ({ set() {}, update() {}, delete() {}, commit: async () => {} });
export const serverTimestamp = () => 0; export const deleteField = () => ({}); export const Timestamp = {}; export const arrayUnion = () => ({}); export const arrayRemove = () => ({});
export const httpsCallable = () => async () => ({ data: { ok: true } }); export const onAuthStateChanged = () => {};
export const EmailAuthProvider = {}; export const deleteObject = async () => {}; export const getBlob = async () => new Blob([]); export const getDownloadURL = async () => ''; export const reauthenticateWithCredential = async () => {}; export const sendPasswordResetEmail = async () => {};
export const signInWithEmailAndPassword = async () => {}; export const signInWithCustomToken = async () => {}; export const signOut = async () => {}; export const storageRef = () => ({}); export const updatePassword = async () => {}; export const uploadBytesResumable = () => ({});
""" % json.dumps(DATA)
# 가짜 모듈이 실제 core/firebase.js 의 내보내기와 어긋나면(실제에 이름이 늘었는데 가짜에 없음) 시험이 모듈 로딩 단계에서 조용히 죽는다 — 먼저 대조해 이유를 바로 알린다
_real = open(os.path.join(ROOT, 'core', 'firebase.js'), encoding='utf-8').read()
_names = set(re.findall(r'export (?:const|function|async function) (\w+)', _real))
for _m in re.finditer(r'export\s*\{([^}]*)\}', _real): _names |= {x.strip().split(' as ')[-1].strip() for x in _m.group(1).split(',') if x.strip()}
_missing = sorted(n for n in _names if not re.search(r'export (?:const|function|async function) %s\b' % n, FAKE_FB))
if _missing: print('FAIL 가짜 firebase 모듈에 실제 내보내기가 빠져 있음: %s' % _missing); sys.exit(1)
idx = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
CSS = ''.join('<link rel=stylesheet href="%s/' + x + '">' for x in re.findall(r'href="(theme/[a-z]+\.css)[^"]*"', idx))
PAGE = ("""<!doctype html><meta charset=utf-8>%(css)s<div id=root></div>
<script type=module>import { mountReport } from "%(b)s/modules/pjt/index.js?v=%(v)s"; window.__mount = mountReport; window.__ready = true;</script>""") % {'css': CSS % tuple([BASE] * CSS.count('%s')), 'b': BASE, 'v': VER}
pass_n = fail_n = 0
def ok(c, m):
    global pass_n, fail_n
    if c: pass_n += 1; print('OK ' + m)
    else: fail_n += 1; print('FAIL ' + m)
CALLM = None   # 읽는 쪽이 이 줄 앞까지만 쓴다
