'use client';

import { useState } from 'react';
import { formatUsd } from './status-ui';

export interface DonutSegment {
  label: string;
  value: number;
  color: string;
}

export function InteractiveDonutChart({
  segments,
  centerValue,
  centerLabel,
}: {
  segments: DonutSegment[];
  centerValue: string;
  centerLabel: string;
}) {
  const [hovered, setHovered] = useState<string | null>(null);
  const total = segments.reduce((s, d) => s + d.value, 0);
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  const activeSeg = segments.find((s) => s.label === hovered);

  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row">
      <div className="relative h-40 w-40 shrink-0">
        <svg viewBox="0 0 144 144" className="h-full w-full -rotate-90">
          <circle cx="72" cy="72" r={radius} fill="none" stroke="var(--line)" strokeWidth="16" />
          {total > 0 &&
            segments.map((seg) => {
              const pct = seg.value / total;
              const dash = pct * circumference;
              const currentOffset = offset;
              offset += dash;
              if (seg.value === 0) return null;
              const isHover = hovered === seg.label;
              return (
                <circle
                  key={seg.label}
                  cx="72"
                  cy="72"
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={isHover ? 19 : 16}
                  strokeDasharray={`${Math.max(0, dash - 2)} ${circumference}`}
                  strokeDashoffset={-currentOffset}
                  className="cursor-pointer transition-all duration-200"
                  onMouseEnter={() => setHovered(seg.label)}
                  onMouseLeave={() => setHovered(null)}
                />
              );
            })}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-2xl font-bold tracking-tight tabular-nums text-ink">
            {activeSeg ? activeSeg.value : centerValue}
          </span>
          <span className="text-[10px] font-semibold uppercase tracking-wider text-muted">
            {activeSeg ? activeSeg.label : centerLabel}
          </span>
        </div>
      </div>

      <div className="w-full flex-1 space-y-1.5">
        {segments.map((seg) => {
          const pct = total > 0 ? Math.round((seg.value / total) * 100) : 0;
          const isHover = hovered === seg.label;
          return (
            <div
              key={seg.label}
              onMouseEnter={() => setHovered(seg.label)}
              onMouseLeave={() => setHovered(null)}
              className={`flex cursor-default items-center justify-between rounded-lg px-2.5 py-1.5 text-xs transition-colors ${
                isHover ? 'bg-surface-2' : ''
              }`}
            >
              <span className="inline-flex items-center gap-2 font-medium text-ink">
                <span className="size-2.5 rounded-full" style={{ backgroundColor: seg.color }} />
                {seg.label}
              </span>
              <span className="tabular-nums text-muted">
                <strong className="text-ink">{seg.value}</strong> ({pct}%)
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export interface ActivityDayPoint {
  label: string;
  count: number;
  costUsd: number;
}

export function VelocityBarChart({ data }: { data: ActivityDayPoint[] }) {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const maxCount = Math.max(1, ...data.map((d) => d.count));

  return (
    <div className="space-y-3">
      <div className="flex h-36 items-end justify-between gap-2 pt-6">
        {data.map((pt, idx) => {
          const heightPct = Math.max(10, Math.round((pt.count / maxCount) * 100));
          const isActive = activeIdx === idx;
          return (
            <div
              key={pt.label}
              onMouseEnter={() => setActiveIdx(idx)}
              onMouseLeave={() => setActiveIdx(null)}
              className="group relative flex h-full flex-1 cursor-pointer flex-col items-center justify-end"
            >
              {isActive && (
                <div className="absolute -top-2 z-10 whitespace-nowrap rounded-md bg-ink px-2 py-1 text-[10px] font-medium text-surface shadow-md">
                  {pt.count} req · {formatUsd(pt.costUsd)}
                </div>
              )}
              <div className="flex w-full max-w-[38px] flex-1 items-end">
                <div
                  className="w-full rounded-t-md transition-all duration-300"
                  style={{
                    height: `${pt.count === 0 ? 6 : heightPct}%`,
                    backgroundColor: isActive
                      ? 'var(--primary)'
                      : pt.count === 0
                        ? 'var(--line)'
                        : 'color-mix(in srgb, var(--primary) 78%, transparent)',
                  }}
                />
              </div>
              <span className="mt-2 font-mono text-[10px] text-muted">{pt.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
