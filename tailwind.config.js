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
        paper: "rgb(var(--rgb-white) / <alpha-value>)",
        graphite: "rgb(var(--rgb-graphite) / <alpha-value>)",
        slate: "rgb(var(--rgb-slate) / <alpha-value>)",
        line: "var(--color-line)",
        brass: "rgb(var(--rgb-brass) / <alpha-value>)",
        "brass-bright": "rgb(var(--rgb-brass-bright) / <alpha-value>)",
        walnut: "rgb(var(--rgb-walnut) / <alpha-value>)",
        muted: "rgb(var(--rgb-muted) / <alpha-value>)",
        alert: "rgb(var(--rgb-alert) / <alpha-value>)",
      },
      opacity: fullOpacityScale,
      fontFamily: {
        sans: ['"Lay Grotesk"', '"Manrope"', "system-ui", "sans-serif"],
        editorial: ['"PP Editorial Old"', '"Roundex"', "Georgia", "serif"],
        display: ['"Roundex"', '"PP Editorial Old"', "Georgia", "serif"],
      },
      letterSpacing: {
        display: "-0.024em",
        editorial: "-0.03em",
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
