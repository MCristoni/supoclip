import { randomId } from "@/lib/uuid";

export interface Segment {
  id: string;
  start: number;
  end: number;
  /** Playback speed, 0.5–2; absent means 1. The segment lasts (end - start) / speed in the edit. */
  speed?: number;
  /** Fade from and to black, in edit seconds; absent means none. */
  fadeIn?: number;
  fadeOut?: number;
}
export interface CaptionWord {
  id: string;
  start: number;
  end: number;
  text: string;
  highlight: boolean;
  /** Manual line grouping: a caption line starts at this word. */
  lineStart?: boolean;
  /** Display-only: start a new caption line here (each translated line). */
  breakBefore?: boolean;
  /** Display-only: never break before this word (the rest of a translated line). */
  joinPrevious?: boolean;
  /** Display-only: the secondary caption shown under this line. */
  secondary?: string;
}
/** Caption language that means the words as transcribed from the video. */
export const ORIGINAL_CAPTIONS = "original";
export interface CaptionStyle {
  enabled: boolean;
  font:
    | "TikTokSans-Regular"
    | "TikTokSans-Bold"
    | "Poppins-ExtraBold"
    | "THEBOLDFONT";
  size: number;
  color: string;
  accent: string;
  y: number;
  background: boolean;
  wordsPerLine: number;
  /** Absent on drafts saved before the editor matched generated captions. */
  karaoke?: boolean;
  uppercase?: boolean;
  /** Caption template the clip was generated with; supplies its animation and outline. */
  template?: string;
  /** Language of the main captions: "original" or a translation in `captionTranslations`. */
  primary?: string;
  /** Smaller captions under the main ones, in another language; absent = none. */
  secondary?: string | null;
}
/** Template styling the editor's own caption controls don't cover. */
export interface CaptionLook {
  animation: "none" | "karaoke" | "pop" | "fade" | "bounce";
  wordPop: boolean;
  wordBox: boolean;
  wordBoxColor: string | null;
  highlightColor: string | null;
  emphasisColor: string | null;
  strokeColor: string | null;
  strokeWidth: number;
  shadow: boolean;
  glow: boolean;
  backgroundColor: string | null;
}
export interface Framing {
  aspect: "vertical" | "square" | "original";
  fit: "contain" | "cover" | "auto";
  zoom: number;
  x: number;
  y: number;
}
export interface Effects {
  brightness: number;
  contrast: number;
  saturation: number;
  blur: number;
  hue: number;
}
/** A Pexels video rendition; the server only downloads from Pexels' CDN. */
export interface BRollFootage {
  provider: "pexels";
  id: number;
  width: number;
  height: number;
  duration: number;
  fileUrl: string;
  pageUrl: string;
  thumbnail: string;
  credit: string;
}
/**
 * Stock footage over the clip from `start` to `end` on the source (clean.mp4)
 * timeline, so it follows cuts like captions do. `offset` is where in the
 * footage it begins.
 */
export interface BRollClip {
  id: string;
  start: number;
  end: number;
  offset: number;
  query: string;
  footage: BRollFootage;
  /** Combined pieces dissolve only at the original cutaway's outer edges. */
  fadeIn?: boolean;
  fadeOut?: boolean;
  fadeDuration?: number | null;
}
export interface EditDocument {
  version: 1;
  segments: Segment[];
  words: CaptionWord[];
  captions: CaptionStyle;
  framing: Framing;
  effects: Effects;
  volume: number;
  muted: boolean;
  /** Headline shown at the top for the first seconds; absent on very old drafts. */
  hookTitle?: string;
  /** Hook visibility in edited/output seconds. Missing preserves the generated default. */
  hookTiming?: { start: number; end: number } | null;
  /** Normalized offsets from the original text anchors; independent font scales. */
  textTransforms?: Partial<Record<TextLayer, TextTransform>>;
  /** Placement overrides for individual caption occurrences. */
  captionTransforms?: Record<string, CaptionTransform>;
  /** Absent on drafts cached before the editor had B-roll. */
  broll?: BRollClip[];
  /** AI translations of the caption lines: language → original line text → translation. */
  captionTranslations?: Record<string, Record<string, string>>;
}
export type TextLayer = "hook" | "captions";
export interface TextTransform { x: number; y: number; scale: number }
export interface CaptionTransform extends TextTransform { size?: number | null }
export const textTransform = (doc: EditDocument, layer: TextLayer): TextTransform =>
  doc.textTransforms?.[layer] ?? { x: 0, y: 0, scale: 1 };
/** Keep the inspector's size in output units, including extreme legacy base sizes. */
export function setCaptionVisualSize(doc: EditDocument, size: number, captionId?: string): EditDocument {
  size = clamp(size, 5, 528);
  if (captionId) return { ...doc, captionTransforms: { ...doc.captionTransforms, [captionId]: { ...(doc.captionTransforms?.[captionId] ?? textTransform(doc, "captions")), size, scale: 1 } } };
  const base = clamp(doc.captions.size, Math.max(20, Math.ceil(size / 4)), Math.min(132, Math.floor(size / 0.25)));
  return { ...doc, captions: { ...doc.captions, size: base }, textTransforms: { ...doc.textTransforms, captions: { ...textTransform(doc, "captions"), scale: size / base } } };
}
export interface ExportJob {
  id: string;
  status: "queued" | "rendering" | "completed" | "failed" | "cancelled";
  progress: number;
  error?: string;
}
export interface EditorState {
  status: "unprepared" | "preparing" | "ready" | "failed";
  basis: string;
  error?: string;
  duration: number;
  width: number;
  height: number;
  fps: number;
  hasAudio: boolean;
  waveform: number[];
  draft: { revision: number; document: EditDocument };
  original: EditDocument;
  jobs: ExportJob[];
  captionLooks?: Record<string, CaptionLook>;
  /** Whether the server can make AI edits (an Anthropic key is configured). */
  aiEditing?: boolean;
  hasLayout?: boolean;
  landscapeRecommended?: boolean;
}
export const DEFAULT_EFFECTS: Effects = {
  brightness: 100,
  contrast: 100,
  saturation: 100,
  blur: 0,
  hue: 0,
};
export const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));
export const MIN_SPEED = 0.5, MAX_SPEED = 2, MAX_FADE = 2;
export const speedOf = (segment: Segment) => segment.speed ?? 1;
/** Seconds a segment lasts in the edit (output). */
export const segmentLength = (segment: Segment) => (segment.end - segment.start) / speedOf(segment);
export const editDuration = (doc: EditDocument) =>
  doc.segments.reduce((total, s) => total + segmentLength(s), 0);
/** Speed or fades need the server renderer; the browser export has no time-stretch. */
export const hasTimeEffects = (doc: EditDocument) =>
  doc.segments.some(s => speedOf(s) !== 1 || !!s.fadeIn || !!s.fadeOut);
/** Decode source-continuous splits together without changing the editable draft. */
export function renderSegments(segments: Segment[]): Segment[] {
  const result: Segment[] = [];
  for (const segment of segments) {
    const previous = result.at(-1);
    // A speed change or a fade at the join keeps the split.
    if (previous && Math.abs(previous.end - segment.start) < 1e-9 && speedOf(previous) === speedOf(segment) && !previous.fadeOut && !segment.fadeIn)
      Object.assign(previous, { end: segment.end, fadeOut: segment.fadeOut });
    else result.push({ ...segment });
  }
  return result;
}
/** How much of the picture shows at an edit time (0 = black) under segment fades. */
export function fadeVisibility(doc: EditDocument, time: number) {
  const item = sequence(doc).find(i => time >= i.start && time < i.end);
  if (!item) return 1;
  const { fadeIn = 0, fadeOut = 0 } = item.segment;
  return clamp(Math.min(fadeIn > 0 ? (time - item.start) / fadeIn : 1, fadeOut > 0 ? (item.end - time) / fadeOut : 1), 0, 1);
}
/** Hook titles are timed on the edited output, including their fade margins. */
export function hookRange(doc: EditDocument) {
  const duration = editDuration(doc);
  if (doc.hookTiming) {
    const start = clamp(doc.hookTiming.start, 0, Math.max(0, duration - .04));
    return { start, end: clamp(doc.hookTiming.end, start + Math.min(.04, duration), duration) };
  }
  return duration <= 1.5
    ? { start: 0, end: Math.max(0.5, duration) }
    : { start: 0.12, end: Math.min(4, Math.max(1.5, duration - 0.25)) };
}
/** Move one title edge, preserving a visible interval and the edited clip's bounds. */
export function trimHook(doc: EditDocument, edge: "start" | "end", seconds: number): EditDocument {
  const range = hookRange(doc), minimum = Math.min(.1, editDuration(doc));
  const value = edge === "start" ? clamp(seconds, 0, range.end - minimum) : clamp(seconds, range.start + minimum, editDuration(doc));
  return { ...doc, hookTiming: { ...range, [edge]: value } };
}
export const timecode = (time: number) =>
  `${Math.floor(Math.max(0, time) / 60)}:${(Math.max(0, time) % 60).toFixed(2).padStart(5, "0")}`;
export const uid = randomId;
export function outputSize(doc: EditDocument, width: number, height: number) {
  if (doc.framing.aspect === "vertical") return { width: 1080, height: 1920 };
  if (doc.framing.aspect === "square") return { width: 1080, height: 1080 };
  const scale = Math.min(1, 1920 / Math.max(width, height));
  return {
    width: Math.max(2, Math.floor((width * scale) / 2) * 2),
    height: Math.max(2, Math.floor((height * scale) / 2) * 2),
  };
}
export function frameRect(
  frame: Framing,
  sw: number,
  sh: number,
  width: number,
  height: number,
) {
  const scale =
    (frame.fit === "cover" ? Math.max : Math.min)(width / sw, height / sh) *
    frame.zoom;
  const w = Math.round((sw * scale) / 2) * 2,
    h = Math.round((sh * scale) / 2) * 2;
  return {
    x: (width - w) * frame.x,
    y: (height - h) * frame.y,
    width: w,
    height: h,
  };
}
export function mappedWords(doc: EditDocument): CaptionWord[] {
  const result: CaptionWord[] = [];
  let cursor = 0;
  let previousEnd: number | null = null;
  let previousWords = new Map<string, CaptionWord>();
  const orderedWords = [...doc.words].sort((a, b) => a.start - b.start);
  for (const segment of doc.segments) {
    const continuous = previousEnd !== null && Math.abs(segment.start - previousEnd) < 1e-6;
    const currentWords = new Map<string, CaptionWord>();
    for (const word of orderedWords) {
      const start = Math.max(segment.start, word.start),
        end = Math.min(segment.end, word.end);
      if (end > start && word.text.trim()) {
        const piece = {
          ...word,
          start: cursor + (start - segment.start) / speedOf(segment),
          end: cursor + (end - segment.start) / speedOf(segment),
        };
        const previous = continuous ? previousWords.get(word.id) : undefined;
        if (previous && Math.abs(previous.end - piece.start) < 1e-6) {
          previous.end = piece.end;
          currentWords.set(word.id, previous);
        } else {
          result.push(piece);
          currentWords.set(word.id, piece);
        }
      }
    }
    cursor += segmentLength(segment);
    previousEnd = segment.end;
    previousWords = currentWords;
  }
  return result;
}
/**
 * Caption lines exactly as the generation renderer cuts them. Automatic grouping
 * (`count` > 0) starts a line after `count` words or a pause, so a line never shows
 * words spoken much later; manual grouping (`count` = 0) only at words marked
 * `lineStart`. Mirrors the server's caption_line_starts.
 */
export const CAPTION_MAX_GAP_SECONDS = 1.0;
export const MANUAL_LINES = 0;
export function captionGroups(words: CaptionWord[], count: number) {
  const groups: CaptionWord[][] = [];
  for (const word of words) {
    const line = groups.at(-1);
    const automatic = count > 0 && !!line && (line.length >= count || word.start - line[line.length - 1].end > CAPTION_MAX_GAP_SECONDS);
    if (!line || word.breakBefore || word.lineStart || (automatic && !word.joinPrevious))
      groups.push([word]);
    else line.push(word);
  }
  return groups;
}
/** A source-continuous run survives a split; repeated footage has its own ID. */
export function captionKey(doc: EditDocument, group: CaptionWord[]): string {
  let cursor = 0;
  for (const segment of renderSegments(doc.segments)) {
    cursor += segmentLength(segment);
    if (group[0].start < cursor - 1e-9) return JSON.stringify([segment.id, group[0].id]);
  }
  return JSON.stringify([doc.segments.at(-1)?.id, group[0].id]);
}
export function captionTransform(doc: EditDocument, group: CaptionWord[]): CaptionTransform {
  return doc.captionTransforms?.[captionKey(doc, group)] ?? textTransform(doc, "captions");
}
export function captionAt(doc: EditDocument, time: number) {
  return captionGroups(mappedWords(doc), doc.captions.wordsPerLine)
    .find(words => time >= words[0].start && time < words[words.length - 1].end);
}

export const captionLineText = (group: CaptionWord[]) => group.map(word => word.text).join(" ");

/** Switch to manual grouping, keeping today's lines as the starting point. */
export function toManualLines(doc: EditDocument): EditDocument {
  if (doc.captions.wordsPerLine === MANUAL_LINES) return doc;
  const starts = new Set(captionGroups(mappedWords(doc), doc.captions.wordsPerLine).map(group => group[0].id));
  return {
    ...doc,
    captions: { ...doc.captions, wordsPerLine: MANUAL_LINES },
    words: doc.words.map(word => ({ ...word, lineStart: starts.has(word.id) || undefined })),
  };
}
/** Back to automatic grouping by word count; manual line starts are dropped. */
export function toAutoLines(doc: EditDocument, count: number): EditDocument {
  return {
    ...doc,
    captions: { ...doc.captions, wordsPerLine: count },
    words: doc.words.map(word => (word.lineStart ? { ...word, lineStart: undefined } : word)),
  };
}
/** Split the caption line under `time` (edit seconds) before the first word not yet spoken. */
export function splitCaptionAt(doc: EditDocument, time: number): EditDocument {
  const manual = toManualLines(doc);
  const group = captionAt(manual, time);
  if (!group || group.length < 2) return doc;
  const next = group.slice(1).find(word => word.start >= time - 1e-6) ?? group[group.length - 1];
  return { ...manual, words: manual.words.map(word => word.id === next.id ? { ...word, lineStart: true } : word) };
}
/** Join the caption line under (or just before) `time` with the line after it. */
export function mergeCaptionWithNext(doc: EditDocument, time: number): EditDocument {
  const manual = toManualLines(doc);
  const groups = captionGroups(mappedWords(manual), MANUAL_LINES);
  let index = -1;
  groups.forEach((group, i) => { if (group[0].start <= time + 1e-6) index = i; });
  const next = groups[Math.max(0, index) + 1];
  if (!next) return doc;
  return { ...manual, words: manual.words.map(word => word.id === next[0].id ? { ...word, lineStart: undefined } : word) };
}

/**
 * The words captions draw. The primary language replaces each line's words with its
 * translation, spread evenly over the original line's time (an untranslated line
 * keeps its words); the secondary language hangs off the line's first word. Mirrors
 * the server's display_words.
 */
export function displayWords(doc: EditDocument): CaptionWord[] {
  const words = mappedWords(doc);
  const primary = doc.captions.primary ?? ORIGINAL_CAPTIONS, secondary = doc.captions.secondary;
  if (primary === ORIGINAL_CAPTIONS && !secondary) return words;
  const lineIn = (language: string, group: CaptionWord[]) => {
    const key = captionLineText(group);
    const text = language === ORIGINAL_CAPTIONS ? key : doc.captionTranslations?.[language]?.[key];
    return text?.trim().replace(/\s+/g, " ") || undefined;
  };
  return captionGroups(words, doc.captions.wordsPerLine).flatMap(group => {
    const translated = primary === ORIGINAL_CAPTIONS ? undefined : lineIn(primary, group);
    const below = secondary && secondary !== primary ? lineIn(secondary, group) : undefined;
    let line: CaptionWord[] = group;
    if (translated) {
      const tokens = translated.split(" "), start = group[0].start, step = (group[group.length - 1].end - start) / tokens.length;
      // The first token keeps the line's ID, so its placement override still applies.
      line = tokens.map((text, n) => ({
        id: n ? `${group[0].id}~${n}` : group[0].id,
        start: start + n * step,
        end: start + (n + 1) * step,
        text: text.slice(0, 120),
        highlight: false,
        breakBefore: n === 0,
        joinPrevious: n > 0,
      }));
    }
    return below ? [{ ...line[0], secondary: below }, ...line.slice(1)] : line;
  });
}
export const displayGroups = (doc: EditDocument) => captionGroups(displayWords(doc), doc.captions.wordsPerLine);
export function displayCaptionAt(doc: EditDocument, time: number) {
  return displayGroups(doc).find(words => time >= words[0].start && time < words[words.length - 1].end);
}

/**
 * Drag a caption line on the timeline: "move" shifts it, "start"/"end" stretch
 * it from the other edge, scaling its words' timing. It stays between its
 * neighbours; `delta` is in edit seconds and the words keep source times.
 */
export function retimeCaptionGroup(
  doc: EditDocument, firstId: string, firstStart: number,
  mode: "move" | "start" | "end", delta: number, duration: number,
): EditDocument {
  const groups = captionGroups(mappedWords(doc), doc.captions.wordsPerLine);
  const index = groups.findIndex(g => g[0].id === firstId && Math.abs(g[0].start - firstStart) < 1e-6);
  if (index < 0) return doc;
  const group = groups[index];
  const lower = index > 0 ? groups[index - 1][groups[index - 1].length - 1].end : 0;
  const upper = index + 1 < groups.length ? groups[index + 1][0].start : editDuration(doc);
  const from = group[0].start, to = group[group.length - 1].end, minimum = 0.05 * group.length;
  let map: (time: number) => number;
  if (mode === "move") {
    const shift = clamp(delta, lower - from, upper - to);
    map = time => time + shift;
  } else if (mode === "start") {
    const start = clamp(from + delta, lower, to - minimum);
    map = time => start + (time - from) * (to - start) / (to - from);
  } else {
    const end = clamp(to + delta, from + minimum, upper);
    map = time => from + (time - from) * (end - from) / (to - from);
  }
  const timing = new Map<string, { start: number; end: number }>();
  for (const word of group) {
    if (timing.has(word.id)) continue;
    const start = clamp(sourceAtTrackTime(doc, map(word.start), "start").source, 0, duration - 0.01);
    let end = sourceAtTrackTime(doc, map(word.end), "end").source;
    // A word pushed across a cut keeps its length from its new start.
    if (end <= start) end = start + (map(word.end) - map(word.start)) * speedOf(doc.segments[locate(doc, map(word.start)).index]);
    timing.set(word.id, { start, end: clamp(end, start + 0.01, duration) });
  }
  return remapCaptionTransforms(doc, { ...doc, words: doc.words.map(word => timing.has(word.id) ? { ...word, ...timing.get(word.id)! } : word) });
}

/** Keep local placement with the same spoken phrase when its text/IDs change. */
export function remapCaptionTransforms(before: EditDocument, after: EditDocument): EditDocument {
  if (!before.captionTransforms || !Object.keys(before.captionTransforms).length) return after;
  const previous = captionGroups(mappedWords(before), before.captions.wordsPerLine)
    .map(words => ({ words, key: captionKey(before, words) }));
  const placements: Record<string, CaptionTransform> = {};
  for (const words of captionGroups(mappedWords(after), after.captions.wordsPerLine)) {
    const key = captionKey(after, words);
    if (after.captionTransforms?.[key]) { placements[key] = after.captionTransforms[key]; continue; }
    const run = JSON.parse(key)[0];
    let best = 0;
    for (const old of previous) {
      const placement = before.captionTransforms[old.key];
      if (!placement || JSON.parse(old.key)[0] !== run) continue;
      const overlap = Math.min(words.at(-1)!.end, old.words.at(-1)!.end) - Math.max(words[0].start, old.words[0].start);
      if (overlap > best) { best = overlap; placements[key] = placement; }
    }
  }
  return { ...after, captionTransforms: placements };
}
/** The spoken word stays active until the next word in its group starts. */
export function activeWordIndex(group: CaptionWord[], time: number) {
  for (let i = group.length - 1; i >= 0; i--)
    if (time >= group[i].start) return i;
  return -1;
}
export function outputTime(
  doc: EditDocument,
  segmentIndex: number,
  sourceTime: number,
) {
  const segment = doc.segments[segmentIndex];
  return (
    doc.segments
      .slice(0, segmentIndex)
      .reduce((sum, s) => sum + segmentLength(s), 0) +
    (sourceTime - segment.start) / speedOf(segment)
  );
}
export function splitSegment(
  doc: EditDocument,
  index: number,
  at: number,
): EditDocument {
  const segment = doc.segments[index];
  if (!segment || at - segment.start < 0.04 || segment.end - at < 0.04)
    return doc;
  const segments = [...doc.segments];
  segments.splice(
    index,
    1,
    { ...segment, end: at },
    { id: uid(), start: at, end: segment.end },
  );
  return { ...doc, segments };
}
/** Correcting a phrase retains existing time anchors; inserted words share only the replaced span. */
export function replaceWords(
  words: CaptionWord[],
  text: string,
  duration: number,
): CaptionWord[] {
  const tokens = text.trim().split(/\s+/).filter(Boolean);
  // LCS anchors preserve unchanged words, including those after an insertion/deletion.
  const rows = words.length + 1,
    cols = tokens.length + 1;
  if (rows * cols > 1_000_000)
    throw new Error("Edit this long transcript one word at a time.");
  const table = Array.from({ length: rows }, () => new Uint16Array(cols));
  for (let i = words.length - 1; i >= 0; i--)
    for (let j = tokens.length - 1; j >= 0; j--)
      table[i][j] =
        words[i].text === tokens[j]
          ? table[i + 1][j + 1] + 1
          : Math.max(table[i + 1][j], table[i][j + 1]);
  const anchors: [number, number][] = [[-1, -1]];
  let i = 0,
    j = 0;
  while (i < words.length && j < tokens.length) {
    if (words[i].text === tokens[j]) {
      anchors.push([i++, j++]);
    } else if (table[i + 1][j] >= table[i][j + 1]) i++;
    else j++;
  }
  anchors.push([words.length, tokens.length]);
  const result: CaptionWord[] = [];
  for (let k = 1; k < anchors.length; k++) {
    const [prevI, prevJ] = anchors[k - 1],
      [nextI, nextJ] = anchors[k];
    const count = nextJ - prevJ - 1;
    const start =
      nextI > prevI + 1 ? words[prevI + 1].start : (words[prevI]?.end ?? 0);
    const end =
      nextI > prevI + 1
        ? words[nextI - 1].end
        : (words[nextI]?.start ?? duration);
    for (let n = 0; n < count; n++) {
      const from = start + (Math.max(0.01, end - start) * n) / count;
      result.push({
        id: uid(),
        text: tokens[prevJ + n + 1].slice(0, 120),
        start: clamp(from, 0, duration - 0.01),
        end: clamp(
          start + (Math.max(0.01, end - start) * (n + 1)) / count,
          from + 0.001,
          duration,
        ),
        highlight: false,
      });
    }
    if (nextI < words.length) result.push({ ...words[nextI] });
  }
  return result;
}

/** Replace one displayed phrase using original source timings, including after cuts. */
export function replaceCaptionGroup(doc: EditDocument, ids: string[], text: string, duration: number): EditDocument {
  const selected = new Set(ids);
  const byId = new Map(doc.words.map(word => [word.id, word]));
  const words = [...selected].flatMap(id => byId.has(id) ? [byId.get(id)!] : []);
  if (!words.length) return doc;
  let replacement: CaptionWord[];
  if (words.every((word, index) => !index || word.start >= words[index - 1].start)) {
    replacement = replaceWords(words, text, duration);
  } else {
    // A phrase may cross reordered segments. Align the typed words in display
    // order, then put each result back inside its original source-word slot.
    const slots = words.map((word, index) => ({ ...word, start: index, end: index + 1 }));
    replacement = replaceWords(slots, text, slots.length).map(word => {
      const index = Math.min(words.length - 1, Math.floor((word.start + word.end) / 2));
      const source = words[index], span = source.end - source.start, minimum = Math.min(0.001, span / 2);
      const start = source.start + clamp(word.start - index, 0, 1 - minimum / span) * span;
      return { ...word, start, end: Math.max(start + minimum, source.start + clamp(word.end - index, 0, 1) * span) };
    });
  }
  replacement.sort((a, b) => a.start - b.start);
  let inserted = false;
  return remapCaptionTransforms(doc, { ...doc, words: doc.words.flatMap(word => {
    if (!selected.has(word.id)) return [word];
    if (inserted) return [];
    inserted = true;
    return replacement;
  }) });
}

export const BROLL_MIN_SECONDS = 0.2;
export const BROLL_CONTINUATION_MIN_SECONDS = 0.04;
export const BROLL_FADE_SECONDS = 0.25;
export const brollMinimum = (clip: BRollClip) =>
  clip.fadeIn === false || clip.fadeOut === false ? BROLL_CONTINUATION_MIN_SECONDS : BROLL_MIN_SECONDS;
export const brollFadeDuration = (clip: BRollClip) =>
  clip.fadeDuration ?? Math.min(BROLL_FADE_SECONDS, (clip.end - clip.start) / 3);
export const brollOf = (doc: EditDocument) => doc.broll ?? [];
export const footageKey = (footage: BRollFootage) =>
  `${footage.id}/${footage.width}x${footage.height}`;
export const footageUrl = (endpoint: string, footage: BRollFootage) =>
  `${endpoint}/broll/footage/${footage.id}/${footage.width}x${footage.height}.mp4`;

/** The B-roll clip on screen at a source time, if any. */
export function brollAt(doc: EditDocument, sourceTime: number) {
  return brollOf(doc).find((b) => sourceTime >= b.start && sourceTime < b.end) ?? null;
}

/**
 * How opaque a B-roll clip is at a source time: it dissolves in over its first
 * and out over its last quarter second, as the export does.
 */
export function brollAlpha(clip: BRollClip, sourceTime: number) {
  const fade = brollFadeDuration(clip);
  if (fade <= 0) return 1;
  return clamp(Math.min(
    clip.fadeIn === false ? 1 : (sourceTime - clip.start) / fade,
    clip.fadeOut === false ? 1 : (clip.end - sourceTime) / fade,
  ), 0, 1);
}

/** Room for a B-roll clip around `at`: from the previous clip's end to the next one's start. */
export function brollGap(doc: EditDocument, at: number, duration: number, ignore?: string) {
  let start = 0,
    end = duration;
  for (const b of brollOf(doc)) {
    if (b.id === ignore) continue;
    if (b.end <= at) start = Math.max(start, b.end);
    else if (b.start > at) end = Math.min(end, b.start);
    else return null;
  }
  return { start, end };
}

/**
 * Insert footage at `at` (source seconds) for up to `length` seconds, fitted
 * into the free space there and the footage's own length. Null when no room.
 */
export function insertBroll(
  doc: EditDocument,
  footage: BRollFootage,
  at: number,
  duration: number,
  query = "",
  length = 3,
): { doc: EditDocument; id: string } | null {
  const gap = brollGap(doc, at, duration);
  if (!gap) return null;
  const start = clamp(at, gap.start, gap.end);
  const end = Math.min(gap.end, start + Math.min(length, footage.duration));
  if (end - start < BROLL_MIN_SECONDS - 1e-9) return null;
  const id = uid();
  const clip: BRollClip = { id, start, end, offset: 0, query, footage };
  const broll = [...brollOf(doc), clip].sort((a, b) => a.start - b.start);
  return { doc: { ...doc, broll }, id };
}

/**
 * Move or resize a B-roll clip, kept inside the clip, clear of its neighbours,
 * and no longer than its footage (after its offset).
 */
export function placeBroll(
  doc: EditDocument,
  id: string,
  start: number,
  end: number,
  duration: number,
): EditDocument {
  const clip = brollOf(doc).find((b) => b.id === id);
  if (!clip) return doc;
  const others = brollOf(doc).filter((b) => b.id !== id);
  const before = Math.max(0, ...others.filter((b) => b.end <= clip.start + 1e-6).map((b) => b.end));
  const after = Math.min(duration, ...others.filter((b) => b.start >= clip.end - 1e-6).map((b) => b.start));
  const minimum = brollMinimum(clip);
  const maxLength = Math.max(minimum, clip.footage.duration - clip.offset);
  let nextStart = clamp(start, before, after - minimum);
  let nextEnd = clamp(end, nextStart + minimum, Math.min(after, nextStart + maxLength));
  if (Math.abs(end - start - (clip.end - clip.start)) < 1e-6) {
    // A move keeps the length; clamping one edge shifts the other.
    const length = Math.min(clip.end - clip.start, after - before);
    nextStart = clamp(start, before, after - length);
    nextEnd = nextStart + length;
  }
  return {
    ...doc,
    broll: brollOf(doc).map((b) => (b.id === id ? { ...b, start: nextStart, end: nextEnd } : b)),
  };
}

/** Map a track edge back to source time; a right edge belongs to the preceding segment. */
function sourceAtTrackTime(doc: EditDocument, time: number, edge: "start" | "end") {
  const items = sequence(doc);
  const at = clamp(time, 0, editDuration(doc));
  const index = items.findIndex(item => at >= item.start && (edge === "end" ? at <= item.end : at < item.end));
  const i = index < 0 ? items.length - 1 : index, item = items[i];
  // A split with no source-time jump is still continuous footage. Clamp to
  // that whole run, so dragging a continuation cannot snap to the split edge.
  let first = i, last = i;
  while (first > 0 && Math.abs(items[first - 1].segment.end - items[first].segment.start) < 1e-6) first--;
  while (last + 1 < items.length && Math.abs(items[last].segment.end - items[last + 1].segment.start) < 1e-6) last++;
  return { source: item.segment.start + (at - item.start) * speedOf(item.segment), segment: { ...item.segment, start: items[first].segment.start, end: items[last].segment.end } };
}

/** Timeline gestures use edit seconds; persisted B-roll stays anchored to source footage. */
export function placeBrollOnTimeline(
  doc: EditDocument, id: string, piece: { start: number; end: number; offset: number },
  mode: "move" | "start" | "end", delta: number, duration: number,
): EditDocument {
  const clip = brollOf(doc).find(clip => clip.id === id);
  if (!clip) return doc;
  const edge = mode === "end" ? "end" : "start";
  const origin = clip.start + piece.offset - clip.offset + (edge === "end" ? piece.end - piece.start : 0);
  const target = sourceAtTrackTime(doc, piece[edge] + delta, edge);
  // At a cut, keep the grabbed piece inside the destination's kept source
  // range instead of leaving only a sliver before a removed interval.
  const visible = Math.min(piece.end - piece.start, target.segment.end - target.segment.start);
  const destination = mode === "move" ? clamp(target.source, target.segment.start, target.segment.end - visible) : target.source;
  const shift = destination - origin;
  const placed = placeBroll(doc, id, clip.start + (mode === "end" ? 0 : shift), clip.end + (mode === "start" ? 0 : shift), duration);
  if (mode !== "start") return placed;
  // Head trimming keeps the remaining stock frames in place.
  return { ...placed, broll: brollOf(placed).map(b => b.id === id ? { ...b, offset: Math.max(0, clip.offset + b.start - clip.start) } : b) };
}

/** B-roll pieces on the output timeline, mirroring the server's mapped_broll. */
export function mappedBroll(doc: EditDocument) {
  const pieces: {
    segmentId: string;
    clip: BRollClip;
    start: number;
    end: number;
    offset: number;
    fadeIn: boolean;
    fadeOut: boolean;
    fadeDuration: number;
  }[] = [];
  let cursor = 0;
  const ordered = [...brollOf(doc)].sort((a, b) => a.start - b.start);
  for (const segment of doc.segments) {
    for (const clip of ordered) {
      const start = Math.max(segment.start, clip.start),
        end = Math.min(segment.end, clip.end);
      if (end - start >= BROLL_CONTINUATION_MIN_SECONDS - 1e-9)
        pieces.push({
          segmentId: segment.id,
          clip,
          start: cursor + (start - segment.start) / speedOf(segment),
          end: cursor + (end - segment.start) / speedOf(segment),
          offset: clip.offset + start - clip.start,
          fadeIn: clip.fadeIn !== false && start - clip.start < 0.02,
          fadeOut: clip.fadeOut !== false && clip.end - end < 0.02,
          fadeDuration: brollFadeDuration(clip),
        });
    }
    cursor += segmentLength(segment);
  }
  return pieces;
}

/** Segments laid out back to back on the edit (output) timeline. */
export function sequence(doc: EditDocument) {
  let cursor = 0;
  return doc.segments.map((segment, index) => {
    const start = cursor;
    cursor += segmentLength(segment);
    return { segment, index, start, end: cursor };
  });
}

/** The segment and source time playing at an edit (output) time. */
export function locate(doc: EditDocument, time: number) {
  const items = sequence(doc);
  const total = items.length ? items[items.length - 1].end : 0;
  const at = clamp(time, 0, Math.max(0, total - 0.001));
  const item = items.find((i) => at >= i.start && at < i.end) ?? items[items.length - 1];
  return { index: item.index, source: item.segment.start + (at - item.start) * speedOf(item.segment) };
}
