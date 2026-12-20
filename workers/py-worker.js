/* Python Web Worker — Pyodide (CPython WebAssembly)
   Features:
   - Virtual filesystem sync (/root/code) with two-way file creation/edits
   - Full sys.argv / argparse, numpy, pandas, matplotlib inline plots
   - Pure CPU time (excludes interactive stdin wait) + tracemalloc peak memory
   - Native raw CPython tracebacks and SyntaxError protocols */

const PYODIDE_BASE = 'https://cdn.jsdelivr.net/pyodide/v0.27.6/full/';
const WORK_ROOT = '/root/code';

let pyodide = null;
let pyodideLoading = null;
let sharedBuffer = null;
let ctrlArray = null;
let dataArray = null;
let interactiveEof = false;
let waitDurationMs = 0;
let requestsPatched = false;
let stdinTransport = 'none'; // 'sab' | 'native' | 'sw' | 'none'
let stdinSeq = 0;
let activeChannel = 'terminal'; // 'terminal' | 'repl'

const textDecoder = new TextDecoder('utf-8');

function post(type, payload = {}) {
  self.postMessage({ type, channel: activeChannel, ...payload });
}

function probeSyncEndpoint(url) {
  try {
    const xhr = new XMLHttpRequest();
    xhr.open('GET', url, false);
    xhr.send();
    return xhr.status === 200 && String(xhr.responseText || '').trim() === 'ok';
  } catch {
    return false;
  }
}

function resolveStdinTransport(preferNative) {
  if (ctrlArray && dataArray) return 'sab';
  if (preferNative && probeSyncEndpoint('../__ide_native_stdin__?ping=1')) return 'native';
  if (probeSyncEndpoint('../__ide_sw_stdin__?ping=1')) return 'sw';
  return 'none';
}

function readInteractiveLineViaSyncXhr(transport) {
  const reqId = 'py_' + Date.now() + '_' + (++stdinSeq);
  const endpoint =
    transport === 'native'
      ? `../__ide_native_stdin__?id=${encodeURIComponent(reqId)}`
      : `../__ide_sw_stdin__?id=${encodeURIComponent(reqId)}`;

  const t0 = performance.now();
  post('stdin_request', { reqId, transport });

  try {
    const xhr = new XMLHttpRequest();
    xhr.open('GET', endpoint, false);
    xhr.send();
    waitDurationMs += performance.now() - t0;

    if (xhr.status !== 200) {
      interactiveEof = true;
      return null;
    }
    const parsed = JSON.parse(xhr.responseText || '{}');
    if (parsed.eof) {
      interactiveEof = true;
      return null;
    }
    return String(parsed.value != null ? parsed.value : '') + '\n';
  } catch {
    waitDurationMs += performance.now() - t0;
    interactiveEof = true;
    return null;
  }
}

async function ensurePyodide() {
  if (pyodide) return pyodide;
  if (pyodideLoading) return pyodideLoading;

  pyodideLoading = (async () => {
    post('status', { state: 'loading', textKey: 'loadingPython' });
    importScripts(PYODIDE_BASE + 'pyodide.js');
    const instance = await loadPyodide({ indexURL: PYODIDE_BASE });

    instance.globals.set('_js_stdout', (text) => {
      if (text) post('stdout', { text: String(text) });
    });

    instance.globals.set('_js_stderr', (text) => {
      if (!text) return;
      const str = String(text);
      if (/Matplotlib is building the font cache/i.test(str)) {
        post('status', { state: 'loading', textKey: 'loadingPackages', packages: 'matplotlib' });
      } else {
        post('stderr', { text: str });
      }
    });

    instance.globals.set('_js_emit_image', (dataUrl, title = '') => {
      if (dataUrl) post('image', { dataUrl: String(dataUrl), title: title ? String(title) : '' });
    });

    instance.globals.set('_js_read_interactive_line', () => {
      if (interactiveEof) return null;

      if (stdinTransport === 'sab' && ctrlArray && dataArray) {
        const t0 = performance.now();
        Atomics.store(ctrlArray, 0, 0);
        post('stdin_request', { transport: 'sab' });
        Atomics.wait(ctrlArray, 0, 0);
        waitDurationMs += performance.now() - t0;

        const state = Atomics.load(ctrlArray, 0);
        if (state === 2) {
          interactiveEof = true;
          return null;
        }

        const byteLen = Atomics.load(ctrlArray, 1);
        const copy = dataArray.slice(0, byteLen);
        return textDecoder.decode(copy) + '\n';
      }

      if (stdinTransport === 'native' || stdinTransport === 'sw') {
        return readInteractiveLineViaSyncXhr(stdinTransport);
      }

      interactiveEof = true;
      return null;
    });

    instance.runPython(`
import sys
import io
import os
import json
import base64
import shutil
import builtins
import codeop
import linecache
import pydoc
import traceback
import tracemalloc

WORK_ROOT = "${WORK_ROOT}"

class _StreamOut:
    def __init__(self, cb):
        self._cb = cb
    def write(self, s):
        if s:
            self._cb(s)
        return len(s)
    def flush(self):
        pass
    def isatty(self):
        return True

class _InteractiveStdin:
    def __init__(self):
        self._buf = ""
        self._eof = False

    def readline(self, size=-1):
        if self._buf:
            if size is not None and size >= 0:
                res = self._buf[:size]
                self._buf = self._buf[size:]
                return res
            res = self._buf
            self._buf = ""
            return res

        if self._eof:
            return ""

        line = _js_read_interactive_line()
        if line is None:
            self._eof = True
            return ""

        if size is not None and size >= 0 and len(line) > size:
            self._buf = line[size:]
            return line[:size]
        return line

    def read(self, size=-1):
        if size is None or size < 0:
            chunks = []
            while True:
                line = self.readline()
                if not line:
                    break
                chunks.append(line)
            return "".join(chunks)
        out = []
        remaining = size
        while remaining > 0:
            chunk = self.readline(remaining)
            if not chunk:
                break
            out.append(chunk)
            remaining -= len(chunk)
        return "".join(out)

    def __iter__(self):
        return self

    def __next__(self):
        line = self.readline()
        if not line:
            raise StopIteration
        return line

    def isatty(self):
        return True

_IMAGE_MIME = {
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".bmp": "image/bmp",
    ".gif": "image/gif",
}

def _setup_matplotlib_hook():
    if "matplotlib" not in sys.modules:
        try:
            import matplotlib
            matplotlib.use("Agg")
        except Exception:
            return
    try:
        import matplotlib.pyplot as plt
        if not getattr(plt.show, "_proginschool_patched", False):
            def _custom_show(*args, **kwargs):
                for num in plt.get_fignums():
                    fig = plt.figure(num)
                    buf = io.BytesIO()
                    fig.savefig(buf, format="png", dpi=180, bbox_inches="tight", facecolor="white")
                    buf.seek(0)
                    b64 = base64.b64encode(buf.read()).decode("ascii")
                    _js_emit_image("data:image/png;base64," + b64, "")
                plt.close("all")
            _custom_show._proginschool_patched = True
            plt.show = _custom_show
    except Exception:
        pass

def _setup_pillow_hook():
    try:
        from PIL import Image
        if not getattr(Image.Image.show, "_proginschool_patched", False):
            def _custom_pil_show(self, title=None):
                buf = io.BytesIO()
                img = self
                if img.mode not in ("RGB", "RGBA", "L", "LA", "P"):
                    img = img.convert("RGBA")
                img.save(buf, format="PNG")
                b64 = base64.b64encode(buf.getvalue()).decode("ascii")
                _js_emit_image("data:image/png;base64," + b64, str(title) if title else "")
            _custom_pil_show._proginschool_patched = True
            Image.Image.show = _custom_pil_show
    except Exception:
        pass

def _setup_opencv_hook():
    try:
        import cv2
        if not getattr(cv2.imshow, "_proginschool_patched", False):
            def _custom_cv2_imshow(winname, mat):
                ok, encoded = cv2.imencode(".png", mat)
                if ok:
                    b64 = base64.b64encode(encoded.tobytes()).decode("ascii")
                    _js_emit_image("data:image/png;base64," + b64, str(winname) if winname else "")
            _custom_cv2_imshow._proginschool_patched = True
            cv2.imshow = _custom_cv2_imshow
            cv2.waitKey = lambda delay=0: -1
            cv2.destroyAllWindows = lambda: None
            cv2.destroyWindow = lambda name=None: None
    except Exception:
        pass

def _setup_graphics_hooks(gfx_flags):
    flags = set(gfx_flags or [])
    if "matplotlib" in flags or "skimage" in flags or "matplotlib" in sys.modules:
        _setup_matplotlib_hook()
    if "pillow" in flags or "PIL" in sys.modules or "PIL.Image" in sys.modules:
        _setup_pillow_hook()
    if "opencv" in flags or "cv2" in sys.modules:
        _setup_opencv_hook()

def _sync_vfs_in(vfs_json, cwd_rel):
    data = json.loads(vfs_json)
    files = data.get("files", {})
    dirs = data.get("dirs", [])

    if os.path.exists(WORK_ROOT):
        shutil.rmtree(WORK_ROOT, ignore_errors=True)
    os.makedirs(WORK_ROOT, exist_ok=True)

    for d in dirs:
        clean_d = d.strip("/")
        if clean_d:
            os.makedirs(os.path.join(WORK_ROOT, clean_d), exist_ok=True)

    for rel_path, content in files.items():
        clean_p = rel_path.strip("/")
        if not clean_p:
            continue
        full = os.path.join(WORK_ROOT, clean_p)
        os.makedirs(os.path.dirname(full), exist_ok=True)
        if isinstance(content, str) and content.startswith("data:image/") and ";base64," in content:
            try:
                raw_b64 = content.split(";base64,", 1)[1]
                with open(full, "wb") as f:
                    f.write(base64.b64decode(raw_b64))
            except Exception:
                pass
        else:
            with open(full, "w", encoding="utf-8") as f:
                f.write(content)

    target_cwd = os.path.join(WORK_ROOT, cwd_rel.strip("/")) if cwd_rel else WORK_ROOT
    os.makedirs(target_cwd, exist_ok=True)
    os.chdir(target_cwd)
    if WORK_ROOT not in sys.path:
        sys.path.insert(0, WORK_ROOT)
    if target_cwd not in sys.path:
        sys.path.insert(0, target_cwd)
    linecache.clearcache()

def _sync_vfs_out():
    files = {}
    dirs = []
    max_text_bytes = 512 * 1024  # 512 KB cap per synced text file
    max_img_bytes = 2 * 1024 * 1024  # 2 MB cap per synced image file
    for root, dirnames, filenames in os.walk(WORK_ROOT):
        dirnames[:] = [d for d in dirnames if d != "__pycache__"]
        rel_root = os.path.relpath(root, WORK_ROOT).replace("\\\\", "/")
        if rel_root != ".":
            dirs.append(rel_root)
        for fname in filenames:
            if fname.endswith(".pyc"):
                continue
            full = os.path.join(root, fname)
            rel_path = fname if rel_root == "." else f"{rel_root}/{fname}"
            ext = os.path.splitext(fname)[1].lower()
            try:
                fsize = os.path.getsize(full)
                if ext in _IMAGE_MIME:
                    if fsize <= max_img_bytes:
                        with open(full, "rb") as f:
                            b64 = base64.b64encode(f.read()).decode("ascii")
                        files[rel_path] = f"data:{_IMAGE_MIME[ext]};base64,{b64}"
                elif fsize <= max_text_bytes:
                    with open(full, "r", encoding="utf-8") as f:
                        files[rel_path] = f.read()
            except Exception:
                pass
    return json.dumps({"files": files, "dirs": dirs})

def _run_user_code(source_code, filename, argv_list, mode, prepared_stdin, gfx_flags, vfs_json, cwd_rel):
    orig_stdout = sys.stdout
    orig_stderr = sys.stderr
    orig_stdin = sys.stdin
    orig_argv = list(sys.argv)
    orig_input = builtins.input

    _sync_vfs_in(vfs_json, cwd_rel)

    sys.stdout = _StreamOut(_js_stdout)
    sys.stderr = _StreamOut(_js_stderr)
    sys.argv = list(argv_list) if argv_list else [filename]

    if mode == "interactive":
        sys.stdin = _InteractiveStdin()
    else:
        sys.stdin = io.StringIO(prepared_stdin or "")

    def _custom_input(prompt=""):
        if prompt:
            sys.stdout.write(str(prompt))
            sys.stdout.flush()
        line = sys.stdin.readline()
        if line == "":
            raise EOFError("EOF when reading a line")
        return line.rstrip("\\r\\n")

    builtins.input = _custom_input

    _setup_graphics_hooks(gfx_flags)

    exit_code = 0
    peak_bytes = 0
    tracemalloc.start()
    try:
        compiled = compile(source_code, filename, "exec")
        exec(compiled, {"__name__": "__main__", "__file__": filename})
    except SystemExit as e:
        if e.code is None:
            exit_code = 0
        elif isinstance(e.code, int):
            exit_code = e.code
        else:
            sys.stderr.write(str(e.code) + "\\n")
            exit_code = 1
    except SyntaxError as exc:
        formatted = "".join(traceback.format_exception_only(type(exc), exc))
        sys.stderr.write(formatted)
        exit_code = 1
    except BaseException as exc:
        tb_list = traceback.extract_tb(exc.__traceback__)
        start_idx = 0
        for idx, frame in enumerate(tb_list):
            if frame.filename == filename or frame.filename.startswith(WORK_ROOT):
                start_idx = idx
                break
        relevant_frames = tb_list[start_idx:]
        if relevant_frames:
            formatted = "Traceback (most recent call last):\\n"
            formatted += "".join(traceback.format_list(relevant_frames))
            formatted += "".join(traceback.format_exception_only(type(exc), exc))
        else:
            formatted = "".join(traceback.format_exception(type(exc), exc, exc.__traceback__))
        sys.stderr.write(formatted)
        exit_code = 1
    finally:
        try:
            _, peak_bytes = tracemalloc.get_traced_memory()
        except Exception:
            peak_bytes = 0
        tracemalloc.stop()

        if "matplotlib.pyplot" in sys.modules:
            try:
                import matplotlib.pyplot as plt
                if plt.get_fignums():
                    _setup_matplotlib_hook()
                    plt.show()
            except Exception:
                pass

        sys.stdout = orig_stdout
        sys.stderr = orig_stderr
        sys.stdin = orig_stdin
        sys.argv = orig_argv
        builtins.input = orig_input

    vfs_out = _sync_vfs_out()
    return json.dumps({"exitCode": exit_code, "peakMemoryBytes": peak_bytes, "vfs": json.loads(vfs_out)})

# ---------------- INTERACTIVE PYTHON REPL (codeop) ----------------
_repl_ns = {"__name__": "__main__", "__doc__": None, "__package__": None}
_repl_buf = []
_repl_compiler = codeop.CommandCompiler()

def _repl_get_version():
    return sys.version.split()[0]

def _repl_reset():
    global _repl_ns, _repl_buf
    _repl_ns = {"__name__": "__main__", "__doc__": None, "__package__": None}
    _repl_buf = []
    if "matplotlib.pyplot" in sys.modules:
        try:
            import matplotlib.pyplot as plt
            plt.close("all")
        except Exception:
            pass
    return _repl_get_version()

def _repl_cancel_buf():
    global _repl_buf
    _repl_buf = []

def _repl_candidate_source(line):
    return "\\n".join(_repl_buf + [line])

def _repl_push(line, gfx_flags, vfs_json, cwd_rel):
    global _repl_buf, _repl_ns
    orig_stdout = sys.stdout
    orig_stderr = sys.stderr
    orig_stdin = sys.stdin
    orig_input = builtins.input
    orig_displayhook = sys.displayhook
    orig_help = getattr(builtins, "help", None)

    if len(_repl_buf) == 0 and line.strip() == "":
        return json.dumps({"more": False, "exitCode": 0, "reset": False, "vfs": None})

    # Pressing Enter on an auto-indented blank line (only spaces) finishes a compound block cleanly
    effective_line = "" if (len(_repl_buf) > 0 and line.strip() == "") else line
    _repl_buf.append(effective_line)
    source = "\\n".join(_repl_buf)

    sys.stdout = _StreamOut(_js_stdout)
    sys.stderr = _StreamOut(_js_stderr)

    try:
        try:
            code_obj = _repl_compiler(source, "<stdin>", "single")
        except (OverflowError, SyntaxError, ValueError) as exc:
            _repl_buf = []
            formatted = "".join(traceback.format_exception_only(type(exc), exc))
            sys.stderr.write(formatted)
            return json.dumps({"more": False, "exitCode": 1, "reset": False, "vfs": None})

        if code_obj is None:
            return json.dumps({"more": True, "exitCode": 0, "reset": False, "vfs": None})

        _repl_buf = []
        _sync_vfs_in(vfs_json, cwd_rel)
        sys.stdin = _InteractiveStdin()

        def _custom_input(prompt=""):
            if prompt:
                sys.stdout.write(str(prompt))
                sys.stdout.flush()
            in_line = sys.stdin.readline()
            if in_line == "":
                raise EOFError("EOF when reading a line")
            return in_line.rstrip("\\r\\n")

        def _is_mpl_artist(obj):
            if "matplotlib" not in sys.modules:
                return False
            try:
                from matplotlib.artist import Artist
                from matplotlib.container import Container
                if isinstance(obj, (Artist, Container)):
                    return True
                if isinstance(obj, (list, tuple)) and len(obj) > 0 and all(isinstance(x, (Artist, Container)) for x in obj):
                    return True
            except Exception:
                pass
            return False

        def _repl_displayhook(val):
            if val is not None:
                _repl_ns["_"] = val
                builtins._ = val
                if not _is_mpl_artist(val):
                    sys.stdout.write(repr(val) + "\\n")

        def _repl_help(obj=None):
            if obj is None:
                sys.stdout.write("Use help(object) to inspect a Python object, function, or module.\\n")
                return
            try:
                sys.stdout.write(pydoc.plain(pydoc.render_doc(obj)) + "\\n")
            except Exception as err:
                sys.stderr.write(str(err) + "\\n")

        builtins.input = _custom_input
        sys.displayhook = _repl_displayhook
        builtins.help = _repl_help

        _setup_graphics_hooks(gfx_flags)

        exit_code = 0
        was_reset = False
        try:
            exec(code_obj, _repl_ns)
        except SystemExit:
            _repl_reset()
            was_reset = True
            exit_code = 0
        except BaseException as exc:
            tb_list = traceback.extract_tb(exc.__traceback__)
            start_idx = 0
            for idx, frame in enumerate(tb_list):
                if frame.filename == "<stdin>" or frame.filename.startswith(WORK_ROOT):
                    start_idx = idx
                    break
            relevant_frames = tb_list[start_idx:]
            if relevant_frames:
                formatted = "Traceback (most recent call last):\\n"
                formatted += "".join(traceback.format_list(relevant_frames))
                formatted += "".join(traceback.format_exception_only(type(exc), exc))
            else:
                formatted = "".join(traceback.format_exception(type(exc), exc, exc.__traceback__))
            sys.stderr.write(formatted)
            exit_code = 1

        # In interactive Console (REPL), do NOT auto-flush matplotlib figures after each line:
        # plt.plot / plt.xlabel / plt.ylabel accumulate on the active figure until plt.show() is called.
        vfs_out = json.loads(_sync_vfs_out())
        return json.dumps({"more": False, "exitCode": exit_code, "reset": was_reset, "vfs": vfs_out})
    finally:
        sys.stdout = orig_stdout
        sys.stderr = orig_stderr
        sys.stdin = orig_stdin
        builtins.input = orig_input
        sys.displayhook = orig_displayhook
        if orig_help is not None:
            builtins.help = orig_help
`);

    pyodide = instance;
    const pyVersion = instance.runPython('_repl_get_version()');
    post('ready', { lang: 'python', pyVersion: String(pyVersion || '3.12.7') });
    return instance;
  })();

  try {
    return await pyodideLoading;
  } catch (err) {
    pyodideLoading = null;
    throw err;
  }
}

async function ensureRequestsPatched(py) {
  if (requestsPatched) return;

  post('status', { state: 'loading', textKey: 'loadingPackages', packages: 'requests' });

  await py.loadPackage(['requests', 'micropip']);

  // Try official pyodide-http first; fall back to synchronous Worker XMLHttpRequest adapter if PyPI is unavailable
  await py.runPythonAsync(`
try:
    import micropip
    await micropip.install("pyodide-http")
    import pyodide_http
    pyodide_http.patch_all()
except Exception:
    import requests
    from requests.adapters import BaseAdapter
    from requests.models import Response
    from requests.structures import CaseInsensitiveDict
    from js import XMLHttpRequest

    class _WorkerXHRAdapter(BaseAdapter):
        def send(self, request, stream=False, timeout=None, verify=True, cert=None, proxies=None):
            xhr = XMLHttpRequest.new()
            xhr.open(request.method or "GET", request.url, False)
            xhr.responseType = "arraybuffer"
            forbidden = {"user-agent", "accept-encoding", "connection", "content-length", "host"}
            for k, v in (request.headers or {}).items():
                if k.lower() not in forbidden:
                    try:
                        xhr.setRequestHeader(k, str(v))
                    except Exception:
                        pass
            body = request.body
            if isinstance(body, bytes):
                body = body.decode("utf-8", errors="replace")
            try:
                xhr.send(body if body is not None else None)
            except Exception as exc:
                raise requests.exceptions.ConnectionError(str(exc), request=request)
            resp = Response()
            resp.status_code = int(xhr.status)
            resp.reason = str(xhr.statusText or "")
            resp.url = str(xhr.responseURL or request.url)
            resp.request = request
            raw_headers = CaseInsensitiveDict()
            for line in str(xhr.getAllResponseHeaders() or "").splitlines():
                if ":" in line:
                    hk, hv = line.split(":", 1)
                    raw_headers[hk.strip()] = hv.strip()
            resp.headers = raw_headers
            if xhr.response is not None:
                resp._content = bytes(xhr.response.to_py())
            else:
                resp._content = b""
            return resp

        def close(self):
            pass

    _orig_session_init = requests.Session.__init__
    def _patched_session_init(self, *args, **kwargs):
        _orig_session_init(self, *args, **kwargs)
        adapter = _WorkerXHRAdapter()
        self.mount("http://", adapter)
        self.mount("https://", adapter)
    requests.Session.__init__ = _patched_session_init
`);

  requestsPatched = true;
}

const IMPORT_TO_PYODIDE_PKG = {
  numpy: 'numpy',
  pandas: 'pandas',
  matplotlib: 'matplotlib',
  scipy: 'scipy',
  sympy: 'sympy',
  PIL: 'pillow',
  pillow: 'pillow',
  cv2: 'opencv-python',
  skimage: 'scikit-image',
  'scikit-image': 'scikit-image',
  imageio: 'imageio',
  sklearn: 'scikit-learn',
  'scikit-learn': 'scikit-learn',
  networkx: 'networkx',
  mpmath: 'mpmath',
  pytest: 'pytest',
  pytz: 'pytz',
};

async function preloadImportsIfNeeded(py, code) {
  const usesRequests = /\b(?:import|from)\s+requests\b/.test(code);
  const pkgSet = new Set();

  if (/\b(?:import|from)\s+numpy\b/.test(code)) pkgSet.add('numpy');
  if (/\b(?:import|from)\s+pandas\b/.test(code)) pkgSet.add('pandas');
  if (/\b(?:import|from)\s+matplotlib\b/.test(code)) pkgSet.add('matplotlib');
  if (/\b(?:import|from)\s+PIL\b/.test(code)) pkgSet.add('pillow');
  if (/\b(?:import|from)\s+cv2\b/.test(code)) pkgSet.add('opencv-python');
  if (/\b(?:import|from)\s+skimage\b/.test(code)) {
    pkgSet.add('scikit-image');
    pkgSet.add('matplotlib');
  }
  if (/\b(?:import|from)\s+imageio\b/.test(code)) pkgSet.add('imageio');
  if (/\b(?:import|from)\s+scipy\b/.test(code)) pkgSet.add('scipy');

  try {
    const detected = py.pyodide_py.code.find_imports(code).toJs();
    for (const imp of detected) {
      const mapped = IMPORT_TO_PYODIDE_PKG[imp];
      if (mapped) pkgSet.add(mapped);
    }
  } catch {
    // Syntax errors handled by compile()
  }

  if (usesRequests) {
    await ensureRequestsPatched(py);
  }

  const pkgs = Array.from(pkgSet);
  if (pkgs.length > 0) {
    const missing = pkgs.filter((pkgName) => !py.loadedPackages || !py.loadedPackages[pkgName]);
    if (missing.length > 0) {
      post('status', { state: 'loading', textKey: 'loadingPackages', packages: missing.join(', ') });
      await py.loadPackage(missing);
    }
    try {
      await py.loadPackagesFromImports(code);
    } catch {
      // ignore local project modules not in Pyodide registry
    }
  }

  const gfxFlags = [];
  if (pkgSet.has('matplotlib')) gfxFlags.push('matplotlib');
  if (pkgSet.has('pillow')) gfxFlags.push('pillow');
  if (pkgSet.has('opencv-python')) gfxFlags.push('opencv');
  if (pkgSet.has('scikit-image')) gfxFlags.push('skimage');
  return gfxFlags;
}

self.onmessage = async (event) => {
  const msg = event.data || {};

  if (msg.type === 'init') {
    if (msg.sab) {
      sharedBuffer = msg.sab;
      ctrlArray = new Int32Array(sharedBuffer, 0, 2);
      dataArray = new Uint8Array(sharedBuffer, 8);
    }
    try {
      await ensurePyodide();
    } catch (err) {
      post('error', { message: err && err.message ? err.message : String(err) });
    }
    return;
  }

  if (msg.type === 'run') {
    activeChannel = 'terminal';
    if (msg.sab) {
      sharedBuffer = msg.sab;
      ctrlArray = new Int32Array(sharedBuffer, 0, 2);
      dataArray = new Uint8Array(sharedBuffer, 8);
    }
    interactiveEof = false;
    waitDurationMs = 0;

    const code = msg.code || '';
    const mode = msg.mode || 'interactive';
    stdinTransport = mode === 'interactive' ? resolveStdinTransport(!!msg.preferNativeStdin) : 'none';

    if (mode === 'interactive' && stdinTransport === 'none' && /\binput\s*\(|sys\.stdin\b/.test(code)) {
      post('stdin_unsupported', { lang: 'python' });
      return;
    }

    try {
      const py = await ensurePyodide();
      const filename = msg.filename || 'main.py';
      const argv = Array.isArray(msg.argv) && msg.argv.length > 0 ? msg.argv : [filename];
      const vfsJson = JSON.stringify(msg.vfs || { files: {}, dirs: [] });
      const cwdRel = msg.cwd || '';

      const gfxFlags = await preloadImportsIfNeeded(py, code);

      post('status', { state: 'running', textKey: 'running' });
      const startTime = performance.now();

      const runner = py.globals.get('_run_user_code');
      const pyArgv = py.toPy(argv);
      const pyGfx = py.toPy(gfxFlags);
      let rawResult = '';
      try {
        rawResult = runner(
          code,
          filename,
          pyArgv,
          mode,
          msg.stdin || '',
          pyGfx,
          vfsJson,
          cwdRel
        );
      } finally {
        pyGfx.destroy();
        pyArgv.destroy();
        runner.destroy();
      }

      const cpuMs = Math.max(0, Math.round(performance.now() - startTime - waitDurationMs));
      const parsed = JSON.parse(rawResult);
      post('done', {
        exitCode: parsed.exitCode,
        elapsedMs: cpuMs,
        peakMemoryBytes: parsed.peakMemoryBytes || 0,
        vfs: parsed.vfs || null,
      });
    } catch (err) {
      post('error', { message: err && err.message ? err.message : String(err) });
    }
    return;
  }

  if (msg.type === 'repl_eval') {
    activeChannel = 'repl';
    if (msg.sab) {
      sharedBuffer = msg.sab;
      ctrlArray = new Int32Array(sharedBuffer, 0, 2);
      dataArray = new Uint8Array(sharedBuffer, 8);
    }
    interactiveEof = false;
    waitDurationMs = 0;
    stdinTransport = resolveStdinTransport(!!msg.preferNativeStdin);

    try {
      const py = await ensurePyodide();
      const line = typeof msg.line === 'string' ? msg.line : '';
      const vfsJson = JSON.stringify(msg.vfs || { files: {}, dirs: [] });
      const cwdRel = msg.cwd || '';

      const peekFn = py.globals.get('_repl_candidate_source');
      let candidateSource = line;
      try {
        candidateSource = String(peekFn(line) || line);
      } finally {
        peekFn.destroy();
      }

      const gfxFlags = await preloadImportsIfNeeded(py, candidateSource);

      post('status', { state: 'running', textKey: 'running' });
      const startTime = performance.now();

      const pushFn = py.globals.get('_repl_push');
      const pyGfx = py.toPy(gfxFlags);
      let rawResult = '';
      try {
        rawResult = pushFn(line, pyGfx, vfsJson, cwdRel);
      } finally {
        pyGfx.destroy();
        pushFn.destroy();
      }

      const cpuMs = Math.max(0, Math.round(performance.now() - startTime - waitDurationMs));
      const parsed = JSON.parse(rawResult);
      const pyVersion = String(py.runPython('_repl_get_version()') || '3.12.7');

      post('repl_done', {
        more: !!parsed.more,
        exitCode: parsed.exitCode || 0,
        reset: !!parsed.reset,
        elapsedMs: cpuMs,
        vfs: parsed.vfs || null,
        pyVersion,
      });
    } catch (err) {
      post('repl_error', { message: err && err.message ? err.message : String(err) });
    }
    return;
  }

  if (msg.type === 'repl_reset') {
    activeChannel = 'repl';
    try {
      const py = await ensurePyodide();
      const pyVersion = String(py.runPython('_repl_reset()') || '3.12.7');
      post('repl_reset_done', { pyVersion });
    } catch (err) {
      post('repl_error', { message: err && err.message ? err.message : String(err) });
    }
    return;
  }

  if (msg.type === 'repl_cancel') {
    activeChannel = 'repl';
    if (pyodide) {
      try {
        pyodide.runPython('_repl_cancel_buf()');
      } catch {
        // ignore
      }
    }
    post('repl_cancel_done');
  }
};
