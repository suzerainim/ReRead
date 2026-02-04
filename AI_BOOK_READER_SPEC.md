# 📘 AI Book Reader — Technical Specification (Cloud Code)

## Role
Senior full-stack engineer and system architect. Produce a production-ready architecture and code-first spec. No marketing language.

---

## 1) Project Structure

```
src/
├─ app/                         # App shell / routing (Tauri, Electron, or Web)
├─ modules/
│  ├─ library/
│  │  ├─ data/
│  │  ├─ db/
│  │  ├─ components/
│  │  ├─ services/
│  │  └─ state/
│  ├─ reader/
│  │  ├─ engine/
│  │  ├─ animations/
│  │  ├─ components/
│  │  ├─ services/
│  │  └─ state/
│  ├─ ai/
│  │  ├─ api/
│  │  ├─ prompts/
│  │  ├─ services/
│  │  └─ state/
│  ├─ tts/
│  │  ├─ services/
│  │  └─ state/
│  ├─ dictionary/
│  │  ├─ api/
│  │  ├─ components/
│  │  ├─ services/
│  │  └─ state/
│  ├─ statistics/
│  │  ├─ services/
│  │  └─ state/
│  ├─ downloads/
│  │  ├─ plugins/
│  │  ├─ services/
│  │  └─ state/
│  └─ hotkeys/
│     ├─ services/
│     └─ state/
├─ components/
│  ├─ buttons/
│  ├─ floating-panel/
│  ├─ popups/
│  └─ layout/
├─ theme/
│  ├─ colors.ts
│  ├─ typography.ts
│  └─ tokens.ts
├─ store/
└─ utils/
```

---

## 2) Module Architecture

### 2.1 Library Module

**Responsibilities**
- Import books, metadata extraction, covers.
- Collections, tags, search, sorting.
- Progress tracking per book + global.

**Key services**
```ts
// src/modules/library/services/libraryService.ts
export interface BookMeta {
  id: string;
  title: string;
  authors: string[];
  coverPath?: string;
  format: "epub" | "fb2" | "pdf" | "txt";
  tags: string[];
  addedAt: string;
}

export interface ReadingProgress {
  bookId: string;
  cfi?: string;         // EPUB/FB2
  page?: number;        // PDF
  percent: number;
  updatedAt: string;
}

export interface LibraryService {
  importBook(filePath: string): Promise<BookMeta>;
  getBooks(): Promise<BookMeta[]>;
  updateProgress(progress: ReadingProgress): Promise<void>;
  getProgress(bookId: string): Promise<ReadingProgress | null>;
}
```

### 2.2 Reader Module

**Responsibilities**
- Parsing/rendering EPUB/FB2/PDF/TXT.
- Page-turn animations (slide, fade, page curl).
- Selection, highlights, bookmarks.
- Reading themes and spacing.

**Reader engine**
```ts
// src/modules/reader/engine/readerEngine.ts
export type ReaderFormat = "epub" | "fb2" | "pdf" | "txt";

export interface ReaderEngine {
  load(bookId: string): Promise<void>;
  getCurrentLocation(): Promise<string | number>;
  goTo(location: string | number): Promise<void>;
  nextPage(): Promise<void>;
  prevPage(): Promise<void>;
  getSelectedText(): Promise<string>;
  highlight(range: { start: string; end: string }, note?: string): Promise<void>;
}
```

### 2.3 AI Module (OpenRouter)

**Responsibilities**
- API key management.
- Model selection & token limits.
- Explain text, summarize chapter, generate questions, evaluate user retelling.

```ts
// src/modules/ai/api/openRouterClient.ts
export interface OpenRouterConfig {
  apiKey: string;
  model: string; // e.g. "anthropic/claude-3.5-sonnet"
  maxTokens: number;
}

export async function openRouterChat(
  config: OpenRouterConfig,
  messages: Array<{ role: "system" | "user" | "assistant"; content: string }>
) {
  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "app://book-reader",
      "X-Title": "AI Book Reader",
    },
    body: JSON.stringify({
      model: config.model,
      max_tokens: config.maxTokens,
      messages,
    }),
  });
  if (!res.ok) {
    throw new Error(`OpenRouter error: ${res.status}`);
  }
  return res.json();
}
```

**Prompt examples**
```ts
// src/modules/ai/prompts/selfCheck.ts
export const selfCheckPrompt = (text: string) => `
You are a reading coach. Ask 5 questions about the passage.
Passage:
${text}
`;

export const selfCheckEvaluatePrompt = (passage: string, userAnswer: string) => `
Evaluate comprehension of the passage based on the user's answer.
Passage:
${passage}
User Answer:
${userAnswer}
Return JSON:
{
  "score": 0-100,
  "strengths": ["..."],
  "gaps": ["..."],
  "followups": ["..."]
}
`;
```

### 2.4 Downloads Module (Plugin System)

```ts
// src/modules/downloads/plugins/types.ts
export interface DownloadSourcePlugin {
  id: string;
  name: string;
  search(query: string): Promise<Array<{
    title: string;
    author?: string;
    format: string;
    sourceId: string;
  }>>;
  getMetadata(sourceId: string): Promise<{
    description?: string;
    coverUrl?: string;
    size?: string;
    language?: string;
  }>;
  download(sourceId: string): Promise<{ filePath: string }>;
}
```

### 2.5 Dictionary + Wikipedia

```ts
// src/modules/dictionary/services/dictionaryService.ts
export interface DictionaryEntry {
  word: string;
  definition: string;
  translation?: string;
  wikipedia?: { title: string; summary: string; url: string };
}

export interface DictionaryService {
  lookup(word: string): Promise<DictionaryEntry>;
  saveWord(entry: DictionaryEntry): Promise<void>;
  getHistory(): Promise<DictionaryEntry[]>;
}
```

### 2.6 TTS Module

```ts
// src/modules/tts/services/ttsService.ts
export interface TtsConfig {
  voiceId: string;
  rate: number;
  pitch: number;
  lang: string;
}

export interface TtsService {
  speak(text: string, config: TtsConfig): Promise<void>;
  pause(): void;
  resume(): void;
  stop(): void;
}
```

---

## 3) State Logic (Zustand Example)

```ts
// src/store/useAppStore.ts
import { create } from "zustand";

type ReadingMode = "reading" | "self-check" | "paused";

interface SelfCheckState {
  intervalMinutes: number;
  lastCheckAt?: number;
  mode: ReadingMode;
  lastPassage?: string;
  lastResult?: {
    score: number;
    strengths: string[];
    gaps: string[];
    followups: string[];
  };
}

interface AppState {
  activeBookId?: string;
  selfCheck: SelfCheckState;
  setActiveBookId: (id: string) => void;
  setSelfCheckMode: (mode: ReadingMode) => void;
  setSelfCheckInterval: (minutes: number) => void;
  setSelfCheckResult: (result: SelfCheckState["lastResult"]) => void;
}

export const useAppStore = create<AppState>((set) => ({
  activeBookId: undefined,
  selfCheck: {
    intervalMinutes: 10,
    mode: "reading",
  },
  setActiveBookId: (id) => set({ activeBookId: id }),
  setSelfCheckMode: (mode) =>
    set((state) => ({ selfCheck: { ...state.selfCheck, mode } })),
  setSelfCheckInterval: (minutes) =>
    set((state) => ({
      selfCheck: { ...state.selfCheck, intervalMinutes: minutes },
    })),
  setSelfCheckResult: (result) =>
    set((state) => ({
      selfCheck: { ...state.selfCheck, lastResult: result },
    })),
}));
```

---

## 4) API Examples

### 4.1 Desktop DB (SQLite)

```ts
// src/modules/library/db/sqlite.ts
import Database from "better-sqlite3";
const db = new Database("library.db");

export function getBooks() {
  return db.prepare("SELECT * FROM books").all();
}
```

### 4.2 Web DB (IndexedDB)

```ts
// src/modules/library/db/indexedDb.ts
import { openDB } from "idb";

export const dbPromise = openDB("library", 1, {
  upgrade(db) {
    db.createObjectStore("books", { keyPath: "id" });
  },
});
```

---

## 5) React Components

### 5.1 Primary Button

```tsx
// src/components/buttons/PrimaryButton.tsx
interface PrimaryButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
}

export function PrimaryButton({ label, ...props }: PrimaryButtonProps) {
  return (
    <button
      className="h-11 rounded-[10px] bg-blue-600 px-4 text-white hover:bg-blue-700 active:bg-blue-800 disabled:bg-slate-800 disabled:text-slate-500"
      {...props}
    >
      {label}
    </button>
  );
}
```

### 5.2 Floating Control Panel

```tsx
// src/components/floating-panel/FloatingPanel.tsx
export function FloatingPanel() {
  return (
    <div className="fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-[14px] border border-slate-800 bg-slate-900 px-4 py-2 shadow-[0_10px_30px_rgba(0,0,0,0.4)]">
      <button className="text-slate-400 hover:text-slate-200">TTS</button>
      <button className="text-slate-400 hover:text-slate-200">AI</button>
      <button className="text-slate-400 hover:text-slate-200">Timer</button>
      <button className="text-slate-400 hover:text-slate-200">Stats</button>
    </div>
  );
}
```

### 5.3 Reader View

```tsx
// src/modules/reader/components/ReaderView.tsx
interface ReaderViewProps {
  content: string;
}

export function ReaderView({ content }: ReaderViewProps) {
  return (
    <article className="mx-auto max-w-3xl text-[18px] leading-[1.7] text-slate-200">
      {content}
    </article>
  );
}
```

---

## 6) Hotkey System

```ts
// src/modules/hotkeys/services/hotkeyManager.ts
type HotkeyAction =
  | "nextPage"
  | "prevPage"
  | "search"
  | "bookmark"
  | "ttsToggle"
  | "toggleFloatingPanel";

interface Hotkey {
  action: HotkeyAction;
  keys: string; // e.g. "Ctrl+ArrowRight"
}

export class HotkeyManager {
  private bindings = new Map<string, HotkeyAction>();

  register(hotkeys: Hotkey[]) {
    for (const hotkey of hotkeys) {
      this.bindings.set(hotkey.keys.toLowerCase(), hotkey.action);
    }
  }

  handleKeyEvent(event: KeyboardEvent) {
    const combo = [
      event.ctrlKey ? "ctrl" : "",
      event.altKey ? "alt" : "",
      event.shiftKey ? "shift" : "",
      event.key.toLowerCase(),
    ]
      .filter(Boolean)
      .join("+");

    return this.bindings.get(combo);
  }
}
```

---

## 7) Interval Self-Check (Core Feature)

**State machine**
```ts
type SelfCheckState =
  | { status: "idle" }
  | { status: "timing"; startedAt: number; intervalMs: number }
  | { status: "paused" }
  | { status: "asking"; passage: string }
  | { status: "evaluating"; passage: string; answers: string }
  | { status: "done"; result: { score: number } };
```

**Timer logic**
```ts
// src/modules/reader/services/selfCheckTimer.ts
export class SelfCheckTimer {
  private timerId?: number;

  start(intervalMs: number, onTimeout: () => void) {
    this.stop();
    this.timerId = window.setTimeout(onTimeout, intervalMs);
  }

  stop() {
    if (this.timerId) {
      window.clearTimeout(this.timerId);
      this.timerId = undefined;
    }
  }
}
```

**AI flow**
```ts
// src/modules/reader/services/selfCheckFlow.ts
import { openRouterChat } from "../../ai/api/openRouterClient";
import { selfCheckPrompt, selfCheckEvaluatePrompt } from "../../ai/prompts/selfCheck";

export async function runSelfCheck({
  apiConfig,
  passage,
  userAnswer,
}: {
  apiConfig: { apiKey: string; model: string; maxTokens: number };
  passage: string;
  userAnswer: string;
}) {
  const questions = await openRouterChat(apiConfig, [
    { role: "system", content: "You are a helpful reading coach." },
    { role: "user", content: selfCheckPrompt(passage) },
  ]);

  const evaluation = await openRouterChat(apiConfig, [
    { role: "system", content: "You are a strict evaluator." },
    { role: "user", content: selfCheckEvaluatePrompt(passage, userAnswer) },
  ]);

  return { questions, evaluation };
}
```

---

## 8) UI Theme Tokens

```ts
// src/theme/colors.ts
export const colors = {
  primary: "#2563EB",
  primaryHover: "#1D4ED8",
  primaryActive: "#1E40AF",
  backgroundMain: "#0B0F1A",
  backgroundCard: "#111827",
  backgroundPanel: "#0F172A",
  textPrimary: "#E5E7EB",
  textSecondary: "#9CA3AF",
  textMuted: "#6B7280",
  borderDefault: "#1F2937",
  borderActive: "#2563EB",
  success: "#22C55E",
  warning: "#F59E0B",
  error: "#EF4444",
  info: "#38BDF8",
};
```

---

## 9) MVP → v1 Roadmap

**MVP**
- Library: import EPUB/PDF/TXT with metadata + cover.
- Reader: basic pagination + highlights + bookmarks.
- AI: explain selection + summarize chapter.
- Self-check: timer + AI questions + evaluation storage.
- TTS: Web Speech basic play/stop.

**v1**
- FB2 support.
- Advanced page curl animation.
- Dictionary/Wikipedia integration with local history.
- Download plugins (Anna’s Archive, Flibusta) with duplicate detection.
- Hotkey customization UI.
- Statistics dashboard with weekly charts.
