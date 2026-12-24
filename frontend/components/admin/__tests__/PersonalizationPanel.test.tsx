import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PersonalizationPanel } from "../PersonalizationPanel";
import { ToastProvider } from "../ToastProvider";
import type { PersonalizationSummary } from "@/lib/types/admin";

const baseSummary: PersonalizationSummary = {
  enabled: true,
  provider: "gemini",
  dimension: 768,
  count: 10,
  weight: 0.5,
};

function setup(summary: Partial<PersonalizationSummary> = {}) {
  const updateWeight = vi.fn(async (w: number) => ({ success: true as const, data: w }));
  const reindex = vi.fn(async () => ({ success: true as const, data: { jobId: "j1" } as never }));
  const reset = vi.fn(async () => ({ success: true as const, data: null }));
  render(
    <ToastProvider>
      <PersonalizationPanel
        summary={{ ...baseSummary, ...summary }}
        updateWeight={updateWeight}
        reindex={reindex}
        reset={reset}
      />
    </ToastProvider>,
  );
  return { updateWeight, reindex, reset };
}

describe("PersonalizationPanel", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("disables slider, Simpan, Reindex and Reset when feature is off", () => {
    setup({ enabled: false });
    expect(screen.getByRole("slider")).toBeDisabled();
    expect(screen.getByRole("button", { name: "Simpan" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Reindex embedding" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Reset embedding" })).toBeDisabled();
  });

  it("does not reset when confirm is cancelled", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(false);
    const { reset } = setup();
    await userEvent.click(screen.getByRole("button", { name: "Reset embedding" }));
    expect(reset).not.toHaveBeenCalled();
  });

  it("resets when confirm is accepted", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const { reset } = setup();
    await userEvent.click(screen.getByRole("button", { name: "Reset embedding" }));
    expect(reset).toHaveBeenCalledTimes(1);
  });

  it("saves 35% as 0.35", async () => {
    const { updateWeight } = setup();
    const slider = screen.getByRole("slider");
    fireEvent.change(slider, { target: { value: "35" } });
    expect(screen.getByText("35%")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Simpan" }));
    expect(updateWeight).toHaveBeenCalledWith(0.35);
    expect(await screen.findByText("Nilai tersimpan: 35%")).toBeInTheDocument();
  });
});
