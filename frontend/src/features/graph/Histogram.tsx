import { useRef, useState } from "react";
import type { Bucket } from "./api";
import type { ActivityBucket } from "./timeline";

const WIDTH = 800;
const HEIGHT = 160;
const AXIS = 18;
const DAY = 86_400_000;
const NOMINAL_LENGTH: Record<Bucket, number> = {
  hour: DAY / 24,
  day: DAY,
  week: 7 * DAY,
  month: 30 * DAY,
};

/**
 * Bars of activity over time, placed where they happened: a quiet stretch is a visible gap, not
 * squeezed away. Drag across the bars to pick a stretch of time. The same numbers are always
 * available as a table, and the time boxes above the page set a window without dragging.
 */
export function Histogram({
  buckets,
  bucket,
  rangeStart,
  rangeEnd,
  cursor,
  onSelect,
  label,
}: {
  buckets: ActivityBucket[];
  bucket: Bucket;
  rangeStart: string;
  rangeEnd: string;
  /** Index highlighted by the replay, or undefined. */
  cursor: number | undefined;
  onSelect: (first: number, last: number) => void;
  label: string;
}) {
  const svg = useRef<SVGSVGElement>(null);
  const [drag, setDrag] = useState<{ from: number; to: number } | null>(null);
  const max = Math.max(1, ...buckets.map((item) => item.transaction_count));
  const start = Date.parse(rangeStart);
  const span = Math.max(1, Date.parse(rangeEnd) - start);
  const xAt = (time: number) => ((time - start) / span) * WIDTH;
  const startOf = (index: number) => Date.parse(buckets[index]!.bucket_start);
  const endOf = (index: number) => {
    const next = buckets[index + 1];
    const nominal = startOf(index) + NOMINAL_LENGTH[bucket];
    return Math.min(
      Date.parse(rangeEnd),
      next ? Math.min(nominal, Date.parse(next.bucket_start)) : nominal,
    );
  };

  /** The bar under the pointer, or the nearest one when it is over a gap. */
  function indexAt(clientX: number): number {
    const box = svg.current?.getBoundingClientRect();
    if (!box || box.width === 0) return 0;
    const time = start + ((clientX - box.left) / box.width) * span;
    let best = 0;
    for (let i = 0; i < buckets.length; i += 1) {
      if (startOf(i) <= time) best = i;
    }
    return best;
  }

  const lo = drag ? Math.min(drag.from, drag.to) : 0;
  const hi = drag ? Math.max(drag.from, drag.to) : 0;
  const plot = HEIGHT - AXIS;

  return (
    <svg
      ref={svg}
      className="histogram"
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      role="img"
      aria-label={label}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture?.(event.pointerId);
        const index = indexAt(event.clientX);
        setDrag({ from: index, to: index });
      }}
      onPointerMove={(event) => {
        if (drag) setDrag({ from: drag.from, to: indexAt(event.clientX) });
      }}
      onPointerUp={() => {
        if (drag) onSelect(drag.from, drag.to);
        setDrag(null);
      }}
      onPointerCancel={() => setDrag(null)}
    >
      {drag && (
        <rect
          className="histogram-selection"
          x={xAt(startOf(lo))}
          y={0}
          width={Math.max(2, xAt(endOf(hi)) - xAt(startOf(lo)))}
          height={plot}
        />
      )}
      {buckets.map((item, index) => {
        const height = Math.max(2, (item.transaction_count / max) * (plot - 8));
        return (
          <rect
            key={item.bucket_start}
            className={index === cursor ? "bar bar-cursor" : "bar"}
            x={xAt(startOf(index))}
            y={plot - height}
            width={Math.max(2, xAt(endOf(index)) - xAt(startOf(index)) - 1)}
            height={height}
          />
        );
      })}
      <line className="axis" x1={0} x2={WIDTH} y1={plot} y2={plot} />
      <text className="axis-label" x={0} y={HEIGHT - 4} textAnchor="start">
        {rangeStart.slice(0, 10)}
      </text>
      <text className="axis-label" x={WIDTH} y={HEIGHT - 4} textAnchor="end">
        {rangeEnd.slice(0, 10)}
      </text>
    </svg>
  );
}
