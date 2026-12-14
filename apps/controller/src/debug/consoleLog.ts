const levels = ['log', 'info', 'warn', 'error', 'debug'] as const;
const maxEntries = 100;
const maxMessageLength = 4000;

type LogLevel = typeof levels[number];

type LogEntry = {
  id: number;
  level: LogLevel;
  time: Date;
  message: string;
};

let entries: LogEntry[] = [];
let nextId = 0;
let recording = false;
const listeners = new Set<() => void>();

function updateEntries(nextEntries: LogEntry[]) {
  entries = nextEntries;
  listeners.forEach((listener) => listener());
}

export function subscribeToConsoleLog(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function getConsoleLog() {
  return entries;
}

export function clearConsoleLog() {
  updateEntries([]);
}

function formatValue(value: unknown): string {
  if (typeof value === 'string') return value;

  try {
    const seen = new WeakSet<object>();
    return JSON.stringify(value, (_key, item: unknown) => {
      if (item instanceof Error) return item.stack ?? item.message;
      if (typeof item === 'bigint') return `${item}n`;
      if (typeof item !== 'object' || item === null) return item;
      if (seen.has(item)) return '[Repeated reference]';
      seen.add(item);
      return item;
    }) ?? String(value);
  } catch {
    return '[Could not display value]';
  }
}

function record(level: LogLevel, values: unknown[]) {
  if (recording) return;
  recording = true;
  try {
    const message = values.map(formatValue).join(' ');
    const entry = {
      id: nextId++,
      level,
      time: new Date(),
      message: message.length > maxMessageLength ? `${message.slice(0, maxMessageLength)}…` : message,
    };
    updateEntries([entry, ...entries.slice(0, maxEntries - 1)]);
  } finally {
    recording = false;
  }
}

export function captureConsoleLog() {
  const restoreMethods = levels.map((level) => {
    const original = window.console[level];
    const wrapped = (...values: unknown[]) => {
      original.apply(window.console, values);
      record(level, values);
    };
    window.console[level] = wrapped;
    return () => {
      if (window.console[level] === wrapped) window.console[level] = original;
    };
  });

  const onError = (event: ErrorEvent) => record('error', [event.error ?? event.message]);
  const onRejection = (event: PromiseRejectionEvent) => record('error', ['Unhandled promise rejection', event.reason]);
  window.addEventListener('error', onError);
  window.addEventListener('unhandledrejection', onRejection);

  return () => {
    restoreMethods.forEach((restore) => restore());
    window.removeEventListener('error', onError);
    window.removeEventListener('unhandledrejection', onRejection);
  };
}
