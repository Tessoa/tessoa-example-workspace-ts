/** A successfully reassembled payload. Its ArrayBuffer can be transferred to a Worker. */
export interface ManagedBinaryDelivery {
  readonly data: ArrayBuffer;
  /** Cooperative cancellation. Check this before committing work after an await. */
  readonly signal: { readonly aborted: boolean };
}

/** Resolving the handler acknowledges processing. Throwing or rejecting reports failure. */
export type BinaryHandler = (delivery: ManagedBinaryDelivery) => void | Promise<void>;

/** A structural subset of AbortSignal, so a plugin needs no DOM type declarations. */
export interface BinaryAbortSignal {
  readonly aborted: boolean;
  addEventListener(type: "abort", listener: () => void, options?: { once?: boolean }): void;
  removeEventListener(type: "abort", listener: () => void): void;
}

export interface BinarySendOptions {
  /** Per chunk, including final processing. 1000 to 120000 ms. Defaults to 30000. */
  timeoutMs?: number;
  signal?: BinaryAbortSignal;
  /** The peer has copied these bytes. The handler may still be running. */
  onProgress?(progress: { status: "received"; loaded: number; total: number }): void;
}

export interface BinarySender {
  /** Snapshot and enqueue up to 8 MiB. Resolves only after the peer's handler succeeds. */
  postBinary(data: ArrayBuffer | ArrayBufferView, options?: BinarySendOptions): Promise<{ status: "processed"; bytes: number }>;
  /** Wait for local queue capacity. This notification does not reserve space. */
  waitBinaryWritable(size?: number, signal?: BinaryAbortSignal): Promise<void>;
  /** Cancel both directions and pending writable notifications for this page. */
  cancelBinary(): void;
}
