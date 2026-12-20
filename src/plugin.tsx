// Example plugin: 0.2.3 workspace capabilities, temporary handoff references,
// controlled relative attachments, and temporary resource cancellation.
//
// Open the inspector page, then run the "inspect" command on selected files.
// The command hands off the first selected file to the open page as a
// temporary read-only reference, without ever exposing file paths.

interface InspectorState {
  page: number;
  ref?: tessoa.files.FileRef;
  relativeNames: string;
  fileSummary: string;
  identity: string;
  revision: string;
  capabilities: string;
  attachment: string;
  related: string;
  resource: string;
  writeCheck: string;
  nextTask: number;
  lastTask?: number;
}

const decoder = new TextDecoder();
const openInspectors = new Map<number, InspectorState>();

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

function summarizeCapabilities(): string {
  const list = tessoa.host.capabilities([
    "files.handoff",
    "refs.resolve-relative",
    "refs.write",
    "files.expose",
    "files.cancel",
    "unknown.cap",
  ]);
  return list
    .map((c) => `${c.name}:${c.supported ? "S" : "-"}${c.available ? "A" : "-"}${c.declared ? "D" : "-"}${c.granted ? "G" : "-"}`)
    .join(" ");
}

function inspectRef(state: InspectorState, ref: tessoa.files.FileRef): void {
  if (state.ref !== undefined && state.ref !== ref) {
    tessoa.refs.release([state.ref]);
  }
  state.lastTask = undefined;
  state.resource = state.attachment = state.related = state.writeCheck = "none";
  state.identity = state.revision = "none";
  state.ref = ref;
  const infos = tessoa.refs.info([ref]);
  if (infos.length === 0) {
    state.fileSummary = "missing";
    return;
  }
  const info = infos[0];
  const content = decoder.decode(tessoa.refs.read(ref, 0, 4096)).trim();
  state.fileSummary = `${info.name} (${info.size} B): ${content}`;
  state.identity = tessoa.refs.identity(ref);
  state.revision = tessoa.refs.revision(ref);
}

export async function run(commandId: string): Promise<void> {
  if (commandId !== "inspect") {
    throw new Error(`unknown command ${commandId}`);
  }
  const selected = tessoa.files.selected();
  if (selected.length === 0) {
    tessoa.ui.notify("Workspace inspector", "No files selected.");
    return;
  }
  const rels = selected
    .map((f) => tessoa.files.relativePath(f.handle))
    .filter((name): name is string => name !== undefined);
  const pageId = tessoa.pagesHost.open("inspector");
  const handed = tessoa.files.handoff(pageId, selected[0].handle);
  const state = openInspectors.get(pageId);
  if (state !== undefined) {
    state.relativeNames = rels.length > 0 ? rels.join(", ") : "none";
    inspectRef(state, handed);
    tessoa.pagesHost.invalidate(pageId);
  }
}

tessoa.pages.define<InspectorState>("inspector", {
  open: ({ page }) => {
    const state: InspectorState = {
      page,
      relativeNames: "none",
      fileSummary: "none",
      identity: "none",
      revision: "none",
      capabilities: summarizeCapabilities(),
      attachment: "none",
      related: "none",
      resource: "none",
      writeCheck: "none",
      nextTask: 1,
    };
    openInspectors.set(page, state);
    return state;
  },
  close: (state) => {
    openInspectors.delete(state.page);
  },
  render: (s) => (
    <column pad="m" gap="s">
      <text size="title">Workspace inspector</text>
      <text key="caps">{s.capabilities}</text>
      <text key="relative-names">{s.relativeNames}</text>
      <text key="file">{s.fileSummary}</text>
      <text key="identity">{s.identity}</text>
      <text key="revision">{s.revision}</text>
      <text key="attachment">{s.attachment}</text>
      <text key="related">{s.related}</text>
      <text key="resource">{s.resource}</text>
      <text key="write-check">{s.writeCheck}</text>
      <row gap="s" wrap>
        <button
          key="check-caps"
          onClick={() => {
            s.capabilities = summarizeCapabilities();
          }}
        >
          Check capabilities
        </button>
        <button
          key="resolve-note"
          disabled={s.ref === undefined}
          onClick={() => {
            if (s.ref === undefined) return;
            try {
              const attached = tessoa.refs.resolveRelative(s.ref, "assets/note.txt");
              try {
                const text = decoder.decode(tessoa.refs.read(attached, 0, 4096)).trim();
                s.attachment = `ok: ${text}`;
              } finally {
                tessoa.refs.release([attached]);
              }
            } catch (err) {
              s.attachment = `error: ${errorMessage(err)}`;
            }
          }}
        >
          Resolve note
        </button>
        <button
          key="resolve-related"
          disabled={s.ref === undefined}
          onClick={() => {
            if (s.ref === undefined) return;
            try {
              const list = tessoa.refs.resolveRelated(s.ref, [
                "assets/note.txt",
                "assets/other.txt",
                "../escape.txt",
              ]);
              s.related = list.map((item) => `${item.path}=${item.status}`).join(" ");
              for (const item of list) {
                if (item.file !== undefined) tessoa.refs.release([item.file]);
              }
            } catch (err) {
              s.related = errorMessage(err);
            }
          }}
        >
          Resolve related
        </button>
        <button
          key="expose"
          disabled={s.ref === undefined}
          onClick={() => {
            if (s.ref === undefined) return;
            try {
              if (s.lastTask !== undefined) {
                tessoa.files.cancel(s.page, s.lastTask);
                s.lastTask = undefined;
              }
              const task = s.nextTask++;
              const url = tessoa.files.expose(s.page, s.ref, task);
              s.lastTask = task;
              // Never store or log the temporary URL.
              s.resource = url.startsWith("tessoa-sim://") ? `exposed task ${task} (simulated)` : `exposed task ${task}`;
            } catch (err) {
              s.resource = `${errorMessage(err)}. A real URL needs a web page.`;
            }
          }}
        >
          Simulate exposure
        </button>
        <button
          key="cancel"
          disabled={s.lastTask === undefined}
          onClick={() => {
            if (s.lastTask === undefined) return;
            const task = s.lastTask;
            try {
              tessoa.files.cancel(s.page, task);
              s.resource = `cancelled task ${task}`;
              s.lastTask = undefined;
            } catch (err) {
              s.resource = errorMessage(err);
            }
          }}
        >
          Cancel
        </button>
        <button
          key="try-write"
          disabled={s.ref === undefined}
          onClick={() => {
            if (s.ref === undefined) return;
            try {
              tessoa.refs.revokeWrite(s.ref);
              s.writeCheck = "ok";
            } catch (err) {
              s.writeCheck = errorMessage(err);
            }
          }}
        >
          Check write
        </button>
        <button
          key="release-ref"
          disabled={s.ref === undefined}
          onClick={() => {
            if (s.ref === undefined) return;
            tessoa.refs.release([s.ref]);
            try {
              tessoa.refs.read(s.ref, 0, 1);
              s.fileSummary = "still-readable";
            } catch (err) {
              s.fileSummary = `released: ${errorMessage(err)}`;
            } finally {
              s.ref = undefined;
              s.lastTask = undefined;
              s.resource = "none";
            }
          }}
        >
          Release ref
        </button>
      </row>
    </column>
  ),
});
