/** @jest-environment jsdom */
import { fireEvent, render, screen } from "@testing-library/react";
import { AdminSidebar } from "../admin-sidebar";
jest.mock("next/navigation", () => ({ usePathname: () => "/admin" }));

describe("admin navigation", () => {
  beforeEach(() => localStorage.clear());
  it("shows the short everyday menu, grouped by task, and lets groups collapse", () => {
    render(<AdminSidebar />);
    for (const group of ["Write", "Audience", "Search", "Workspace"]) {
      expect(screen.getByRole("button", { name: group })).toHaveAttribute("aria-expanded", "true");
    }
    expect(screen.queryByRole("button", { name: "More" })).toBeNull();
    expect(screen.getAllByRole("link").filter((l) => l.getAttribute("href")?.startsWith("/admin")).length).toBeLessThanOrEqual(17);
    expect(screen.getByRole("link", { name: /Reader Attention/ })).toBeInTheDocument();
    expect(screen.queryByText("PRO")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    expect(screen.getByRole("button", { name: "Search" })).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByRole("link", { name: "Overview" })).toHaveAttribute("aria-current", "page");
  });
});
