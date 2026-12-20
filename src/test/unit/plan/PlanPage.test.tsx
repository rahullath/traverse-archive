import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import PlanPage from "@/components/plan/PlanPageContent";

const json = (body: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } }));

describe("PlanPage", () => {
  let generateBodies: any[];

  beforeEach(() => {
    generateBodies = [];
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string, init?: RequestInit) => {
        if (url.startsWith("/api/calendar/events")) return json({ events: [] });
        if (url.startsWith("/api/location-travel-profiles")) return json({ profiles: [] });
        if (url === "/api/daily-plan/generate") {
          generateBodies.push(JSON.parse(String(init?.body)));
          return json({ plan: { timeBlocks: [] } });
        }
        return json({});
      }),
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  afterEach(() => vi.useRealTimers());

  const at = (h: number, m = 0) => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(new Date().setHours(h, m, 0, 0)));
  };
  const addAnchor = (name: string, time: string, minutes?: number) => {
    fireEvent.change(screen.getByLabelText("anchor name"), { target: { value: name } });
    fireEvent.change(screen.getByLabelText("anchor time"), { target: { value: time } });
    if (minutes) fireEvent.change(screen.getByLabelText("anchor duration"), { target: { value: String(minutes) } });
    fireEvent.click(screen.getByText("Add this anchor"));
  };

  it("in the evening it plans tomorrow, takes several anchors, and asks travel for each", async () => {
    at(18, 40);
    render(<PlanPage voice="plain" anchorless="choice" wakeDefault="08:00" sleepDefault="00:00" />);
    expect(screen.getByText(/build a chain · tomorrow/)).toBeTruthy();

    addAnchor("Linguistics lecture", "10:00", 120);
    addAnchor("Dentist", "15:30");
    expect(screen.getByRole("list", { name: "anchors for tomorrow" }).querySelectorAll("li")).toHaveLength(2);
    fireEvent.click(screen.getByText("Continue with 2 anchors"));
    fireEvent.click(screen.getByText("Washed and dressed."));
    fireEvent.click(screen.getByText("A bit foggy."));
    expect(screen.getByText("How do you get to Linguistics lecture?")).toBeTruthy();
    fireEvent.click(screen.getByText(/Same location/));
    expect(screen.getByText("How do you get to Dentist?")).toBeTruthy();
    fireEvent.click(screen.getByText(/Same location/));

    await waitFor(() => expect(generateBodies).toHaveLength(1));
    const body = generateBodies[0];
    const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1);
    expect(body.date).toBe(`${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, "0")}-${String(tomorrow.getDate()).padStart(2, "0")}`);
    expect(body.manualAnchors.map((a: any) => a.title)).toEqual(["Linguistics lecture", "Dentist"]);
    expect(body.manualAnchors[0].anchor_type).toBe("class");
    const mins = (+new Date(body.manualAnchors[0].end_time) - +new Date(body.manualAnchors[0].start_time)) / 60000;
    expect(mins).toBe(120);
    expect(new Date(body.wakeTime).getDate()).toBe(tomorrow.getDate());
    expect(new Date(body.wakeTime).getHours()).toBe(8);
    // 00:00 sleep rolls over to after wake
    expect(+new Date(body.sleepTime)).toBeGreaterThan(+new Date(body.wakeTime));
    expect(screen.getByText(/it'll be on Today tomorrow/)).toBeTruthy();

    // Adjusting one anchor's type and rebuilding sends the new value
    fireEvent.click(screen.getAllByText("Appt")[1]);
    fireEvent.click(screen.getByText("Rebuild the chain"));
    await waitFor(() => expect(generateBodies).toHaveLength(2));
    expect(generateBodies[1].manualAnchors[1].anchor_type).toBe("appointment");
  });

  it("an anchor can be removed, and switching day starts the list over", () => {
    at(10);
    render(<PlanPage voice="plain" anchorless="choice" />);
    expect(screen.getByText(/build a chain · today/)).toBeTruthy();
    addAnchor("Shift", "14:00");
    addAnchor("Call mum", "19:00");
    fireEvent.click(screen.getByRole("button", { name: "remove Shift" }));
    expect(screen.getByText("Continue with this anchor")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "tomorrow" }));
    expect(screen.queryByText(/Continue with/)).toBeNull();
  });

  it("anchor-less: a suggestion pre-fills a real anchor for the chain builder", async () => {
    at(10);
    render(<PlanPage voice="plain" anchorless="choice" />);
    fireEvent.click(screen.getByText("Nothing fixed today"));
    fireEvent.click(screen.getByText("Find an anchor"));
    fireEvent.click(screen.getByText("The next time you eat."));
    expect((screen.getByLabelText("anchor name") as HTMLInputElement).value).toBe("Eat something");
  });

  it("anchor-less: gentle start generates a plan with no anchor and clears manual anchors", async () => {
    at(10);
    render(<PlanPage voice="plain" anchorless="refuse" />);
    fireEvent.click(screen.getByText("Nothing fixed today"));
    fireEvent.click(screen.getByText("A gentle start, no anchor"));
    await waitFor(() => expect(generateBodies).toHaveLength(1));
    expect(generateBodies[0].manualAnchors).toEqual([]);
    expect(generateBodies[0].replaceManualAnchors).toBe(true);
  });

  it("today, rejects an anchor time that has already passed", () => {
    at(15);
    render(<PlanPage voice="plain" anchorless="choice" />);
    addAnchor("Too late", "09:00");
    expect(screen.getByRole("alert").textContent).toMatch(/already passed/);
    expect(screen.queryByText(/Continue with/)).toBeNull();
  });
});
