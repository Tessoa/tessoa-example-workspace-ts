// @tessoa/plugin-sdk/web: the library the scripts of a web page import.
//
//   import { tessoa } from "@tessoa/plugin-sdk/web";
//
// tessoa puts a low-level object, `window.tessoaHost`, into every document of
// a web page before the page's own scripts run: `post` and `onMessage` talk to
// the plugin, `request` and `onHost` to tessoa itself (menus, tooltips, the
// log, giving the focus back), and `theme`, `language` and `scale` describe
// the look. This library builds on it:
//
// - the hello the plugin's `onWebReady` waits for, the value tessoa keeps for
//   the page (`tessoa.page.state`, `setState`), and files dropped on the page;
// - the common errands (`tessoa.storage`, `tessoa.net.fetch`, `tessoa.refs`,
//   `tessoa.openUrl`, ...), which the plugin carries out with its own
//   permissions (see index.js);
// - `<t-select>` and `data-tip`, the stand-ins for the native select element
//   and the title attribute, whose pop-ups tessoa draws so that they never
//   cover its own menus.
//
// In a plain browser there is no tessoaHost. Import "@tessoa/plugin-sdk/web-mock"
// before this file and it provides one.

import { binaryChannel, binaryError } from "./binary.js";

let binary = null;
let binaryHandler = null;
const SDK = 1;
const FILES_TYPE = "application/x-tessoa-files";
const MAX_READ_CHUNK = 8 * 1024 * 1024;
const MAX_UPLOAD_BYTES = 1024 * 1024;
const DEFAULT_BINARY_CHUNK = 1024 * 1024;
const DEFAULT_MAX_BINARY_BYTES = 64 * 1024 * 1024;
const BINARY_MESSAGE_TYPE = "tessoa.binary";
const BINARY_RECEIPT_TYPE = "tessoa.binary.ack";
const BINARY_RECEIPT_STATUSES = new Set(["received", "processed", "failed", "cancelled"]);

const userListeners = new Set();
const dropListeners = new Set();
const lifecycleListeners = new Set();
const calls = new Map();
const menus = new Map();
let nextCall = 1;
let nextMenu = 1;
let host = null;
let welcomed = false;
let pageId = null;
let pageState;
let lifecycleSnapshot = null;
let markReady;
const ready = new Promise((resolve) => {
  markReady = resolve;
});

// Files dropped on the page, oldest first: where the drop happened, until the
// references for them arrive from the plugin. The two travel separately (the
// drop event from the browser, the references through tessoa and the
// plugin), so either can come first: a drop waits here for its references,
// and references that come first wait a moment for their drop.
const drops = [];
const dropWaiters = [];

function nextDrop() {
  const now = Date.now();
  while (drops.length && now - drops[0].at > 10000) drops.shift();
  if (drops.length) return Promise.resolve(drops.shift());
  return new Promise((resolve) => {
    const waiter = (d) => {
      clearTimeout(timer);
      resolve(d);
    };
    const timer = setTimeout(() => {
      const i = dropWaiters.indexOf(waiter);
      if (i >= 0) dropWaiters.splice(i, 1);
      resolve(null);
    }, 1000);
    dropWaiters.push(waiter);
  });
}

function need() {
  if (!host) {
    throw new Error("@tessoa/plugin-sdk/web: not inside a tessoa web page (no window.tessoaHost); in a browser, import @tessoa/plugin-sdk/web-mock first");
  }
  return host;
}

function needResources() {
  const h = need();
  if (!h.resources || typeof h.resources.read !== "function" || typeof h.resources.upload !== "function") {
    throw Object.assign(new Error("@tessoa/plugin-sdk/web: this tessoa does not provide tessoaHost.resources"), { kind: "unsupported" });
  }
  return h.resources;
}

function abortError(reason) {
  if (reason instanceof Error) return reason;
  const message = reason !== undefined ? String(reason) : "The operation was aborted.";
  if (typeof DOMException === "function") return new DOMException(message, "AbortError");
  return Object.assign(new Error(message), { name: "AbortError" });
}

function throwIfAborted(signal) {
  if (signal && signal.aborted) throw abortError(signal.reason);
}

function combineSignals(a, b) {
  if (!a) return { signal: b, cleanup() {} };
  if (!b) return { signal: a, cleanup() {} };
  if (a.aborted) return { signal: a, cleanup() {} };
  if (b.aborted) return { signal: b, cleanup() {} };
  const controller = new AbortController();
  const onAbortA = () => controller.abort(a.reason);
  const onAbortB = () => controller.abort(b.reason);
  a.addEventListener("abort", onAbortA, { once: true });
  b.addEventListener("abort", onAbortB, { once: true });
  return {
    signal: controller.signal,
    cleanup() {
      a.removeEventListener("abort", onAbortA);
      b.removeEventListener("abort", onAbortB);
    },
  };
}

function resolveResourceUrl(target, caller) {
  const url = typeof target === "string" ? target : target && typeof target === "object" && typeof target.url === "string" ? target.url : null;
  if (!url) throw new TypeError(`${caller}: pass a URL string or an object with a non-empty url string`);
  return url;
}

function cloneLifecycle(detail) {
  if (!detail || typeof detail !== "object") return null;
  if (typeof detail.reason !== "string" || typeof detail.cause !== "string" || typeof detail.instance !== "string") return null;
  return Object.freeze({ reason: detail.reason, cause: detail.cause, instance: detail.instance });
}

function currentLifecycle() {
  if (lifecycleSnapshot) return lifecycleSnapshot;
  if (host && host.lifecycle) {
    lifecycleSnapshot = cloneLifecycle(host.lifecycle);
    return lifecycleSnapshot;
  }
  return null;
}

// ---- Host resources (bounded binary reads and uploads) ----
async function readResource(target, options) {
  const url = resolveResourceUrl(target, "resources.read");
  const opts = options || {};
  throwIfAborted(opts.signal);
  const readOpts = {};
  if (opts.offset !== undefined) {
    if (!Number.isInteger(opts.offset) || opts.offset < 0) {
      throw new RangeError("resources.read: offset must be a non-negative integer");
    }
    readOpts.offset = opts.offset;
  }
  if (opts.length !== undefined) {
    if (!Number.isInteger(opts.length) || opts.length < 0) {
      throw new RangeError("resources.read: length must be a non-negative integer");
    }
    if (opts.length > MAX_READ_CHUNK) {
      throw Object.assign(new RangeError(`resources.read: length exceeds ${MAX_READ_CHUNK} bytes (8 MiB)`), { kind: "too-large" });
    }
    readOpts.length = opts.length;
  }
  if (opts.signal !== undefined) readOpts.signal = opts.signal;
  const res = needResources();
  const buf = await res.read(url, readOpts);
  throwIfAborted(opts.signal);
  if (!(buf instanceof ArrayBuffer)) {
    throw new TypeError("resources.read: host did not return an ArrayBuffer");
  }
  return buf;
}

async function uploadResource(target, bytes, options) {
  const url = resolveResourceUrl(target, "resources.upload");
  const opts = options || {};
  throwIfAborted(opts.signal);
  if (!(bytes instanceof ArrayBuffer) && !ArrayBuffer.isView(bytes)) {
    throw new TypeError("resources.upload: bytes must be an ArrayBuffer or ArrayBufferView");
  }
  if (bytes.byteLength > MAX_UPLOAD_BYTES) {
    throw Object.assign(new RangeError(`resources.upload: payload exceeds ${MAX_UPLOAD_BYTES} bytes (1 MiB)`), { kind: "too-large" });
  }
  const uploadOpts = opts.signal !== undefined ? { signal: opts.signal } : undefined;
  const res = needResources();
  await res.upload(url, bytes, uploadOpts);
}

/**
 * Convenience helpers over `window.tessoaHost.resources`.
 * Both methods accept either a URL string or `{ url: string }`.
 */
export const resources = Object.freeze({
  /** Read a segment (at most 8 MiB per call) from a host resource URL as an `ArrayBuffer`. */
  read: readResource,
  /** Upload bytes (at most 1 MiB per PUT) to a host upload URL. */
  upload: uploadResource,
});

/**
 * The latest page lifecycle snapshot from `tessoaHost.lifecycle` and
 * `tessoa:lifecycle` events, or `null` when unavailable.
 */
export let lifecycle = null;

/**
 * Subscribe to `tessoa:lifecycle` transitions.
 * Pass `{ immediate: true }` to receive the current snapshot right away when
 * available, and `{ signal }` to unsubscribe automatically on abort.
 * Returns an unsubscribe function.
 */
export function onLifecycle(listener, options) {
  if (typeof listener !== "function") throw new TypeError("onLifecycle: pass a function");
  const opts = options || {};
  const signal = opts.signal;
  if (signal && signal.aborted) return () => {};
  let active = true;
  const unsub = () => {
    if (!active) return;
    active = false;
    lifecycleListeners.delete(listener);
    if (signal) signal.removeEventListener("abort", unsub);
  };
  lifecycleListeners.add(listener);
  if (signal) signal.addEventListener("abort", unsub, { once: true });
  if (opts.immediate) {
    const snap = currentLifecycle();
    if (snap) {
      lifecycle = snap;
      listener(snap);
    }
  }
  return unsub;
}

/**
 * Listen for binary resource announcements posted by the plugin via
 * `tessoa.webHost.post` (or `page.post`).
 *
 * Expected JSON envelope shape (default `type: "tessoa.binary"`):
 * ```json
 * {
 *   "type": "tessoa.binary",
 *   "url": "<temporary resource URL from webHost.postBinary>",
 *   "task": 1,
 *   "size": 262144,
 *   "mime": "application/octet-stream",
 *   "meta": {}
 * }
 * ```
 * Only `type` and `url` are required. `size`, `task`, `mime` and `meta` are
 * optional.
 *
 * Each matching envelope invokes `handler(delivery)` where:
 * - `delivery.read(options?)` fetches the URL in bounded segments (each at most
 *   8 MiB), honours `AbortSignal`, reports cumulative progress via
 *   `onProgress`, and resolves to a standalone `ArrayBuffer` that can be
 *   transferred directly to a `Worker` (`worker.postMessage(buf, [buf])`).
 * - `delivery.ack(status?, details?)` sends a JSON receipt back to the plugin
 *   via `tessoa.send` (default `type: "tessoa.binary.ack"`). Because
 *   `webHost.postBinary` only reports that the host queued the bytes, this
 *   receipt communicates page-side completion:
 *   - `"received"` (default): the page finished reading the bytes from the URL.
 *   - `"processed"`: the page finished processing the payload.
 *   - `"failed"`: reading or processing failed (`details.error` gives the reason).
 *   - `"cancelled"`: reading or processing was cancelled before completion.
 *
 * Returns an unsubscribe function.
 */
export function onBinary(handler, options) {
  if (typeof handler !== "function") throw new TypeError("onBinary: pass a function");
  const opts = options || {};
  if (opts.managed === true) {
    if (opts.signal?.aborted) return () => {};
    if (binaryHandler) throw binaryError("busy");
    binaryHandler = handler;
    let active = true;
    const unsubscribe = () => {
      if (!active) return;
      active = false;
      binaryHandler = null;
      binary?.cancelReceive();
      opts.signal?.removeEventListener("abort", unsubscribe);
    };
    opts.signal?.addEventListener("abort", unsubscribe, { once: true });
    return unsubscribe;
  }
  const expectedType = opts.type === undefined ? BINARY_MESSAGE_TYPE : opts.type;
  const receiptType = opts.receiptType === undefined ? BINARY_RECEIPT_TYPE : opts.receiptType;
  if (typeof expectedType !== "string" || !expectedType || expectedType.startsWith("sdk.")) {
    throw new TypeError('onBinary: type must be a non-empty string that does not start with "sdk."');
  }
  if (typeof receiptType !== "string" || !receiptType || receiptType.startsWith("sdk.")) {
    throw new TypeError('onBinary: receiptType must be a non-empty string that does not start with "sdk."');
  }
  if (opts.chunkSize !== undefined) {
    if (!Number.isInteger(opts.chunkSize) || opts.chunkSize < 1 || opts.chunkSize > MAX_READ_CHUNK) {
      throw new RangeError(`onBinary: chunkSize must be an integer between 1 and ${MAX_READ_CHUNK}`);
    }
  }
  if (opts.maxBytes !== undefined) {
    if (!Number.isInteger(opts.maxBytes) || opts.maxBytes < 0) {
      throw new RangeError("onBinary: maxBytes must be a non-negative integer");
    }
  }
  const subSignal = opts.signal;
  if (subSignal && subSignal.aborted) return () => {};

  const listener = (m) => {
    if (!m || typeof m !== "object" || m.type !== expectedType || typeof m.url !== "string" || !m.url) return;
    const envelope = m;
    const expectedTotal =
      typeof envelope.size === "number" && Number.isInteger(envelope.size) && envelope.size >= 0 ? envelope.size : null;

    const delivery = Object.freeze({
      envelope,
      url: envelope.url,
      task: envelope.task,
      size: expectedTotal === null ? undefined : expectedTotal,
      mime: typeof envelope.mime === "string" ? envelope.mime : undefined,
      meta: envelope.meta,
      async read(readOptions) {
        const ro = readOptions || {};
        const chunkSize = ro.chunkSize !== undefined ? ro.chunkSize : opts.chunkSize !== undefined ? opts.chunkSize : DEFAULT_BINARY_CHUNK;
        if (!Number.isInteger(chunkSize) || chunkSize < 1 || chunkSize > MAX_READ_CHUNK) {
          throw new RangeError(`onBinary.read: chunkSize must be an integer between 1 and ${MAX_READ_CHUNK}`);
        }
        const maxBytes =
          ro.maxBytes !== undefined
            ? ro.maxBytes
            : opts.maxBytes !== undefined
              ? opts.maxBytes
              : expectedTotal !== null
                ? expectedTotal
                : DEFAULT_MAX_BINARY_BYTES;
        if (!Number.isInteger(maxBytes) || maxBytes < 0) {
          throw new RangeError("onBinary.read: maxBytes must be a non-negative integer");
        }
        const progressFn = typeof ro.onProgress === "function" ? ro.onProgress : typeof opts.onProgress === "function" ? opts.onProgress : null;
        const { signal, cleanup } = combineSignals(subSignal, ro.signal);
        try {
          throwIfAborted(signal);
          if (expectedTotal !== null && expectedTotal > maxBytes) {
            throw Object.assign(new RangeError(`onBinary.read: resource size (${expectedTotal}) exceeds maxBytes (${maxBytes})`), {
              kind: "too-large",
            });
          }
          if (expectedTotal === 0) return new ArrayBuffer(0);

          const chunks = [];
          let loaded = 0;
          let chunkCount = 0;
          while (true) {
            throwIfAborted(signal);
            if (expectedTotal !== null && loaded >= expectedTotal) break;
            const limit = expectedTotal !== null ? expectedTotal : maxBytes;
            const remaining = limit - loaded;
            if (remaining <= 0) {
              // Unknown total reached maxBytes: probe 1 byte to distinguish exact EOF from overflow.
              const probe = await readResource(envelope.url, { offset: loaded, length: 1, signal });
              throwIfAborted(signal);
              if (probe.byteLength > 0) {
                throw Object.assign(new RangeError(`onBinary.read: resource exceeds maxBytes (${maxBytes})`), { kind: "too-large" });
              }
              break;
            }
            const requestLen = Math.min(chunkSize, remaining);
            const buf = await readResource(envelope.url, { offset: loaded, length: requestLen, signal });
            throwIfAborted(signal);
            if (buf.byteLength === 0) break;
            if (loaded + buf.byteLength > maxBytes) {
              throw Object.assign(new RangeError(`onBinary.read: resource exceeds maxBytes (${maxBytes})`), { kind: "too-large" });
            }
            chunks.push(buf);
            loaded += buf.byteLength;
            chunkCount += 1;
            if (progressFn) {
              progressFn(
                Object.freeze({
                  loaded,
                  total: expectedTotal,
                  chunks: chunkCount,
                  chunkBytes: buf.byteLength,
                }),
              );
            }
            if (buf.byteLength < requestLen) break;
          }

          if (expectedTotal !== null && loaded !== expectedTotal) {
            throw Object.assign(new Error("onBinary.read: incomplete resource"), { kind: "incomplete" });
          }
          if (chunks.length === 0) return new ArrayBuffer(0);
          if (chunks.length === 1 && chunks[0].byteLength === loaded) return chunks[0];
          const out = new Uint8Array(loaded);
          let at = 0;
          for (const c of chunks) {
            out.set(new Uint8Array(c), at);
            at += c.byteLength;
          }
          return out.buffer;
        } finally {
          cleanup();
        }
      },
      ack(status = "received", details) {
        if (!BINARY_RECEIPT_STATUSES.has(status)) {
          throw new TypeError(`onBinary.ack: status must be one of ${Array.from(BINARY_RECEIPT_STATUSES).join(", ")}`);
        }
        const receipt = { type: receiptType, status, url: envelope.url };
        if (envelope.task !== undefined) receipt.task = envelope.task;
        if (details && typeof details.bytes === "number") receipt.bytes = details.bytes;
        if (details && details.error !== undefined) receipt.error = String(details.error);
        tessoa.send(receipt);
      },
    });

    handler(delivery);
  };

  let active = true;
  const unsub = () => {
    if (!active) return;
    active = false;
    userListeners.delete(listener);
    if (subSignal) subSignal.removeEventListener("abort", unsub);
  };
  userListeners.add(listener);
  if (subSignal) subSignal.addEventListener("abort", unsub, { once: true });
  return unsub;
}

function fire(name, detail) {
  try {
    window.dispatchEvent(new CustomEvent(name, { detail }));
  } catch (_) {
    // No window to tell.
  }
}

function each(set, value) {
  for (const f of Array.from(set)) {
    try {
      f(value);
    } catch (err) {
      setTimeout(() => {
        throw err;
      });
    }
  }
}

function errorFrom(e) {
  const err = new Error(e && e.message ? String(e.message) : "the errand failed");
  if (e && e.name) err.name = String(e.name);
  if (e && e.kind) err.kind = String(e.kind);
  return err;
}

function fromPlugin(m) {
  if (m && typeof m === "object" && typeof m.type === "string" && m.type.startsWith("sdk.")) {
    switch (m.type) {
      case "sdk.binary":
        binary?.message(m);
        return;
      case "sdk.welcome":
        binary?.cancelBinary(true);
        binary = Number.isSafeInteger(m.binary) && m.binary > 0 ? binaryChannel({
          session: m.binary, post: value => need().post(value), receiver: () => binaryHandler, resources,
        }) : null;
        welcomed = true;
        pageId = typeof m.page === "number" ? m.page : null;
        pageState = m.state === undefined ? null : m.state;
        markReady();
        fire("tessoa:ready", null);
        return;
      case "sdk.reply": {
        const c = calls.get(m.id);
        if (!c) return;
        calls.delete(m.id);
        if (m.ok) c.resolve(m.value === undefined ? null : m.value);
        else c.reject(errorFrom(m.error));
        return;
      }
      case "sdk.files-dropped": {
        const files = Array.isArray(m.files) ? m.files : [];
        // The drop this answers is the oldest one still waiting; drops older
        // than ten seconds were never answered (nothing the plugin may read).
        nextDrop().then((at) => {
          const event = { files, x: at ? at.x : null, y: at ? at.y : null, target: at ? at.target : null };
          each(dropListeners, event);
          fire("tessoa:files-dropped", event);
        });
        return;
      }
      default:
        return;
    }
  }
  each(userListeners, m);
}

const defaultPlaybackKeys = Object.freeze({
  Space: "play_pause", MediaPlayPause: "media_key",
  ArrowLeft: "back_5", ArrowRight: "forward_5",
  "Shift+ArrowLeft": "back_30", "Shift+ArrowRight": "forward_30",
  ArrowUp: "volume_up", ArrowDown: "volume_down", KeyM: "mute",
  BracketLeft: "slower", BracketRight: "faster", Backslash: "normal_speed", KeyF: "fullscreen",
  ...Object.fromEntries(Array.from({length:10}, (_,i)=>["Digit"+i,"jump_"+(i*10)])),
});

function mediaAction(event, scope) {
  if (event.defaultPrevented || event.isComposing || event.keyCode === 229) return;
  for (const el of event.composedPath?.() || [event.target]) {
    if (el?.isContentEditable || el?.matches?.("input, textarea, select, button, a[href], [role=textbox], [role=button], [role=slider]")) return;
    if (el === scope) break;
  }
  let code = event.code || event.key;
  if (!code) return;
  if (/^Numpad[0-9]$/.test(code)) code = "Digit" + code.slice(-1);
  if (code === "NumpadEnter") code = "Enter";
  const token = (event.ctrlKey ? "Ctrl+" : "") + (event.shiftKey ? "Shift+" : "")
    + (event.altKey ? "Alt+" : "") + (event.metaKey ? "Super+" : "") + code;
  const keys = host?.playbackKeys || defaultPlaybackKeys;
  return Object.prototype.hasOwnProperty.call(keys,token) ? keys[token] : undefined;
}

// Only listen on the opted-in media surface. Explicitly scoped wrappers let
// custom players include their controls without taking ordinary typing.
function bindMediaKeys(media, { scope = media, onFullscreen, onError } = {}) {
  if (!media || typeof media.play !== "function" || typeof media.pause !== "function" ||
      typeof scope?.addEventListener !== "function" || typeof scope?.removeEventListener !== "function")
    throw new TypeError("bindMediaKeys expects a media element and an optional focusable scope");
  if (onFullscreen !== undefined && typeof onFullscreen !== "function") throw new TypeError("Expected onFullscreen callback");
  if (onError !== undefined && typeof onError !== "function") throw new TypeError("Expected onError callback");
  const addedTabIndex = typeof scope.hasAttribute === "function" && !scope.hasAttribute("tabindex");
  if (addedTabIndex) scope.setAttribute("tabindex","0");
  function report(error) {
    if (onError) onError(error);
    else console.warn("Media shortcut failed", error);
  }
  function keydown(event) {
    const action = mediaAction(event, scope);
    if (!action) return;
    const fs = action === "fullscreen";
    const doc = media.ownerDocument;
    if (fs && !onFullscreen && !doc?.fullscreenElement && typeof media.requestFullscreen !== "function") return;
    event.preventDefault();
    event.stopPropagation();
    if (event.repeat && !/^(back_|forward_|volume_)/.test(action)) return;
    try {
      if (action === "play_pause" || action === "media_key") {
        if (media.paused || media.ended) Promise.resolve(media.play()).catch(report);
        else media.pause();
      } else if (action === "mute") {
        media.muted = !media.muted;
      } else if (action === "volume_up" || action === "volume_down") {
        media.volume = Math.min(1, Math.max(0, media.volume + (action === "volume_up" ? 0.05 : -0.05)));
        media.muted = false;
      } else if (action === "slower" || action === "faster" || action === "normal_speed") {
        media.playbackRate = action === "normal_speed" ? 1
          : Math.min(2, Math.max(0.5, media.playbackRate + (action === "faster" ? 0.25 : -0.25)));
      } else if (fs) {
        const result = onFullscreen ? onFullscreen(media) : doc?.fullscreenElement
          ? doc.exitFullscreen() : media.requestFullscreen();
        Promise.resolve(result).catch(report);
      } else if (Number.isFinite(media.duration) && media.duration > 0) {
        const [verb, n] = action.split("_");
        const time = verb === "jump" ? media.duration * Number(n) / 100
          : media.currentTime + (verb === "back" ? -Number(n) : Number(n));
        if (Number.isFinite(time)) media.currentTime = Math.max(0,Math.min(media.duration,time));
      }
    } catch (e) { report(e); }
  }
  scope.addEventListener("keydown",keydown);
  let listening = true;
  return () => {
    if (!listening) return;
    listening = false;
    scope.removeEventListener("keydown",keydown);
    if (addedTabIndex && scope.getAttribute("tabindex") === "0") scope.removeAttribute("tabindex");
  };
}

const previewActions = new Set();

function previewText(text, max) {
  if (typeof text !== "string" || /[\x00-\x1f\x7f-\x9f\u2028-\u202e\u2066-\u2069]/.test(text) ||
      new TextEncoder().encode(text).byteLength > max) throw new TypeError("Invalid preview toolbar text");
  return text.trim();
}

function setPreviewToolbar({ buttons = [], status = "" } = {}) {
  if (host?.info?.preview !== true || host.info.previewToolbar !== true) return false;
  const instance = host.lifecycle?.instance;
  if (!instance) return false;
  if (!Array.isArray(buttons) || buttons.length > 6) throw new TypeError("Expected at most six preview buttons");
  const ids = new Set();
  const items = buttons.map(({id, label, disabled = false, pressed = false}) => {
    const text = previewText(label, 80);
    if (typeof id !== "string" || !/^[a-zA-Z0-9_.-]{1,64}$/.test(id) || ids.has(id) ||
        !text || typeof disabled !== "boolean" || typeof pressed !== "boolean")
      throw new TypeError("Invalid preview button or duplicate id");
    ids.add(id);
    return {id, label:text, disabled, pressed};
  });
  host.request("preview-toolbar", {instance, buttons:items, status:previewText(status, 256)});
  return true;
}

function fromHost(m) {
  if (m.op === "preview-action" && host?.info?.preview === true && typeof m.id === "string" &&
      m.instance && m.instance === host.lifecycle?.instance) {
    each(previewActions, m.id);
    return;
  }
  if (m.op === "menu-picked" || m.op === "menu-closed") {
    const resolve = menus.get(m.req);
    if (!resolve) return;
    menus.delete(m.req);
    resolve(m.op === "menu-picked" ? String(m.id) : null);
  }
}

function errand(op, args) {
  let h;
  try {
    h = need();
  } catch (e) {
    return Promise.reject(e);
  }
  const id = nextCall++;
  return new Promise((resolve, reject) => {
    calls.set(id, { resolve, reject });
    try {
      h.post({ type: "sdk.call", id, op, args: args || {} });
    } catch (e) {
      calls.delete(id);
      reject(e);
    }
  });
}

// ---- The value tessoa keeps for the page ----
// setState is cheap to call on every keystroke: the newest value goes to the
// plugin at most every 100 ms, and at once when the page is hidden or left.
let stateDue = null;
let stateTimer = null;
function flushState() {
  if (stateTimer !== null) {
    clearTimeout(stateTimer);
    stateTimer = null;
  }
  if (stateDue === null || !host) return;
  const v = stateDue.value;
  stateDue = null;
  host.post({ type: "sdk.state", state: v });
}

function setState(value) {
  const copy = value === undefined ? null : JSON.parse(JSON.stringify(value));
  pageState = copy;
  stateDue = { value: copy };
  if (stateTimer === null) stateTimer = setTimeout(flushState, 100);
}

// ---- Menus and tooltips drawn by tessoa ----
function item(i) {
  const out = { id: String(i.id), label: String(i.label ?? i.id) };
  if (i.disabled) out.disabled = true;
  if (i.danger) out.danger = true;
  if (i.separatorAfter) out.separatorAfter = true;
  if (i.checked) out.checked = true;
  return out;
}

function showMenu(spec) {
  let h;
  try {
    h = need();
  } catch (e) {
    return Promise.reject(e);
  }
  const req = nextMenu++;
  return new Promise((resolve) => {
    menus.set(req, resolve);
    h.request("menu", {
      req,
      x: Number(spec.x) || 0,
      y: Number(spec.y) || 0,
      items: Array.from(spec.items || [], item),
    });
  });
}

function rectOf(target) {
  if (target instanceof Element) {
    const r = target.getBoundingClientRect();
    return [r.left, r.top, r.width, r.height];
  }
  if (Array.isArray(target) && target.length === 4) return target.map(Number);
  if (target && typeof target === "object") return [target.x, target.y, target.width, target.height].map(Number);
  throw new TypeError("tessoa.tip.show: give an element, [x, y, width, height] or a DOMRect");
}

function showTip(target, text) {
  need().request("tip", { rect: rectOf(target), text: String(text) });
}

function hideTip() {
  if (host) host.request("tip-hide");
}

// `data-tip="..."` on any element: tessoa's tooltip, below the element, while
// the pointer is over it. One at a time; it goes when the pointer leaves, a
// button is pressed, a key is pressed or the page scrolls.
let tipOn = null;
function tipOff() {
  if (!tipOn) return;
  tipOn = null;
  hideTip();
}

function installTips() {
  document.addEventListener(
    "pointerover",
    (e) => {
      const el = e.target instanceof Element ? e.target.closest("[data-tip]") : null;
      if (el === tipOn) return;
      tipOff();
      const text = el && el.getAttribute("data-tip");
      if (!el || !text) return;
      tipOn = el;
      showTip(el, text);
    },
    true,
  );
  document.addEventListener(
    "pointerout",
    (e) => {
      if (!tipOn) return;
      const to = e.relatedTarget;
      if (to instanceof Node && tipOn.contains(to)) return;
      tipOff();
    },
    true,
  );
  for (const name of ["pointerdown", "keydown", "wheel"]) document.addEventListener(name, tipOff, true);
  window.addEventListener("scroll", tipOff, true);
  window.addEventListener("blur", tipOff);
}

// ---- Files dropped on the page ----
// tessoa hands the web content no file, only how many there are (the type
// application/x-tessoa-files); the files themselves go to the plugin as
// references, and come back here through sdk.files-dropped. An element with
// `data-drop-files` takes such drops: this file answers its dragover so that
// the drop is allowed, and marks it with the class t-drop-over meanwhile.
function hasFiles(e) {
  const types = e.dataTransfer ? Array.from(e.dataTransfer.types || []) : [];
  return types.includes(FILES_TYPE);
}

function installDrops() {
  let over = null;
  const zoneOf = (e) => (e.target instanceof Element ? e.target.closest("[data-drop-files]") : null);
  const mark = (el) => {
    if (over === el) return;
    if (over) over.classList.remove("t-drop-over");
    over = el;
    if (over) over.classList.add("t-drop-over");
  };
  document.addEventListener("dragover", (e) => {
    if (!hasFiles(e)) return;
    const zone = zoneOf(e);
    mark(zone);
    if (!zone) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
  });
  document.addEventListener("dragleave", (e) => {
    if (over && !(e.relatedTarget instanceof Node && over.contains(e.relatedTarget))) mark(null);
  });
  document.addEventListener("drop", (e) => {
    mark(null);
    if (zoneOf(e) && hasFiles(e)) e.preventDefault();
  });
  // Remember every drop of files, wherever the page handles it: the browser
  // fires drop only where the page allowed it.
  window.addEventListener(
    "drop",
    (e) => {
      if (!hasFiles(e)) return;
      const d = { x: e.clientX, y: e.clientY, target: e.target instanceof Element ? e.target : null, at: Date.now() };
      const waiter = dropWaiters.shift();
      if (waiter) return waiter(d);
      drops.push(d);
      if (drops.length > 64) drops.shift();
    },
    true,
  );
}

// ---- <t-select> ----
// In place of the native select element, whose drop-down is a window of its
// own above tessoa's
// menus. The options are <t-option value="...">Label</t-option> children;
// the list opens as tessoa's menu below the element. Like a select it has value,
// name (it takes part in forms), disabled, and fires input and change.
const SELECT_STYLE = `
:host { display: inline-block; vertical-align: middle; }
:host([hidden]) { display: none; }
button {
  all: unset; box-sizing: border-box; display: flex; align-items: center; gap: 0.5em; width: 100%;
  min-height: 2em; padding: 0 0.6em; cursor: default; white-space: nowrap;
  font: inherit; color: var(--tessoa-text, CanvasText);
  background: var(--tessoa-surface, Canvas);
  border: 1px solid var(--tessoa-border, GrayText);
  border-radius: var(--tessoa-radius, 4px);
}
button:focus-visible { outline: 2px solid var(--tessoa-accent, Highlight); outline-offset: 1px; }
button:disabled { opacity: 0.5; }
.label { flex: 1; overflow: hidden; text-overflow: ellipsis; }
.arrow { width: 0.5em; height: 0.5em; border-right: 1.5px solid currentColor; border-bottom: 1.5px solid currentColor;
  transform: translateY(-0.15em) rotate(45deg); opacity: 0.7; }
`;

function defineSelect() {
  if (typeof customElements === "undefined" || customElements.get("t-select")) return;
  if (!customElements.get("t-option")) customElements.define("t-option", class extends HTMLElement {});

  class TSelect extends HTMLElement {
    static formAssociated = true;

    static get observedAttributes() {
      return ["value", "disabled"];
    }

    constructor() {
      super();
      this._internals = typeof this.attachInternals === "function" ? this.attachInternals() : null;
      this._value = null;
      this._open = false;
      const root = this.attachShadow({ mode: "open", delegatesFocus: true });
      root.innerHTML = `<style>${SELECT_STYLE}</style><button type="button" part="button" role="combobox" aria-haspopup="listbox" aria-expanded="false"><span class="label" part="label"></span><span class="arrow" part="arrow"></span></button>`;
      this._button = root.querySelector("button");
      this._label = root.querySelector(".label");
      this._button.addEventListener("click", () => this.showPicker());
      this._button.addEventListener("keydown", (e) => this._key(e));
      new MutationObserver(() => this._render()).observe(this, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
      });
    }

    connectedCallback() {
      this._render();
    }

    attributeChangedCallback(name) {
      if (name === "value") this._value = this.getAttribute("value");
      this._render();
    }

    /** The options: value, label and whether each is disabled. */
    get options() {
      return Array.from(this.querySelectorAll(":scope > t-option"), (o) => ({
        value: o.hasAttribute("value") ? o.getAttribute("value") : o.textContent.trim(),
        label: o.textContent.trim(),
        disabled: o.hasAttribute("disabled"),
      }));
    }

    get value() {
      const opts = this.options;
      if (this._value !== null && opts.some((o) => o.value === this._value)) return this._value;
      const first = opts.find((o) => !o.disabled) || opts[0];
      return first ? first.value : "";
    }

    set value(v) {
      this._value = String(v);
      this._render();
    }

    get selectedIndex() {
      const v = this.value;
      return this.options.findIndex((o) => o.value === v);
    }

    get disabled() {
      return this.hasAttribute("disabled");
    }

    set disabled(on) {
      this.toggleAttribute("disabled", Boolean(on));
    }

    get name() {
      return this.getAttribute("name");
    }

    get form() {
      return this._internals ? this._internals.form : null;
    }

    /** Open the list, as a click does. */
    showPicker() {
      if (this.disabled || this._open) return;
      const opts = this.options;
      if (!opts.length) return;
      const r = this.getBoundingClientRect();
      const current = this.value;
      this._open = true;
      this._button.setAttribute("aria-expanded", "true");
      showMenu({
        x: r.left,
        y: r.bottom,
        items: opts.map((o, i) => ({ id: `o${i}`, label: o.label || " ", disabled: o.disabled, checked: o.value === current })),
      })
        .then((id) => {
          if (id === null) return;
          const o = opts[Number(id.slice(1))];
          if (o && !o.disabled) this._choose(o.value);
        })
        .catch((e) => setTimeout(() => {
          throw e;
        }))
        .finally(() => {
          this._open = false;
          this._button.setAttribute("aria-expanded", "false");
        });
    }

    _choose(v) {
      if (v === this.value) return;
      this._value = v;
      this._render();
      this.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
      this.dispatchEvent(new Event("change", { bubbles: true }));
    }

    _key(e) {
      if (this.disabled) return;
      const opts = this.options;
      const enabled = opts.filter((o) => !o.disabled);
      const at = enabled.findIndex((o) => o.value === this.value);
      let to = null;
      if (e.key === "Enter" || e.key === " " || e.key === "F4" || (e.altKey && (e.key === "ArrowDown" || e.key === "ArrowUp"))) {
        e.preventDefault();
        this.showPicker();
        return;
      }
      if (e.key === "ArrowDown") to = Math.min(enabled.length - 1, at + 1);
      else if (e.key === "ArrowUp") to = Math.max(0, at - 1);
      else if (e.key === "Home") to = 0;
      else if (e.key === "End") to = enabled.length - 1;
      if (to === null || !enabled[to]) return;
      e.preventDefault();
      this._choose(enabled[to].value);
    }

    _render() {
      const opts = this.options;
      const v = this.value;
      const o = opts.find((x) => x.value === v);
      this._label.textContent = o ? o.label : "";
      this._button.disabled = this.disabled;
      if (this._internals) this._internals.setFormValue(this.name ? v : null);
    }
  }

  customElements.define("t-select", TSelect);
}

function start() {
  host = typeof window !== "undefined" && window.tessoaHost ? window.tessoaHost : null;
  if (host && host.lifecycle) {
    lifecycleSnapshot = cloneLifecycle(host.lifecycle);
    lifecycle = lifecycleSnapshot;
  }
  if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
    window.addEventListener("tessoa:lifecycle", (e) => {
      const snap = cloneLifecycle(e && e.detail);
      if (!snap) return;
      lifecycleSnapshot = snap;
      lifecycle = snap;
      each(lifecycleListeners, snap);
    });
  }
  if (typeof document !== "undefined") {
    defineSelect();
    installTips();
    installDrops();
    window.addEventListener("pagehide", () => {
      binary?.cancelBinary(true);
      binary = null;
      flushState();
    });
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") flushState();
    });
  }
  if (!host) return;
  host.onMessage(fromPlugin);
  host.onHost(fromHost);
  const hello = { type: "sdk.hello", v: SDK };
  if (typeof host.resources?.read === "function" && typeof host.resources.upload === "function") hello.binary = 1;
  host.post(hello);
}

start();

function on(name, f) {
  if (typeof f !== "function") throw new TypeError("tessoa.on: pass a function");
  const events = {
    theme: "tessoa:theme",
    language: "tessoa:language",
    scale: "tessoa:scale",
    ready: "tessoa:ready",
    lifecycle: "tessoa:lifecycle",
  };
  const type = events[name];
  if (!type) throw new TypeError(`tessoa.on: no event ${JSON.stringify(name)}; there are ${Object.keys(events).join(", ")}`);
  const listener = (e) => f(e.detail);
  window.addEventListener(type, listener);
  return () => window.removeEventListener(type, listener);
}

function log(level) {
  return (...parts) => {
    const text = parts.map((p) => (typeof p === "string" ? p : p instanceof Error ? p.stack || String(p) : JSON.stringify(p))).join(" ");
    need().request("log", { level, text });
  };
}

/** Everything a web page needs from tessoa and its plugin. */
export const tessoa = Object.freeze({
  media: Object.freeze({bindKeys: bindMediaKeys}),
  /** Whether the page runs in tessoa (or under web-mock). */
  get available() {
    return host !== null;
  },
  /** The plugin and page kind the page belongs to, and whether the plugin is in development. */
  get info() {
    return host ? host.info : null;
  },
  /** Settles once the plugin has answered the page's hello. */
  ready,
  page: Object.freeze({
    /** The page's id, after `ready`. */
    get id() {
      return pageId;
    },
    /** What tessoa kept for the page: null for a new page, undefined before `ready`. */
    get state() {
      return welcomed ? pageState : undefined;
    },
    /**
     * Keep a value JSON can hold, at most 16 KiB as JSON: tessoa saves it
     * with the session and gives it back after a restart or a reload.
     */
    setState,
  }),
  /** Send a value JSON can hold to the plugin's `onMessage`. */
  send(message) {
    if (message && typeof message === "object" && typeof message.type === "string" && message.type.startsWith("sdk.")) {
      throw new TypeError('tessoa.send: types that start with "sdk." belong to the SDK');
    }
    need().post(message);
  },
  /** Hear what the plugin posts; returns a function that stops listening. */
  onMessage(f) {
    if (typeof f !== "function") throw new TypeError("tessoa.onMessage: pass a function");
    userListeners.add(f);
    return () => userListeners.delete(f);
  },
  postBinary(data, options) {
    return binary?.postBinary(data, options) ?? Promise.reject(binaryError("unsupported"));
  },
  waitBinaryWritable(size, signal) {
    return binary?.waitBinaryWritable(size, signal) ?? Promise.reject(binaryError("unsupported"));
  },
  cancelBinary() {
    binary?.cancelBinary();
  },
  /** Hear binary resource announcements posted by the plugin; returns a function that stops listening. */
  onBinary,
  /** Hear lifecycle transitions; returns a function that stops listening. */
  onLifecycle,
  /** Current page lifecycle snapshot, or null when unavailable. */
  get lifecycle() {
    return currentLifecycle();
  },
  preview: Object.freeze({
    setToolbar: setPreviewToolbar,
    onAction(listener) {
      if (typeof listener !== "function") throw new TypeError("tessoa.preview.onAction: pass a function");
      previewActions.add(listener);
      return () => previewActions.delete(listener);
    },
    /** Ask the host to fall back for this file only. A standalone page keeps showing its own error. */
    unsupported() {
      if (host?.info?.preview !== true) return false;
      const instance = host.lifecycle?.instance;
      if (!instance) return false;
      host.request("preview-unsupported", { instance });
      return true;
    },
  }),
  /** Host resource reads and uploads. */
  resources,
  /**
   * Hear files dropped on an element with `data-drop-files`: `{ files, x, y,
   * target }`, the files as references the errands below can read.
   */
  onFilesDropped(f) {
    if (typeof f !== "function") throw new TypeError("tessoa.onFilesDropped: pass a function");
    dropListeners.add(f);
    return () => dropListeners.delete(f);
  },
  /** Hear "theme", "language", "scale" or "ready"; returns a function that stops listening. */
  on,
  get theme() {
    return host ? host.theme : null;
  },
  get language() {
    return host ? host.language : null;
  },
  get scale() {
    return host ? host.scale : null;
  },
  /** tessoa's menu at a point of the page: resolves to the chosen id, or null. */
  menu: Object.freeze({ show: showMenu }),
  /** tessoa's tooltip below an element or a rectangle of the page. */
  tip: Object.freeze({ show: showTip, hide: hideTip }),
  /** Give the keyboard focus back to tessoa. */
  focusOut() {
    need().request("focus-out");
  },
  /** Lines in tessoa's extensions log. */
  log: Object.freeze({ debug: log("debug"), info: log("info"), warn: log("warn"), error: log("error") }),
  /** The plugin's storage, as text. */
  storage: Object.freeze({
    get: (key) => errand("storage.get", { key }),
    set: (key, value) => errand("storage.set", { key, value: String(value) }),
    remove: (key) => errand("storage.remove", { key }),
    keys: () => errand("storage.keys"),
  }),
  net: Object.freeze({
    /**
     * A request to a website the manifest lists, made by the plugin:
     * resolves to { status, ok, url, headers, body }, the body as text, or as
     * base64 with `as: "base64"`.
     */
    fetch(url, init) {
      const args = Object.assign({}, init || {}, { url: String(url) });
      return errand("net.fetch", args).then((r) =>
        Object.assign(r, {
          text: async () => r.body,
          json: async () => JSON.parse(r.body),
        }),
      );
    },
    /** Fetch through the plugin and resolve to a blob: URL for <img src>. */
    async fetchAsObjectUrl(url, type) {
      const r = await errand("net.fetch", { url: String(url), as: "base64" });
      if (!r.ok) throw Object.assign(new Error(`HTTP ${r.status}`), { kind: "status" });
      const bin = atob(r.body);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const header = (r.headers || []).find((h) => String(h[0]).toLowerCase() === "content-type");
      return URL.createObjectURL(new Blob([bytes], { type: type || (header ? header[1] : "") }));
    },
  }),
  files: Object.freeze({
    /** tessoa's file picker: resolves to [{ ref, name, size, ... }], empty when cancelled. */
    pick: (options) => errand("files.pick", options || {}),
  }),
  refs: Object.freeze({
    info: (refs) => errand("refs.info", { refs: Array.from(refs) }),
    /** A whole referenced file as text (UTF-8), or base64 with as = "base64". */
    read: (ref, as) => errand("refs.read", { ref, as: as === "base64" ? "base64" : "text" }),
  }),
  ui: Object.freeze({
    confirm: (title, body, ok, cancel) => errand("ui.confirm", { title, body, ok, cancel }),
    notify: (title, body) => errand("ui.notify", { title, body }),
  }),
  /** Ask the user, in tessoa, to open a web address in the browser; resolves to whether it was offered. */
  openUrl: (url) => errand("openUrl", { url: String(url) }),
  clipboard: Object.freeze({
    writeText: (text) => errand("clipboard.writeText", { text: String(text) }),
  }),
});
