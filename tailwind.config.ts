import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // ─── Literary journal ────────────────────────────────
        journal: {
          paper: "#FDFBF5",
          paperEdge: "#F4EFE2",
          ink: "#1F1B16",
          inkSoft: "#4A4238",
          inkFaint: "#8A7F6E",
          rule: "#DED5C2",
          vermilion: "#8C2F1F",
          vermilionSoft: "#B4573F",
        },
        // ─── Documentary archive ─────────────────────────────
        archive: {
          void: "#0A0A0B",
          panel: "#131315",
          panelEdge: "#232326",
          bone: "#E8E6E1",
          boneSoft: "#A5A29B",
          boneFaint: "#6B6862",
          ember: "#C1440E",
          emberSoft: "#E0703C",
        },
        // ─── Reading-theme surfaces (CSS-variable driven) ────
        surface: "rgb(var(--surface) / <alpha-value>)",
        "surface-raised": "rgb(var(--surface-raised) / <alpha-value>)",
        content: "rgb(var(--content) / <alpha-value>)",
        "content-soft": "rgb(var(--content-soft) / <alpha-value>)",
        "content-faint": "rgb(var(--content-faint) / <alpha-value>)",
        rule: "rgb(var(--rule) / <alpha-value>)",
        accent: "rgb(var(--accent) / <alpha-value>)",
        gold: "rgb(var(--gold) / <alpha-value>)",
        danger: "rgb(var(--danger) / <alpha-value>)",
        success: "rgb(var(--success) / <alpha-value>)",
        warning: "rgb(var(--warning) / <alpha-value>)",
        info: "rgb(var(--info) / <alpha-value>)",
        special: "rgb(var(--special) / <alpha-value>)",
        // ─── shadcn bridge ──────────────────────────────────
        border: "rgb(var(--rule) / <alpha-value>)",
        input: "rgb(var(--rule) / <alpha-value>)",
        ring: "rgb(var(--accent) / <alpha-value>)",
        background: "rgb(var(--surface) / <alpha-value>)",
        foreground: "rgb(var(--content) / <alpha-value>)",
        primary: {
          DEFAULT: "rgb(var(--accent) / <alpha-value>)",
          foreground: "rgb(var(--surface) / <alpha-value>)",
        },
        secondary: {
          DEFAULT: "rgb(var(--surface-raised) / <alpha-value>)",
          foreground: "rgb(var(--content) / <alpha-value>)",
        },
        destructive: {
          DEFAULT: "rgb(var(--danger) / <alpha-value>)",
          foreground: "rgb(var(--surface) / <alpha-value>)",
        },
        muted: {
          DEFAULT: "rgb(var(--rule) / <alpha-value>)",
          foreground: "rgb(var(--content-soft) / <alpha-value>)",
        },
        popover: {
          DEFAULT: "rgb(var(--surface-raised) / <alpha-value>)",
          foreground: "rgb(var(--content) / <alpha-value>)",
        },
        card: {
          DEFAULT: "rgb(var(--surface-raised) / <alpha-value>)",
          foreground: "rgb(var(--content) / <alpha-value>)",
        },
      },
      fontFamily: {
        // Semantic roles
        display: ["var(--font-display)", "var(--font-bengali-display)", "var(--font-bengali-serif)", "serif"],
        body: ["var(--font-body)", "var(--font-bengali-serif)", "serif"],
        ui: ["var(--font-ui)", "var(--font-bengali-sans)", "sans-serif"],
        editorial: ["var(--font-editorial)", "var(--font-latin-serif)", "Georgia", "serif"],
        // Brand & System faces
        bengali: ["var(--font-bengali-serif)", "SolaimanLipi", "Kalpurush", "Vrinda", "serif"],
        "bengali-sans": ["var(--font-bengali-sans)", "SolaimanLipi", "Kalpurush", "sans-serif"],
        // Latin faces carry no Bengali glyphs, so each stack names a Bengali
        // face next — otherwise Bengali text in these classes fell through to
        // whatever the reader's OS had (Nirmala UI, Vrinda…).
        serif: ["var(--font-latin-serif)", "var(--font-bengali-serif)", "Georgia", "serif"],
        sans: ["var(--font-latin-sans)", "var(--font-bengali-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "var(--font-bengali-sans)", "ui-monospace", "monospace"],
      },
      fontSize: {
        "bengali-sm": ["0.9375rem", { lineHeight: "1.85" }],
        "bengali-base": ["1.0625rem", { lineHeight: "1.9" }],
        "bengali-lg": ["1.1875rem", { lineHeight: "1.95" }],
        "bengali-xl": ["1.3125rem", { lineHeight: "1.9" }],

        "step-0": ["var(--step-0)", { lineHeight: "1.5" }],
        "step-1": ["var(--step-1)", { lineHeight: "1.65" }],
        "step-2": ["var(--step-2)", { lineHeight: "1.75" }],
        "step-3": ["var(--step-3)", { lineHeight: "1.5" }],
        "step-4": ["var(--step-4)", { lineHeight: "1.4" }],
        "step-5": ["var(--step-5)", { lineHeight: "1.32" }],
        "step-6": ["var(--step-6)", { lineHeight: "1.24" }],
        "step-7": ["var(--step-7)", { lineHeight: "1.18" }],
      },
      spacing: {
        section: "var(--section-y)",
        "section-lg": "var(--section-y-lg)",
      },
      maxWidth: {
        measure: "38rem",
        "measure-wide": "46rem",
      },
      letterSpacing: {
        label: "0.14em",
      },
      borderRadius: {
        card: "var(--radius)",
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
        xs: "calc(var(--radius) - 6px)",
      },
      boxShadow: {
        card: "var(--shadow-card)",
      },
      // Tailwind 3 has no `xs` step on this scale, so the `backdrop-blur-xs`
      // already used by the admin modal scrims was compiling to nothing.
      backdropBlur: {
        xs: "2px",
      },
      keyframes: {
        "fade-up": {
          from: { opacity: "0", transform: "translateY(8px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        "fade-in": {
          from: { opacity: "0" },
          to: { opacity: "1" },
        },
        "slide-up": {
          from: { transform: "translateY(100%)" },
          to: { transform: "translateY(0)" },
        },
        // Modal entrance. Starts at 0.97 rather than something smaller: a
        // dialog that visibly grows reads as slow the tenth time you open it,
        // and these are opened all day.
        "scale-up": {
          from: { opacity: "0", transform: "scale(0.97)" },
          to: { opacity: "1", transform: "scale(1)" },
        },
      },
      animation: {
        "fade-up": "fade-up 0.5s ease-out both",
        "fade-in": "fade-in 0.4s ease-out both",
        "slide-up": "slide-up 0.28s cubic-bezier(0.32, 0.72, 0, 1) both",
        "scale-up": "scale-up 0.18s cubic-bezier(0.16, 1, 0.3, 1) both",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};

export default config;
