/**
 * Keyboard layouts modelled on well-known video editors, so muscle memory carries
 * over. Each preset maps editor actions to key bindings; the workspace runs the
 * first action whose binding matches a keydown.
 */
export type ShortcutAction =
  | "playPause"
  | "play"
  | "pause"
  | "frameBack"
  | "frameForward"
  | "jumpBack"
  | "jumpForward"
  | "previousEdit"
  | "nextEdit"
  | "setIn"
  | "setOut"
  | "split"
  | "deleteSelection"
  | "zoomIn"
  | "zoomOut"
  | "zoomFit"
  | "undo"
  | "redo"
  | "save"
  | "help";

/** `key` is KeyboardEvent.key lowercased ("space" for the space bar); `mod` is Ctrl, or ⌘ on a Mac. */
export interface Binding {
  key: string;
  mod?: boolean;
  shift?: boolean;
  alt?: boolean;
}
export type ShortcutPreset = "supoclip" | "premiere" | "resolve" | "finalcut" | "vegas" | "aftereffects" | "capcut";
type Bindings = Partial<Record<ShortcutAction, Binding[]>>;

const k = (key: string, mods: Omit<Binding, "key"> = {}): Binding => ({ key, ...mods });
const COMMON: Bindings = {
  undo: [k("z", { mod: true })],
  redo: [k("z", { mod: true, shift: true }), k("y", { mod: true })],
  save: [k("s", { mod: true })],
  help: [k("?")],
  deleteSelection: [k("delete"), k("backspace")],
};
const ARROW_FRAMES: Bindings = {
  frameBack: [k("arrowleft")],
  frameForward: [k("arrowright")],
  jumpBack: [k("arrowleft", { shift: true })],
  jumpForward: [k("arrowright", { shift: true })],
};
/** Premiere, Resolve and Final Cut share J/K/L shuttle keys and ↑/↓ between cuts. */
const SHUTTLE: Bindings = {
  play: [k("l")],
  pause: [k("k")],
  jumpBack: [k("j"), k("arrowleft", { shift: true })],
  previousEdit: [k("arrowup")],
  nextEdit: [k("arrowdown")],
  setIn: [k("i")],
  setOut: [k("o")],
};

export const SHORTCUT_PRESETS: Record<ShortcutPreset, { name: string; bindings: Bindings }> = {
  supoclip: {
    name: "SupoClip",
    bindings: {
      ...COMMON,
      ...ARROW_FRAMES,
      playPause: [k("space")],
      setIn: [k("i")],
      setOut: [k("o")],
      split: [k("s")],
      zoomIn: [k("=")],
      zoomOut: [k("-")],
      zoomFit: [k("\\")],
    },
  },
  premiere: {
    name: "Adobe Premiere Pro",
    bindings: {
      ...COMMON,
      ...ARROW_FRAMES,
      ...SHUTTLE,
      playPause: [k("space")],
      split: [k("k", { mod: true })],
      zoomIn: [k("=")],
      zoomOut: [k("-")],
      zoomFit: [k("\\")],
    },
  },
  resolve: {
    name: "DaVinci Resolve",
    bindings: {
      ...COMMON,
      ...ARROW_FRAMES,
      ...SHUTTLE,
      playPause: [k("space")],
      split: [k("b", { mod: true }), k("\\", { mod: true })],
      zoomIn: [k("=", { mod: true })],
      zoomOut: [k("-", { mod: true })],
      zoomFit: [k("z", { shift: true })],
    },
  },
  finalcut: {
    name: "Final Cut Pro",
    bindings: {
      ...COMMON,
      ...ARROW_FRAMES,
      ...SHUTTLE,
      playPause: [k("space")],
      split: [k("b", { mod: true })],
      zoomIn: [k("=", { mod: true })],
      zoomOut: [k("-", { mod: true })],
      zoomFit: [k("z", { shift: true })],
    },
  },
  vegas: {
    name: "VEGAS Pro",
    bindings: {
      ...COMMON,
      playPause: [k("space")],
      frameBack: [k("arrowleft"), k("arrowleft", { alt: true })],
      frameForward: [k("arrowright"), k("arrowright", { alt: true })],
      jumpBack: [k("arrowleft", { shift: true })],
      jumpForward: [k("arrowright", { shift: true })],
      previousEdit: [k("arrowleft", { mod: true })],
      nextEdit: [k("arrowright", { mod: true })],
      setIn: [k("i")],
      setOut: [k("o")],
      split: [k("s")],
      zoomIn: [k("arrowup")],
      zoomOut: [k("arrowdown")],
    },
  },
  aftereffects: {
    name: "Adobe After Effects",
    bindings: {
      ...COMMON,
      playPause: [k("space")],
      frameBack: [k("pageup"), k("arrowleft", { mod: true })],
      frameForward: [k("pagedown"), k("arrowright", { mod: true })],
      jumpBack: [k("pageup", { shift: true })],
      jumpForward: [k("pagedown", { shift: true })],
      previousEdit: [k("j")],
      nextEdit: [k("k")],
      setIn: [k("[", { alt: true })],
      setOut: [k("]", { alt: true })],
      split: [k("d", { mod: true, shift: true })],
      zoomIn: [k("=")],
      zoomOut: [k("-")],
      zoomFit: [k(";")],
    },
  },
  capcut: {
    name: "CapCut",
    bindings: {
      ...COMMON,
      ...ARROW_FRAMES,
      playPause: [k("space")],
      // CapCut's Q/W trim the clip left/right of the playhead.
      setIn: [k("q")],
      setOut: [k("w")],
      split: [k("b", { mod: true })],
      zoomIn: [k("=", { mod: true })],
      zoomOut: [k("-", { mod: true })],
      zoomFit: [k("z", { shift: true })],
    },
  },
};

export const SHORTCUT_ACTIONS = [
  "playPause", "play", "pause", "frameBack", "frameForward", "jumpBack", "jumpForward",
  "previousEdit", "nextEdit", "setIn", "setOut", "split", "deleteSelection",
  "zoomIn", "zoomOut", "zoomFit", "undo", "redo", "save", "help",
] as const satisfies readonly ShortcutAction[];

// Physical keys, for layouts (or Alt on a Mac) that type another character.
const CODES: Record<string, string> = {
  "[": "BracketLeft", "]": "BracketRight", "=": "Equal", "-": "Minus", "\\": "Backslash", ";": "Semicolon",
};
const SHIFTED: Record<string, string> = { "+": "=", _: "-" };

function matches(binding: Binding, event: KeyboardEvent) {
  const typed = event.key === " " ? "space" : event.key.toLowerCase();
  const key = SHIFTED[typed] ?? typed;
  const letter = /^[a-z]$/.test(binding.key);
  if (key !== binding.key && !(CODES[binding.key] && event.code === CODES[binding.key])) {
    // Letters by physical key too, so Alt/Option combinations still match.
    if (!letter || event.code !== `Key${binding.key.toUpperCase()}`) return false;
  }
  if (!!binding.mod !== (event.ctrlKey || event.metaKey)) return false;
  if (!!binding.alt !== event.altKey) return false;
  // Symbols such as "?" or "+" need Shift on most layouts; only named keys and letters compare it.
  const symbol = binding.key.length === 1 && !letter;
  return symbol && binding.shift === undefined ? true : !!binding.shift === event.shiftKey;
}

export function shortcutAction(preset: ShortcutPreset, event: KeyboardEvent): ShortcutAction | null {
  const bindings = SHORTCUT_PRESETS[preset].bindings;
  // Bindings with more modifiers win, so Shift+← is a jump rather than a frame step.
  const candidates = SHORTCUT_ACTIONS.flatMap((action) => (bindings[action] ?? []).map((binding) => ({ action, binding })));
  const weight = (b: Binding) => Number(!!b.mod) + Number(!!b.shift) + Number(!!b.alt);
  candidates.sort((a, b) => weight(b.binding) - weight(a.binding));
  return candidates.find(({ binding }) => matches(binding, event))?.action ?? null;
}

/** Labels for the Keys component: "mod"/"shift"/"alt" are translated by the caller. */
export function bindingKeys(binding: Binding): string[] {
  const names: Record<string, string> = {
    arrowleft: "←", arrowright: "→", arrowup: "↑", arrowdown: "↓",
    pageup: "Page Up", pagedown: "Page Down", delete: "Delete", backspace: "Backspace", space: "space",
  };
  return [
    ...(binding.mod ? ["mod"] : []),
    ...(binding.alt ? ["alt"] : []),
    ...(binding.shift ? ["shift"] : []),
    names[binding.key] ?? binding.key.toUpperCase(),
  ];
}

export const SHORTCUT_STORAGE_KEY = "supoclip.editor.shortcuts";
export function savedPreset(): ShortcutPreset {
  try {
    const value = localStorage.getItem(SHORTCUT_STORAGE_KEY);
    return value && value in SHORTCUT_PRESETS ? (value as ShortcutPreset) : "supoclip";
  } catch {
    return "supoclip";
  }
}
