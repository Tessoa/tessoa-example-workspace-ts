// Shared by defineWebPage and /web. The JSON bridge carries only control
// frames. A host-owned task holds at most one chunk until its receipt.
const CHUNK = 1 << 20;
const LIMIT = 8 * CHUNK;
const QUEUE = 4;
const WAITERS = 8;
const TYPE = "sdk.binary";
// Keep managed tasks away from the small positive IDs most plugins allocate.
// Never turn a number supplied by web content into a host task.
let nextTask = Number.MAX_SAFE_INTEGER;

export function binaryError(kind) {
  return Object.assign(new Error("Binary transfer: " + kind), { kind, name: kind === "cancelled" ? "AbortError" : "Error" });
}

function reason(error) {
  const kind = error?.kind || error?.message;
  return ["quota", "busy", "too-large", "unsupported", "timeout", "cancelled"].includes(kind) ? kind : "failed";
}

function checkedSize(size) {
  if (!Number.isSafeInteger(size) || size < 0) throw new TypeError("Expected a byte length");
  if (size > LIMIT) throw binaryError("too-large");
}

function checkTimeout(ms) {
  if (!Number.isInteger(ms) || ms < 1000 || ms > 120000) throw new RangeError("timeoutMs must be 1000 to 120000");
}

function listen(signal, cancel) {
  if (!signal) return () => {};
  if (signal.aborted) throw binaryError("cancelled");
  signal.addEventListener("abort", cancel, { once: true });
  return () => signal.removeEventListener("abort", cancel);
}

// One ordered lane per direction per page. Only a sender queues full
// messages. A receiver accepts the next message after processing this one.
export function binaryChannel({ session, post, host, resources, receiver }) {
  const outgoing = host ? "down" : "up";
  const incoming = host ? "up" : "down";
  const queue = [];
  const waiters = new Set();
  let active = null;
  let receiving = null;
  let used = 0;
  let next = 1;
  let last = 0;
  let closed = false;

  function room(size) {
    return queue.length < QUEUE && used + size <= LIMIT;
  }

  function notify() {
    for (const w of waiters) {
      if (!room(w.size)) continue;
      waiters.delete(w);
      w.unlisten();
      w.resolve();
    }
  }

  function waitBinaryWritable(size = 1, signal) {
    return new Promise((resolve, reject) => {
      checkedSize(size);
      if (closed || signal?.aborted) throw binaryError("cancelled");
      if (room(size)) return resolve();
      if (waiters.size >= WAITERS) throw binaryError("busy");
      const w = { size, resolve, reject };
      w.unlisten = listen(signal, () => {
        waiters.delete(w);
        reject(binaryError("cancelled"));
      });
      waiters.add(w);
    });
  }

  function frame(t, op, extra) {
    post({ type: TYPE, op, session, dir: t.dir, id: t.id, seq: t.seq, ...extra });
  }

  function live(t) {
    return t === active || t === receiving;
  }

  function release(t) {
    if (t.timer !== undefined) {
      clearTimeout(t.timer);
      t.timer = undefined;
    }
    if (t.task !== undefined) {
      try { host.cancel(t.task); } catch (_) { /* Page already gone. */ }
      t.task = undefined;
    }
  }

  function finish(t, error, tell = false) {
    if (t.done) return;
    t.done = true;
    const wasLive = live(t);
    if (t === receiving) receiving = null;
    if (t === active) active = null;
    release(t);
    if (error) {
      t.aborted = true;
      t.controller?.abort();
      if (tell && wasLive) {
        try { frame(t, "failed", { kind: reason(error) }); } catch (_) { /* Disconnected. */ }
      }
    }
    t.bytes = null;
    if (t.dir !== outgoing) return;
    t.unlisten();
    queue.splice(queue.indexOf(t), 1);
    used -= t.size;
    if (error) t.reject(error);
    else t.resolve({ status: "processed", bytes: t.size });
    if (!closed) {
      notify();
      pump();
    }
  }

  function arm(t) {
    // The plugin engine has no timers. The host binds a one-shot deadline
    // to the real URL in each data/slot frame and reports only that task.
    if (typeof setTimeout !== "function") return;
    if (t.timer !== undefined) clearTimeout(t.timer);
    t.timer = setTimeout(() => finish(t, binaryError("timeout"), true), t.timeoutMs);
  }

  function offer(t) {
    const uploading = t.dir === "up";
    const task = nextTask--;
    const url = uploading ? host.prepare(task) : host.offer(task, t.bytes.subarray(t.at, t.at + CHUNK));
    t.task = task;
    if (typeof url !== "string" || !url) throw binaryError("unsupported");
    t.phase = uploading ? "sent" : "received";
    arm(t);
    frame(t, uploading ? "slot" : "data", { task, url, timeoutMs: t.timeoutMs, size: t.size });
  }

  function pump() {
    if (closed || active || !queue.length) return;
    const t = active = queue[0];
    try {
      if (host) offer(t);
      else {
        t.phase = "slot";
        arm(t);
        frame(t, "open", { size: t.size, timeoutMs: t.timeoutMs });
      }
    } catch (e) {
      finish(t, binaryError(reason(e)), true);
    }
  }

  function postBinary(data, options = {}) {
    return new Promise((resolve, reject) => {
      if (closed) throw binaryError("cancelled");
      if (!(data instanceof ArrayBuffer || ArrayBuffer.isView(data))) throw new TypeError("Expected binary data");
      const size = data.byteLength;
      checkedSize(size);
      const timeoutMs = options.timeoutMs ?? 30000;
      checkTimeout(timeoutMs);
      if (!room(size)) throw binaryError("busy");
      const bytes = new Uint8Array(data instanceof ArrayBuffer ? data : data.buffer, data.byteOffset || 0, size).slice();
      const t = { dir: outgoing, id: next++, seq: 0, size, bytes, at: 0, timeoutMs, resolve, reject, progress: options.onProgress };
      t.unlisten = listen(options.signal, () => finish(t, binaryError("cancelled"), true));
      queue.push(t);
      used += size;
      pump();
    });
  }

  function begin(m) {
    if (m.id <= last || m.seq !== 0 || m.op !== (host ? "open" : "data")) return;
    last = m.id;
    const t = receiving = { dir: incoming, id: m.id, seq: 0, at: 0, size: m.size, timeoutMs: m.timeoutMs };
    try {
      checkedSize(t.size);
      checkTimeout(t.timeoutMs);
      t.handler = receiver();
      if (typeof t.handler !== "function") throw binaryError("unsupported");
      t.bytes = new Uint8Array(t.size);
      if (typeof AbortController === "function") t.controller = new AbortController();
      if (host) offer(t);
      else t.phase = "data";
    } catch (e) {
      finish(t, binaryError(reason(e)), true);
    }
  }

  // Keep a burst of tiny messages below the bridge's per-page rate limit.
  // One web-side receipt per chunk plus one open or processing receipt.
  const nextReceipt = { up: 0, down: 0 };
  async function pace(t) {
    if (host || typeof setTimeout !== "function") return;
    const now = Date.now();
    const delay = Math.max(0, Math.min(25, nextReceipt[t.dir] - now));
    nextReceipt[t.dir] = now + delay + 25;
    if (delay) await new Promise(resolve => setTimeout(resolve, delay));
  }

  async function receive(t, m) {
    const length = Math.min(CHUNK, t.size - t.at);
    t.phase = "reading";
    arm(t);
    const part = host ? host.take(t.task) : length === 0 ? new ArrayBuffer(0) :
      await resources.read(m.url, { length, signal: t.controller?.signal });
    if (!live(t)) return;
    if (part.byteLength !== length) throw binaryError("failed");
    t.bytes.set(part instanceof Uint8Array ? part : new Uint8Array(part), t.at);
    t.at += length;
    await pace(t);
    if (!live(t)) return;
    frame(t, "received", { bytes: t.at });
    if (t.at < t.size) {
      release(t);
      t.seq++;
      if (host) offer(t);
      else {
        t.phase = "data";
        arm(t);
      }
      return;
    }
    t.phase = "processing";
    const signal = t.controller?.signal ?? { get aborted() { return !!t.aborted; } };
    const data = t.bytes.buffer;
    t.bytes = null;
    await t.handler({ data, signal });
    if (!live(t)) return;
    frame(t, "processed", { bytes: t.at });
    finish(t);
  }

  async function send(t, m) {
    if (m.op === "slot") {
      t.phase = "uploading";
      t.controller = new AbortController();
      arm(t);
      await resources.upload(m.url, t.bytes.subarray(t.at, t.at + CHUNK), { signal: t.controller.signal });
      if (!live(t)) return;
      await pace(t);
      if (!live(t)) return;
      t.phase = "received";
      frame(t, "sent");
    } else if (m.op === "received") {
      const end = Math.min(t.at + CHUNK, t.size);
      if (m.bytes !== end) throw binaryError("failed");
      t.at = end;
      t.phase = end === t.size ? "processed" : "slot";
      if (typeof t.progress === "function") t.progress({ status: "received", loaded: end, total: t.size });
      if (end === t.size || !live(t)) return;
      release(t);
      t.seq++;
      if (host) offer(t);
      else arm(t);
    } else if (m.op === "processed") {
      if (m.bytes !== t.size) throw binaryError("failed");
      finish(t);
    }
  }

  function message(m) {
    if (closed || !m) return;
    if (host && m.type === "sdk.binary.expired" && Number.isSafeInteger(m.task)) {
      for (const t of [active, receiving]) {
        if (t && t.task === m.task) finish(t, binaryError(m.kind === "cancelled" ? "cancelled" : "timeout"), true);
      }
      return;
    }
    if (m.type !== TYPE || m.session !== session || !Number.isSafeInteger(m.id) || m.id <= 0) return;
    if (m.dir === incoming && !receiving) begin(m);
    const t = m.dir === incoming ? receiving : m.dir === outgoing ? active : null;
    if (!t || t.id !== m.id) return;
    if (m.op === "failed") {
      // A cancellation may cross the peer's last chunk receipt. Ignore
      // unrelated sequence numbers, including failures from future chunks.
      if (!Number.isSafeInteger(m.seq) || m.seq < 0 || m.seq > t.seq || m.seq < t.seq - 1) return;
      finish(t, binaryError(reason(m)));
      return;
    }
    if (m.seq !== t.seq || m.op !== t.phase) return;
    if (t === receiving && m.op !== (host ? "sent" : "data")) return;
    const run = t === active ? send : receive;
    run(t, m).catch(e => finish(t, binaryError(reason(e)), true));
  }

  function cancelBinary(close = false) {
    closed = true;
    for (const w of waiters) {
      w.unlisten();
      w.reject(binaryError("cancelled"));
    }
    waiters.clear();
    for (const t of queue.slice()) finish(t, binaryError("cancelled"), true);
    if (receiving) finish(receiving, binaryError("cancelled"), true);
    closed = close;
  }

  function cancelReceive() {
    if (receiving) finish(receiving, binaryError("cancelled"), true);
  }

  return { postBinary, waitBinaryWritable, cancelBinary, cancelReceive, message };
}
