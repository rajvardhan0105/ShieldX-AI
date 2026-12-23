import React, { useEffect, useRef } from "react";
import { useTheme } from "../context/ThemeContext";

interface NodePoint {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
}

/**
 * Lightweight animated cybersecurity neural network & floating digital particles background.
 * Respects `prefers-reduced-motion`.
 */
export const CyberBackground: React.FC<{ intensity?: "subtle" | "hero" }> = ({
  intensity = "subtle",
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { reducedMotion, theme } = useTheme();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || reducedMotion) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId = 0;
    const count = intensity === "hero" ? 42 : 24;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const nodes: NodePoint[] = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.35,
      vy: (Math.random() - 0.5) * 0.35,
      r: Math.random() * 1.8 + 1.1,
    }));

    const onResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener("resize", onResize);

    const render = () => {
      ctx.clearRect(0, 0, width, height);
      const lineAlpha = theme === "dark" ? (intensity === "hero" ? 0.16 : 0.09) : 0.08;
      const dotAlpha = theme === "dark" ? (intensity === "hero" ? 0.55 : 0.3) : 0.35;

      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        n.x += n.vx;
        n.y += n.vy;
        if (n.x < 0 || n.x > width) n.vx *= -1;
        if (n.y < 0 || n.y > height) n.vy *= -1;

        for (let j = i + 1; j < nodes.length; j++) {
          const m = nodes[j];
          const dx = n.x - m.x;
          const dy = n.y - m.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 155) {
            ctx.beginPath();
            ctx.strokeStyle = `rgba(0, 229, 255, ${(1 - dist / 155) * lineAlpha})`;
            ctx.lineWidth = 1;
            ctx.moveTo(n.x, n.y);
            ctx.lineTo(m.x, m.y);
            ctx.stroke();
          }
        }

        ctx.beginPath();
        ctx.fillStyle = i % 3 === 0 ? `rgba(144, 92, 255, ${dotAlpha})` : `rgba(40, 123, 255, ${dotAlpha})`;
        ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
        ctx.fill();
      }
      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("resize", onResize);
    };
  }, [intensity, reducedMotion, theme]);

  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      <div className="cyber-grid-bg absolute inset-0 opacity-85" />
      <div
        className="absolute -top-44 left-1/4 h-[460px] w-[460px] rounded-full blur-[130px]"
        style={{
          background:
            theme === "dark"
              ? "radial-gradient(circle, rgba(40,123,255,0.18), transparent 70%)"
              : "radial-gradient(circle, rgba(40,123,255,0.12), transparent 70%)",
        }}
      />
      <div
        className="absolute bottom-0 right-1/5 h-[420px] w-[420px] rounded-full blur-[140px]"
        style={{
          background:
            theme === "dark"
              ? "radial-gradient(circle, rgba(144,92,255,0.16), transparent 70%)"
              : "radial-gradient(circle, rgba(144,92,255,0.10), transparent 70%)",
        }}
      />
      {!reducedMotion && <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />}
    </div>
  );
};
