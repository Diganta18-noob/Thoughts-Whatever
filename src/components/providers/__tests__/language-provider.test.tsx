/** @jest-environment jsdom */

import { fireEvent, render, screen } from "@testing-library/react";
import { LanguageProvider, useLanguage } from "../language-provider";
import { LOCALE_COOKIE, ThemeScript } from "../theme-script";

jest.mock("@/lib/posthog-client", () => ({ posthog: { capture: jest.fn() } }));

function LanguageToggle() {
  const { locale, toggle } = useLanguage();
  return <button onClick={toggle}>{locale}</button>;
}

test("the saved English interface and its toggle leave the document Bengali", () => {
  const root = document.documentElement;
  root.lang = "bn";
  document.cookie = `${LOCALE_COOKIE}=en; path=/`;

  try {
    const themeScript = ThemeScript().props.dangerouslySetInnerHTML.__html;
    window.eval(themeScript);
    expect(root.lang).toBe("bn");
    expect(root.dataset.locale).toBe("en");

    render(<LanguageProvider><LanguageToggle /></LanguageProvider>);
    fireEvent.click(screen.getByRole("button", { name: "en" }));
    expect(screen.getByRole("button", { name: "bn" })).toBeVisible();
    expect(root.dataset.locale).toBe("bn");
    expect(root.lang).toBe("bn");
  } finally {
    document.cookie = `${LOCALE_COOKIE}=; path=/; max-age=0`;
    document.cookie = "tw_theme=; path=/; max-age=0";
    localStorage.clear();
    delete root.dataset.locale;
    delete root.dataset.theme;
    root.removeAttribute("lang");
  }
});
