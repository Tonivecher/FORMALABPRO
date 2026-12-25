import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { useRef } from "react";

import { useMediaQuery } from "../hooks/useMediaQuery";
import { getImageDimensions } from "../lib/imageDimensions";

interface ParallaxHeroMediaProps {
  image: string;
}

function HeroMediaScrim() {
  return (
    <>
      <div
        className="absolute inset-0"
        style={{ backgroundImage: "var(--gradient-hero-vertical)" }}
      />
      <div
        className="absolute inset-0"
        style={{ backgroundImage: "var(--gradient-hero-horizontal)" }}
      />
    </>
  );
}

export function ParallaxHeroMedia({ image }: ParallaxHeroMediaProps) {
  const shouldReduceMotion = useReducedMotion();
  const isTouchLike = useMediaQuery(
    "(hover: none), (pointer: coarse), (max-width: 767px)",
  );
  const dims = getImageDimensions(image);

  if (shouldReduceMotion || isTouchLike) {
    return (
      <div className="absolute inset-0 overflow-hidden">
        <img
          src={image}
          alt=""
          aria-hidden="true"
          {...dims}
          loading="eager"
          decoding="async"
          fetchPriority="high"
          className="editorial-photo h-full w-full object-cover object-center"
        />
        <HeroMediaScrim />
      </div>
    );
  }

  return <ParallaxHeroMediaMotion image={image} />;
}

function ParallaxHeroMediaMotion({ image }: ParallaxHeroMediaProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const dims = getImageDimensions(image);
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start start", "end start"],
  });

  const y = useTransform(scrollYProgress, [0, 1], [0, 120]);
  const scale = useTransform(scrollYProgress, [0, 1], [1, 1.08]);

  return (
    <div ref={containerRef} className="absolute inset-0 overflow-hidden">
      <motion.img
        src={image}
        alt=""
        aria-hidden="true"
        {...dims}
        loading="eager"
        decoding="async"
        fetchPriority="high"
        className="editorial-photo h-full w-full object-cover object-center"
        style={{ y, scale }}
      />
      <HeroMediaScrim />
    </div>
  );
}
