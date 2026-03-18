import { useEffect, useMemo, useRef, useState } from "react";

type KeyId = "D" | "F" | "J" | "K";
type SymbolKey = "L" | "R" | "B";

type KeyDefinition = {
  id: KeyId;
  hand: "Left hand" | "Right hand";
  side: "L" | "R";
  keyHint: string;
};

type PressInfo = {
  id: KeyId;
  time: number;
};

const THRESHOLD_MS = 150;
const CHORD_THRESHOLD_MS = 100;
const SEQUENCE_RESET_MS = 600;
const MAX_PATTERN_LENGTH = 3;
const DUPLICATE_PRESS_GUARD_MS = 90;

const PATTERNS = [
  "L",
  "R",
  "B",
  "LL",
  "RR",
  "LR",
  "RL",
  "LB",
  "RB",
  "BL",
  "BR",
  "BB",
  "LRL",
  "RLR",
  "LLR",
  "RRL",
  "RRB",
  "LRR",
  "RLL",
  "LLB",
  "RLB",
  "LRB",
  "LBR",
  "RBL",
  "BLR",
  "BRL",
] as const;

const PATTERN_VALUES = [
  "e",
  "t",
  "a",
  "o",
  "i",
  "n",
  "s",
  "h",
  "r",
  "d",
  "l",
  "u",
  "c",
  "m",
  "w",
  "f",
  "g",
  "y",
  "p",
  "b",
  "v",
  "k",
  "j",
  "x",
  "q",
  "z",
] as const;

const KEYS: KeyDefinition[] = [
  { id: "D", hand: "Left hand", side: "L", keyHint: "D" },
  { id: "F", hand: "Left hand", side: "L", keyHint: "F" },
  { id: "J", hand: "Right hand", side: "R", keyHint: "J" },
  { id: "K", hand: "Right hand", side: "R", keyHint: "K" },
];

const KEY_MAP: Record<KeyId, KeyDefinition> = KEYS.reduce(
  (acc, key) => ({ ...acc, [key.id]: key }),
  {} as Record<KeyId, KeyDefinition>
);

const PATTERN_MAP: Record<string, string> = PATTERNS.reduce(
  (acc, pattern, index) => {
    const value = PATTERN_VALUES[index];
    if (value) {
      acc[pattern] = value;
    }
    return acc;
  },
  {} as Record<string, string>
);

const KEYBOARD_TO_ID: Record<string, KeyId> = {
  d: "D",
  f: "F",
  j: "J",
  k: "K",
};

const LETTER_KEYS: KeyId[] = ["F", "J"];

export default function App() {
  const [displaySequence, setDisplaySequence] = useState("");
  const [output, setOutput] = useState("");
  const [activeKeys, setActiveKeys] = useState<KeyId[]>([]);
  const [mistakes, setMistakes] = useState(0);
  const [labelMode, setLabelMode] = useState<"physical" | "positional">("physical");

  const currentSequenceRef = useRef("");
  const displaySequenceRef = useRef("");
  const sequenceTimerRef = useRef<number | null>(null);
  const displaySequenceTimerRef = useRef<number | null>(null);
  const pendingPressRef = useRef<PressInfo | null>(null);
  const pendingSingleTimerRef = useRef<number | null>(null);
  const pressedKeysRef = useRef<Set<string>>(new Set());
  const activeKeysRef = useRef<Set<KeyId>>(new Set());
  const lastAcceptedPressRef = useRef<PressInfo | null>(null);

  const legendEntries = useMemo(
    () =>
      PATTERNS.map((pattern, index) => ({
        pattern,
        value: PATTERN_VALUES[index],
      })),
    [labelMode]
  );

  function formatPattern(pattern: string) {
    return pattern
      .split("")
      .map((symbol) => {
        if (symbol === "L") {
          return labelMode === "physical" ? "F" : "L";
        }

        if (symbol === "R") {
          return labelMode === "physical" ? "J" : "R";
        }

        if (symbol === "B") {
          return "•";
        }

        if (symbol === "D") {
          return labelMode === "physical" ? "D" : "\u2190";
        }

        if (symbol === "K") {
          return labelMode === "physical" ? "K" : "\u2192";
        }

        return symbol;
      })
      .join("");
  }

  function formatKeyLabel(id: KeyId) {
    if (labelMode === "physical") {
      return id;
    }

    if (id === "D") return "\u2190";
    if (id === "F") return "L";
    if (id === "J") return "R";
    return "\u2192";
  }

  function formatSequence(sequence: string) {
    if (!sequence) {
      return "-";
    }

    return formatPattern(sequence);
  }

  function setVisibleSequence(nextSequence: string) {
    if (displaySequenceTimerRef.current) {
      window.clearTimeout(displaySequenceTimerRef.current);
      displaySequenceTimerRef.current = null;
    }

    displaySequenceRef.current = nextSequence;
    setDisplaySequence(nextSequence);
  }

  function appendVisibleToken(token: string) {
    setVisibleSequence(`${displaySequenceRef.current}${token}`);
  }

  function scheduleVisibleSequenceClear(delayMs = 220) {
    if (displaySequenceTimerRef.current) {
      window.clearTimeout(displaySequenceTimerRef.current);
    }

    displaySequenceTimerRef.current = window.setTimeout(() => {
      displaySequenceRef.current = "";
      setDisplaySequence("");
      displaySequenceTimerRef.current = null;
    }, delayMs);
  }

  function commitSequence() {
    const sequenceToFlush = currentSequenceRef.current;

    if (sequenceTimerRef.current) {
      window.clearTimeout(sequenceTimerRef.current);
      sequenceTimerRef.current = null;
    }

    if (!sequenceToFlush) {
      return;
    }

    const value = PATTERN_MAP[sequenceToFlush];

    if (value) {
      setOutput((prevOutput) => `${prevOutput}${value}`);
    } else {
      setMistakes((prevMistakes) => prevMistakes + 1);
    }

    currentSequenceRef.current = "";
    scheduleVisibleSequenceClear();
  }

  function queueSymbol(symbol: SymbolKey) {
    const next = `${currentSequenceRef.current}${symbol}`;

    if (sequenceTimerRef.current) {
      window.clearTimeout(sequenceTimerRef.current);
    }

    if (next.length > MAX_PATTERN_LENGTH) {
      currentSequenceRef.current = "";
      scheduleVisibleSequenceClear();
      setMistakes((prevMistakes) => prevMistakes + 1);
      return;
    }

    currentSequenceRef.current = next;
    appendVisibleToken(symbol);

    sequenceTimerRef.current = window.setTimeout(() => {
      commitSequence();
    }, SEQUENCE_RESET_MS);
  }

  function registerPress(id: KeyId) {
    const now = Date.now();
    const pendingPress = pendingPressRef.current;
    const lastAcceptedPress = lastAcceptedPressRef.current;

    if (id === "K") {
      if (pendingSingleTimerRef.current) {
        window.clearTimeout(pendingSingleTimerRef.current);
        pendingSingleTimerRef.current = null;
      }

      if (pendingPress && LETTER_KEYS.includes(pendingPress.id)) {
        queueSymbol(KEY_MAP[pendingPress.id].side);
        pendingPressRef.current = null;
      }

      appendVisibleToken("K");
      commitSequence();
      return;
    }

    if (id === "D") {
      const nextVisibleSequence = `${displaySequenceRef.current}D`;
      setVisibleSequence(nextVisibleSequence);

      if (nextVisibleSequence.endsWith("DD")) {
        if (pendingSingleTimerRef.current) {
          window.clearTimeout(pendingSingleTimerRef.current);
          pendingSingleTimerRef.current = null;
        }

        currentSequenceRef.current = "";
        pendingPressRef.current = null;
        setOutput((prevOutput) => prevOutput.slice(0, -1));
        scheduleVisibleSequenceClear();
      }

      return;
    }

    if (
      lastAcceptedPress &&
      lastAcceptedPress.id === id &&
      now - lastAcceptedPress.time < DUPLICATE_PRESS_GUARD_MS
    ) {
      return;
    }

    if (activeKeysRef.current.has(id)) {
      return;
    }

    activeKeysRef.current.add(id);
    lastAcceptedPressRef.current = { id, time: now };
    const currentKey = KEY_MAP[id];

    setActiveKeys((prev) => (prev.includes(id) ? prev : [...prev, id]));

    if (!LETTER_KEYS.includes(id)) {
      return;
    }

    if (
      pendingPress &&
      pendingPress.id !== id &&
      LETTER_KEYS.includes(pendingPress.id) &&
      now - pendingPress.time <= CHORD_THRESHOLD_MS
    ) {
      if (pendingSingleTimerRef.current) {
        window.clearTimeout(pendingSingleTimerRef.current);
        pendingSingleTimerRef.current = null;
      }

      pendingPressRef.current = null;
      queueSymbol("B");
      return;
    }

    if (pendingPress) {
      if (pendingSingleTimerRef.current) {
        window.clearTimeout(pendingSingleTimerRef.current);
      }

      if (LETTER_KEYS.includes(pendingPress.id)) {
        queueSymbol(KEY_MAP[pendingPress.id].side);
      }
    }

    pendingPressRef.current = { id, time: now };
    pendingSingleTimerRef.current = window.setTimeout(() => {
      if (pendingPressRef.current?.id === id) {
        queueSymbol(currentKey.side);
        pendingPressRef.current = null;
        pendingSingleTimerRef.current = null;
      }
    }, THRESHOLD_MS);
  }

  function releasePress(id: KeyId) {
    activeKeysRef.current.delete(id);
    setActiveKeys((prev) => prev.filter((key) => key !== id));
    pressedKeysRef.current.delete(id);
  }

  function resetOutput() {
    setOutput("");
    setMistakes(0);
    currentSequenceRef.current = "";
    displaySequenceRef.current = "";
    setDisplaySequence("");
    pendingPressRef.current = null;
    lastAcceptedPressRef.current = null;
    activeKeysRef.current.clear();

    if (sequenceTimerRef.current) {
      window.clearTimeout(sequenceTimerRef.current);
      sequenceTimerRef.current = null;
    }

    if (pendingSingleTimerRef.current) {
      window.clearTimeout(pendingSingleTimerRef.current);
      pendingSingleTimerRef.current = null;
    }
  }

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      const key = event.key.toLowerCase();
      const id = KEYBOARD_TO_ID[key];

      if (!id || pressedKeysRef.current.has(id)) {
        return;
      }

      pressedKeysRef.current.add(id);
      registerPress(id);
    }

    function handleKeyUp(event: KeyboardEvent) {
      const key = event.key.toLowerCase();
      const id = KEYBOARD_TO_ID[key];

      if (!id) {
        return;
      }

      releasePress(id);
    }

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (sequenceTimerRef.current) {
        window.clearTimeout(sequenceTimerRef.current);
      }

      if (pendingSingleTimerRef.current) {
        window.clearTimeout(pendingSingleTimerRef.current);
      }

      if (displaySequenceTimerRef.current) {
        window.clearTimeout(displaySequenceTimerRef.current);
      }
    };
  }, []);

  return (
    <div className="app-shell">
      <main className="app-frame">
        <section className="hero-card">
          <div className="topbar">
            <div>
              <div className="eyebrow">Four-finger keyboard</div>
              <h1>Chord typing prototype</h1>
            </div>
          </div>

          <div className="status-grid">
            <div className="status-panel">
              <span className="status-label">Output</span>
              <div className="output-box">
                {output || <span className="placeholder">Your text appears here</span>}
              </div>
            </div>

            <div className="status-panel compact">
              <span className="status-label">Current sequence</span>
              <div className="sequence-box">{formatSequence(displaySequence)}</div>
              <span className="status-meta">Mistakes: {mistakes}</span>
            </div>
          </div>

          <div className="keyboard">
            {KEYS.map((key) => {
              const isActive = activeKeys.includes(key.id);
              const isPrimaryKey = key.id === "F" || key.id === "J";

              return (
                <button
                  key={key.id}
                  type="button"
                  className={`keycap home-key ${isPrimaryKey ? "primary-key" : "secondary-key"} ${isActive ? "active" : ""}`}
                  onPointerDown={() => registerPress(key.id)}
                  onPointerUp={() => releasePress(key.id)}
                  onPointerLeave={() => releasePress(key.id)}
                >
                  <span className="key-letter">{formatKeyLabel(key.id)}</span>
                </button>
              );
            })}
          </div>

          <div className="controls">
            <button type="button" className="ghost-button" onClick={resetOutput}>
              Clear output
            </button>
          </div>
        </section>

        <section className="legend-card">
          <div className="legend-header">
            <div>
              <div className="eyebrow">Pattern map</div>
              <h2>Letter layout</h2>
            </div>
            <label className="mapping-toggle">
              <span className="mapping-toggle-text">
                {labelMode === "physical" ? "D / F / J / K" : "\u2190 / L / R / \u2192"}
              </span>
              <button
                type="button"
                className={`toggle-switch ${labelMode === "positional" ? "on" : ""}`}
                aria-pressed={labelMode === "positional"}
                onClick={() =>
                  setLabelMode((prev) =>
                    prev === "physical" ? "positional" : "physical"
                  )
                }
              >
                <span className="toggle-knob" />
              </button>
            </label>
          </div>

          <div className="legend-grid">
            {legendEntries.map(({ pattern, value }) => (
              <div className="legend-item" key={pattern}>
                <span className="legend-pattern">{formatPattern(pattern)}</span>
                <span className="legend-letter">{value}</span>
              </div>
            ))}
          </div>

          <p className="legend-note">
            <strong>•</strong> means pressing{" "}
            <strong>{labelMode === "physical" ? "F and J" : "L and R"}</strong>{" "}
            together within {CHORD_THRESHOLD_MS} ms.{" "}
            <strong>{labelMode === "physical" ? "K" : "\u2192"}</strong> finishes a
            sequence.{" "}
            <strong>{labelMode === "physical" ? "DD" : "\u2190\u2190"}</strong> is backspace.
          </p>
        </section>
      </main>
    </div>
  );
}
