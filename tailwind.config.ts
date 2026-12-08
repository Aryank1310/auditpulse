import type { Config } from "tailwindcss";

/*
 * AuditPulse design system — "Night Shift"
 * Built from the Linear DESIGN.md (awesome-design-md): near-black canvas,
 * a surface ladder with hairline borders, one chromatic accent used sparingly,
 * aggressive negative tracking on display type, product UI as the protagonist.
 *
 * The app ships dark only, so the colour scales below are dark-native:
 * low steps (50–200) are tinted surfaces and borders, high steps (600–900)
 * are readable text on the canvas. Existing utility classes across the app
 * (bg-red-50 + text-red-700 etc.) keep working and land correctly on dark.
 */

const gray = {
  50: "#0f1012",
  100: "#16171a",
  200: "#23252a",
  300: "#34363c",
  400: "#6b7079",
  500: "#8b909a",
  600: "#a8adb6",
  700: "#d0d4db",
  800: "#e6e8eb",
  900: "#f5f6f7",
  950: "#ffffff",
};

// Signal blue — the single accent (brand mark, primary action, focus, links)
const signal = {
  50: "#0d1526",
  100: "#111d36",
  200: "#1b3060",
  300: "#2a4a8f",
  400: "#7aa4ff",
  500: "#4f86ff",
  600: "#3270ff",
  700: "#5c8eff",
  800: "#a9c3ff",
  900: "#d6e3ff",
  950: "#eef3ff",
};

const red = {
  50: "#1b0e10", 100: "#281214", 200: "#4a1c20", 300: "#7a2a30",
  400: "#f87171", 500: "#f05252", 600: "#e5484d", 700: "#ff8085", 800: "#ffb4b6", 900: "#ffd9da",
};
const orange = {
  50: "#1c130b", 100: "#2a1a0d", 200: "#4b2c13", 300: "#7a4518",
  400: "#fb923c", 500: "#f97316", 600: "#f2801f", 700: "#ffa766", 800: "#ffc79c", 900: "#ffe2cc",
};
const amber = {
  50: "#1b150a", 100: "#29200c", 200: "#4a3812", 300: "#7a5a17",
  400: "#fbbf24", 500: "#f59e0b", 600: "#c98510", 700: "#e9a83c", 800: "#f7c96f", 900: "#fde6b4",
};
const yellow = {
  50: "#1a170a", 100: "#27220c", 200: "#463c12", 300: "#776416",
  400: "#facc15", 500: "#eab308", 600: "#f0c43a", 700: "#f5d36a", 800: "#f9e18f", 900: "#fdf0c4",
};
const green = {
  50: "#0b1810", 100: "#0f2217", 200: "#173d28", 300: "#1f6b40",
  400: "#4ade80", 500: "#22c55e", 600: "#3fd47f", 700: "#62e29a", 800: "#97eebb", 900: "#cdf7de",
};

const config: Config = {
  darkMode: ["class"],
  content: [
    "./pages/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./app/**/*.{ts,tsx}",
  ],
  theme: {
    container: {
      center: true,
      padding: "2rem",
      screens: { "2xl": "1400px" },
    },
    extend: {
      fontFamily: {
        sans: ["var(--font-sans)", "ui-sans-serif", "system-ui", "sans-serif"],
        display: ["var(--font-display)", "var(--font-sans)", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      colors: {
        gray,
        indigo: signal,
        blue: signal,
        signal,
        red,
        orange,
        amber,
        yellow,
        green,
        canvas: "#08090a",
        surface: {
          1: "#0f1012",
          2: "#141518",
          3: "#191a1d",
          4: "#1e2023",
        },
        hairline: {
          DEFAULT: "#1f2125",
          strong: "#2c2e33",
        },
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 4px)",
        sm: "calc(var(--radius) - 6px)",
      },
      boxShadow: {
        // Linear-style "pixel rendered" top edge on lifted panels
        edge: "inset 0 1px 0 0 rgba(255,255,255,0.05)",
        panel: "inset 0 1px 0 0 rgba(255,255,255,0.06), 0 30px 80px -20px rgba(0,0,0,0.7)",
      },
      keyframes: {
        "accordion-down": {
          from: { height: "0" },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: "0" },
        },
        enter: {
          from: { opacity: "0", transform: "translateY(8px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        "ring-fill": {
          from: { strokeDashoffset: "var(--ring-circ)" },
        },
        scan: {
          "0%": { transform: "translateY(-100%)", opacity: "0" },
          "10%": { opacity: "1" },
          "90%": { opacity: "1" },
          "100%": { transform: "translateY(2200%)", opacity: "0" },
        },
        pulse_line: {
          "0%": { offsetDistance: "0%", opacity: "0" },
          "8%": { opacity: "1" },
          "92%": { opacity: "1" },
          "100%": { offsetDistance: "100%", opacity: "0" },
        },
        blink: {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.35" },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
        enter: "enter 0.7s cubic-bezier(0.22, 1, 0.36, 1) both",
        "ring-fill": "ring-fill 1.4s cubic-bezier(0.22, 1, 0.36, 1) both",
        scan: "scan 3.2s cubic-bezier(0.45, 0, 0.55, 1) infinite",
        "pulse-line": "pulse_line 3s linear infinite",
        blink: "blink 1.6s ease-in-out infinite",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};

export default config;
