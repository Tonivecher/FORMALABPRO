const dimensionMap: Record<string, { width: number; height: number }> = {
  "/gallery/exposition-stand.webp": { width: 1200, height: 900 },
  "/images/materials/architectural-metal-structure.webp": { width: 896, height: 1280 },
  "/images/materials/modern-composites-sculpt.webp": { width: 896, height: 1280 },
  "/images/materials/premium-wood-masterpiece.webp": { width: 1024, height: 1024 },
  "/projects/IMG-20210304-WA0006.webp": { width: 1000, height: 667 },
  "/projects/IMG_20171208_010952.webp": { width: 2560, height: 1920 },
  "/projects/P_20190127_212042.webp": { width: 1632, height: 3264 },
  "/projects/atrium-lounge-copper-station.webp": { width: 1920, height: 960 },
  "/projects/atrium-lounge-seating-hall.webp": { width: 1920, height: 960 },
  "/projects/burl-wood-dining-zone.webp": { width: 1920, height: 2560 },
  "/projects/cheese-retail-corner.webp": { width: 2560, height: 1920 },
  "/projects/dynamic-island-kitchen-wide.webp": { width: 810, height: 1800 },
  "/projects/dynamic-island-kitchen.webp": { width: 1152, height: 2560 },
  "/projects/engineering-cad-details.webp": { width: 2560, height: 1590 },
  "/projects/engineering-cad-joint.webp": { width: 2560, height: 1590 },
  "/projects/enhanced_IMG-20210304-WA0004.webp": { width: 2048, height: 1280 },
  "/projects/floating-zen-console.webp": { width: 1454, height: 954 },
  "/projects/gen1.webp": { width: 1344, height: 768 },
  "/projects/gen3.webp": { width: 1184, height: 864 },
  "/projects/industrial-loft-kitchenette.webp": { width: 1152, height: 2560 },
  "/projects/minimalist-glass-kitchen.webp": { width: 2560, height: 1922 },
  "/projects/restaurant-soft-booths.webp": { width: 2160, height: 1458 },
  "/projects/restaurant-summer-terrace-detail.webp": { width: 1920, height: 864 },
  "/projects/restaurant-summer-terrace.webp": { width: 2560, height: 1152 },
  "/projects/sartorial-restaurant-showcase.webp": { width: 2160, height: 1432 },
  "/projects/specialty-coffee-light-bar.webp": { width: 768, height: 1024 },
  "/projects/triangular-marquetry-cart-side.webp": { width: 1350, height: 1800 },
  "/projects/triangular-marquetry-cart.webp": { width: 1920, height: 2560 },
  "/projects/wine-cellar-brass-bar.webp": { width: 2000, height: 1334 },
};

export function getImageDimensions(src: string): { width?: number; height?: number } {
  const cleanPath = src.startsWith("/") ? src : `/${src}`;
  return dimensionMap[cleanPath] ?? {};
}
