const noiseTexture = `url("data:image/svg+xml,${encodeURIComponent(
  "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 180 180'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.82' numOctaves='3' stitchTiles='stitch'/></filter><rect width='180' height='180' filter='url(#n)' opacity='1'/></svg>",
)}")`;

export function AnimatedBackground() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    >
      <div className="absolute inset-0 bg-[#070706]" />
      {/* Warm architectural walnut/brass glow fused with Atoll deep slate atmospheric depth */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_12%_8%,rgba(138,98,66,0.12),transparent_38%),radial-gradient(circle_at_88%_14%,rgba(22,29,42,0.52),transparent_42%),radial-gradient(circle_at_22%_86%,rgba(197,164,109,0.06),transparent_40%),linear-gradient(180deg,#070706_0%,#090a0c_48%,#0d0d0c_100%)]" />
      {/* Subtle architectural column hairlines matching 1440px grid */}
      <div className="mx-auto hidden h-full w-full max-w-[1440px] grid-cols-12 px-5 opacity-[0.032] md:px-8 lg:grid xl:px-10">
        <div className="border-l border-paper" />
        <div className="col-span-3 border-l border-paper" />
        <div className="col-span-4 border-l border-paper" />
        <div className="col-span-4 border-x border-paper" />
      </div>
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_0%,rgba(7,7,6,0.18)_58%,rgba(7,7,6,0.82)_100%)]" />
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
