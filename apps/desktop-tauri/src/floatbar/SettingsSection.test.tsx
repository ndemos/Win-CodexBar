import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { SettingsSnapshot } from "../types/bridge";
import FloatBarSettingsSection from "./SettingsSection";

const apiMocks = vi.hoisted(() => ({
  resetFloatBarPosition: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("../hooks/useLocale", () => import("../test/mocks/locale"));
vi.mock("./api", () => ({ resetFloatBarPosition: apiMocks.resetFloatBarPosition }));

const settings = {
  floatBarEnabled: true,
  floatBarOpacity: 90,
  floatBarScale: 100,
  floatBarOrientation: "horizontal",
  floatBarStyle: "floating",
  floatBarShowCost: false,
  floatBarShowWeekly: false,
  claudeDailyRoutinesUsageVisible: true,
  claudeAllowReadingClaudeCodeCredentials: false,
  alibabaTokenPlanRegion: "cn",
  weeklyProgressWorkDays: null,
  floatBarShowResetInline: false,
  floatBarDarkText: false,
  floatBarClickThrough: false,
} as unknown as SettingsSnapshot;

describe("FloatBar settings", () => {
  it("renders one cost toggle", () => {
    render(
      <FloatBarSettingsSection settings={settings} saving={false} set={vi.fn()} />,
    );

    expect(screen.getAllByText("FloatBarShowCost")).toHaveLength(1);
  });

  it("calls the reset command once when its button is clicked", () => {
    render(
      <FloatBarSettingsSection settings={settings} saving={false} set={vi.fn()} />,
    );

    fireEvent.click(screen.getByRole("button", { name: "FloatBarResetPositionButton" }));
    expect(apiMocks.resetFloatBarPosition).toHaveBeenCalledTimes(1);
  });
});
