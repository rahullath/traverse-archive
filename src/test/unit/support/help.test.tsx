import React from "react";
import { describe, it, expect } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { HelpCard, HelpQuiet } from "@/components/tv";

describe("crisis signposting", () => {
  it("Settings lists the urgent lines with working links, and Talking Therapies self-referral", () => {
    render(<HelpCard />);
    const card = within(screen.getByRole("region", { name: "if it's more than a hard day" }));
    const link = (name: RegExp) => card.getByRole("link", { name }).getAttribute("href");
    expect(link(/Call 111/)).toBe("tel:111");
    expect(link(/Call 116 123/)).toBe("tel:116123");
    expect(link(/Text SHOUT to 85258/)).toBe("sms:85258?&body=SHOUT");
    expect(link(/999/)).toBe("tel:999");
    expect(link(/Find your local service/)).toBe(
      "https://www.nhs.uk/service-search/mental-health/find-an-nhs-talking-therapies-service",
    );
    expect(card.getByText(/option 2/)).toBeTruthy();
    expect(card.getByText(/isn’t a crisis service/)).toBeTruthy();
  });

  it("inside 'can't get going' it's one quiet line, closed until tapped", () => {
    const { container } = render(<HelpQuiet />);
    const details = container.querySelector("details")!;
    expect(details.open).toBe(false);
    expect(screen.getByText("If this is more than stuck")).toBeTruthy();
    // Still in the page for screen readers and find-in-page once opened.
    expect(details.querySelector('a[href="tel:111"]')).toBeTruthy();
  });
});
