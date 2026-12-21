"use client";

import type { ReactNode } from "react";
import { MotionConfig, m } from "motion/react";

export interface RevealProps {
  children?: ReactNode;
  className?: string;
  delay?: number;
  y?: number;
}

/**
 * Subtle one-shot scroll reveal choreography (respects prefers-reduced-motion, zero infinite loops).
 */
export function Reveal({ children, className = "", delay = 0, y = 14 }: RevealProps) {
  return (
    <MotionConfig reducedMotion="user">
      <m.div
        initial={{ opacity: 0, y }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: "some" }}
        transition={{ duration: 0.42, delay, ease: [0.22, 1, 0.36, 1] }}
        className={className}
      >
        {children}
      </m.div>
    </MotionConfig>
  );
}
