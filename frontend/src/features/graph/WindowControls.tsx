import { useState } from "react";
import {
  fromInputValue,
  isWindowInvalid,
  isWindowSet,
  toInputValue,
  type TimeWindow,
} from "./window";

/** Two date-time boxes (read as UTC) that set the window every graph screen shares. */
export function WindowControls({
  window,
  onChange,
}: {
  window: TimeWindow;
  onChange: (next: TimeWindow) => void;
}) {
  const [start, setStart] = useState(toInputValue(window.start));
  const [end, setEnd] = useState(toInputValue(window.end));
  const draft: TimeWindow = {
    start: fromInputValue(start),
    end: fromInputValue(end),
  };
  const invalid = isWindowInvalid(draft);

  return (
    <form
      className="window-controls"
      aria-label="Time window"
      onSubmit={(event) => {
        event.preventDefault();
        if (!invalid) onChange(draft);
      }}
    >
      <div className="field">
        <label htmlFor="window-start">From (UTC)</label>
        <input
          id="window-start"
          type="datetime-local"
          value={start}
          onChange={(e) => setStart(e.target.value)}
        />
      </div>
      <div className="field">
        <label htmlFor="window-end">Until, not including (UTC)</label>
        <input
          id="window-end"
          type="datetime-local"
          value={end}
          onChange={(e) => setEnd(e.target.value)}
        />
      </div>
      <button className="btn" type="submit" disabled={invalid}>
        Apply window
      </button>
      {isWindowSet(window) && (
        <button
          className="btn"
          type="button"
          onClick={() => {
            setStart("");
            setEnd("");
            onChange({ start: undefined, end: undefined });
          }}
        >
          Use all time
        </button>
      )}
      {invalid && (
        <span className="hint" role="alert">
          The start must be before the end.
        </span>
      )}
    </form>
  );
}
