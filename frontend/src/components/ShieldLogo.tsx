import React, { useId } from "react";

interface ShieldLogoProps {
  size?: number;
  animated?: boolean;
  className?: string;
}

/**
 * Original ShieldX AI Logo:
 * Futuristic digital shield + central AI neural network + subtle biometric fingerprint ridges
 * + Electric Blue (#287BFF) & Neon Cyan (#00E5FF) illuminated outline.
 */
export const ShieldLogo: React.FC<ShieldLogoProps> = ({
  size = 40,
  animated = false,
  className = "",
}) => {
  const uid = useId().replace(/:/g, "");
  const gradId = `shieldx-grad-${uid}`;
  const glowId = `shieldx-glow-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="ShieldX AI Logo"
    >
      <defs>
        <linearGradient id={gradId} x1="15" y1="8" x2="105" y2="112" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#00E5FF" />
          <stop offset="52%" stopColor="#287BFF" />
          <stop offset="100%" stopColor="#905CFF" />
        </linearGradient>
        <filter id={glowId} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="2.5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Outer Holographic Shield Silhouette */}
      <path
        d="M60 8L102 24V56C102 82.8 83.8 103.5 60 112C36.2 103.5 18 82.8 18 56V24L60 8Z"
        fill="#0B1225"
        fillOpacity="0.92"
        stroke={`url(#${gradId})`}
        strokeWidth="3.5"
        filter={`url(#${glowId})`}
      />

      {/* Inner Digital Shield Contour */}
      <path
        d="M60 17L93 29.5V55.5C93 77.2 78.7 94.3 60 101.8C41.3 94.3 27 77.2 27 55.5V29.5L60 17Z"
        stroke="#287BFF"
        strokeOpacity="0.45"
        strokeWidth="1.4"
      />

      {/* Subtle Biometric Fingerprint Arcs */}
      <path
        d="M42 66C42 54 50 45 60 45C70 45 78 54 78 66"
        stroke="#00E5FF"
        strokeOpacity="0.24"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
      <path
        d="M47 71C47 60 53 52 60 52C67 52 73 60 73 71"
        stroke="#00E5FF"
        strokeOpacity="0.32"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
      <path
        d="M52 76C52 66 55.5 59 60 59C64.5 59 68 66 68 76"
        stroke="#905CFF"
        strokeOpacity="0.38"
        strokeWidth="1.3"
        strokeLinecap="round"
      />

      {/* Central AI Neural Network Connections */}
      <g stroke="#00E5FF" strokeOpacity="0.72" strokeWidth="1.5">
        <line x1="60" y1="33" x2="43" y2="51" />
        <line x1="60" y1="33" x2="77" y2="51" />
        <line x1="43" y1="51" x2="60" y2="62" />
        <line x1="77" y1="51" x2="60" y2="62" />
        <line x1="43" y1="51" x2="48" y2="79" />
        <line x1="77" y1="51" x2="72" y2="79" />
        <line x1="60" y1="62" x2="48" y2="79" />
        <line x1="60" y1="62" x2="72" y2="79" />
        <line x1="60" y1="62" x2="60" y2="87" />
      </g>

      {/* Neural Nodes */}
      <circle cx="60" cy="33" r="3.4" fill="#00E5FF" />
      <circle cx="43" cy="51" r="3.2" fill="#287BFF" />
      <circle cx="77" cy="51" r="3.2" fill="#287BFF" />
      <circle cx="48" cy="79" r="3" fill="#905CFF" />
      <circle cx="72" cy="79" r="3" fill="#905CFF" />
      <circle cx="60" cy="87" r="3" fill="#16D9A0" />

      {/* Pulsing AI Core Node */}
      <circle
        cx="60"
        cy="62"
        r="5.2"
        fill="#00E5FF"
        className={animated ? "animate-pulse" : ""}
      />
      <circle cx="60" cy="62" r="2.2" fill="#F4F7FF" />
    </svg>
  );
};
