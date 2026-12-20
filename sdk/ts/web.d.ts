// @tessoa/plugin-sdk/web: the library the scripts of a web page import.

import type { BinaryHandler, BinarySender } from "./binary.js";
export type { BinaryAbortSignal, BinaryHandler, BinarySender, BinarySendOptions, ManagedBinaryDelivery } from "./binary.js";

/** A file the plugin was given: dropped on the page or picked. */
export interface WebFile {
  ref: number;
  name: string;
  size: number;
  modifiedMs: number;
  isDir: boolean;
  exists: boolean;
}

/** Files dropped on an element with `data-drop-files`, and where. */
export interface FilesDropped {
  files: WebFile[];
  /** CSS pixels from the page's top left; null if the drop was not seen. */
  x: number | null;
  y: number | null;
  target: Element | null;
}

/** An item of tessoa's menu. */
export interface MenuItem {
  id: string;
  label: string;
  disabled?: boolean;
  danger?: boolean;
  separatorAfter?: boolean;
  /** Drawn with a dot: the current choice. */
  checked?: boolean;
}

/** The look tessoa gives the page. */
export interface Theme {
  scheme: "light" | "dark";
  /** The component style, such as "flat". */
  style: string;
  /** The --tessoa-* variables and their values. */
  vars: Record<string, string>;
}

/** An error of an errand: the plugin's call failed or was refused. */
export interface ErrandError extends Error {
  /** Such as "not-allowed", "timeout", "too-large", "not-offered". */
  kind?: string;
}

export interface FetchInit {
  method?: string;
  headers?: Record<string, string> | [string, string][];
  /** Text, sent as UTF-8. */
  body?: string;
  /** Bytes, as base64. */
  bodyBase64?: string;
  timeoutMs?: number;
  /** The answer's body as text (the default) or as base64. */
  as?: "text" | "base64";
}

export interface FetchResponse {
  status: number;
  ok: boolean;
  url: string;
  headers: [string, string][];
  body: string;
  text(): Promise<string>;
  json(): Promise<any>;
}

/** A resource URL string, or an object carrying a `url` property. */
export type ResourceTarget = string | { readonly url: string };

/** Options for reading a segment of a host resource. */
export interface ResourceReadOptions {
  /** Byte offset to start reading from (non-negative integer). */
  offset?: number;
  /** Maximum bytes to read in this segment (at most 8 MiB). */
  length?: number;
  /** Abort this segment read. */
  signal?: AbortSignal;
}

/** Options for uploading bytes to a host upload URL. */
export interface ResourceUploadOptions {
  /** Abort this upload. */
  signal?: AbortSignal;
}

/** Convenience helpers over `window.tessoaHost.resources`. */
export interface Resources {
  /** Read a segment (at most 8 MiB per call) from a host resource URL as an `ArrayBuffer`. */
  read(target: ResourceTarget, options?: ResourceReadOptions): Promise<ArrayBuffer>;
  /** Upload bytes (at most 1 MiB per PUT) to a host upload URL. */
  upload(target: ResourceTarget, bytes: ArrayBuffer | ArrayBufferView, options?: ResourceUploadOptions): Promise<void>;
}

/** Why a lifecycle event occurred. */
export type LifecycleReason = "ready" | "visible" | "hidden" | "suspending" | "resumed" | "pressure";

/** What triggered the current web view instance or transition. */
export type LifecycleCause = "initial" | "reload" | "capacity" | "browser-crash" | "renderer-crash";

/** Snapshot of the page's host lifecycle state. */
export interface LifecycleSnapshot {
  readonly reason: LifecycleReason;
  readonly cause: LifecycleCause;
  /** Instance identifier in `<key>-<number>` form. */
  readonly instance: string;
}

/** Options for `onLifecycle`. */
export interface OnLifecycleOptions {
  /** Invoke the listener immediately with the current snapshot when available. */
  immediate?: boolean;
  /** Automatically unsubscribe when this signal aborts. */
  signal?: AbortSignal;
}

/**
 * JSON envelope posted by the plugin via `tessoa.webHost.post` (or `page.post`)
 * to announce a binary resource available for the page to read.
 *
 * Default `type` is `"tessoa.binary"`. Only `type` and `url` are required.
 */
export interface BinaryEnvelope {
  type: string;
  /** Temporary host resource URL (for example returned by `webHost.postBinary`). */
  url: string;
  /** Optional correlation id for the transfer. */
  task?: number | string;
  /** Optional total byte length when known. */
  size?: number;
  /** Optional MIME type of the binary payload. */
  mime?: string;
  /** Optional arbitrary JSON metadata from the plugin. */
  meta?: unknown;
}

/** Cumulative progress reported after each bounded segment read in `onBinary`. */
export interface BinaryProgress {
  /** Total bytes read so far. */
  readonly loaded: number;
  /** Expected total bytes when `envelope.size` was provided, otherwise `null`. */
  readonly total: number | null;
  /** Number of segments read so far. */
  readonly chunks: number;
  /** Byte length of the segment just read. */
  readonly chunkBytes: number;
}

/**
 * Page-side completion status sent back to the plugin by `delivery.ack()`.
 *
 * Because `tessoa.webHost.postBinary` only reports that the host queued the
 * bytes, these receipts communicate what the page actually completed:
 * - `"received"`: the page finished reading the bytes from the temporary URL.
 * - `"processed"`: the page finished processing the payload.
 * - `"failed"`: reading or processing failed (`error` explains why).
 * - `"cancelled"`: reading or processing was cancelled before completion.
 */
export type BinaryReceiptStatus = "received" | "processed" | "failed" | "cancelled";

/** JSON receipt sent to the plugin via `tessoa.send` by `delivery.ack()`. */
export interface BinaryReceipt {
  type: string;
  status: BinaryReceiptStatus;
  url: string;
  task?: number | string;
  bytes?: number;
  error?: string;
}

/** Options for `BinaryDelivery.read()`. */
export interface BinaryReadOptions {
  /** Abort the read; cancels in-flight host reads and rejects with `AbortError`. */
  signal?: AbortSignal;
  /** Maximum bytes per host `resources.read` call (1 to 8 MiB; default 1 MiB). */
  chunkSize?: number;
  /** Upper bound on total bytes read (defaults to `envelope.size`, or 64 MiB if unspecified). */
  maxBytes?: number;
  /** Invoked after each segment is read with cumulative progress. */
  onProgress?: (progress: BinaryProgress) => void;
}

/** Options for `onBinary`. */
export interface OnBinaryOptions {
  /** Envelope `type` to match (default `"tessoa.binary"`; must not start with `"sdk."`). */
  type?: string;
  /** Receipt `type` sent by `delivery.ack()` (default `"tessoa.binary.ack"`; must not start with `"sdk."`). */
  receiptType?: string;
  /** Default `chunkSize` for `delivery.read()` (1 to 8 MiB; default 1 MiB). */
  chunkSize?: number;
  /** Default `maxBytes` for `delivery.read()`. */
  maxBytes?: number;
  /** Default progress callback for `delivery.read()`. */
  onProgress?: (progress: BinaryProgress) => void;
  /** Automatically unsubscribe and abort active reads when this signal aborts. */
  signal?: AbortSignal;
}

/** Handle passed to an `onBinary` listener for one announced binary resource. */
export interface BinaryDelivery {
  readonly envelope: BinaryEnvelope;
  readonly url: string;
  readonly task: number | string | undefined;
  readonly size: number | undefined;
  readonly mime: string | undefined;
  readonly meta: unknown;
  /**
   * Read the announced URL in bounded segments (at most 8 MiB each) into a
   * standalone `ArrayBuffer` suitable for transferring to a `Worker` via
   * `worker.postMessage(buf, [buf])`.
   */
  read(options?: BinaryReadOptions): Promise<ArrayBuffer>;
  /**
   * Send a JSON receipt (`BinaryReceipt`) back to the plugin via `tessoa.send`.
   * Defaults to `status = "received"`.
   */
  ack(status?: BinaryReceiptStatus, details?: { bytes?: number; error?: string }): void;
}

export interface PreviewButton {
  /** Stable ASCII identifier, not a host command. */
  id: string;
  label: string;
  disabled?: boolean;
  pressed?: boolean;
}
export interface PreviewToolbar {
  /** Up to six actions, most important first. Narrow previews omit trailing buttons. */
  buttons?: readonly PreviewButton[];
  status?: string;
}

export interface MediaKeyOptions {
  /** Listen on this focusable player wrapper instead of the audio or video element. */
  scope?: HTMLElement;
  /** Custom presentation mode. By default the Fullscreen API is used when available. */
  onFullscreen?: (media: HTMLMediaElement) => void | Promise<void>;
  onError?: (error: unknown) => void;
}

export interface Tessoa extends BinarySender {
  readonly media: {
    /** Opt in to local media controls. Follows the host's current player shortcuts.
     * Returned function removes the listener and any tabindex it added. */
    bindKeys(media: HTMLMediaElement, options?: MediaKeyOptions): () => void;
  };
  /** Whether the page runs in tessoa, or under web-mock. */
  readonly available: boolean;
  readonly info: { plugin: string; kind: string; dev: boolean; preview?: boolean; previewToolbar?: boolean } | null;
  readonly preview: {
    /** Replace the toolbar in this preview. Pass no argument to clear it.
     * Call after receiving the file. Returns false on a standalone page or older host. */
    setToolbar(toolbar?: PreviewToolbar): boolean;
    /** Subscribe to toolbar clicks for the current document, returning an unsubscribe function. */
    onAction(listener: (id: string) => void): () => void;
    /**
     * Give this file back to the default previewer. Only after receiving
     * the file in a preview tab. True means the request was sent.
     * A standalone page or an older host returns false.
     */
    unsupported(): boolean;
  };
  /** Settles once the plugin has answered the page's hello. */
  readonly ready: Promise<void>;
  readonly page: {
    /** The page's id, after `ready`. */
    readonly id: number | null;
    /** What tessoa kept for the page: null for a new page, undefined before `ready`. */
    readonly state: unknown;
    /** Keep a value JSON can hold (at most 16 KiB as JSON) with the session. */
    setState(value: unknown): void;
  };
  /** Send a value JSON can hold to the plugin's onMessage. */
  send(message: unknown): void;
  /** Hear what the plugin posts; returns a function that stops listening. */
  onMessage(listener: (message: any) => void): () => void;
  /** Consume a managed message. Resolving the handler acknowledges processing. */
  onBinary(handler: BinaryHandler, options: { managed: true; signal?: AbortSignal }): () => void;
  /** Hear binary resource announcements posted by the plugin; returns a function that stops listening. */
  onBinary(handler: (delivery: BinaryDelivery) => void, options?: OnBinaryOptions): () => void;
  /** Hear lifecycle transitions; returns a function that stops listening. */
  onLifecycle(listener: (snapshot: LifecycleSnapshot) => void, options?: OnLifecycleOptions): () => void;
  /** Current page lifecycle snapshot, or `null` when unavailable. */
  readonly lifecycle: LifecycleSnapshot | null;
  /** Host resource reads and uploads. */
  readonly resources: Resources;
  /** Hear files dropped on an element with data-drop-files. */
  onFilesDropped(listener: (drop: FilesDropped) => void): () => void;
  on(event: "theme", listener: (theme: Theme) => void): () => void;
  on(event: "language", listener: (language: string) => void): () => void;
  on(event: "scale", listener: (scale: number) => void): () => void;
  on(event: "ready", listener: () => void): () => void;
  on(event: "lifecycle", listener: (snapshot: LifecycleSnapshot) => void): () => void;
  readonly theme: Theme | null;
  /** en, zh, ja or de. */
  readonly language: string | null;
  readonly scale: number | null;
  readonly menu: {
    /** tessoa's menu at a point of the page (CSS pixels); resolves to the chosen id, or null. */
    show(spec: { x: number; y: number; items: MenuItem[] }): Promise<string | null>;
  };
  readonly tip: {
    /** tessoa's tooltip below an element, or [x, y, width, height] in CSS pixels. */
    show(target: Element | DOMRect | [number, number, number, number], text: string): void;
    hide(): void;
  };
  /** Give the keyboard focus back to tessoa. */
  focusOut(): void;
  readonly log: {
    debug(...parts: unknown[]): void;
    info(...parts: unknown[]): void;
    warn(...parts: unknown[]): void;
    error(...parts: unknown[]): void;
  };
  readonly storage: {
    get(key: string): Promise<string | null>;
    set(key: string, value: string): Promise<null>;
    remove(key: string): Promise<null>;
    keys(): Promise<string[]>;
  };
  readonly net: {
    /** A request to a website the manifest lists, made by the plugin. */
    fetch(url: string, init?: FetchInit): Promise<FetchResponse>;
    /** Fetch through the plugin; resolves to a blob: URL for an image or a video. */
    fetchAsObjectUrl(url: string, type?: string): Promise<string>;
  };
  readonly files: {
    pick(options?: { title?: string; extensions?: string[]; multiple?: boolean }): Promise<WebFile[]>;
  };
  readonly refs: {
    info(refs: number[]): Promise<WebFile[]>;
    /** A whole referenced file as text (UTF-8), or as base64. */
    read(ref: number, as?: "text" | "base64"): Promise<string>;
  };
  readonly ui: {
    confirm(title: string, body: string, ok?: string, cancel?: string): Promise<boolean>;
    notify(title: string, body: string): Promise<null>;
  };
  /** Ask the user, in tessoa, to open a web address in the browser. */
  openUrl(url: string): Promise<boolean>;
  readonly clipboard: {
    writeText(text: string): Promise<null>;
  };
}

export const tessoa: Tessoa;

/** Convenience helpers over `window.tessoaHost.resources`. */
export const resources: Resources;

/** The latest page lifecycle snapshot, or `null` when unavailable. */
export const lifecycle: LifecycleSnapshot | null;

/** Subscribe to `tessoa:lifecycle` transitions; returns an unsubscribe function. */
export function onLifecycle(listener: (snapshot: LifecycleSnapshot) => void, options?: OnLifecycleOptions): () => void;

/** Register one consumer for managed `page.postBinary` transfers. */
export function onBinary(handler: BinaryHandler, options: { managed: true; signal?: AbortSignal }): () => void;

/**
 * Listen for binary resource announcements posted by the plugin via
 * `tessoa.webHost.post` (default envelope `type: "tessoa.binary"`).
 * Returns an unsubscribe function.
 */
export function onBinary(handler: (delivery: BinaryDelivery) => void, options?: OnBinaryOptions): () => void;

/** <t-select>: in place of the native select element. */
export interface TSelectElement extends HTMLElement {
  value: string;
  disabled: boolean;
  readonly name: string | null;
  readonly selectedIndex: number;
  readonly options: { value: string; label: string; disabled: boolean }[];
  readonly form: HTMLFormElement | null;
  showPicker(): void;
}

declare global {
  interface HTMLElementTagNameMap {
    "t-select": TSelectElement;
    "t-option": HTMLElement;
  }
}
