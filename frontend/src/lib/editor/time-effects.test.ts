import { describe, expect, it } from "vitest";
import {
  captionGroups,
  displayGroups,
  displayWords,
  editDuration,
  fadeVisibility,
  hasTimeEffects,
  locate,
  MANUAL_LINES,
  mergeCaptionWithNext,
  mappedBroll,
  mappedWords,
  outputTime,
  renderSegments,
  retimeCaptionGroup,
  splitCaptionAt,
  toAutoLines,
  toManualLines,
  type EditDocument,
} from "./document";
import { shortcutAction } from "./shortcuts";
import { draft } from "./document.test-fixture";

const footage = { provider: "pexels" as const, id: 1, width: 1080, height: 1920, duration: 20, fileUrl: "https://videos.pexels.com/a.mp4", pageUrl: "", thumbnail: "", credit: "" };

describe("segment speed", () => {
  const doc: EditDocument = { ...draft, segments: [{ id: "fast", start: 0, end: 2, speed: 2 }, { id: "slow", start: 2, end: 3, speed: 0.5 }] };

  it("stretches the edit timeline", () => {
    expect(editDuration(doc)).toBeCloseTo(1 + 2);
    expect(outputTime(doc, 0, 1)).toBeCloseTo(0.5);
    expect(outputTime(doc, 1, 2.5)).toBeCloseTo(1 + 1);
    expect(locate(doc, 0.5)).toEqual({ index: 0, source: 1 });
    expect(locate(doc, 2)).toEqual({ index: 1, source: 2.5 });
  });

  it("maps captions and B-roll through the speed, footage at its own pace", () => {
    expect(mappedWords(doc).map(w => [w.start, w.end])).toEqual([[0, 0.25], [0.5, 0.75], [1, 2]]);
    const [piece] = mappedBroll({ ...doc, broll: [{ id: "b", start: 1, end: 2, offset: 3, query: "", footage }] });
    expect(piece).toMatchObject({ start: 0.5, end: 1, offset: 3 });
  });

  it("keeps a split where speed or a fade changes", () => {
    expect(renderSegments([{ id: "a", start: 0, end: 1 }, { id: "b", start: 1, end: 2 }])).toHaveLength(1);
    expect(renderSegments([{ id: "a", start: 0, end: 1 }, { id: "b", start: 1, end: 2, speed: 2 }])).toHaveLength(2);
    expect(renderSegments([{ id: "a", start: 0, end: 1, fadeOut: 0.3 }, { id: "b", start: 1, end: 2 }])).toHaveLength(2);
    expect(hasTimeEffects(draft)).toBe(false);
    expect(hasTimeEffects(doc)).toBe(true);
  });
});

it("fades the picture in and out of black within a segment", () => {
  const doc: EditDocument = { ...draft, segments: [{ id: "s", start: 0, end: 3, fadeIn: 1, fadeOut: 0.5 }] };
  expect(fadeVisibility(doc, 0)).toBe(0);
  expect(fadeVisibility(doc, 0.5)).toBeCloseTo(0.5);
  expect(fadeVisibility(doc, 1.5)).toBe(1);
  expect(fadeVisibility(doc, 2.75)).toBeCloseTo(0.5);
});

describe("caption timing drag", () => {
  const doc: EditDocument = { ...draft, captions: { ...draft.captions, wordsPerLine: 1 } };
  const line = (d: EditDocument, i: number) => captionGroups(mappedWords(d), 1)[i];

  it("moves a line between its neighbours", () => {
    const moved = retimeCaptionGroup(doc, "b", 1, "move", 0.25, 3);
    expect(line(moved, 1).map(w => [w.start, w.end])).toEqual([[1.25, 1.75]]);
    // Clamped at the next line's start.
    const pushed = retimeCaptionGroup(doc, "b", 1, "move", 5, 3);
    expect(line(pushed, 1)[0].end).toBeCloseTo(2);
  });

  it("stretches a line from either edge", () => {
    const longer = retimeCaptionGroup(doc, "b", 1, "end", 0.4, 3);
    expect(line(longer, 1).map(w => [w.start, w.end])).toEqual([[1, 1.9]]);
    const earlier = retimeCaptionGroup(doc, "b", 1, "start", -2, 3);
    expect(line(earlier, 1)[0].start).toBeCloseTo(0.5);
  });

  it("scales every word of a multi-word line", () => {
    const words: EditDocument = { ...draft, words: [
      { id: "a", start: 1, end: 1.5, text: "one", highlight: false },
      { id: "b", start: 1.5, end: 2, text: "two", highlight: false },
    ] };
    const stretched = retimeCaptionGroup(words, "a", 1, "end", 1, 3);
    expect(mappedWords(stretched).map(w => [w.start, w.end])).toEqual([[1, 2], [2, 3]]);
  });
});

describe("caption languages", () => {
  const lines = { "Hello world today": "Olá mundo de hoje agora" };
  const doc = (primary: string, secondary?: string): EditDocument =>
    ({ ...draft, captions: { ...draft.captions, primary, secondary }, captionTranslations: { Portuguese: lines, English: { "Hello world today": "Hi world today" } } });

  it("spreads a translated main caption over the original line's time, as one line", () => {
    const words = displayWords(doc("Portuguese"));
    expect(words.map(w => w.text)).toEqual(["Olá", "mundo", "de", "hoje", "agora"]);
    expect(words[0]).toMatchObject({ id: "a", start: 0, breakBefore: true });
    expect(words.at(-1)!.end).toBeCloseTo(2.5);
    expect(displayGroups(doc("Portuguese")).map(g => g.length)).toEqual([5]);
  });

  it("hangs the secondary language under the line, in any combination", () => {
    expect(displayWords(doc("original", "Portuguese"))[0].secondary).toBe("Olá mundo de hoje agora");
    const both = displayWords(doc("Portuguese", "English"));
    expect(both[0]).toMatchObject({ text: "Olá", secondary: "Hi world today" });
    expect(displayWords(doc("Portuguese", "original"))[0].secondary).toBe("Hello world today");
  });

  it("falls back to the original words where a line has no translation", () => {
    expect(displayWords(doc("original"))).toEqual(mappedWords(draft));
    expect(displayWords({ ...doc("German"), captionTranslations: {} })).toEqual(mappedWords(draft));
  });
});

describe("manual caption lines", () => {
  const doc: EditDocument = { ...draft, captions: { ...draft.captions, wordsPerLine: 1 } };
  const texts = (d: EditDocument) => captionGroups(mappedWords(d), d.captions.wordsPerLine).map(g => g.map(w => w.text).join(" "));

  it("starts from today's lines and then ignores word counts and pauses", () => {
    const manual = toManualLines(doc);
    expect(manual.captions.wordsPerLine).toBe(MANUAL_LINES);
    expect(texts(manual)).toEqual(["Hello", "world", "today"]);
    const joined = mergeCaptionWithNext(mergeCaptionWithNext(manual, 0), 0);
    expect(texts(joined)).toEqual(["Hello world today"]);
    expect(texts(splitCaptionAt(joined, 1.2))).toEqual(["Hello world", "today"]);
    expect(texts(toAutoLines(joined, 4))).toEqual(["Hello world today"]);
    expect(toAutoLines(joined, 4).words.some(w => w.lineStart)).toBe(false);
  });
});

describe("shortcut layouts", () => {
  const press = (key: string, init: KeyboardEventInit = {}) => new KeyboardEvent("keydown", { key, ...init });
  it("maps each editor's keys", () => {
    expect(shortcutAction("supoclip", press("s"))).toBe("split");
    expect(shortcutAction("premiere", press("k", { ctrlKey: true }))).toBe("split");
    expect(shortcutAction("premiere", press("k"))).toBe("pause");
    expect(shortcutAction("resolve", press("Z", { shiftKey: true }))).toBe("zoomFit");
    expect(shortcutAction("vegas", press("ArrowUp"))).toBe("zoomIn");
    expect(shortcutAction("aftereffects", press("“", { altKey: true, code: "BracketLeft" }))).toBe("setIn");
    expect(shortcutAction("capcut", press("q"))).toBe("setIn");
  });
  it("tells modifiers apart", () => {
    expect(shortcutAction("supoclip", press("ArrowLeft"))).toBe("frameBack");
    expect(shortcutAction("supoclip", press("ArrowLeft", { shiftKey: true }))).toBe("jumpBack");
    expect(shortcutAction("supoclip", press("?", { shiftKey: true }))).toBe("help");
    expect(shortcutAction("supoclip", press("+", { shiftKey: true }))).toBe("zoomIn");
    expect(shortcutAction("supoclip", press("z", { metaKey: true, shiftKey: true }))).toBe("redo");
    expect(shortcutAction("supoclip", press("x"))).toBeNull();
  });
});
