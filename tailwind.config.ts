import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        "sunrise-bg": "#080b12",
        "sunrise-card": "#0f1419",
        "sunrise-accent": "#c4b472",
        "sunrise-accent-hover": "#e5d28a",
        "sunrise-muted": "#94a3b8"
      },
      fontFamily: {
        body: ["Exo 2", "ui-sans-serif", "system-ui"],
        title: ["Orbitron", "ui-sans-serif", "system-ui"]
      },
      boxShadow: {
        sunrise: "0 8px 24px rgba(0, 0, 0, 0.35)",
        glow: "0 0 0 1px rgba(196, 180, 114, 0.3), 0 8px 18px rgba(0, 0, 0, 0.3)"
      }
    }
  },
  plugins: []
};

export default config;