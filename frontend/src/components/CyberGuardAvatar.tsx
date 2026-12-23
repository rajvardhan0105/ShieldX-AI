import React from "react";
import { useTheme } from "../context/ThemeContext";

interface CyberGuardAvatarProps {
  thinking?: boolean;
  size?: number;
}

export const CyberGuardAvatar: React.FC<CyberGuardAvatarProps> = ({
  thinking = false,
  size = 48,
}) => {
  const { reducedMotion } = useTheme();
  return (
    <div
      className="relative flex shrink-0 items-center justify-center rounded-full"
      style={{ width: size, height: size }}
      aria-label="Pord AI Avatar"
    >
      {/* Orbital Ring */}
      <div
        className={`absolute inset-0 rounded-full border border-dashed border-[#00E5FF]/60 ${
          !reducedMotion ? (thinking ? "animate-spin" : "animate-radar") : ""
        }`}
      />
      <div
        className="flex items-center justify-center rounded-full bg-gradient-to-br from-[#287BFF] via-[#00E5FF]/80 to-[#905CFF] p-[2px] shadow-cyan-glow"
        style={{ width: size - 6, height: size - 6 }}
      >
        <div className="flex h-full w-full items-center justify-center rounded-full bg-[#0B1225]">
          <svg
            viewBox="0 0 36 36"
            className="h-3/4 w-3/4"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M18 4L30 9V18C30 25.5 24.8 31 18 33C11.2 31 6 25.5 6 18V9L18 4Z"
              stroke="#00E5FF"
              strokeWidth="1.8"
              fill="#111C33"
            />
            <circle
              cx="14"
              cy="17"
              r="2"
              fill="#00E5FF"
              className={thinking && !reducedMotion ? "animate-ping" : ""}
            />
            <circle
              cx="22"
              cy="17"
              r="2"
              fill="#00E5FF"
              className={thinking && !reducedMotion ? "animate-ping" : ""}
            />
            <path
              d="M13 23C14.8 24.6 21.2 24.6 23 23"
              stroke="#905CFF"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </svg>
        </div>
      </div>
    </div>
  );
};
