import React from "react";
import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import TodayPage from "@/components/today/TodayPageContent";

describe("TodayPage error boundary", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("renders the fallback instead of a blank page when rendering throws", async () => {
    // Malformed payload: a null block makes the render throw.
    vi.stubGlobal(
      "fetch",
      vi.fn(() =>
        Promise.resolve(
          new Response(JSON.stringify({ show_state_prompt: false, triage_state: {}, runway: null, time_blocks: [null] }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }),
        ),
      ),
    );
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    render(<TodayPage voice="plain" />);
    expect(await screen.findByText(/Today hit an error/i)).toBeTruthy();
    expect(screen.getByText("Try again")).toBeTruthy();
    spy.mockRestore();
  });

  it("shows a load error, not a broken page, when time_blocks is missing", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(new Response(JSON.stringify({ show_state_prompt: false }), { status: 200 }))),
    );
    render(<TodayPage voice="plain" />);
    expect(await screen.findByText(/couldn't load your plan/i)).toBeTruthy();
  });
});

describe("TodayPage actions", () => {
  const inMin = (m: number) => new Date(Date.now() + m * 60000).toISOString();
  const step = (id: string, name: string, start: number, end: number, required: boolean) => ({
    id, planId: "p1", activityName: name, activityType: "task", isFixed: true, sequenceOrder: 0,
    status: "pending", startTime: inMin(start), endTime: inMin(end),
    metadata: { role: { type: "chain-step", required, chain_id: "c1" }, anchor_id: "act-anchor" },
  });
  const anchorAt = (start: number) => ({
    id: "blk-anchor", planId: "p1", activityName: "Lecture", activityType: "commitment", isFixed: true,
    sequenceOrder: 9, status: "pending", startTime: inMin(start), endTime: inMin(start + 60),
    activityId: "act-anchor",
    metadata: { role: { type: "anchor", required: true, chain_id: "c1" }, anchor_id: "act-anchor" },
  });
  // 20 + 20 + 10 = 50 min of prep before an anchor 30 min away → 20 min short.
  const mirrorFor = (anchorStart: number) => ({
    keystone: "shower",
    show_state_prompt: false,
    time_blocks: [
      step("s1", "Shower", 0, 20, false),
      step("s2", "Breakfast", 20, 40, false),
      step("s3", "Pack bag", 40, 50, true),
      anchorAt(anchorStart),
    ],
    timing_signals: [],
    runway: null,
    triage_state: { active: false, anchor: null, keystone_activity: null, options: [] },
  });

  let calls: { url: string; body: any }[];
  let mirror: ReturnType<typeof mirrorFor>;
  afterEach(() => { vi.unstubAllGlobals(); localStorage.clear(); });
  beforeEach(() => {
    calls = [];
    mirror = mirrorFor(30);
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string, init?: RequestInit) => {
        const body = init?.body ? JSON.parse(String(init.body)) : undefined;
        calls.push({ url, body });
        const ok = (b: unknown) => Promise.resolve(new Response(JSON.stringify(b), { status: 200 }));
        if (url === "/api/daily-plan/mirror") return ok(mirror);
        return ok({});
      }),
    );
  });

  it("offers all six states and sends the picked mid-chain step", async () => {
    mirror = mirrorFor(240);
    render(<TodayPage voice="plain" />);
    fireEvent.click(await screen.findByText("Declare a state"));
    for (const label of ["Just starting the day.", "Ready — I just need to leave.", "Somewhere in the middle.", "I'm already there.", "It's not happening today.", "Just looking."]) {
      expect(screen.getByText(label)).toBeTruthy();
    }
    fireEvent.click(screen.getByText("Somewhere in the middle."));
    fireEvent.click(await screen.findByText("Breakfast"));
    await waitFor(() => expect(calls.some((c) => c.url === "/api/daily-plan/state")).toBe(true));
    expect(calls.find((c) => c.url === "/api/daily-plan/state")!.body).toEqual({ state: "mid_chain", selected_step_id: "s2" });
  });

  it("shows free time as free time when the anchor is far off", async () => {
    mirror = mirrorFor(240);
    render(<TodayPage voice="plain" />);
    expect(await screen.findByText(/Free/)).toBeTruthy();
    expect(screen.getByText(/Start the chain by/)).toBeTruthy();
  });

  it("when short, asks what to skip and only skips what the user ticks", async () => {
    render(<TodayPage voice="plain" />);
    fireEvent.click(await screen.findByText("Choose what to skip →"));
    expect(screen.getByText("What’s okay to skip today?")).toBeTruthy();
    // Breakfast is the optional step that covers the gap: pre-ticked, nothing else.
    const breakfast = screen.getByRole("button", { name: /Breakfast/ });
    expect(breakfast.getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("button", { name: /Pack bag/ }).getAttribute("aria-pressed")).toBe("false");
    expect(screen.getByRole("button", { name: /Shower/ }).getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(screen.getByText("Skip this"));
    await waitFor(() => expect(calls.filter((c) => c.url.includes("/complete")).length).toBe(1));
    const skipped = calls.filter((c) => c.url.includes("/complete"));
    expect(skipped[0].url).toBe("/api/time-blocks/s2/complete");
    expect(skipped[0].body.status).toBe("skipped");
  });

  it("'not going today' sends the anchor's activityId to triage", async () => {
    render(<TodayPage voice="plain" />);
    fireEvent.click(await screen.findByText("Choose what to skip →"));
    fireEvent.click(screen.getByText("Not going today"));
    await waitFor(() => expect(calls.some((c) => c.url === "/api/daily-plan/triage")).toBe(true));
    expect(calls.find((c) => c.url === "/api/daily-plan/triage")!.body).toEqual({ mode: "skip_anchor", anchor_id: "act-anchor" });
  });
});

describe("TodayPage — fresh data", () => {
  const inMin = (m: number) => new Date(Date.now() + m * 60000).toISOString();
  const block = (id: string, name: string, start: number, status = "pending") => ({
    id, planId: "p1", activityName: name, activityType: "task", isFixed: true, sequenceOrder: 0,
    status, startTime: inMin(start), endTime: inMin(start + 15),
    metadata: { role: { type: "chain-step", required: true, chain_id: "c1" }, anchor_id: "a" },
  });
  const anchor = {
    id: "blk-a", planId: "p1", activityName: "Lecture", activityType: "commitment", isFixed: true,
    sequenceOrder: 9, status: "pending", startTime: inMin(60), endTime: inMin(120), activityId: "a",
    metadata: { role: { type: "anchor", required: true, chain_id: "c1" }, anchor_id: "a" },
  };
  const mirrorWith = (showerStatus: string) => ({
    show_state_prompt: false,
    time_blocks: [block("s1", "Shower", 0, showerStatus), block("s2", "Pack bag", 15), anchor],
    timing_signals: [], runway: null,
    triage_state: { active: false, anchor: null, keystone_activity: null, options: [] },
  });
  afterEach(() => vi.unstubAllGlobals());

  it("a reload that lands mid-save doesn't bring a done step back, and coming back to the tab refetches", async () => {
    let serverStatus = "pending";
    let finishSave: () => void = () => {};
    const mirrorCalls: RequestInit[] = [];
    vi.stubGlobal("fetch", vi.fn((url: string, init?: RequestInit) => {
      if (url === "/api/daily-plan/mirror") {
        mirrorCalls.push(init ?? {});
        return Promise.resolve(new Response(JSON.stringify(mirrorWith(serverStatus)), { status: 200 }));
      }
      if (url.includes("/complete")) {
        return new Promise<Response>((resolve) => {
          finishSave = () => { serverStatus = "completed"; resolve(new Response("{}", { status: 200 })); };
        });
      }
      return Promise.resolve(new Response("{}", { status: 200 }));
    }));

    render(<TodayPage voice="plain" />);
    // The Now card; the whole-day list also names every step.
    const nowCard = () => within(screen.getByRole("region", { name: "what now" }));
    expect(await screen.findByRole("region", { name: "what now" })).toBeTruthy();
    expect(nowCard().getByText("Shower")).toBeTruthy();
    fireEvent.click(nowCard().getAllByText("done")[0]);
    await waitFor(() => expect(nowCard().queryByText("Shower")).toBeNull());

    // Phone unlocked while the save is still on its way: the server still says pending.
    fireEvent(window, new Event("focus"));
    await waitFor(() => expect(mirrorCalls.length).toBe(2));
    await new Promise((r) => setTimeout(r, 0));
    expect(nowCard().queryByText("Shower")).toBeNull();

    finishSave();
    fireEvent(window, new Event("focus"));
    await waitFor(() => expect(mirrorCalls.length).toBe(3));
    expect(nowCard().queryByText("Shower")).toBeNull();
    expect(mirrorCalls.every((i) => i.cache === "no-store")).toBe(true);
  });
});

describe("TodayPage — open day", () => {
  beforeEach(() => {
    // Offers depend on how much day is left: pin the clock to early afternoon.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 2, 10, 13, 0));
  });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); localStorage.clear(); });

  it("with no plan, offers an intention and remembers the pick for today", async () => {
    const monday = new Date();
    monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
    const p = (n: number) => String(n).padStart(2, "0");
    localStorage.setItem(
      "traverse.intentions",
      JSON.stringify({
        v: 1,
        week: `${monday.getFullYear()}-${p(monday.getMonth() + 1)}-${p(monday.getDate())}`,
        done: {},
        items: [{ id: "tidy", title: "Tidy one surface", kind: "chore", minutes: 15, energy: "low", where: "home", timesPerWeek: 3 }],
      }),
    );
    vi.stubGlobal("fetch", vi.fn(() => Promise.resolve(new Response("{}", { status: 404 }))));
    render(<TodayPage voice="plain" />);
    expect(await screen.findByText("Nothing fixed today.")).toBeTruthy();
    const offer = await screen.findByRole("button", { name: /Tidy one surface/ });
    fireEvent.click(offer);
    fireEvent.click(screen.getByText("In 30 min"));
    expect(await screen.findByText("today · your pick")).toBeTruthy();
    expect(JSON.parse(localStorage.getItem("traverse.today")!).chosen.intentionId).toBe("tidy");
  });

  it("with no plan, runs your own chain and remembers ticks on the device", async () => {
    vi.stubGlobal("fetch", vi.fn((url: string) => {
      if (url === "/api/chain-routine")
        return Promise.resolve(new Response(JSON.stringify({
          is_default: false,
          routine: [
            { id: "cat", name: "Feed cat", minutes: 5, tier: "essential" },
            { id: "shower", name: "Shower", minutes: 15, tier: "keystone" },
            { id: "skin", name: "Skincare", minutes: 10, tier: "optional", linked: true },
          ],
        }), { status: 200 }));
      return Promise.resolve(new Response("{}", { status: 404 }));
    }));
    render(<TodayPage voice="plain" />);
    expect(await screen.findByText("Shower first?")).toBeTruthy();
    // Skincare waits for the shower.
    expect(screen.queryByText("Skincare")).toBeNull();
    fireEvent.click(screen.getAllByText("done")[1]); // shower
    expect(await screen.findByText("Skincare")).toBeTruthy();
    expect(JSON.parse(localStorage.getItem("traverse.today")!).done).toEqual(["routine:shower"]);
  });
});
