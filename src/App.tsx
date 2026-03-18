import { useEffect, useMemo, useRef, useState } from "react";

type KeyId = "L1" | "L2" | "R1" | "R2";
type SymbolKey = "L" | "R" | "B";
type PatternValue = string | "BACKSPACE";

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
const SEQUENCE_RESET_MS = 600;
const MAX_PATTERN_LENGTH = 3;
const DUPLICATE_PRESS_GUARD_MS = 90;

const PATTERNS = [
  "L",
  "R",
  "B",
  "LL",
  "LR",
  "LB",
  "RR",
  "RB",
  "BB",
  "LLL",
  "LLR",
  "LLB",
  "LRL",
  "LRR",
  "LRB",
  "LBL",
  "LBR",
  "LBB",
  "RLL",
  "RLR",
  "RLB",
  "RRL",
  "RRR",
  "RRB",
  "RBL",
  "RBR",
  "RBB",
  "BLL",
  "BLR",
] as const;

const PATTERN_VALUES = [
  "e",
  "t",
  "a",
  "BACKSPACE",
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
] as const satisfies readonly PatternValue[];

const KEYS: KeyDefinition[] = [
  { id: "L1", hand: "Left hand", side: "L", keyHint: "D" },
  { id: "L2", hand: "Left hand", side: "L", keyHint: "F" },
  { id: "R1", hand: "Right hand", side: "R", keyHint: "J" },
  { id: "R2", hand: "Right hand", side: "R", keyHint: "K" },
];

const KEY_MAP: Record<KeyId, KeyDefinition> = KEYS.reduce(
  (acc, key) => ({ ...acc, [key.id]: key }),
  {} as Record<KeyId, KeyDefinition>
);

const PATTERN_MAP: Record<string, PatternValue> = PATTERNS.reduce(
  (acc, pattern, index) => {
    const value = PATTERN_VALUES[index];
    if (value) {
      acc[pattern] = value;
    }
    return acc;
  },
  {} as Record<string, PatternValue>
);

const KEYBOARD_TO_ID: Record<string, KeyId> = {
  d: "L1",
  f: "L2",
  j: "R1",
  k: "R2",
};

export default function App() {
  const [currentSequence, setCurrentSequence] = useState("");
  const [output, setOutput] = useState("");
  const [activeKeys, setActiveKeys] = useState<KeyId[]>([]);
  const [mistakes, setMistakes] = useState(0);
  const [showPhysicalMapping, setShowPhysicalMapping] = useState(false);

  const currentSequenceRef = useRef("");
  const sequenceTimerRef = useRef<number | null>(null);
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
    []
  );

  function formatPattern(pattern: string) {
    if (!showPhysicalMapping) {
      return pattern;
    }

    return pattern
      .split("")
      .map((symbol) => {
        if (symbol === "L") {
          return "F";
        }

        if (symbol === "R") {
          return "J";
        }

        return "•";
      })
      .join("");
  }

  function formatSequence(sequence: string) {
    if (!sequence) {
      return "-";
    }

    return formatPattern(sequence);
  }

  function queueSymbol(symbol: SymbolKey) {
    const next = `${currentSequenceRef.current}${symbol}`;

    if (sequenceTimerRef.current) {
      window.clearTimeout(sequenceTimerRef.current);
    }

    if (next.length > MAX_PATTERN_LENGTH) {
      currentSequenceRef.current = "";
      setCurrentSequence("");
      setMistakes((prevMistakes) => prevMistakes + 1);
      return;
    }

    currentSequenceRef.current = next;
    setCurrentSequence(next);

    sequenceTimerRef.current = window.setTimeout(() => {
      const sequenceToFlush = currentSequenceRef.current;
      const value = PATTERN_MAP[sequenceToFlush];

      if (value === "BACKSPACE") {
        setOutput((prevOutput) => prevOutput.slice(0, -1));
      } else if (value) {
        setOutput((prevOutput) => `${prevOutput}${value}`);
      } else if (sequenceToFlush) {
        setMistakes((prevMistakes) => prevMistakes + 1);
      }

      currentSequenceRef.current = "";
      setCurrentSequence("");
      sequenceTimerRef.current = null;
    }, SEQUENCE_RESET_MS);
  }

  function registerPress(id: KeyId) {
    const now = Date.now();
    const lastAcceptedPress = lastAcceptedPressRef.current;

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
    const pendingPress = pendingPressRef.current;

    setActiveKeys((prev) => (prev.includes(id) ? prev : [...prev, id]));

    if (
      pendingPress &&
      pendingPress.id !== id &&
      now - pendingPress.time <= THRESHOLD_MS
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

      queueSymbol(KEY_MAP[pendingPress.id].side);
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
    setCurrentSequence("");
    setMistakes(0);
    currentSequenceRef.current = "";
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
              <div className="sequence-box">{formatSequence(currentSequence)}</div>
              <span className="status-meta">Mistakes: {mistakes}</span>
            </div>
          </div>

          <div className="keyboard">
            {KEYS.map((key) => {
              const isActive = activeKeys.includes(key.id);
              const isPrimaryKey = key.id === "L2" || key.id === "R1";

              return (
                <button
                  key={key.id}
                  type="button"
                  className={`keycap home-key ${isPrimaryKey ? "primary-key" : "secondary-key"} ${isActive ? "active" : ""}`}
                  onPointerDown={() => registerPress(key.id)}
                  onPointerUp={() => releasePress(key.id)}
                  onPointerLeave={() => releasePress(key.id)}
                >
                  <span className="key-letter">{key.keyHint}</span>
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
              <h2>Current letter layout</h2>
            </div>
            <label className="mapping-toggle">
              <span className="mapping-toggle-text">Show F/J mapping</span>
              <button
                type="button"
                className={`toggle-switch ${showPhysicalMapping ? "on" : ""}`}
                aria-pressed={showPhysicalMapping}
                onClick={() => setShowPhysicalMapping((prev) => !prev)}
              >
                <span className="toggle-knob" />
              </button>
            </label>
          </div>

          <div className="legend-grid">
            {legendEntries.map(({ pattern, value }) => (
              <div className="legend-item" key={pattern}>
                <span className="legend-pattern">{formatPattern(pattern)}</span>
                <span className="legend-letter">
                  {value === "BACKSPACE" ? "⌫" : value}
                </span>
              </div>
            ))}
          </div>

          <p className="legend-note">
            <strong>B</strong> means pressing two keys together within {THRESHOLD_MS} ms.
            {showPhysicalMapping ? " In F/J mode, • marks that chord." : ""}
          </p>
        </section>
      </main>
    </div>
  );
}
