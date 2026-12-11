import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        night: { DEFAULT: "#0a0a0b", 900: "#0a0a0b", 800: "#121214", 700: "#1a1a1d", 600: "#26262b" },
        gold: { DEFAULT: "#d4af37", light: "#f1d77a", dark: "#a8862a" },
        silver: { DEFAULT: "#c0c0c8", dark: "#8a8a94" },
      },
      fontFamily: {
        display: ["var(--font-display)", "serif"],
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
      },
      keyframes: {
        shimmer: { "0%": { backgroundPosition: "-200% 0" }, "100%": { backgroundPosition: "200% 0" } },
        rise: { "0%": { opacity: "0", transform: "translateY(8px)" }, "100%": { opacity: "1", transform: "translateY(0)" } },
        bubble: {
          "0%": { transform: "translateY(0)", opacity: "0" },
          "10%": { opacity: "0.7" },
          "100%": { transform: "translateY(-110vh)", opacity: "0" },
        },
        pulseGold: { "0%,100%": { boxShadow: "0 0 0 0 rgba(212,175,55,0.5)" }, "50%": { boxShadow: "0 0 30px 6px rgba(212,175,55,0.35)" } },
      },
      animation: {
        shimmer: "shimmer 6s linear infinite",
        rise: "rise .5s ease-out both",
        bubble: "bubble linear infinite",
        pulseGold: "pulseGold 2s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
