import "../../../index.css";
import "../kit/holobot.css";
import "./thread.css";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { page } from "vitest/browser";
import { afterEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-react";

import { useMatesStore } from "~/mates/matesStore";

vi.mock("../matesNav", () => ({
  useOpenMate: () => vi.fn(),
  useOpenTask: () => vi.fn(),
}));

import { MateBubble } from "./MateBubble";

// A single source line well past the bubble's ~74%-of-column max width.
const LONG_LINE = `const emitted = ${"x".repeat(420)};`;
const CODE_MESSAGE = `\`\`\`javascript\n${LONG_LINE}\n\`\`\``;

afterEach(() => {
  useMatesStore.setState(useMatesStore.getInitialState(), true);
});

function mountBubble(text: string) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <div className="hb">
        <div className="thread-pane">
          <div className="thread">
            <div className="row row--mate">
              <MateBubble text={text} />
            </div>
          </div>
        </div>
      </div>
    </QueryClientProvider>,
  );
}

describe("a mate bubble holding a code block with a long line", () => {
  it("keeps the code block inside the bubble and lets the pre scroll to it", async () => {
    await page.viewport(1200, 800);
    const mounted = await mountBubble(CODE_MESSAGE);
    try {
      await expect
        .poll(() => document.querySelector(".chat-markdown-codeblock pre") !== null)
        .toBe(true);

      const bubble = document.querySelector(".bubble--mate");
      const codeBlock = document.querySelector(".chat-markdown-codeblock");
      const pre = codeBlock?.querySelector("pre");
      const thread = document.querySelector(".thread");
      expect(bubble).not.toBeNull();
      expect(codeBlock).not.toBeNull();
      expect(pre).not.toBeNull();
      expect(thread).not.toBeNull();

      // The reported bug: the block's right edge overflowed the bubble and was
      // clipped. Now the pre stays inside the bubble and scrolls horizontally.
      const bubbleRight = bubble!.getBoundingClientRect().right;
      expect(codeBlock!.getBoundingClientRect().right).toBeLessThanOrEqual(bubbleRight + 1);
      expect(pre!.getBoundingClientRect().right).toBeLessThanOrEqual(bubbleRight + 1);
      // The line is long enough that a bounded pre really has something to scroll.
      expect(pre!.scrollWidth).toBeGreaterThan(pre!.clientWidth);
      expect(getComputedStyle(pre!).overflowX).toBe("auto");
      // The scroll affordance lives on the pre, not on the transcript's scroller.
      expect(thread!.scrollWidth).toBeLessThanOrEqual(thread!.clientWidth + 1);
    } finally {
      await mounted.unmount();
    }
  });

  it("still hugs a short message and soft-wraps a long line on demand", async () => {
    await page.viewport(1200, 800);
    const mounted = await mountBubble("Short reply.");
    try {
      await expect
        .poll(() => document.querySelector(".bubble--mate .chat-markdown p") !== null)
        .toBe(true);
      // A one-line message keeps its capsule: the bubble hugs the text instead of
      // stretching toward --hb-bubble-max.
      const bubbleWidth = document.querySelector(".bubble--mate")!.getBoundingClientRect().width;
      expect(bubbleWidth).toBeLessThan(200);
    } finally {
      await mounted.unmount();
    }

    const wrapped = await mountBubble(CODE_MESSAGE);
    try {
      await wrapped.getByRole("button", { name: "Enable soft wrap", exact: true }).click();
      const block = document.querySelector(".chat-markdown-codeblock");
      const pre = block?.querySelector("pre");
      expect(block?.getAttribute("data-wrap")).toBe("true");
      await expect.poll(() => pre && pre.scrollWidth - pre.clientWidth).toBeLessThanOrEqual(1);
    } finally {
      await wrapped.unmount();
    }
  });
});
