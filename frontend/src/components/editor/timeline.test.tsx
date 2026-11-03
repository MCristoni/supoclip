import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Timeline } from "./timeline";
import { draft } from "@/lib/editor/document.test-fixture";
import type { EditDocument, EditorState } from "@/lib/editor/document";

const asset = {
  status: "ready",
  basis: "clip.mp4",
  duration: 3,
  width: 1080,
  height: 1920,
  fps: 30,
  hasAudio: false,
  waveform: [],
  draft: { revision: 1, document: draft },
  original: draft,
  jobs: [],
} as EditorState;

beforeEach(() => {
  // The NAS serves the editor over plain http, where crypto.randomUUID is missing.
  Object.defineProperty(crypto, "randomUUID", { value: undefined, configurable: true });
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
  HTMLElement.prototype.setPointerCapture = vi.fn();
  HTMLElement.prototype.releasePointerCapture = vi.fn();
  HTMLElement.prototype.hasPointerCapture = vi.fn(() => true);
  // A 300 px timeline for a 3 s clip: 0.01 s per pixel.
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
    x: 0, y: 0, left: 0, top: 0, right: 300, bottom: 28, width: 300, height: 28, toJSON: () => ({}),
  } as DOMRect);
});

afterEach(() => {
  delete (crypto as { randomUUID?: unknown }).randomUUID;
  vi.restoreAllMocks();
});

function setup(doc: EditDocument) {
  let current = doc;
  const update = vi.fn((change: (d: EditDocument) => EditDocument) => {
    current = change(current);
  });
  render(
    <TooltipProvider>
      <Timeline
        doc={doc}
        asset={asset}
        endpoint="/editor"
        currentTime={0}
        onTextDraft={vi.fn()}
        index={0}
        select={vi.fn()}
        pause={vi.fn()}
        seek={vi.fn()}
        update={update}
        brollId={null}
        selectBroll={vi.fn()}
        zoom={1}
        setZoom={vi.fn()}
      />
    </TooltipProvider>,
  );
  return { update, word: (id: string) => current.words.find((w) => w.id === id)! };
}

const oneWordLines: EditDocument = { ...draft, captions: { ...draft.captions, wordsPerLine: 1 } };

it("stretches a caption by dragging its end edge", () => {
  const view = setup(oneWordLines);
  const handle = screen.getByRole("slider", { name: "End of “world”" });
  fireEvent.pointerDown(handle, { clientX: 150, pointerId: 1, buttons: 1 });
  fireEvent.pointerMove(handle, { clientX: 180, pointerId: 1, buttons: 1 });
  expect(view.word("b").end).toBeCloseTo(1.8);
});

it("shrinks a caption from its start edge", () => {
  const view = setup(oneWordLines);
  const handle = screen.getByRole("slider", { name: "Start of “world”" });
  fireEvent.pointerDown(handle, { clientX: 100, pointerId: 1, buttons: 1 });
  fireEvent.pointerMove(handle, { clientX: 120, pointerId: 1, buttons: 1 });
  expect(view.word("b").start).toBeCloseTo(1.2);
});

it("moves a caption by dragging its body, and a plain click edits it", () => {
  const view = setup(oneWordLines);
  const body = screen.getByRole("button", { name: "world" });
  fireEvent.pointerDown(body, { clientX: 120, pointerId: 1, buttons: 1 });
  fireEvent.pointerMove(body, { clientX: 140, pointerId: 1, buttons: 1 });
  expect(view.word("b").start).toBeCloseTo(1.2);
  fireEvent.pointerUp(body, { pointerId: 1 });
  fireEvent.click(screen.getByRole("button", { name: "Hello" }));
  expect(screen.getByRole("textbox", { name: "Captions" })).toHaveValue("Hello");
});
