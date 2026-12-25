const noiseTexture = `url("data:image/svg+xml,${encodeURIComponent(
  "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 180 180'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.82' numOctaves='3' stitchTiles='stitch'/></filter><rect width='180' height='180' filter='url(#n)' opacity='1'/></svg>",
)}")`;

export function AnimatedBackground() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    >
      <div className="absolute inset-0 bg-ink" />
      <div
        className="absolute inset-0"
        style={{ backgroundImage: "var(--gradient-bg-ambient)" }}
      />
      <div className="mx-auto hidden h-full w-full max-w-[1440px] grid-cols-12 px-5 opacity-[0.032] md:px-8 lg:grid xl:px-10">
        <div className="border-l border-paper" />
        <div className="col-span-3 border-l border-paper" />
        <div className="col-span-4 border-l border-paper" />
        <div className="col-span-4 border-x border-paper" />
      </div>
      <div
        className="absolute inset-0"
        style={{ backgroundImage: "var(--gradient-bg-vignette)" }}
      />
      <div
        className="absolute inset-0 opacity-[0.035] mix-blend-soft-light"
        style={{
          backgroundImage: noiseTexture,
          backgroundSize: "220px 220px",
        }}
      />
    </div>
  );
}
