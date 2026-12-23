import React from "react";

export const CardSkeleton: React.FC<{ lines?: number }> = ({ lines = 3 }) => (
  <div className="glass-panel animate-pulse rounded-2xl p-5">
    <div className="h-4 w-1/3 rounded bg-[#287BFF]/20" />
    <div className="mt-4 space-y-2.5">
      {Array.from({ length: lines }).map((_, idx) => (
        <div
          key={idx}
          className="h-3 rounded bg-[#9BAAC5]/15"
          style={{ width: `${92 - idx * 14}%` }}
        />
      ))}
    </div>
  </div>
);
