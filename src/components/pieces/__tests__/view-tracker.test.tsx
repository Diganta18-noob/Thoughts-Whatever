/** @jest-environment jsdom */

import { act, fireEvent, render } from "@testing-library/react";
import { ViewTracker } from "../view-tracker";
import { trackEvent } from "@/lib/tracker";

jest.mock("@/lib/tracker", () => ({ trackEvent: jest.fn() }));
jest.mock("@/lib/posthog-client", () => ({ posthog: { capture: jest.fn() } }));

test("completion fires once when the article ends above the footer", () => {
  jest.useFakeTimers();
  try {
    const { getByTestId } = render(
      <>
        <div id="body" data-testid="article-body" />
        <ViewTracker pieceId="piece" targetId="body" />
      </>,
    );
    let bottom = window.innerHeight + 100;
    const body = getByTestId("article-body");
    jest.spyOn(body, "getBoundingClientRect").mockImplementation(
      () => ({ height: 400, top: bottom - 400, bottom }) as DOMRect,
    );

    act(() => jest.runOnlyPendingTimers());
    expect(trackEvent).not.toHaveBeenCalledWith(expect.objectContaining({ eventType: "scroll_100" }));

    bottom = window.innerHeight;
    fireEvent.scroll(window);
    act(() => jest.runOnlyPendingTimers());
    fireEvent.scroll(window);
    act(() => jest.runOnlyPendingTimers());

    const completion = jest.mocked(trackEvent).mock.calls.filter(
      ([event]) => event.eventType === "scroll_100",
    );
    expect(completion).toHaveLength(1);
    expect(completion[0][0].pieceId).toBe("piece");
  } finally {
    jest.useRealTimers();
  }
});
