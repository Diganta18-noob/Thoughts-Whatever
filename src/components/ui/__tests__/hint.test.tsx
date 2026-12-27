/** @jest-environment jsdom */
import { fireEvent, render, screen } from "@testing-library/react";
import { BookmarksClient } from "@/app/bookmarks/bookmarks-client";
import { BookmarksProvider } from "@/components/providers/bookmarks-provider";
import { LanguageProvider, useLanguage } from "@/components/providers/language-provider";
import { BookmarkButton } from "@/components/reader/bookmark-button";

jest.mock("@/lib/posthog-client", () => ({ posthog: { capture: jest.fn() } }));

function Switch() {
  const { setLocale } = useLanguage();
  return <button onClick={() => setLocale("bn")}>switch</button>;
}

function show(children: React.ReactNode) {
  render(
    <LanguageProvider>
      <BookmarksProvider>
        <Switch />
        {children}
      </BookmarksProvider>
    </LanguageProvider>,
  );
}
beforeEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.locale;
});

test("an icon button keeps one spoken name and shows the same hint, in the chosen language", () => {
  show(<BookmarkButton slug="a" kind="BLOG" titleBn="ক" />);
  const button = screen.getByRole("button", { name: "Save for later" });
  expect(button.querySelector("[aria-hidden][lang]")?.textContent).toBe("Save for later");
  expect(button.hasAttribute("title")).toBe(false);
  fireEvent.click(screen.getByText("switch"));
  expect(screen.getByRole("button", { name: "পরে পড়ব" })).toBeTruthy();
});

test("saved dates and counts follow the chosen language", () => {
  show(
    <>
      <BookmarkButton slug="a" kind="BLOG" titleBn="ক" />
      <BookmarksClient />
    </>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Save for later" }));
  const year = String(new Date().getFullYear());
  expect(screen.getByRole("listitem").textContent).toContain(year);
  expect(screen.getByText("1 piece")).toBeTruthy();
  fireEvent.click(screen.getByText("switch"));
  expect(screen.getByRole("listitem").textContent).not.toContain(year);
});
