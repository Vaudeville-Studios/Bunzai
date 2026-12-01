/** Author HTML comments and custom wrapper tags stay inert without leaking their syntax into chat. */
import { afterAll, beforeAll, expect, test } from "bun:test";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { installDom, type InstalledDom } from "../../_shared/test-dom";

let installed: InstalledDom;
beforeAll(() => { installed = installDom("<html><body></body></html>", { globals: { IS_REACT_ACT_ENVIRONMENT: true } }); });
afterAll(() => installed.teardown());

test("scene prose hides comment and internal wrapper syntax while keeping details usable", async () => {
  const { Prose } = await import("./prose");
  const host = document.createElement("div"); document.body.append(host);
  const root = createRoot(host);
  try {
    await act(async () => root.render(<Prose text={'<!-- GFX_START -->\n<internal_states>\n<details><summary>Internal states</summary><p>Visible after expansion</p></details>\n</internal_states>'} />));
    expect(host.textContent).not.toContain("GFX_START");
    expect(host.textContent).not.toContain("internal_states");
    expect(host.querySelector("summary")?.textContent).toBe("Internal states");
    expect(host.querySelector("details p")?.textContent).toBe("Visible after expansion");
    expect(host.querySelector("script")).toBeNull();
  } finally { await act(async () => root.unmount()); host.remove(); }
});

test("multiline and unfinished streamed comments stay hidden, while code stays literal", async () => {
  const { Prose } = await import("./prose");
  const host = document.createElement("div"); document.body.append(host);
  const root = createRoot(host);
  try {
    for (const [text, expected] of [
      ["<!--\nGFX_START\n-->\nVisible", "Visible"],
      ["<!--\nprivate draft", ""],
      ["<!--\nprivate draft\n-->Visible", "Visible"],
      ["Visible <!--\nprivate draft\n--> End", "Visible  End"],
      ["Visible <!-- private draft", "Visible"],
      ["Before <!-- first --> after <!-- second --> end", "Before  after  end"],
      ["```html\n<!-- literal -->\n```", "<!-- literal -->"],
      ["`<!-- literal -->`", "<!-- literal -->"],
    ] as const) {
      await act(async () => root.render(<Prose text={text!} />));
      expect(host.textContent?.trim()).toBe(expected);
    }
  } finally { await act(async () => root.unmount()); host.remove(); }
});
