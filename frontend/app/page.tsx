import Link from "next/link";
import { ArrowUpRight, BadgeCheck, MessageCircle, Sparkles } from "lucide-react";

import { ChatWindow } from "@/components/chat/ChatWindow";
import { ContactPanel } from "@/components/home/ContactPanel";
import { PortfolioShowcase } from "@/components/home/PortfolioShowcase";
import { ServiceGrid } from "@/components/home/ServiceGrid";
import { fetchKnowledgeBase } from "@/lib/knowledge";

import { CursorSpotlight } from "@/components/ui/CursorSpotlight";
import { FloatingAmbientBackground } from "@/components/ui/FloatingAmbientBackground";
import { TiltCard } from "@/components/ui/TiltCard";
import { MagneticButton } from "@/components/ui/MagneticButton";
import { BouncyReveal } from "@/components/ui/BouncyReveal";
import { AvatarImage } from "@/components/ui/AvatarImage";
import { formatKnowledgePriceRange, initialsFromName } from "@/lib/format";

export const revalidate = 0;

export default async function HomePage() {
  const knowledgeBase = await fetchKnowledgeBase();
  const featuredServices = knowledgeBase.services
    .filter((service) => service.description)
    .slice(0, 4);
  const fallbackServices =
    featuredServices.length > 0 ? featuredServices : knowledgeBase.services.slice(0, 4);
  const featuredProjects = knowledgeBase.projects
    .filter((project) => project.isFeatured)
    .concat(knowledgeBase.projects)
    .filter((project, index, array) => array.findIndex((item) => item.id === project.id) === index)
    .slice(0, 4);
  const heroProject = featuredProjects[0] ?? knowledgeBase.projects[0];
  const heroServices = fallbackServices.slice(0, 2);
  const heroProjectBadges = heroProject
    ? ([
        heroProject.category ? { label: heroProject.category, tone: "neutral" as const } : null,
        heroProject.durationLabel ? { label: `Durasi ${heroProject.durationLabel}`, tone: "neutral" as const } : null,
        heroProject.priceLabel ? { label: heroProject.priceLabel, tone: "accent" as const } : null,
        heroProject.budgetLabel ? { label: heroProject.budgetLabel, tone: "accent" as const } : null,
      ].filter(Boolean) as { label: string; tone: "neutral" | "accent" }[])
    : [];
  const heroTech = heroProject ? heroProject.techStack.slice(0, 3) : [];

  const profile = knowledgeBase.profile;
  const subtitle = profile.title ?? "AI Client Partner";
  const updatedLabel = profile.updatedAt
    ? new Date(profile.updatedAt).toLocaleDateString("id-ID", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "Realtime";

  return (
    <main className="relative bg-app overflow-hidden">
      {/* Interactive Cursor Spotlight & Floating Ambient Orbs */}
      <CursorSpotlight />
      <FloatingAmbientBackground />

      <div className="relative z-10 mx-auto flex min-h-screen w-full max-w-6xl flex-col gap-20 px-6 py-16 lg:px-10">
        <section className="grid gap-12 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:items-start lg:gap-16">
          <BouncyReveal direction="up" delay={0.05} className="space-y-8">
            <div className="flex items-center gap-5">
              <div className="relative h-20 w-20 overflow-hidden rounded-3xl border border-border bg-foreground/10 shadow-[0_0_25px_rgba(34,211,238,0.2)] transition-transform duration-300 hover:scale-105">
                {profile.avatarUrl ? (
                  <AvatarImage
                    src={profile.avatarUrl}
                    alt={profile.name}
                    name={profile.name}
                    fallbackClassName="flex h-full w-full items-center justify-center text-xl font-semibold text-foreground/80"
                    fill
                    className="object-cover"
                    sizes="80px"
                    priority
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-xl font-semibold text-foreground/80">
                    {initialsFromName(profile.name)}
                  </div>
                )}
                {/* Active online indicator pulse */}
                <span className="absolute bottom-1 right-1 flex h-4 w-4">
                  <span className="animate-ping motion-reduce:animate-none absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-4 w-4 bg-emerald-500 border-2 border-background" />
                </span>
              </div>
              <div>
                <span className="inline-flex items-center gap-2 rounded-full border border-cyan-400/30 bg-cyan-400/10 px-3.5 py-1 text-xs font-semibold uppercase tracking-[0.28em] text-cyan-800 dark:text-cyan-200 shadow-[0_0_12px_rgba(34,211,238,0.2)]">
                  <BadgeCheck className="h-3.5 w-3.5 text-cyan-700 dark:text-cyan-300" /> {subtitle}
                </span>
                <h1 className="mt-4 max-w-xl font-display text-4xl leading-tight tracking-tight text-foreground sm:text-5xl">
                  {profile.name || "tany.ai"}
                </h1>
              </div>
            </div>
            <p className="max-w-xl text-lg leading-relaxed text-foreground/70">
              {profile.bio ??
                "Antarmuka chat yang grounded pada knowledge base pribadi Anda. Jawaban terasa manusiawi, relevan, dan dapat mengonversi prospek lebih cepat."}
            </p>
            <div className="flex flex-wrap gap-2">
              {profile.location ? (
                <span className="inline-flex items-center gap-2 rounded-full border border-border bg-foreground/5 px-4 py-2 text-sm text-foreground/80 transition-all duration-200 hover:border-cyan-400/30 hover:bg-foreground/10 hover:scale-105">
                  <MessageCircle className="h-4 w-4 text-cyan-700 dark:text-cyan-300" /> {profile.location}
                </span>
              ) : null}
              <span className="inline-flex items-center gap-2 rounded-full border border-border bg-foreground/5 px-4 py-2 text-sm text-foreground/80 transition-all duration-200 hover:border-cyan-400/30 hover:bg-foreground/10 hover:scale-105">
                Real-time AI chat
              </span>
              <span className="inline-flex items-center gap-2 rounded-full border border-border bg-foreground/5 px-4 py-2 text-sm text-foreground/80 transition-all duration-200 hover:border-cyan-400/30 hover:bg-foreground/10 hover:scale-105">
                Knowledge base terkurasi
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <MagneticButton strength={0.4}>
                <Link
                  href="#chat"
                  className="btn-accent flex items-center gap-2 rounded-xl px-6 py-4 text-base font-semibold shadow-[0_12px_30px_rgba(34,211,238,0.3)] transition-shadow duration-200 hover:shadow-[0_16px_40px_rgba(34,211,238,0.5)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                >
                  Mulai chat
                  <ArrowUpRight className="h-4 w-4" />
                </Link>
              </MagneticButton>
              <MagneticButton strength={0.25}>
                <Link
                  href="#services"
                  className="inline-flex items-center gap-2 text-base font-semibold text-foreground/70 underline underline-offset-4 transition hover:text-cyan-700 dark:hover:text-cyan-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                  prefetch
                >
                  Lihat layanan
                </Link>
              </MagneticButton>
            </div>
            {heroServices.length ? (
              <ul className="grid gap-4 sm:max-w-xl sm:grid-cols-2 lg:max-w-none">
                {heroServices.map((service) => (
                  <li
                    key={service.id}
                    className="group flex items-start gap-4 rounded-2xl border border-border bg-foreground/5 p-4 backdrop-blur-xl transition duration-300 hover:border-cyan-400/30 hover:bg-foreground/10 hover:scale-[1.02]"
                  >
                    <span className="mt-0.5 flex h-8 w-8 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-500/20 to-purple-500/20 text-cyan-700 dark:text-cyan-300 transition-transform duration-300 group-hover:rotate-12 group-hover:scale-110">
                      <Sparkles className="h-4 w-4" />
                    </span>
                    <div className="space-y-2">
                      <p className="text-sm font-semibold uppercase tracking-[0.28em] text-muted-foreground group-hover:text-cyan-700 dark:group-hover:text-cyan-200 transition-colors">
                        {service.name}
                      </p>
                      {service.description ? (
                        <p className="text-sm leading-relaxed text-foreground/70">
                          {service.description}
                        </p>
                      ) : null}
                      <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                        {service.durationLabel ? (
                          <span className="rounded-full border border-border px-3 py-1">
                            Durasi {service.durationLabel}
                          </span>
                        ) : null}
                        {service.priceRange?.length ? (
                          <span className="rounded-full border border-border px-3 py-1">
                            {formatKnowledgePriceRange(service.priceRange, service.currency)}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            ) : null}
          </BouncyReveal>
          <BouncyReveal direction="up" delay={0.15} className="space-y-6">
            {heroProject ? (
              <TiltCard tiltAmount={10} scaleOnHover={1.03} className="h-full">
                <article className="group flex h-full flex-col justify-between gap-6 rounded-3xl border border-border bg-gradient-to-br from-foreground/10 via-foreground/5 to-foreground/5 p-8 shadow-[0_18px_50px_rgba(16,24,48,0.45)] backdrop-blur-xl transition duration-300 hover:border-cyan-400/30 hover:shadow-[0_24px_60px_rgba(34,211,238,0.2)]">
                  <div className="space-y-4">
                    <span className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.32em] text-cyan-700 dark:text-cyan-300 font-semibold">
                      <Sparkles className="h-3.5 w-3.5 animate-pulse motion-reduce:animate-none" /> Highlight proyek
                    </span>
                    <h3 className="font-display text-3xl leading-tight text-foreground group-hover:text-cyan-700 dark:group-hover:text-cyan-100 transition-colors">
                      {heroProject.title}
                    </h3>
                    {heroProject.description ? (
                      <p className="text-base leading-relaxed text-foreground/70">{heroProject.description}</p>
                    ) : null}
                  </div>
                  <div className="space-y-4">
                    {heroProjectBadges.length ? (
                      <div className="flex flex-wrap gap-2 text-xs">
                        {heroProjectBadges.map((badge) => (
                          <span
                            key={badge.label}
                            className={
                              badge.tone === "accent"
                                ? "rounded-full bg-emerald-400/15 border border-emerald-400/30 px-3 py-1 text-emerald-800 dark:text-emerald-100"
                                : "rounded-full border border-border px-3 py-1 text-foreground/70"
                            }
                          >
                            {badge.label}
                          </span>
                        ))}
                      </div>
                    ) : null}
                    {heroTech.length ? (
                      <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                        {heroTech.map((tech) => (
                          <span key={tech} className="rounded-full border border-border px-3 py-1">
                            {tech}
                          </span>
                        ))}
                      </div>
                    ) : null}
                    {heroProject.projectUrl ? (
                      <Link
                        href={heroProject.projectUrl}
                        className="inline-flex items-center gap-2 text-sm font-semibold text-cyan-700 dark:text-cyan-300 transition hover:text-cyan-800 dark:hover:text-cyan-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                      >
                        Lihat studi kasus
                        <ArrowUpRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                      </Link>
                    ) : null}
                  </div>
                </article>
              </TiltCard>
            ) : null}
          </BouncyReveal>
        </section>

        <BouncyReveal direction="up" delay={0.1} className="space-y-6">
          <section id="chat" className="space-y-6">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.4em] text-cyan-700 dark:text-cyan-300">
                  <span className="relative flex h-2 w-2">
                  <span className="animate-ping motion-reduce:animate-none absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-cyan-400" />
                  </span>
                  Chat assist
                </span>
                <h2 className="mt-2 font-display text-3xl text-foreground">Eksplor layanan lewat chat interaktif</h2>
                <p className="mt-2 max-w-2xl text-base text-muted-foreground">
                  Tanya paket layanan, estimasi harga, hingga contoh proyek yang relevan. Semua jawaban bersumber
                  dari knowledge base Anda.
                </p>
              </div>
              <span className="rounded-full border border-border bg-foreground/5 px-3.5 py-1.5 text-xs text-foreground/70 shadow-sm">
                {updatedLabel}
              </span>
            </div>
            <div className="surface-card relative flex min-h-[520px] overflow-hidden rounded-3xl border border-border bg-foreground/5 p-6 shadow-[0_18px_60px_rgba(16,24,48,0.45)] backdrop-blur-xl transition duration-300 hover:border-cyan-400/30">
              <ChatWindow initialKnowledge={knowledgeBase} />
            </div>
          </section>
        </BouncyReveal>

        <BouncyReveal direction="up" delay={0.1} className="space-y-8">
          <section id="services" className="space-y-8">
            <div className="flex flex-col gap-3">
              <span className="text-xs uppercase tracking-[0.4em] text-cyan-700 dark:text-cyan-300 font-semibold">Layanan utama</span>
              <h2 className="font-display text-3xl text-foreground">Solusi paling dicari klien</h2>
              <p className="max-w-2xl text-base text-muted-foreground">
                Paket layanan disusun agar ringkas dan mudah dimengerti calon klien. Setiap kartu memuat ringkasan manfaat dan ajakan bertindak ke detail lengkap.
              </p>
            </div>
            <ServiceGrid services={fallbackServices} showActions variant="expanded" />
          </section>
        </BouncyReveal>

        <BouncyReveal direction="up" delay={0.1} className="space-y-8">
          <section className="space-y-8">
            <div className="flex flex-col gap-3">
              <span className="text-xs uppercase tracking-[0.4em] text-cyan-700 dark:text-cyan-300 font-semibold">Portofolio</span>
              <h2 className="font-display text-3xl text-foreground">Jejak proyek yang relevan</h2>
              <p className="max-w-2xl text-base text-muted-foreground">
                Dari produk SaaS hingga landing page kampanye, highlight proyek berikut menunjukkan kedalaman kolaborasi dan teknologi yang digunakan.
              </p>
            </div>
            <PortfolioShowcase projects={featuredProjects} />
          </section>
        </BouncyReveal>
      </div>
      <ContactPanel profile={profile} />
    </main>
  );
}
