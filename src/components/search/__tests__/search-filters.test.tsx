/** @jest-environment jsdom */
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { SearchClient } from "@/app/search/search-client";
import { LanguageProvider } from "@/components/providers/language-provider";
import { SearchDialog } from "../search-dialog";
import { matchPages, readFilters, searchHref } from "../use-search";

const push = jest.fn();
const replace = jest.fn();
let params = new URLSearchParams();
jest.mock("next/navigation", () => ({
  useRouter: () => router,
  useSearchParams: () => params,
}));
jest.mock("@/lib/posthog-client", () => ({ posthog: { capture: jest.fn() } }));
const router = { push, replace };

const doc = (slug: string, kind: string, titleBn: string, authors: string[]) => ({
  slug, kind, titleBn, titleEn: null, excerptBn: "", tagsText: "",
  authorsText: authors.join(" "), authors, readingMinutes: 1, key: "",
});
const docs = [
  doc("one", "RACHANA", "সোনার তরী", ["রবীন্দ্রনাথ ঠাকুর"]),
  doc("two", "DOCUMENTARY", "সোনার বাংলা", ["জীবনানন্দ দাশ"]),
];

const originalFetch = global.fetch;
beforeEach(() => {
  params = new URLSearchParams();
  push.mockReset();
  replace.mockReset();
  global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => docs });
  Element.prototype.scrollIntoView = jest.fn();
});
afterEach(() => { global.fetch = originalFetch; });

const titles = () => screen.queryAllByRole("heading", { level: 2 }).map((h) => h.textContent);

test("a search and its filters survive a round trip through the address", () => {
  const filters = { query: "সোনার", kind: "BLOG", author: "জীবনানন্দ দাশ" } as const;
  expect(readFilters(new URL(searchHref(filters), "http://x").searchParams)).toEqual(filters);
  expect(readFilters(new URLSearchParams("kind=NOPE"))).toEqual({ query: "", kind: null, author: null });
  expect(searchHref({ query: " ", kind: null, author: null })).toBe("/search");
});

test("pages match by the start of either name", () => {
  expect(matchPages("ser").map((p) => p.href)).toEqual(["/series"]);
  expect(matchPages("সংগ্র").map((p) => p.href)).toEqual(["/archive"]);
  expect(matchPages("s")).toEqual([]);
});

test("the search page opens with the filters in its address and hides empty kinds", async () => {
  params = new URLSearchParams({ q: "সোনার", kind: "DOCUMENTARY" });
  render(<SearchClient />);
  await waitFor(() => expect(titles()).toEqual(["সোনার বাংলা"]));
  expect(screen.queryByRole("button", { name: "ব্লগ" })).toBeNull();
  expect(replace).not.toHaveBeenCalled();
});

test("choosing an author filters the list and updates the address", async () => {
  jest.useFakeTimers();
  try {
    render(<SearchClient />);
    await act(async () => {});
    fireEvent.change(screen.getByRole("combobox", { name: "লেখক" }), { target: { value: "রবীন্দ্রনাথ ঠাকুর" } });
    expect(titles()).toEqual(["সোনার তরী"]);
    act(() => { jest.advanceTimersByTime(500); });
    expect(replace).toHaveBeenCalledWith(
      searchHref({ query: "", kind: null, author: "রবীন্দ্রনাথ ঠাকুর" }), { scroll: false });
  } finally { jest.useRealTimers(); }
});

test("a new address from elsewhere replaces what the page shows", async () => {
  params = new URLSearchParams({ q: "তরী" });
  const view = render(<SearchClient />);
  await waitFor(() => expect(titles()).toEqual(["সোনার তরী"]));
  params = new URLSearchParams({ q: "বাংলা" });
  view.rerender(<SearchClient />);
  await waitFor(() => expect(titles()).toEqual(["সোনার বাংলা"]));
});

describe("the ⌘K box", () => {
  async function open(query: string) {
    render(<SearchDialog />, { wrapper: LanguageProvider });
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    const input = screen.getByRole("combobox");
    await act(async () => {});
    fireEvent.change(input, { target: { value: query } });
    return input;
  }

  test("arrow keys move and wrap, and Enter opens the chosen result", async () => {
    const input = await open("সোনার");
    const options = screen.getAllByRole("option");
    expect(options).toHaveLength(2);
    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(options[1].getAttribute("aria-selected")).toBe("true");
    fireEvent.keyDown(input, { key: "ArrowDown" });
    fireEvent.keyDown(input, { key: "ArrowUp" });
    const href = screen.getAllByRole("option")[1].getAttribute("href");
    fireEvent.keyDown(input, { key: "Enter" });
    expect(push).toHaveBeenCalledWith(href);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  test("Enter while a Bengali word is being composed does nothing", async () => {
    const input = await open("সোনার");
    fireEvent.keyDown(input, { key: "Enter", isComposing: true });
    expect(push).not.toHaveBeenCalled();
  });

  test("a page name jumps to that page", async () => {
    fireEvent.keyDown(await open("bookm"), { key: "Enter" });
    expect(push).toHaveBeenCalledWith("/bookmarks");
  });
});
