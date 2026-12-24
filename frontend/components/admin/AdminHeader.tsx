"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { clsx } from "clsx";
import { Menu, X } from "lucide-react";

import { LogoutButton } from "./LogoutButton";
import { ThemeToggle } from "./ThemeToggle";
import { Button } from "./ui/button";
import { ADMIN_NAV_ITEMS, isNavItemActive } from "./AdminSidebar";

const descriptions: Record<string, string> = {
  Dashboard: "Status singkat data knowledge base Anda.",
  Profil: "Perbarui informasi profil dan kontak utama.",
  Skills: "Atur skill yang akan menjadi konteks AI.",
  Layanan: "Kelola layanan dan rentang harga.",
  Proyek: "Dokumentasikan portofolio yang relevan.",
  Integrasi: "Hubungkan dan sinkronkan sumber data eksternal.",
  Personalization: "Atur gaya dan perilaku jawaban AI.",
  Analytics: "Pantau performa chat dan lead.",
  Settings: "Preferensi tampilan panel admin.",
};

type AdminHeaderProps = {
  email: string;
};

export function AdminHeader({ email }: AdminHeaderProps) {
  const pathname = usePathname();
  const activeItem = ADMIN_NAV_ITEMS.find((item) => isNavItemActive(pathname, item.href));
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const closeMobileMenu = useCallback(() => setShowMobileMenu(false), []);

  return (
    <header className="relative flex items-center justify-between border-b border-border bg-card/95 px-4 py-4 shadow-sm transition-colors duration-300 supports-[backdrop-filter]:bg-card/70 supports-[backdrop-filter]:backdrop-blur">
      <div className="flex items-center gap-3">
        <Button
          ref={menuButtonRef}
          type="button"
          variant="ghost"
          size="sm"
          className="lg:hidden"
          aria-label="Buka navigasi"
          onClick={() => setShowMobileMenu(true)}
        >
          <Menu className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="text-lg font-semibold text-foreground">
            {activeItem?.label ?? "Dashboard"}
          </h1>
          <p className="text-xs text-muted-foreground">
            {descriptions[activeItem?.label ?? "Dashboard"]}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <ThemeToggle />
        <div className="hidden items-center gap-2 rounded-full border border-border bg-card/90 px-3 py-1 text-xs text-muted-foreground shadow-sm supports-[backdrop-filter]:bg-card/60 supports-[backdrop-filter]:backdrop-blur sm:flex">
          <span className="font-medium">{email}</span>
        </div>
        <LogoutButton />
      </div>

      {showMobileMenu ? (
        <MobileDrawer
          email={email}
          pathname={pathname}
          triggerRef={menuButtonRef}
          onClose={closeMobileMenu}
        />
      ) : null}
    </header>
  );
}

const FOCUSABLE = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

type MobileDrawerProps = {
  email: string;
  pathname: string;
  triggerRef: RefObject<HTMLButtonElement | null>;
  onClose: () => void;
};

function MobileDrawer({ email, pathname, triggerRef, onClose }: MobileDrawerProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const trigger = triggerRef.current;
    closeRef.current?.focus();

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    document.addEventListener("keydown", onKeyDown);

    const mql = window.matchMedia("(min-width: 1024px)");
    const onChange = (event: MediaQueryListEvent) => {
      if (event.matches) {
        onClose();
      }
    };
    mql.addEventListener("change", onChange);

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      mql.removeEventListener("change", onChange);
      document.body.style.overflow = previousOverflow;
      trigger?.focus();
    };
  }, [onClose, triggerRef]);

  const handleTrap = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Tab") return;
    const nodes = panelRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE);
    if (!nodes || nodes.length === 0) return;
    const first = nodes[0];
    const last = nodes[nodes.length - 1];
    const activeEl = document.activeElement;
    if (event.shiftKey && activeEl === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && activeEl === last) {
      event.preventDefault();
      first.focus();
    }
  };

  return createPortal(
    <>
      <div className="fixed inset-0 z-50 bg-black/50 lg:hidden" onClick={onClose} aria-hidden="true" />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Navigasi admin"
        onKeyDown={handleTrap}
        className="fixed inset-y-0 left-0 z-50 h-dvh w-72 max-w-[85vw] overflow-y-auto border-r border-border bg-card p-6 text-card-foreground shadow-xl lg:hidden"
      >
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.35em] text-primary/70">tany.ai</p>
            <p className="font-semibold">Admin Panel</p>
          </div>
          <Button
            ref={closeRef}
            type="button"
            variant="ghost"
            size="sm"
            aria-label="Tutup navigasi"
            onClick={onClose}
          >
            <X className="h-5 w-5" />
          </Button>
        </div>
        <p className="mt-4 text-xs text-muted-foreground">{email}</p>
        <nav className="mt-6">
          <ul className="space-y-2">
            {ADMIN_NAV_ITEMS.map((item) => {
              const active = isNavItemActive(pathname, item.href);
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onClose}
                    className={clsx(
                      "flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                      active
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground",
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
    </>,
    document.body,
  );
}
