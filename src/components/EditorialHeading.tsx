import { motion, useReducedMotion, type Variants } from "framer-motion";
import { Fragment, type ReactNode } from "react";
import { useMediaQuery } from "../hooks/useMediaQuery";
import { cn } from "../lib/utils";

interface EditorialHeadingProps {
  as?: "h1" | "h2" | "h3";
  lines: readonly ReactNode[];
  className?: string;
  immediate?: boolean;
  id?: string;
}

const containerVariants: Variants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.1,
    },
  },
};

const lineVariants: Variants = {
  hidden: {
    y: "108%",
    rotate: 1.4,
    opacity: 0.01,
  },
  visible: {
    y: "0%",
    rotate: 0,
    opacity: 1,
    transition: {
      duration: 0.88,
      ease: [0.16, 1, 0.3, 1],
    },
  },
};

/**
 * Atoll Digital `splittingLinesOverflow` heading reveal (`ATOLL_DOSSIER.md` §3):
 * Parent observer triggers all masked lines synchronously with a staggered cascade.
 */
export function EditorialHeading({
  as = "h2",
  lines,
  className,
  immediate = false,
  id,
}: EditorialHeadingProps) {
  const shouldReduceMotion = useReducedMotion();
  const isTouchLike = useMediaQuery(
    "(hover: none), (pointer: coarse), (max-width: 767px)",
  );

  const Tag = as;

  if (immediate || shouldReduceMotion || isTouchLike) {
    return (
      <Tag id={id} className={cn(className)}>
        {lines.map((line, idx) => (
          <Fragment key={idx}>
            <span className="block">{line}</span>
            {idx < lines.length - 1 ? " " : null}
          </Fragment>
        ))}
      </Tag>
    );
  }

  const MotionTag = motion[as];

  return (
    <MotionTag
      id={id}
      className={cn(className)}
      variants={containerVariants}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.15 }}
    >
      {lines.map((line, idx) => (
        <Fragment key={idx}>
          <span className="atoll-line-mask">
            <motion.span
              variants={lineVariants}
              className="block origin-bottom-left will-change-transform"
            >
              {line}
            </motion.span>
          </span>
          {idx < lines.length - 1 ? " " : null}
        </Fragment>
      ))}
    </MotionTag>
  );
}
