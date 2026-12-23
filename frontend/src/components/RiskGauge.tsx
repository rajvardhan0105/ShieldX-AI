import React, { useEffect, useState } from "react";
import { useTheme } from "../context/ThemeContext";

interface RiskGaugeProps {
  score: number;
  classification: string;
  lowMax?: number;
  mediumMax?: number;
  size?: number;
}

export const RiskGauge: React.FC<RiskGaugeProps> = ({
  score,
  classification,
  lowMax = 29,
  mediumMax = 69,
  size = 216,
}) => {
  const { reducedMotion } = useTheme();
  const [displayScore, setDisplayScore] = useState(reducedMotion ? score : 0);

  useEffect(() => {
    if (reducedMotion) {
      setDisplayScore(score);
      return;
    }
    let frame = 0;
    const totalFrames = 26;
    const id = setInterval(() => {
      frame += 1;
      setDisplayScore(Math.round((score * frame) / totalFrames));
      if (frame >= totalFrames) clearInterval(id);
    }, 18);
    return () => clearInterval(id);
  }, [score, reducedMotion]);

  const strokeWidth = 14;
  const center = size / 2;
  const radius = center - 20;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, displayScore));
  const offset = circumference - (clamped / 100) * circumference;

  const isHigh = score > mediumMax;
  const isMed = score > lowMax && score <= mediumMax;
  const color = isHigh ? "#FF4567" : isMed ? "#FFB547" : "#16D9A0";
  const glow = isHigh
    ? "rgba(255, 69, 103, 0.45)"
    : isMed
    ? "rgba(255, 181, 71, 0.4)"
    : "rgba(22, 217, 160, 0.42)";

  return (
    <div className="relative flex flex-col items-center justify-center">
      <svg width={size} height={size} className="-rotate-90">
        {/* Outer subtle radar ticks */}
        <circle
          cx={center}
          cy={center}
          r={radius + 11}
          fill="none"
          stroke={color}
          strokeOpacity="0.22"
          strokeWidth="1.5"
          strokeDasharray="4 8"
        />
        {/* Background track */}
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke="rgba(155, 170, 197, 0.16)"
          strokeWidth={strokeWidth}
        />
        {/* Active animated risk arc */}
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{
            filter: `drop-shadow(0 0 10px ${glow})`,
            transition: reducedMotion ? "none" : "stroke-dashoffset 0.35s ease",
          }}
        />
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#9BAAC5]">
          Risk Score
        </span>
        <span
          className="font-display text-4xl font-bold tracking-tight"
          style={{ color }}
        >
          {clamped}
          <span className="text-base font-medium text-[#9BAAC5]">/100</span>
        </span>
        <span
          className="mt-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tracking-wide"
          style={{
            backgroundColor: `${color}1F`,
            color,
            border: `1px solid ${color}55`,
          }}
        >
          {classification}
        </span>
      </div>
    </div>
  );
};
