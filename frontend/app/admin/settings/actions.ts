"use server";

import { revalidatePath } from "next/cache";

import { persistThemePreference } from "@/lib/auth";

type ThemeResult = { success: true };

export async function setThemePreferenceAction(theme: "light" | "dark" | "system"): Promise<ThemeResult> {
  await persistThemePreference(theme);
  revalidatePath("/admin/settings");
  return { success: true };
}
