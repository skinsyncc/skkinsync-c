import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, beforeEach } from "vitest";

import { Index } from "@/routes/index";
import { answersDiffer, recommend, stepForAnswer, type Answers } from "@/lib/skinsync";

const KEY = "skinsync-v2";

async function toResults(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: /^Next: Scan/ }));
  await user.click(screen.getByRole("button", { name: /^Next: pH/ }));
  await user.click(screen.getByRole("button", { name: /^Next: Match/ }));
}

describe("Correcting wrong answers", () => {
  beforeEach(() => localStorage.clear());

  it("a wrong pH value is a different recommendation once fixed", () => {
    expect(recommend(8.2, 8.2, ["acne"]).map((r) => r.id)).toContain("barrier");
    expect(recommend(5.0, 8.2, ["acne"]).map((r) => r.id)).not.toContain("barrier");
  });

  it("answersDiffer spots a fixed pH and ignores concern order", () => {
    const saved: Answers = { skinPh: 5.5, waterPh: 7.0, concerns: ["acne", "dryness"] };
    expect(answersDiffer({ skinPh: 6.4, waterPh: 7.0, concerns: saved.concerns }, saved)).toBe(true);
    expect(answersDiffer({ skinPh: 5.5, waterPh: 7.0, concerns: ["dryness", "acne"] }, saved)).toBe(false);
  });

  it("each answer points at the step that fixes it", () => {
    expect(stepForAnswer("concerns")).toBe(0);
    expect(stepForAnswer("selfie")).toBe(1);
    expect(stepForAnswer("skinPh")).toBe(2);
    expect(stepForAnswer("waterPh")).toBe(2);
  });

  it("results screen lists every answer with a Change button that opens the right step", async () => {
    const user = userEvent.setup();
    render(<Index />);
    await toResults(user);

    const card = await screen.findByText("Your answers");
    const box = card.parentElement!;
    expect(within(box).getByText(/Wrong\? Tap any line/)).toBeInTheDocument();

    await user.click(within(box).getByRole("button", { name: /Skin pH/ }));
    expect(await screen.findByText("Your pH readings")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /^Next: Match/ }));
    const again = await screen.findByText("Your answers");
    await user.click(within(again.parentElement!).getByRole("button", { name: /What bothers you/ }));
    expect(await screen.findByText("Tell us about your skin")).toBeInTheDocument();
  });

  it("a saved ritual offers update once an answer is corrected", async () => {
    const user = userEvent.setup();
    render(<Index />);
    await toResults(user);
    await user.click(screen.getByRole("button", { name: /Save as my daily ritual/ }));

    const profile = await screen.findByText("My profile");
    await user.click(within(profile.parentElement!).getByRole("button", { name: /Water pH/ }));
    const slider = await screen.findByLabelText("Water pH");
    fireEvent.change(slider, { target: { value: "7.2" } });
    await user.click(screen.getByRole("button", { name: /^Next: Match/ }));
    await user.click(screen.getByRole("button", { name: /Update my daily ritual/ }));

    await waitFor(() => expect(JSON.parse(localStorage.getItem(KEY)!).waterPh).toBeCloseTo(7.2, 1));
  });
});
