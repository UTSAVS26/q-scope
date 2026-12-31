/** The time window shared by the explorer, the timeline and the path search. */
export interface TimeWindow {
  /** Inclusive start, as an ISO date-time with a timezone; undefined means "from the beginning". */
  start: string | undefined;
  /** Exclusive end; undefined means "until the end". */
  end: string | undefined;
}

export const EMPTY_WINDOW: TimeWindow = { start: undefined, end: undefined };

function validIso(value: string | null): string | undefined {
  if (!value) return undefined;
  const time = Date.parse(value);
  return Number.isNaN(time) ? undefined : new Date(time).toISOString();
}

export function windowFromSearch(search: URLSearchParams): TimeWindow {
  return {
    start: validIso(search.get("from")),
    end: validIso(search.get("to")),
  };
}

export function windowToSearch(
  window: TimeWindow,
  search: URLSearchParams,
): URLSearchParams {
  const next = new URLSearchParams(search);
  if (window.start) next.set("from", window.start);
  else next.delete("from");
  if (window.end) next.set("to", window.end);
  else next.delete("to");
  return next;
}

export const isWindowSet = (window: TimeWindow) =>
  window.start !== undefined || window.end !== undefined;

/** True when the window is reversed or empty, which the server would refuse. */
export function isWindowInvalid(window: TimeWindow): boolean {
  if (!window.start || !window.end) return false;
  return Date.parse(window.start) >= Date.parse(window.end);
}

/** "2026-03-01 14:30 UTC": the same text for everyone, whatever their timezone. */
export function formatInstant(iso: string | null | undefined): string {
  if (!iso) return "—";
  return `${new Date(iso).toISOString().slice(0, 16).replace("T", " ")} UTC`;
}

/** The value for an `<input type="datetime-local">`, read as UTC. */
export function toInputValue(iso: string | undefined): string {
  return iso ? new Date(iso).toISOString().slice(0, 16) : "";
}

/** The inverse of toInputValue: the input text is read as UTC. */
export function fromInputValue(value: string): string | undefined {
  if (!value) return undefined;
  const time = Date.parse(`${value}:00Z`);
  return Number.isNaN(time) ? undefined : new Date(time).toISOString();
}

/** The smallest exclusive end that still includes `iso` (one millisecond later). */
export function justAfter(iso: string): string {
  return new Date(Date.parse(iso) + 1).toISOString();
}
