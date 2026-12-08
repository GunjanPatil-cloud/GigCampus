import React from 'react';
import { motion } from 'motion/react';

export const OUTPACE_EASE = [0.16, 1, 0.3, 1] as const;

interface MaskedTextProps {
  lines: string[];
  className?: string;
}

/**
 * Editorial line-by-line mask reveal inspired by modern design studios.
 * Keeps text immediately readable in the DOM while animating transform only.
 */
export function MaskedHeadline({ lines, className = '' }: MaskedTextProps) {
  return (
    <h1 className={className}>
      {lines.map((line, idx) => (
        <span key={idx} className="block overflow-hidden pb-[0.06em] -mb-[0.06em]">
          <motion.span
            className="block"
            initial={{ y: '105%', opacity: 0 }}
            animate={{ y: '0%', opacity: 1 }}
            transition={{
              duration: 0.62,
              delay: 0.05 + idx * 0.08,
              ease: OUTPACE_EASE,
            }}
          >
            {line}
          </motion.span>
        </span>
      ))}
    </h1>
  );
}

interface RevealBlockProps {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  yOffset?: number;
}

export function RevealBlock({
  children,
  className = '',
  delay = 0,
  yOffset = 18,
}: RevealBlockProps) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: yOffset }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.5, delay, ease: OUTPACE_EASE }}
    >
      {children}
    </motion.div>
  );
}

interface StaggerGridProps {
  children: React.ReactNode;
  className?: string;
}

export function StaggerGrid({ children, className = '' }: StaggerGridProps) {
  return (
    <motion.div
      className={className}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.08 }}
      variants={{
        hidden: {},
        visible: {
          transition: {
            staggerChildren: 0.055,
          },
        },
      }}
    >
      {children}
    </motion.div>
  );
}

interface StaggerItemProps {
  children: React.ReactNode;
  className?: string;
}

export function StaggerItem({ children, className = '' }: StaggerItemProps) {
  return (
    <motion.div
      className={className}
      variants={{
        hidden: { opacity: 0, y: 16 },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.44, ease: OUTPACE_EASE },
        },
      }}
    >
      {children}
    </motion.div>
  );
}
