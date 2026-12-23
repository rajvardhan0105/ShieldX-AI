/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        shieldx: {
          bg: "#050816",
          surface: "#0B1225",
          card: "#111C33",
          blue: "#287BFF",
          cyan: "#00E5FF",
          purple: "#905CFF",
          green: "#16D9A0",
          orange: "#FFB547",
          red: "#FF4567",
          text: "#F4F7FF",
          muted: "#9BAAC5",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "sans-serif"],
        display: ["Space Grotesk", "Inter", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "monospace"],
      },
      boxShadow: {
        "cyber-glow": "0 0 28px rgba(40, 123, 255, 0.25)",
        "cyan-glow": "0 0 24px rgba(0, 229, 255, 0.28)",
        "purple-glow": "0 0 28px rgba(144, 92, 255, 0.26)",
        "red-glow": "0 0 26px rgba(255, 69, 103, 0.28)",
        "green-glow": "0 0 26px rgba(22, 217, 160, 0.25)",
      },
    },
  },
  plugins: [],
};
