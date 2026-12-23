import React, { useEffect, useState } from "react";
import { LucideIcon } from "lucide-react";
import { useTheme } from "../context/ThemeContext";

interface KpiCardProps {
  title: string;
  value: number;
  suffix?: string;
  subtitle: string;
  trend?: string;
  icon: LucideIcon;
  accentColor: string;
  sparkData?: number[];
}

export const KpiCard: React.FC<KpiCardProps> = ({
  title,
  value,
  suffix = "",
  subtitle,
  trend,
  icon: Icon,
  accentColor,
  sparkData = [2, 4, 3, 6, 5, 8, 7],
}) => {
  const { reducedMotion } = useTheme();
  const [display, setDisplay] = useState(reducedMotion ? value : 0);

  useEffect(() => {
    if (reducedMotion) {
      setDisplay(value);
      return;
    }
    let step = 0;
    const total = 22;
    const timer = setInterval(() => {
      step += 1;
      const next = (value * step) / total;
      setDisplay(Number.isInteger(value) ? Math.round(next) : Number(next.toFixed(1)));
      if (step >= total) clearInterval(timer);
    }, 18);
    return () => clearInterval(timer);
  }, [value, reducedMotion]);

  const maxVal = Math.max(...sparkData, 1);
  const minVal = Math.min(...sparkData, 0);
  const range = Math.max(maxVal - minVal, 1);
  const pts = sparkData
    .map((v, i) => {
      const x = (i / Math.max(sparkData.length - 1, 1)) * 68;
      const y = 22 - ((v - minVal) / range) * 18;
      return `${x},${y}`;
    })
    .join(" ");

  return (
    <div className="glass-panel group relative overflow-hidden rounded-2xl p-4 transition-all duration-300 hover:-translate-y-1 hover:border-[#00E5FF]/45 hover:shadow-cyber-glow">
      <div
        className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full opacity-20 blur-2xl transition-opacity group-hover:opacity-40"
        style={{ backgroundColor: accentColor }}
      />
      <div className="flex items-start justify-between gap-2">
        <div
          className="flex h-10 w-10 items-center justify-center rounded-xl border"
          style={{
            backgroundColor: `${accentColor}1A`,
            borderColor: `${accentColor}44`,
            color: accentColor,
          }}
        >
          <Icon className="h-5 w-5" />
        </div>
        {trend && (
          <span
            className="rounded-full px-2 py-0.5 text-[11px] font-semibold"
            style={{
              backgroundColor: `${accentColor}18`,
              color: accentColor,
            }}
          >
            {trend}
          </span>
        )}
      </div>

      <div className="mt-3 flex items-end justify-between gap-2">
        <div>
          <p className="text-xs font-medium text-[#9BAAC5]">{title}</p>
          <p className="mt-0.5 font-display text-2xl font-bold tracking-tight">
            {display}
            {suffix}
          </p>
        </div>
        <svg width="70" height="26" className="shrink-0 overflow-visible">
          <polyline
            fill="none"
            stroke={accentColor}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={pts}
          />
        </svg>
      </div>
      <p className="mt-2 truncate text-[11px] text-[#9BAAC5]">{subtitle}</p>
    </div>
  );
};
