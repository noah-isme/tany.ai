"use client";

import { motion, useReducedMotion } from "framer-motion";
import { useEffect, useState } from "react";

export function FloatingAmbientBackground() {
  const shouldReduceMotion = useReducedMotion();
  const [isCoarsePointer, setIsCoarsePointer] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(pointer: coarse)");
    const update = () => setIsCoarsePointer(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  const animate = shouldReduceMotion !== true && !isCoarsePointer;

  if (!animate) {
    return (
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none">
        <div className="absolute -top-32 -right-32 h-[500px] w-[500px] rounded-full bg-gradient-to-br from-indigo-600/25 via-purple-600/15 to-transparent blur-3xl" />
        <div className="absolute top-1/4 -left-32 h-[450px] w-[450px] rounded-full bg-gradient-to-tr from-cyan-500/20 via-sky-600/10 to-transparent blur-3xl" />
        <div className="absolute top-2/3 left-1/2 h-[600px] w-[600px] -translate-x-1/2 rounded-full bg-gradient-to-b from-violet-600/15 via-fuchsia-600/10 to-transparent blur-3xl" />
        <div className="absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.03)_1px,transparent_1px)] [background-size:32px_32px] opacity-40" />
      </div>
    );
  }

  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none">
      {/* Orb 1: Top Right Indigo/Purple */}
      <motion.div
        className="absolute -top-32 -right-32 h-[500px] w-[500px] rounded-full bg-gradient-to-br from-indigo-600/25 via-purple-600/15 to-transparent blur-3xl"
        animate={{
          x: [0, 35, -20, 0],
          y: [0, -40, 25, 0],
          scale: [1, 1.12, 0.95, 1],
        }}
        transition={{
          duration: 18,
          repeat: Infinity,
          ease: "easeInOut",
        }}
      />

      {/* Orb 2: Top Left Cyan/Teal */}
      <motion.div
        className="absolute top-1/4 -left-32 h-[450px] w-[450px] rounded-full bg-gradient-to-tr from-cyan-500/20 via-sky-600/10 to-transparent blur-3xl"
        animate={{
          x: [0, -30, 25, 0],
          y: [0, 35, -30, 0],
          scale: [1, 1.08, 0.92, 1],
        }}
        transition={{
          duration: 22,
          repeat: Infinity,
          ease: "easeInOut",
          delay: 2,
        }}
      />

      {/* Orb 3: Center Violet Glow */}
      <motion.div
        className="absolute top-2/3 left-1/2 -translate-x-1/2 h-[600px] w-[600px] rounded-full bg-gradient-to-b from-violet-600/15 via-fuchsia-600/10 to-transparent blur-3xl"
        animate={{
          x: ["-50%", "-45%", "-55%", "-50%"],
          y: [0, -25, 30, 0],
          scale: [1, 1.15, 0.9, 1],
        }}
        transition={{
          duration: 25,
          repeat: Infinity,
          ease: "easeInOut",
          delay: 4,
        }}
      />

      {/* Subtle Grid Overlay */}
      <div className="absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.03)_1px,transparent_1px)] [background-size:32px_32px] opacity-40" />
    </div>
  );
}
