import { useSyncExternalStore } from 'react';
import { clearConsoleLog, getConsoleLog, subscribeToConsoleLog } from './consoleLog.ts';
import './debugConsole.css';

export default function DebugConsole() {
  const entries = useSyncExternalStore(subscribeToConsoleLog, getConsoleLog);

  return (
    <details className="debug-console">
      <summary>Debug console</summary>
      <div className="debug-console-content">
        <button type="button" onClick={clearConsoleLog}>Clear logs</button>
        {entries.length > 0 ? (
          <ol className="debug-console-entries" role="list" aria-label="Debug messages, newest first" tabIndex={0}>
            {entries.map(({ id, level, time, message }) => (
              <li key={id}>
                <time dateTime={time.toISOString()}>{time.toLocaleTimeString()}</time>
                {' '}
                <strong className={`debug-console-${level}`}>{level.toUpperCase()}</strong>
                {' '}
                {message}
              </li>
            ))}
          </ol>
        ) : <p>No logs yet.</p>}
      </div>
    </details>
  );
}
