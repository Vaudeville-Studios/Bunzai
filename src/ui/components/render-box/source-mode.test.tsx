/** A blank editor keeps its source surface when the person types their first text. */
import { afterAll, beforeAll, expect, mock, test } from "bun:test";
import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { installDom, type InstalledDom } from "../../_shared/test-dom";

mock.module("./styles.module.css", () => ({ default: {} }));
let installed: InstalledDom;
beforeAll(() => { installed = installDom("<html><body></body></html>", { globals: { IS_REACT_ACT_ENVIRONMENT: true } }); });
afterAll(() => installed.teardown());

test("typing into an initially empty field never replaces its textarea with a preview", async () => {
  const { RenderBox } = await import("./index");
  function Editor() {
    const [value, setValue] = useState("");
    return <RenderBox value={value} format="markdown"><textarea aria-label="Description" value={value} onChange={(event) => setValue(event.target.value)} /></RenderBox>;
  }
  const host = document.createElement("div"); document.body.append(host);
  const root = createRoot(host);
  try {
    await act(async () => root.render(<Editor />));
    const field = host.querySelector("textarea")!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(installed.dom.window.HTMLTextAreaElement.prototype, "value")!.set!.call(field, "First words");
      field.dispatchEvent(new installed.dom.window.Event("input", { bubbles: true }));
    });
    expect(host.querySelector("textarea")?.value).toBe("First words");
    expect(host.querySelector("[aria-pressed]")?.getAttribute("aria-pressed")).toBe("false");
    await act(async () => (host.querySelector("button") as HTMLButtonElement).click());
    expect(host.querySelector("textarea")).toBeNull();
    expect(host.textContent).toContain("First words");
  } finally { await act(async () => root.unmount()); host.remove(); }
});
