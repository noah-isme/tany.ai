"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight, Sparkles } from "lucide-react";

import type { KnowledgeProject } from "@/lib/knowledge";
import { TiltCard } from "@/components/ui/TiltCard";

type PortfolioShowcaseProps = {
  projects: KnowledgeProject[];
};

const containerVariants = {
  visible: {
    transition: {
      staggerChildren: 0.12,
    },
  },
};

const cardVariants = {
  hidden: { opacity: 0, y: 30, scale: 0.95 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      type: "spring",
      stiffness: 220,
      damping: 18,
    },
  },
};

export function PortfolioShowcase({ projects }: PortfolioShowcaseProps) {
  const shouldReduceMotion = useReducedMotion();
  if (!projects.length) {
    return null;
  }

  return (
    <motion.div
      className="grid gap-6 md:grid-cols-2 xl:gap-8"
      initial={shouldReduceMotion ? false : "hidden"}
      whileInView="visible"
      viewport={{ once: true, margin: "-120px" }}
      variants={shouldReduceMotion ? { visible: { transition: { duration: 0 } } } : containerVariants}
    >
      {projects.map((project, index) => {
        const isFeatured = project.isFeatured && index < 2;
        const metadata = [
          project.category ? { label: project.category, tone: "neutral" } : null,
          project.durationLabel ? { label: `Durasi ${project.durationLabel}`, tone: "neutral" } : null,
          project.priceLabel ? { label: project.priceLabel, tone: "accent" } : null,
          project.budgetLabel ? { label: project.budgetLabel, tone: "accent" } : null,
        ].filter(Boolean) as { label: string; tone: "neutral" | "accent" }[];

        return (
          <motion.div
            key={project.id}
            variants={shouldReduceMotion ? { visible: { opacity: 1, y: 0, scale: 1 } } : cardVariants}
            className={isFeatured ? "md:col-span-2" : ""}
          >
            <TiltCard tiltAmount={isFeatured ? 6 : 10} scaleOnHover={1.02} className="h-full">
              <article
                className={`group relative flex h-full flex-col justify-between overflow-hidden rounded-3xl border border-border bg-gradient-to-br from-foreground/12 via-foreground/5 to-foreground/4 p-8 shadow-[0_20px_40px_rgba(8,12,24,0.35)] backdrop-blur-xl transition duration-300 hover:border-cyan-400/30 hover:shadow-[0_28px_66px_rgba(34,211,238,0.22)] focus-within:border-cyan-400/40 ${
                  isFeatured ? "md:p-10" : ""
                }`}
              >
                <div className="relative z-10 space-y-6">
                  {isFeatured ? (
                    <span className="inline-flex items-center gap-2 rounded-full bg-cyan-400/15 border border-cyan-400/30 px-3.5 py-1 text-xs font-semibold uppercase tracking-[0.32em] text-cyan-800 dark:text-cyan-200 shadow-[0_0_15px_rgba(34,211,238,0.3)]">
                      <Sparkles className="h-4 w-4 animate-spin-slow motion-reduce:animate-none" /> Featured
                    </span>
                  ) : null}
                  <div className="space-y-3">
                    <h3 className="font-display text-[1.75rem] leading-tight text-foreground sm:text-[1.9rem] group-hover:text-cyan-700 dark:group-hover:text-cyan-100 transition-colors">
                      {project.title}
                    </h3>
                    {project.description ? (
                      <p className="text-base leading-relaxed text-foreground/70">
                        {project.description}
                      </p>
                    ) : null}
                  </div>
                  {metadata.length ? (
                    <div className="flex flex-wrap gap-2 text-xs font-semibold uppercase tracking-[0.24em]">
                      {metadata.map((item) => (
                        <span
                          key={item.label}
                          className={`rounded-full px-3 py-1 transition-transform duration-200 hover:scale-105 ${
                            item.tone === "accent"
                              ? "bg-cyan-400/15 text-cyan-800 dark:text-cyan-100 border border-cyan-400/30"
                              : "border border-border text-muted-foreground group-hover:border-foreground/25"
                          }`}
                        >
                          {item.label}
                        </span>
                      ))}
                    </div>
                  ) : null}
                  {project.techStack.length ? (
                    <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                      {project.techStack.map((tech) => (
                        <span
                          key={tech}
                          className="rounded-full border border-border bg-foreground/5 px-3 py-1 uppercase tracking-wide transition-colors group-hover:border-cyan-400/20 group-hover:text-foreground/70"
                        >
                          {tech}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </div>
                {project.projectUrl ? (
                  <Link
                    href={project.projectUrl}
                    className="relative z-10 mt-6 inline-flex w-fit items-center gap-2 rounded-full border border-border bg-foreground/5 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-foreground/85 transition-all duration-200 hover:border-cyan-400/50 hover:bg-cyan-400/10 hover:text-cyan-700 dark:hover:text-cyan-200 hover:shadow-[0_0_20px_rgba(34,211,238,0.25)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                  >
                    Lihat detail proyek
                    <ArrowUpRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </Link>
                ) : null}
                <div className="pointer-events-none absolute inset-0 opacity-0 transition duration-500 group-hover:opacity-100">
                  <div className="absolute inset-0 bg-gradient-to-r from-violet-500/15 via-transparent to-cyan-400/15" />
                </div>
              </article>
            </TiltCard>
          </motion.div>
        );
      })}
    </motion.div>
  );
}
