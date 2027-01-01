import React from "react";
import { renderToString } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import AiAssistant, { clampAssistantPosition } from "./AiAssistant";

const mocks = vi.hoisted(() => ({
  pathname: "/feed",
  post: vi.fn(),
  user: { id: "user-1", is_demo: false } as { id: string; is_demo: boolean } | null,
}));

vi.mock("next/navigation", () => ({ usePathname: () => mocks.pathname }));
vi.mock("next/image", () => ({ default: () => null }));
vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: "en", resolvedLanguage: "en" },
  }),
}));
vi.mock("@/lib/AuthContext", () => ({
  useAuth: () => ({ user: mocks.user }),
}));
vi.mock("@/lib/api/client", () => ({ default: { post: mocks.post } }));

describe("AiAssistant guided tour", () => {
  beforeEach(() => {
    localStorage.clear();
    mocks.pathname = "/feed";
    mocks.user = { id: "user-1", is_demo: false };
    mocks.post.mockReset().mockResolvedValue({ data: { reply: "Tour step" } });
    Object.defineProperty(navigator, "onLine", { configurable: true, value: true });
    Element.prototype.scrollIntoView = vi.fn();
  });

  function openAssistant() {
    render(<AiAssistant />);
    fireEvent.click(screen.getByRole("button", { name: "ai.launcher" }));
  }

  it("starts with tour context and ends when the user selects End tour", async () => {
    openAssistant();

    fireEvent.click(screen.getByRole("button", { name: "ai.startTour" }));

    await waitFor(() => expect(mocks.post).toHaveBeenCalledOnce());
    expect(mocks.post.mock.calls[0][1].context).toMatchObject({
      page: "/feed",
      tourMode: true,
    });
    expect(await screen.findByText("Tour step")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "ai.endTour" }));

    expect(screen.getByText("ai.tourEnded")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "ai.endTour" })).toBeNull();
  });

  it("ends the tour when the route changes", async () => {
    const { rerender } = render(<AiAssistant />);
    fireEvent.click(screen.getByRole("button", { name: "ai.launcher" }));
    fireEvent.click(screen.getByRole("button", { name: "ai.startTour" }));
    await screen.findByText("Tour step");

    mocks.pathname = "/orders";
    rerender(<AiAssistant />);

    await waitFor(() => expect(screen.getByText("ai.tourPageChanged")).toBeTruthy());
    expect(screen.queryByRole("button", { name: "ai.endTour" })).toBeNull();
  });

  it("keeps the same launcher mounted and in place during page navigation", async () => {
    localStorage.setItem("nodbusiness_ai_pos", JSON.stringify({ x: 240, y: 320 }));
    const { rerender } = render(<AiAssistant />);
    const launcher = screen.getByRole("button", { name: "ai.launcher" });

    await waitFor(() => expect(launcher).toHaveStyle({ left: "240px", top: "320px" }));
    expect(launcher).toHaveTextContent("AI Assistant");
    expect(launcher.className).toContain("z-assistant");
    mocks.pathname = "/orders";
    rerender(<AiAssistant />);

    expect(screen.getByRole("button", { name: "ai.launcher" })).toBe(launcher);
    expect(launcher).toHaveStyle({ left: "240px", top: "320px" });
  });

  // Owner, 29 Dec 2026: no flipping, no "?" and no logo; only the words.
  // Signed-in people have the quick actions button in the Page Guide's place (test/quickActions.test.tsx).
  it("shows only the words Page Guide and AI Assistant, and nothing on them moves", () => {
    mocks.user = null;
    localStorage.setItem("nodbusiness_page_guide_enabled", "true");
    render(<AiAssistant />);
    const guide = screen.getByRole("button", { name: "Page guide" });
    const assistant = screen.getByRole("button", { name: "ai.launcher" });
    expect(guide.textContent).toBe("Page Guide");
    expect(assistant.textContent).toBe("AI Assistant");
    for (const button of [guide, assistant]) {
      expect(button.querySelector("img, svg")).toBeNull();
      expect(button.outerHTML).not.toMatch(/animate-|flip|gradient/);
      expect(button.querySelector("[data-launcher-words]")).toHaveClass("bg-primary");
    }
  });

  it("server-renders the launcher with its words before client hydration", () => {
    const html = renderToString(<AiAssistant />);
    expect(html).toContain('aria-label="ai.launcher"');
    expect(html).toContain('data-launcher-words');
  });

  it("ends immediately when the user types a clear stop command", async () => {
    openAssistant();
    fireEvent.click(screen.getByRole("button", { name: "ai.startTour" }));
    await screen.findByText("Tour step");

    const input = screen.getByRole("textbox", { name: "ai.placeholder" });
    fireEvent.change(input, { target: { value: "stop the tour" } });
    fireEvent.keyDown(input, { key: "Enter", code: "Enter" });

    expect(await screen.findByText("ai.tourEnded")).toBeTruthy();
    expect(mocks.post).toHaveBeenCalledOnce();
    expect(screen.queryByRole("button", { name: "ai.endTour" })).toBeNull();
  });
});

describe("clampAssistantPosition", () => {
  it("keeps the assistant and the guide launcher above it clear of the top bar", () => {
    // A position dragged onto the logo (owner's screenshot, 15 Nov 2026).
    expect(clampAssistantPosition({ x: 90, y: 10 }, 1366, 768).y).toBe(136); // top bar 56 + margin 8 + the guide launcher 72 above
    expect(clampAssistantPosition({ x: 90, y: 400 }, 1366, 768).y).toBe(400);
    expect(clampAssistantPosition({ x: 5000, y: 5000 }, 1366, 768)).toEqual({ x: 1302, y: 704 });
  });
});
