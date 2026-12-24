"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import {
  Code2,
  LucideIcon,
  Palette,
  PenTool,
  Rocket,
  Sparkles,
} from "lucide-react";

import type { KnowledgeService } from "@/lib/knowledge";
import { TiltCard } from "@/components/ui/TiltCard";
import { formatKnowledgePriceRange } from "@/lib/format";

const icons: LucideIcon[] = [Sparkles, Code2, Rocket, PenTool, Palette];

const containerVariants = {
  visible: {
    transition: {
      staggerChildren: 0.08,
    },
  },
};

const cardVariants = {
  hidden: { opacity: 0, y: 24, scale: 0.94 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      type: "spring",
      stiffness: 240,
      damping: 18,
    },
  },
};

type ServiceGridProps = {
  services: KnowledgeService[];
  showActions?: boolean;
  variant?: "compact" | "expanded";
};

export function ServiceGrid({
  services,
  showActions = false,
  variant = "compact",
}: ServiceGridProps) {
  const shouldReduceMotion = useReducedMotion();
  if (!services.length) {
    return null;
  }

  const gridClass =
    variant === "expanded"
      ? "grid gap-5 md:grid-cols-2 xl:grid-cols-3"
      : "grid gap-4 sm:grid-cols-2";

  return (
    <motion.div
      className={gridClass}
      initial={shouldReduceMotion ? false : "hidden"}
      whileInView="visible"
      viewport={{ once: true, margin: "-80px" }}
      variants={shouldReduceMotion ? { visible: { transition: { duration: 0 } } } : containerVariants}
    >
      {services.map((service, index) => {
        const Icon = icons[index % icons.length];
        return (
          <motion.div
            key={service.id}
            variants={shouldReduceMotion ? { visible: { opacity: 1, y: 0, scale: 1 } } : cardVariants}
          >
            <TiltCard tiltAmount={10} scaleOnHover={1.03} className="h-full">
              <article className="group relative flex h-full flex-col justify-between rounded-2xl border border-border bg-foreground/5 p-5 shadow-[0_10px_30px_rgba(18,23,42,0.25)] backdrop-blur-xl transition duration-300 hover:border-cyan-400/40 hover:bg-foreground/10 hover:shadow-[0_16px_40px_rgba(34,211,238,0.2)] focus-within:border-cyan-400/50 focus-within:shadow-[0_16px_40px_rgba(34,211,238,0.25)]">
                <div>
                  <div className="flex items-center gap-3">
                    <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-500/20 to-purple-500/20 text-cyan-700 dark:text-cyan-300 transition-transform duration-300 group-hover:scale-110 group-hover:rotate-6 border border-cyan-400/20">
                      <Icon className="h-5 w-5" />
                    </span>
                    <h3 className="font-semibold text-lg text-foreground/90 group-hover:text-cyan-700 dark:group-hover:text-cyan-200 transition-colors duration-200">
                      {service.name}
                    </h3>
                  </div>
                  {service.description ? (
                    <p className="mt-3 text-sm leading-relaxed text-foreground/75">
                      {service.description}
                    </p>
                  ) : null}
                  <div className="mt-3 flex flex-wrap gap-2 text-xs text-muted-foreground">
                    {service.durationLabel ? (
                      <span className="rounded-full border border-border px-3 py-1 transition-colors group-hover:border-cyan-400/30 group-hover:text-cyan-700 dark:group-hover:text-cyan-100">
                        Durasi {service.durationLabel}
                      </span>
                    ) : null}
                    {service.priceRange?.length ? (
                      <span className="rounded-full border border-border px-3 py-1 transition-colors group-hover:border-cyan-400/30 group-hover:text-cyan-700 dark:group-hover:text-cyan-100">
                        {formatKnowledgePriceRange(service.priceRange, service.currency)}
                      </span>
                    ) : null}
                  </div>
                </div>
                {showActions ? (
                  <div className="mt-5 flex items-center justify-between">
                    <span className="text-xs uppercase tracking-[0.28em] text-muted-foreground">
                      Detail layanan
                    </span>
                    <Link
                      href="#chat"
                      className="btn-accent inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold uppercase tracking-wide shadow-[0_10px_26px_rgba(124,58,237,0.2)] transition-transform duration-200 hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                    >
                      Detail
                    </Link>
                  </div>
                ) : null}
              </article>
            </TiltCard>
          </motion.div>
        );
      })}
    </motion.div>
  );
}
