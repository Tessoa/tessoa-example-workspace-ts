// @tessoa/plugin-sdk/web-mock: a stand-in for tessoa in a plain browser.
// Import it before @tessoa/plugin-sdk/web.

import type { BinaryEnvelope, LifecycleCause, LifecycleReason, LifecycleSnapshot, MenuItem, Theme, PreviewToolbar } from "./web";

export interface MockFile {
  ref: number;
  name: string;
  text: string;
}

export interface Mock {
  /** What the page kept with setState; set it first to start from a value. */
  state: unknown;
  /** The plugin's storage, as text. */
  storage: Map<string, string>;
  /** Files the errands know; files.pick offers them all. */
  files: MockFile[];
  /** Every message the page sent to the plugin, in order. */
  sent: unknown[];
  /** Set true to simulate a preview tab instead of a standalone page. */
  preview: boolean;
  playbackKeys: Record<string,string> | null;
  /** Document instances that asked for the default preview. */
  previewFallbacks: string[];
  previewToolbar: Required<PreviewToolbar>;
  clickPreviewButton(id: string): boolean;
  /** Errands of your own, by name, in place of the stand-ins. */
  errands: Record<string, (args: any) => unknown>;
  /** Plays the plugin: a message the page sent with tessoa.send. */
  onMessage: ((message: any) => void) | null;
  /** Called once the page's hello is answered. */
  onWebReady: (() => void) | null;
  /** Answers tessoa's menu without drawing it. */
  onMenu: ((items: MenuItem[], point: { x: number; y: number }) => string | null) | null;
  /** Send a message to the page, as the plugin's page.post does. */
  post(message: unknown): void;
  /** Drop files on the page. */
  dropFiles(files: MockFile[]): void;
  setTheme(theme: "light" | "dark" | Theme): void;
  setLanguage(language: string): void;
  /** Artificial delay in ms for mock resource reads and uploads; useful for testing AbortSignal. */
  resourceDelayMs: number;
  /**
   * Register in-memory binary data under a fake URL for this installation.
   * Accepts a Uint8Array, ArrayBuffer, ArrayBufferView or UTF-8 string.
   */
  registerResource(data: ArrayBuffer | ArrayBufferView | string, options?: { url?: string }): string;
  /** Remove a previously registered in-memory resource URL. */
  unregisterResource(url: string): boolean;
  /**
   * Reserve a single-use fake upload URL for this installation.
   * Retrieve the uploaded bytes once with `takeUpload`.
   */
  prepareUpload(options?: { url?: string; task?: number | string }): string;
  /** Consume and return the uploaded bytes once, or null if not uploaded or already taken. */
  takeUpload(urlOrTask: string | number): Uint8Array | null;
  /**
   * Register binary data under a fake resource URL and post a binary JSON
   * envelope to the page (default `type: "tessoa.binary"`).
   */
  postBinary(
    data: ArrayBuffer | ArrayBufferView | string,
    envelope?: Partial<BinaryEnvelope>,
  ): { url: string; size: number };
  /** Clear all registered in-memory resources and reserved uploads for this installation. */
  resetResources(): void;
  /** Update the lifecycle snapshot and dispatch `tessoa:lifecycle` on `window`. */
  setLifecycle(update: { reason: LifecycleReason; cause?: LifecycleCause; instance?: string }): LifecycleSnapshot;
  setScale(scale: number): void;
}

export const mock: Mock;
