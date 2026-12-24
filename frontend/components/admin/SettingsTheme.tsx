"use client";

import { useTransition } from "react";

import { setThemePreferenceAction } from "@/app/admin/settings/actions";

import { useAdminTheme } from "./AdminThemeProvider";

type ThemeValue = "light" | "dark" | "system";

const themeOptions: { value: ThemeValue; label: string; description: string }[] = [
  { value: "light", label: "Mode terang", description: "Latar belakang terang untuk ruang kerja cerah." },
  { value: "dark", label: "Mode gelap", description: "Kontras tinggi yang nyaman untuk sesi malam." },
  {
    value: "system",
    label: "Ikuti sistem",
    description: "Aktifkan penyesuaian otomatis mengikuti preferensi OS.",
  },
];

export function SettingsTheme() {
  const { theme, setTheme, mounted } = useAdminTheme();
  const [isPending, startTransition] = useTransition();

  const handleSelect = (value: ThemeValue) => {
    setTheme(value);
    startTransition(async () => {
      await setThemePreferenceAction(value);
    });
  };

  return (
    <fieldset className="grid gap-3 sm:grid-cols-3" disabled={isPending}>
      <legend className="sr-only">Preferensi tema</legend>
      {themeOptions.map((option) => {
        const checked = mounted && option.value === theme;
        return (
          <label
            key={option.value}
            className="relative flex min-h-[44px] cursor-pointer items-start gap-3 rounded-xl border border-border bg-background/50 p-4 text-left transition-colors hover:bg-muted/60 has-[:checked]:border-primary has-[:checked]:ring-2 has-[:checked]:ring-primary/40 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-70"
          >
            <input
              type="radio"
              name="admin-theme"
              value={option.value}
              checked={checked}
              onChange={() => handleSelect(option.value)}
              className="peer sr-only"
            />
            <span
              aria-hidden="true"
              className="mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border border-muted-foreground peer-checked:border-primary peer-checked:[&>span]:opacity-100"
            >
              <span className="size-2 rounded-full bg-primary opacity-0" />
            </span>
            <span className="flex flex-col gap-1">
              <span className="text-sm font-semibold text-foreground">{option.label}</span>
              <span className="text-xs text-muted-foreground">{option.description}</span>
            </span>
          </label>
        );
      })}
    </fieldset>
  );
}
