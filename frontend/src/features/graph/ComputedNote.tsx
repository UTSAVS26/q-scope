import type { ReactNode } from "react";

/** A closed-by-default explanation of how an answer was worked out. */
export function ComputedNote({ children }: { children: ReactNode }) {
  return (
    <details className="computed">
      <summary>How was this computed?</summary>
      <div>{children}</div>
    </details>
  );
}
