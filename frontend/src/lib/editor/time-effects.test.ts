import { describe, expect, it } from "vitest";
import {
  captionGroups,
  displayGroups,
  displayWords,
  editDuration,
  fadeVisibility,
  hasTimeEffects,
  locate,
  mappedBroll,
  mappedWords,
  outputTime,
  renderSegments,
  retimeCaptionGroup,
  type EditDocument,
} from "./document";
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

describe("caption translation", () => {
  const lines = { "Hello world today": "Olá mundo de hoje agora" };
  const doc = (display: "original" | "translated" | "bilingual"): EditDocument =>
    ({ ...draft, captionTranslation: { language: "Portuguese", display, lines } });

  it("spreads a translated line over the original line's time", () => {
    const words = displayWords(doc("translated"));
    expect(words.map(w => w.text)).toEqual(["Olá", "mundo", "de", "hoje", "agora"]);
    expect(words[0]).toMatchObject({ id: "a", start: 0, breakBefore: true });
    expect(words.at(-1)!.end).toBeCloseTo(2.5);
    // Five words at four per line: the translation wraps to a second line.
    expect(displayGroups(doc("translated")).map(g => g.length)).toEqual([4, 1]);
  });

  it("keeps the original words in bilingual mode and original mode", () => {
    expect(displayWords(doc("bilingual"))[0].secondary).toBe("Olá mundo de hoje agora");
    expect(displayWords(doc("original"))).toEqual(mappedWords(draft));
    expect(displayWords({ ...draft, captionTranslation: { language: "Portuguese", display: "translated", lines: {} } })).toEqual(mappedWords(draft));
  });
});
