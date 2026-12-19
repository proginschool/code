/* C / C++ Web Worker — Powered by local JSCPP
   Features:
   - Compile validation (`gcc` / `g++`) with local `#include "..."` VFS resolution
   - Interactive `std::cin` (`>>`, `getline`, `get`) AND C `scanf` / `getchar` / `gets`
   - Pure CPU time (excludes interactive wait) + peak variable/array memory accounting */

if (typeof self.window === 'undefined') {
  self.window = self;
}
if (typeof self.document === 'undefined') {
  self.document = {};
}

const JSCPP_LOCAL_URL = '../vendor/JSCPP.es5.min.js';

let jscppLoaded = false;
let origIostreamLoad = null;
let origCstdioLoad = null;
let sharedBuffer = null;
let ctrlArray = null;
let dataArray = null;
let interactiveEof = false;
let currentMode = 'interactive';
let sharedCStdinBuf = '';
let waitDurationMs = 0;
let runtimePatched = false;
let trackedAllocBytes = 0;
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

function ensureJSCPP() {
  if (jscppLoaded && typeof self.JSCPP !== 'undefined') return;
  post('status', { state: 'loading', textKey: 'loadingCpp' });
  importScripts(JSCPP_LOCAL_URL);

  if (typeof self.JSCPP === 'undefined') {
    throw new Error('Failed to initialize C/C++ runtime (JSCPP).');
  }

  if (self.JSCPP.includes) {
    if (self.JSCPP.includes.iostream && !origIostreamLoad) {
      origIostreamLoad = self.JSCPP.includes.iostream.load;
    }
    if (self.JSCPP.includes.cstdio && !origCstdioLoad) {
      origCstdioLoad = self.JSCPP.includes.cstdio.load;
    }
  }

  jscppLoaded = true;
  post('ready', { lang: 'cpp' });
}

function patchRuntimeMemoryAccounting(rt) {
  if (runtimePatched || !rt) return;
  const proto = Object.getPrototypeOf(rt);
  if (!proto || typeof proto.defVar !== 'function') return;

  const origDefVar = proto.defVar;
  proto.defVar = function (name, type, val, ...rest) {
    try {
      if (val && typeof this.getSize === 'function') {
        const sz = this.getSize(val);
        if (Number.isFinite(sz) && sz > 0) trackedAllocBytes += sz;
      } else if (type && typeof this.getSizeByType === 'function') {
        const sz = this.getSizeByType(type);
        if (Number.isFinite(sz) && sz > 0) trackedAllocBytes += sz;
      }
    } catch {
      // ignore internal types (e.g. function pointers / iostream objects)
    }
    return origDefVar.call(this, name, type, val, ...rest);
  };

  runtimePatched = true;
}

function readInteractiveLine() {
  if (interactiveEof) return '';

  if (stdinTransport === 'sab' && ctrlArray && dataArray) {
    const t0 = performance.now();
    Atomics.store(ctrlArray, 0, 0);
    post('stdin_request', { transport: 'sab' });
    Atomics.wait(ctrlArray, 0, 0);
    waitDurationMs += performance.now() - t0;

    const state = Atomics.load(ctrlArray, 0);
    if (state === 2) {
      interactiveEof = true;
      return '';
    }

    const byteLen = Atomics.load(ctrlArray, 1);
    const copy = dataArray.slice(0, byteLen);
    return textDecoder.decode(copy) + '\n';
  }

  if (stdinTransport === 'native' || stdinTransport === 'sw') {
    const reqId = 'cpp_' + Date.now() + '_' + (++stdinSeq);
    const endpoint =
      stdinTransport === 'native'
        ? `../__ide_native_stdin__?id=${encodeURIComponent(reqId)}`
        : `../__ide_sw_stdin__?id=${encodeURIComponent(reqId)}`;

    const t0 = performance.now();
    post('stdin_request', { reqId, transport: stdinTransport });

    try {
      const xhr = new XMLHttpRequest();
      xhr.open('GET', endpoint, false);
      xhr.send();
      waitDurationMs += performance.now() - t0;

      if (xhr.status !== 200) {
        interactiveEof = true;
        return '';
      }
      const parsed = JSON.parse(xhr.responseText || '{}');
      if (parsed.eof) {
        interactiveEof = true;
        return '';
      }
      return String(parsed.value != null ? parsed.value : '') + '\n';
    } catch {
      waitDurationMs += performance.now() - t0;
      interactiveEof = true;
      return '';
    }
  }

  interactiveEof = true;
  return '';
}

/* ---------------- LOCAL #include & <bits/stdc++.h> RESOLVER ---------------- */
function preprocessSource(source, vfsFiles, baseDir, seen = new Set()) {
  // Rewrite #include <bits/stdc++.h> on the exact same line to preserve error line numbers
  let result = source.replace(
    /^[ \t]*#[ \t]*include[ \t]*[<"]bits\/stdc\+\+\.h[>"][ \t]*$/gm,
    '#include <bits_stdcpp>'
  );

  if (!vfsFiles || typeof vfsFiles !== 'object') return result;

  result = result.replace(/^[ \t]*#[ \t]*include[ \t]*"([^"]+)"[ \t]*$/gm, (full, incPath) => {
    const joined = baseDir ? `${baseDir}/${incPath}` : incPath;
    const normalized = joined.replace(/^\.\//, '').replace(/\/+/g, '/');
    const content = vfsFiles[normalized] ?? vfsFiles[incPath];
    if (content === undefined) return full;
    if (seen.has(normalized)) return '';
    seen.add(normalized);
    return preprocessSource(content, vfsFiles, baseDir, seen);
  });

  return result;
}

/* ---------------- INTERACTIVE C++ <iostream> ---------------- */
function ensureTokenBuffer(cinObj) {
  if (currentMode !== 'interactive') return;
  while (!interactiveEof && (!cinObj.v.buf || cinObj.v.buf.trim().length === 0)) {
    const line = readInteractiveLine();
    if (line === '') break;
    cinObj.v.buf = (cinObj.v.buf || '') + line;
  }
}

function ensureAnyBuffer(cinObj) {
  if (currentMode !== 'interactive') return;
  if (!interactiveEof && (!cinObj.v.buf || cinObj.v.buf.length === 0)) {
    const line = readInteractiveLine();
    if (line !== '') {
      cinObj.v.buf = (cinObj.v.buf || '') + line;
    }
  }
}

function wrapHandlerEntries(handlerObj, beforeFn) {
  if (!handlerObj || typeof handlerObj !== 'object') return;
  if (typeof handlerObj.default === 'function') {
    const origDefault = handlerObj.default;
    handlerObj.default = function (rt, cinObj, ...rest) {
      beforeFn(cinObj);
      return origDefault.call(this, rt, cinObj, ...rest);
    };
  }
  if (handlerObj.functions && typeof handlerObj.functions === 'object') {
    for (const key of Object.keys(handlerObj.functions)) {
      const fn = handlerObj.functions[key];
      if (typeof fn === 'function') {
        handlerObj.functions[key] = function (rt, cinObj, ...rest) {
          beforeFn(cinObj);
          return fn.call(this, rt, cinObj, ...rest);
        };
      }
    }
  }
}

function createInteractiveIostreamInclude() {
  return {
    load(rt) {
      patchRuntimeMemoryAccounting(rt);
      const origDrain = rt.config.stdio.drain;
      rt.config.stdio.drain = () => '';
      origIostreamLoad.call(this, rt);
      rt.config.stdio.drain = origDrain;

      const cin = rt.scope[0] && rt.scope[0].variables && rt.scope[0].variables.cin;
      if (!cin) return;

      const sig = rt.getTypeSignature(cin.t);
      const istreamType = rt.types[sig];
      if (!istreamType || !istreamType.handlers) return;

      wrapHandlerEntries(istreamType.handlers['o(>>)'], ensureTokenBuffer);
      wrapHandlerEntries(istreamType.handlers['getline'], ensureAnyBuffer);
      wrapHandlerEntries(istreamType.handlers['get'], ensureAnyBuffer);
    },
  };
}

function createBatchIostreamInclude() {
  return {
    load(rt) {
      patchRuntimeMemoryAccounting(rt);
      origIostreamLoad.call(this, rt);
    },
  };
}

/* ---------------- INTERACTIVE C <stdio.h> / <cstdio> ---------------- */
function ensureCToken() {
  while (!interactiveEof && sharedCStdinBuf.trim().length === 0) {
    const line = readInteractiveLine();
    if (line === '') break;
    sharedCStdinBuf += line;
  }
}

function ensureCAny() {
  if (!interactiveEof && sharedCStdinBuf.length === 0) {
    const line = readInteractiveLine();
    if (line !== '') sharedCStdinBuf += line;
  }
}

function writeCCharArray(rt, ptrArg, str) {
  const target = ptrArg.v.target;
  const pos = ptrArg.v.position || 0;
  for (let i = 0; i < str.length; i++) {
    target[pos + i] = rt.val(rt.charTypeLiteral, str.charCodeAt(i));
  }
  target[pos + str.length] = rt.val(rt.charTypeLiteral, 0);
}

function writeCScalarPointer(rt, ptrArg, value) {
  if (rt.isNormalPointerType(ptrArg)) {
    const wrapped = rt.val(ptrArg.t.targetType, value, true);
    ptrArg.v.target.v = wrapped.v;
  } else if (rt.isArrayType(ptrArg)) {
    const pos = ptrArg.v.position || 0;
    const eleType = ptrArg.t.eleType || rt.intTypeLiteral;
    ptrArg.v.target[pos] = rt.val(eleType, value, true);
  }
}

function replaceGlobalHandler(rt, name, fn) {
  const h =
    rt.types &&
    rt.types.global &&
    rt.types.global.handlers &&
    rt.types.global.handlers[name];
  if (!h || !h.functions) return;
  for (const key of Object.keys(h.functions)) {
    h.functions[key] = fn;
  }
}

function createInteractiveCstdioInclude() {
  return {
    load(rt) {
      patchRuntimeMemoryAccounting(rt);
      const origDrain = rt.config.stdio.drain;
      rt.config.stdio.drain = () => '';
      origCstdioLoad.call(this, rt);
      rt.config.stdio.drain = origDrain;

      const charPtr = rt.normalPointerType(rt.charTypeLiteral);

      replaceGlobalHandler(rt, 'scanf', function (runtime, _this, fmtArg, ...varArgs) {
        const fmt = runtime.getStringFromCharArray(fmtArg);
        const specRegex = /%([*]?)(\d*)([hlL]*)([diuoxXfFeEgGaAcs%])/g;
        let match;
        let argIdx = 0;
        let assigned = 0;

        while ((match = specRegex.exec(fmt)) !== null) {
          const suppress = match[1] === '*';
          const width = match[2] ? parseInt(match[2], 10) : 0;
          const conv = match[4];

          if (conv === '%') {
            sharedCStdinBuf = sharedCStdinBuf.replace(/^\s*%/, '');
            continue;
          }

          if (conv === 'c') {
            const matchStart = match.index;
            if (matchStart > 0 && /\s/.test(fmt[matchStart - 1])) {
              ensureCToken();
              sharedCStdinBuf = sharedCStdinBuf.replace(/^\s+/, '');
            } else {
              ensureCAny();
            }
            if (sharedCStdinBuf.length === 0) break;
            const ch = sharedCStdinBuf.charCodeAt(0);
            sharedCStdinBuf = sharedCStdinBuf.slice(1);
            if (!suppress && argIdx < varArgs.length) {
              writeCScalarPointer(runtime, varArgs[argIdx++], ch);
              assigned++;
            }
            continue;
          }

          ensureCToken();
          sharedCStdinBuf = sharedCStdinBuf.replace(/^\s+/, '');
          if (sharedCStdinBuf.length === 0) break;

          let tokenMatch = null;
          if (conv === 's') {
            const re = width > 0 ? new RegExp(`^\\S{1,${width}}`) : /^\S+/;
            tokenMatch = sharedCStdinBuf.match(re);
            if (!tokenMatch) break;
            sharedCStdinBuf = sharedCStdinBuf.slice(tokenMatch[0].length);
            if (!suppress && argIdx < varArgs.length) {
              writeCCharArray(runtime, varArgs[argIdx++], tokenMatch[0]);
              assigned++;
            }
          } else if ('diuoxX'.includes(conv)) {
            const base = conv === 'x' || conv === 'X' ? 16 : conv === 'o' ? 8 : conv === 'i' ? 0 : 10;
            const re =
              base === 16
                ? /^[-+]?(?:0[xX])?[0-9a-fA-F]+/
                : base === 8
                ? /^[-+]?[0-7]+/
                : /^[-+]?(?:0[xX][0-9a-fA-F]+|0[0-7]*|\d+)/;
            tokenMatch = sharedCStdinBuf.match(re);
            if (!tokenMatch) break;
            const raw = width > 0 ? tokenMatch[0].slice(0, width) : tokenMatch[0];
            sharedCStdinBuf = sharedCStdinBuf.slice(raw.length);
            const parsed = base === 0 ? parseInt(raw) : parseInt(raw, base);
            if (Number.isNaN(parsed)) break;
            if (!suppress && argIdx < varArgs.length) {
              writeCScalarPointer(runtime, varArgs[argIdx++], parsed);
              assigned++;
            }
          } else if ('fFeEgGaA'.includes(conv)) {
            tokenMatch = sharedCStdinBuf.match(/^[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/);
            if (!tokenMatch) break;
            const raw = width > 0 ? tokenMatch[0].slice(0, width) : tokenMatch[0];
            sharedCStdinBuf = sharedCStdinBuf.slice(raw.length);
            const parsed = parseFloat(raw);
            if (Number.isNaN(parsed)) break;
            if (!suppress && argIdx < varArgs.length) {
              writeCScalarPointer(runtime, varArgs[argIdx++], parsed);
              assigned++;
            }
          }
        }

        return runtime.val(runtime.intTypeLiteral, assigned === 0 && interactiveEof ? -1 : assigned);
      });

      replaceGlobalHandler(rt, 'getchar', function (runtime) {
        ensureCAny();
        if (sharedCStdinBuf.length === 0) {
          return runtime.val(runtime.intTypeLiteral, -1);
        }
        const ch = sharedCStdinBuf.charCodeAt(0);
        sharedCStdinBuf = sharedCStdinBuf.slice(1);
        return runtime.val(runtime.intTypeLiteral, ch);
      });

      replaceGlobalHandler(rt, 'gets', function (runtime, _this, bufArg) {
        ensureCAny();
        if (sharedCStdinBuf.length === 0) {
          return runtime.val(charPtr, 0);
        }
        const nl = sharedCStdinBuf.indexOf('\n');
        let line;
        if (nl >= 0) {
          line = sharedCStdinBuf.slice(0, nl).replace(/\r$/, '');
          sharedCStdinBuf = sharedCStdinBuf.slice(nl + 1);
        } else {
          line = sharedCStdinBuf;
          sharedCStdinBuf = '';
        }
        writeCCharArray(runtime, bufArg, line);
        return bufArg;
      });
    },
  };
}

function createBatchCstdioInclude() {
  return {
    load(rt) {
      patchRuntimeMemoryAccounting(rt);
      origCstdioLoad.call(this, rt);
    },
  };
}

function createBitsStdcppInclude() {
  const libs = [
    'iostream',
    'iomanip',
    'cmath',
    'cstdio',
    'cstdlib',
    'cstring',
    'cctype',
    'climits',
    'ctime',
  ];
  return {
    load(rt) {
      patchRuntimeMemoryAccounting(rt);
      for (const lib of libs) {
        if (rt.config && rt.config.includes && rt.config.includes[lib]) {
          rt.include(lib);
        }
      }
    },
  };
}

function buildIncludes(mode) {
  const includes = {};
  if (origIostreamLoad) {
    includes.iostream =
      mode === 'interactive'
        ? createInteractiveIostreamInclude()
        : createBatchIostreamInclude();
  }
  if (origCstdioLoad) {
    const cstdioInc =
      mode === 'interactive'
        ? createInteractiveCstdioInclude()
        : createBatchCstdioInclude();
    includes.cstdio = cstdioInc;
    includes['stdio.h'] = cstdioInc;
  }
  const bitsInc = createBitsStdcppInclude();
  includes.bits_stdcpp = bitsInc;
  includes['bits/stdc++.h'] = bitsInc;
  return includes;
}

function formatCompilerError(err, compilerName, filename) {
  const raw = err && err.message ? err.message : String(err);
  if (/^[^\s:]+:\d+/.test(raw)) {
    return `${compilerName}: ${raw}`;
  }
  const lineMatch = raw.match(/line\s+(\d+)(?:,?\s*col(?:umn)?\s+(\d+))?/i);
  if (lineMatch) {
    const col = lineMatch[2] ? `:${lineMatch[2]}` : '';
    return `${filename}:${lineMatch[1]}${col}: error: ${raw}`;
  }
  return `${compilerName}: ${filename}: error: ${raw}`;
}

self.onmessage = (event) => {
  const msg = event.data || {};
  if (typeof msg !== 'object') return;

  if (msg.type === 'init') {
    if (msg.sab) {
      sharedBuffer = msg.sab;
      ctrlArray = new Int32Array(sharedBuffer, 0, 2);
      dataArray = new Uint8Array(sharedBuffer, 8);
    }
    try {
      ensureJSCPP();
    } catch (err) {
      post('error', { message: err && err.message ? err.message : String(err) });
    }
    return;
  }

  if (msg.type === 'compile') {
    try {
      ensureJSCPP();
      const startTime = performance.now();
      currentMode = 'stdin';
      sharedCStdinBuf = '';

      const expandedCode = preprocessSource(msg.code || '', msg.vfsFiles, msg.cwd || '');
      const config = {
        debug: true,
        stdio: { write() {} },
        includes: buildIncludes('stdin'),
        unsigned_overflow: 'warn',
      };

      self.JSCPP.run(expandedCode, '', config);
      const elapsedMs = Math.round(performance.now() - startTime);
      post('compile_done', {
        ok: true,
        reqId: msg.reqId,
        elapsedMs,
        expandedCode,
      });
    } catch (err) {
      const compiler = msg.compiler || 'g++';
      const filename = msg.filename || 'main.cpp';
      post('compile_done', {
        ok: false,
        reqId: msg.reqId,
        error: formatCompilerError(err, compiler, filename),
      });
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
    sharedCStdinBuf = '';
    waitDurationMs = 0;
    trackedAllocBytes = 0;

    const mode = msg.mode || 'interactive';
    const rawCode = msg.code || '';
    stdinTransport = mode === 'interactive' ? resolveStdinTransport(!!msg.preferNativeStdin) : 'none';

    if (
      mode === 'interactive' &&
      stdinTransport === 'none' &&
      /\b(cin|scanf|getchar|gets|fgets|getline)\b/.test(rawCode)
    ) {
      post('stdin_unsupported', { lang: 'cpp' });
      return;
    }

    try {
      ensureJSCPP();
      post('status', { state: 'running', textKey: 'running' });

      const startTime = performance.now();
      const preparedStdin = msg.stdin || '';
      currentMode = mode;

      const config = {
        stdio: {
          write(chunk) {
            if (chunk !== undefined && chunk !== null && chunk !== '') {
              post('stdout', { text: String(chunk) });
            }
          },
        },
        includes: buildIncludes(mode),
        unsigned_overflow: 'warn',
        maxTimeout: 120000,
      };

      const initialInput = mode === 'interactive' ? '' : preparedStdin;
      const runnableCode = preprocessSource(rawCode, null, '');
      const exitCode = self.JSCPP.run(runnableCode, initialInput, config);
      const cpuMs = Math.max(0, Math.round(performance.now() - startTime - waitDurationMs));

      // Include minimal runtime stack baseline (4 KB) + tracked user variable/array bytes
      const peakMemoryBytes = 4096 + trackedAllocBytes;

      post('done', {
        exitCode: typeof exitCode === 'number' ? exitCode : 0,
        elapsedMs: cpuMs,
        peakMemoryBytes,
      });
    } catch (err) {
      const compiler = msg.compiler || 'g++';
      const filename = msg.filename || 'main.cpp';
      post('error', {
        message: formatCompilerError(err, compiler, filename),
      });
    }
  }
};
