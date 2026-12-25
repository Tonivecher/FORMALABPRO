const fullOpacityScale = Object.fromEntries(
  Array.from({ length: 101 }, (_, i) => [String(i), String(i / 100)]),
);

/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "rgb(var(--rgb-black) / <alpha-value>)",
        surface: "rgb(var(--rgb-surface) / <alpha-value>)",
        paper: "rgb(var(--rgb-white) / <alpha-value>)",
        graphite: "rgb(var(--rgb-graphite) / <alpha-value>)",
        "graphite-soft": "rgb(var(--rgb-graphite-soft) / <alpha-value>)",
        slate: "rgb(var(--rgb-slate) / <alpha-value>)",
        line: "var(--color-line)",
        brass: "rgb(var(--rgb-brass) / <alpha-value>)",
        "brass-bright": "rgb(var(--rgb-brass-bright) / <alpha-value>)",
        walnut: "rgb(var(--rgb-walnut) / <alpha-value>)",
        muted: "rgb(var(--rgb-muted) / <alpha-value>)",
        alert: "rgb(var(--rgb-alert) / <alpha-value>)",
        whatsapp: "rgb(var(--rgb-whatsapp) / <alpha-value>)",
        telegram: "rgb(var(--rgb-telegram) / <alpha-value>)",
      },
      opacity: fullOpacityScale,
      zIndex: {
        base: "var(--z-base)",
        content: "var(--z-content)",
        overlay: "var(--z-overlay)",
        controls: "var(--z-controls)",
        dock: "var(--z-dock)",
        header: "var(--z-header)",
        drawer: "var(--z-drawer)",
        modal: "var(--z-modal)",
        skip: "var(--z-skip)",
      },
      fontFamily: {
        sans: ["var(--font-sans)"],
        editorial: ["var(--font-editorial)"],
        display: ["var(--font-display)"],
      },
      letterSpacing: {
        display: "-0.022em",
        editorial: "-0.028em",
      },
      transitionTimingFunction: {
        editorial: "cubic-bezier(0.22, 1, 0.36, 1)",
        "power4-out": "var(--power4-out)",
        "power4-in-out": "var(--power4-in-out)",
        "power3-out": "var(--power3-out)",
      },
    },
  },
  plugins: [],
};
