import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { useRef } from "react";

import { useMediaQuery } from "../hooks/useMediaQuery";

interface ParallaxHeroMediaProps {
  image: string;
}

export function ParallaxHeroMedia({ image }: ParallaxHeroMediaProps) {
  const shouldReduceMotion = useReducedMotion();
  const isTouchLike = useMediaQuery("(hover: none), (pointer: coarse), (max-width: 767px)");

  if (shouldReduceMotion || isTouchLike) {
    return (
      <div className="absolute inset-0 overflow-hidden">
        <img
          src={image}
          alt=""
          aria-hidden="true"
          width={2048}
          height={1280}
          loading="eager"
          decoding="async"
          fetchPriority="high"
          className="editorial-photo h-full w-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(7,7,6,0.34)_0%,rgba(7,7,6,0.52)_42%,rgba(7,7,6,0.94)_100%)]" />
        <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(7,7,6,0.72)_0%,rgba(7,7,6,0.36)_58%,transparent_100%)]" />
      </div>
    );
  }

  return <ParallaxHeroMediaMotion image={image} />;
}

function ParallaxHeroMediaMotion({ image }: ParallaxHeroMediaProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start start", "end start"],
  });

  const y = useTransform(scrollYProgress, [0, 1], [0, 120]);
  const scale = useTransform(scrollYProgress, [0, 1], [1, 1.12]);

  return (
    <div ref={containerRef} className="absolute inset-0 overflow-hidden">
      <motion.img
        src={image}
        alt=""
        aria-hidden="true"
        width={2048}
        height={1280}
        loading="eager"
        decoding="async"
        fetchPriority="high"
        className="editorial-photo h-full w-full object-cover object-center"
        initial={{ clipPath: "polygon(0% 50%, 100% 50%, 100% 50%, 0% 50%)", scale: 1.15 }}
        animate={{ clipPath: "polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)", scale: 1 }}
        transition={{ duration: 1.8, ease: [0.25, 1, 0.3, 1], delay: 0.2 }}
        style={{ y, scale }}
      />
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(7,7,6,0.34)_0%,rgba(7,7,6,0.52)_42%,rgba(7,7,6,0.94)_100%)]" />
      <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(7,7,6,0.72)_0%,rgba(7,7,6,0.36)_58%,transparent_100%)]" />
    </div>
  );
}
