import { describe, expect, it, vi } from "vitest";
import { act, render, screen, fireEvent, waitFor } from "@testing-library/react";
import { AgentProvider } from "../provider.js";
import { AgentBubble } from "./AgentBubble.js";

function sseResponse(events: object[]): Response {
  const body = events.map((e) => `data: ${JSON.stringify(e)}\n\n`).join("");
  return new Response(body, { status: 200, headers: { "content-type": "text/event-stream" } });
}

describe("<AgentBubble>", () => {
  it("renders the trigger and reveals the panel on click", async () => {
    render(
      <AgentProvider endpoint="/api/agent" fetch={vi.fn() as never}>
        <AgentBubble />
      </AgentProvider>,
    );

    const trigger = screen.getByRole("button", { name: /ask ai/i });
    expect(trigger).toBeInTheDocument();
    expect(screen.queryByPlaceholderText(/ask anything/i)).not.toBeInTheDocument();

    fireEvent.click(trigger);

    await waitFor(() => {
      expect(screen.getByPlaceholderText(/ask anything/i)).toBeInTheDocument();
    });
  });

  it("sends a message when the user types and presses Enter, then renders both turns", async () => {
    const fakeFetch = vi.fn().mockResolvedValue(
      sseResponse([
        { type: "text", delta: "Hi " },
        { type: "text", delta: "there" },
        { type: "message", message: { role: "assistant", content: "Hi there" } },
        { type: "done", reason: "stop" },
      ]),
    );

    render(
      <AgentProvider endpoint="/api/agent" fetch={fakeFetch}>
        <AgentBubble />
      </AgentProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: /ask ai/i }));

    const input = await screen.findByPlaceholderText(/ask anything/i);
    await act(async () => {
      fireEvent.change(input, { target: { value: "hello" } });
      fireEvent.keyDown(input, { key: "Enter" });
    });

    await waitFor(() => {
      expect(fakeFetch).toHaveBeenCalledTimes(1);
    });

    const requestBody = JSON.parse((fakeFetch.mock.calls[0]![1] as { body: string }).body);
    expect(requestBody.messages).toEqual([{ role: "user", content: "hello" }]);

    await waitFor(() => {
      expect(screen.getByText("hello")).toBeInTheDocument();
      expect(screen.getByText("Hi there")).toBeInTheDocument();
    });

    expect((input as HTMLTextAreaElement).value).toBe("");
  });

  it("uses a custom label and position", async () => {
    render(
      <AgentProvider endpoint="/api/agent" fetch={vi.fn() as never}>
        <AgentBubble label="Help" position="bottom-left" />
      </AgentProvider>,
    );

    const trigger = screen.getByRole("button", { name: /help/i });
    expect(trigger).toHaveAttribute("data-pos", "bottom-left");
  });
});
