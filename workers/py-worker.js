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

const textDecoder = new TextDecoder('utf-8');

function post(type, payload = {}) {
  self.postMessage({ type, ...payload });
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

    instance.globals.set('_js_emit_image', (dataUrl) => {
      if (dataUrl) post('image', { dataUrl: String(dataUrl) });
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
import linecache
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
                    fig.savefig(buf, format="png", dpi=130, bbox_inches="tight")
                    buf.seek(0)
                    b64 = base64.b64encode(buf.read()).decode("ascii")
                    _js_emit_image("data:image/png;base64," + b64)
                plt.close("all")
            _custom_show._proginschool_patched = True
            plt.show = _custom_show
    except Exception:
        pass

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
    max_file_bytes = 512 * 1024  # 512 KB cap per synced text file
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
            try:
                if os.path.getsize(full) <= max_file_bytes:
                    with open(full, "r", encoding="utf-8") as f:
                        files[rel_path] = f.read()
            except Exception:
                pass
    return json.dumps({"files": files, "dirs": dirs})

def _run_user_code(source_code, filename, argv_list, mode, prepared_stdin, has_mpl, vfs_json, cwd_rel):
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

    if has_mpl:
        _setup_matplotlib_hook()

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
`);

    pyodide = instance;
    post('ready', { lang: 'python' });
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

async function preloadImportsIfNeeded(py, code) {
  const usesRequests = /\b(?:import|from)\s+requests\b/.test(code);
  const pkgHints = [];
  if (/\b(?:import|from)\s+numpy\b/.test(code)) pkgHints.push('numpy');
  if (/\b(?:import|from)\s+pandas\b/.test(code)) pkgHints.push('pandas');
  if (/\b(?:import|from)\s+matplotlib\b/.test(code)) pkgHints.push('matplotlib');

  try {
    const detected = py.pyodide_py.code.find_imports(code).toJs();
    const knownExtra = new Set([
      'numpy', 'pandas', 'matplotlib', 'scipy', 'sympy', 'PIL', 'pillow',
      'scikit-learn', 'sklearn', 'networkx', 'mpmath', 'pytest', 'pytz',
    ]);
    for (const imp of detected) {
      if (knownExtra.has(imp) && !pkgHints.includes(imp)) {
        pkgHints.push(imp);
      }
    }
  } catch {
    // Syntax errors handled by compile()
  }

  if (usesRequests) {
    await ensureRequestsPatched(py);
  }

  if (pkgHints.length > 0) {
    const missing = pkgHints.filter((p) => {
      const modName = p === 'sklearn' ? 'scikit-learn' : p === 'PIL' ? 'pillow' : p;
      return !py.loadedPackages || !py.loadedPackages[modName];
    });
    if (missing.length > 0) {
      post('status', { state: 'loading', textKey: 'loadingPackages', packages: missing.join(', ') });
    }
    await py.loadPackagesFromImports(code);
  }

  return /\b(?:import|from)\s+matplotlib\b/.test(code);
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

      const hasMpl = await preloadImportsIfNeeded(py, code);

      post('status', { state: 'running', textKey: 'running' });
      const startTime = performance.now();

      const runner = py.globals.get('_run_user_code');
      const pyArgv = py.toPy(argv);
      let rawResult = '';
      try {
        rawResult = runner(
          code,
          filename,
          pyArgv,
          mode,
          msg.stdin || '',
          hasMpl,
          vfsJson,
          cwdRel
        );
      } finally {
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
  }
};
