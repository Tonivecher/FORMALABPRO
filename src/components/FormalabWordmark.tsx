import type { CSSProperties } from "react";
import { cn } from "../lib/utils";

const FORMALAB_GLYPHS: { key: string; d: string }[] = [
  {
    key: "F",
    d: "M3.8 1H19.4L16.2 4.2H7L3.8 1ZM0 4.2L3.5 7.7V10.5H15.2L12 13.7H3.5V23H0V4.2Z",
  },
  {
    key: "O",
    d: "M26.5 1H39.5L43.5 5V19L39.5 23H26.5L22.5 19V5L26.5 1ZM27.9 4.2H38.1L40.1 6.2V17.8L38.1 19.8H27.9L25.9 17.8V6.2L27.9 4.2Z",
  },
  {
    key: "R",
    d: "M49.8 1H65.4L69.4 5V10.6L65.6 14.2L70.2 23H66.1L61.9 14.6H53.3V23H49.8V1ZM53.3 4.2V11.4H64L66 9.4V6.2L64 4.2H53.3Z",
  },
  {
    key: "M",
    d: "M76.2 23V1H80L89.4 13.2L98.8 1H102.6V23H99.1V6.8L89.4 19.2L79.7 6.8V23H76.2Z",
  },
  {
    key: "A1",
    d: "M115 1H123.8L130.6 23H126.9L125.1 16.8H113.7L111.9 23H108.2L115 1ZM117.6 4.4L114.7 13.6H124.1L121.2 4.4H117.6Z",
  },
  {
    key: "L",
    d: "M136.6 1L140.1 4.5V19.8H154.2L151 23H136.6V1Z",
  },
  {
    key: "A2",
    d: "M165.4 1H174.2L181 23H177.3L175.5 16.8H164.1L162.3 23H158.6L165.4 1ZM168 4.4L165.1 13.6H174.5L171.6 4.4H168Z",
  },
  {
    key: "B",
    d: "M187.2 1H203.6L207.2 4.6V9.4L204.8 11.8L207.8 14.8V19.2L204 23H187.2V1ZM190.7 4.2V10.3H202.4L203.8 8.9V5.6L202.4 4.2H190.7ZM190.7 13.4V19.8H202.6L204.4 18V15.2L202.6 13.4H190.7Z",
  },
];

export function BrandMark({
  className = "h-9 w-9 md:h-10 md:w-10",
}: {
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "relative inline-flex flex-shrink-0 items-center justify-center rounded-lg border border-white/14 bg-[#0c0e12] shadow-[inset_0_1px_0_rgba(243,238,229,0.1)] transition-colors duration-300 group-hover/brand:border-brass/65",
        className,
      )}
    >
      <svg viewBox="0 0 256 256" fill="none" className="h-[76%] w-[76%]">
        <path
          fill="var(--color-white)"
          d="M60 48H208L180 76H88L60 48Z"
          className="transition-transform duration-500 ease-power4-out group-hover/brand:translate-x-[2.5px] group-hover/brand:translate-y-[2.5px]"
        />
        <path
          fill="var(--color-white)"
          d="M48 60L76 88V114H156L128 142H76V208H48V60Z"
        />
        <path
          d="M180 124L208 96V192L192 208H96L124 180H180V124Z"
          className="fill-[var(--color-brass)] transition-[transform,fill] duration-500 ease-power4-out group-hover/brand:-translate-x-[4px] group-hover/brand:-translate-y-[4px] group-hover/brand:fill-[var(--color-brass-bright)]"
        />
      </svg>
    </span>
  );
}

interface FormalabWordmarkProps {
  className?: string;
  svgClassName?: string;
}

/**
 * Bespoke 45-degree Mitered Architectural Wordmark for FORMALAB PRO.
 * Constructed on the same 45° joinery grid as the F/L monogram with an accessible sr-only label.
 */
export function FormalabWordmark({
  className,
  svgClassName = "h-[1.05rem] sm:h-[1.18rem] xl:h-[1.3rem] w-auto",
}: FormalabWordmarkProps) {
  return (
    <span className={cn("inline-flex items-center", className)}>
      <span className="sr-only">FORMALAB PRO</span>
      <svg
        aria-hidden="true"
        viewBox="0 0 266 26"
        fill="none"
        className={svgClassName}
      >
        <g
          transform="translate(0, 1)"
          fill="var(--color-white)"
          fillRule="evenodd"
          clipRule="evenodd"
        >
          {FORMALAB_GLYPHS.map((glyph, index) => (
            <path
              key={glyph.key}
              d={glyph.d}
              className="formalab-wordmark-glyph"
              style={
                {
                  "--glyph-delay": `${index * 24}ms`,
                } as CSSProperties
              }
            />
          ))}
        </g>

        {/* Mitered Brass PRO Plate */}
        <g transform="translate(216, 2)">
          <path
            d="M4 0H49V17.5L45 21.5H0V4L4 0Z"
            fill="var(--color-brass)"
            fillOpacity="0.14"
            stroke="var(--color-brass)"
            strokeOpacity="0.6"
            strokeWidth="1.1"
          />
          <g
            transform="translate(8.6, 5.2) scale(0.46)"
            fill="var(--color-brass-bright)"
            fillRule="evenodd"
            clipRule="evenodd"
          >
            <path d="M0 1H14.5L18.2 4.7V10.5L14.5 14.2H3.4V23H0V1ZM3.4 4.2V11H13.1L14.8 9.3V5.9L13.1 4.2H3.4Z" />
            <path d="M23.5 1H39.1L43.1 5V10.6L39.3 14.2L43.9 23H39.9L35.7 14.6H26.9V23H23.5V1ZM26.9 4.2V11.4H37.7L39.7 9.4V6.2L37.7 4.2H26.9Z" />
            <path d="M52 1H65L69 5V19L65 23H52L48 19V5L52 1ZM53.4 4.2H63.6L65.6 6.2V17.8L63.6 19.8H53.4L51.4 17.8V6.2L53.4 4.2Z" />
          </g>
        </g>
      </svg>
    </span>
  );
}
