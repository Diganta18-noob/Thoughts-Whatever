/** @jest-environment jsdom */
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { EMPTY_PIECE, PieceEditor, type EditorPiece } from "../piece-editor";

jest.mock("next/navigation", () => ({ useRouter: () => ({ replace: jest.fn(), refresh: jest.fn() }) }));
jest.mock("@/components/providers/language-provider", () => ({ useTranslation: () => (key: string) => key }));
jest.mock("@/components/reader/prose", () => ({ Prose: () => null }));
jest.mock("../image-upload", () => ({ ImageUpload: () => null }));
jest.mock("../media-picker", () => ({ MediaPicker: () => null }));
jest.mock("../audio-transcribe", () => ({ AudioTranscribe: () => null }));

const show = (extra: Partial<EditorPiece> = {}) =>
  render(
    <PieceEditor recoveryOwner="w" initial={{ ...EMPTY_PIECE, id: "p", ...extra }} authors={[]} tags={[]} series={[]} />,
  );
const panel = (name: string) => screen.getByRole("button", { name });
const SOURCES = "admin.editor.sourcesOptional";
const TIMELINE = "admin.editor.timeline";
const SEO = "Excerpt & SEO";

const originalFetch = global.fetch;
beforeEach(() => localStorage.clear());
afterEach(() => { global.fetch = originalFetch; });

test("empty panels start closed and filled ones open", () => {
  show({ sources: [{ label: "Book", url: "", note: "" }] });
  expect(panel(SOURCES)).toHaveAttribute("aria-expanded", "true");
  expect(panel(TIMELINE)).toHaveAttribute("aria-expanded", "false");
  expect(panel(SEO)).toHaveAttribute("aria-expanded", "false");
  fireEvent.click(panel(TIMELINE));
  expect(screen.getByRole("button", { name: "admin.editor.addEvent" })).toBeVisible();
});

test("clearing the last field does not close the panel", () => {
  show({ seoDescription: "about" });
  fireEvent.change(screen.getByDisplayValue("about"), { target: { value: "" } });
  expect(panel(SEO)).toHaveAttribute("aria-expanded", "true");
});

test("a closed panel with an error opens and shows it, every time", async () => {
  global.fetch = jest.fn().mockResolvedValue({
    ok: false,
    json: async () => ({ ok: false, fieldErrors: { "sources.0.label": "Name the source" } }),
  });
  show({ sources: [{ label: "", url: "https://a.b", note: "" }] });
  for (let i = 0; i < 2; i++) {
    fireEvent.click(panel(SOURCES));
    expect(panel(SOURCES)).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(screen.getByRole("button", { name: "admin.editor.saveDraft" }));
    await waitFor(() => expect(panel(SOURCES)).toHaveAttribute("aria-expanded", "true"));
    expect(screen.getByRole("alert")).toHaveTextContent("Name the source");
    await waitFor(() => expect(screen.getByRole("button", { name: "admin.editor.saveDraft" })).toBeEnabled());
  }
});
