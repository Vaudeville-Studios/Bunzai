/** VVS-942 follow-up: a lorebook imported without a budget reads as "No limit", not as a zero budget. */
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { emptyLorebookBody } from "../../../../core/lore/empty-book";
import { installDom, type InstalledDom } from "../../../_shared/test-dom";
import { LoreBookSettings } from "./book-settings";

let installed: InstalledDom;
beforeAll(() => { installed = installDom("<!doctype html><html><body></body></html>", { globals: { IS_REACT_ACT_ENVIRONMENT: true } }); });
afterAll(() => installed.teardown());

async function budgetInput(tokenBudget: number): Promise<{ input: HTMLInputElement; patches: unknown[]; done: () => void }> {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  const patches: unknown[] = [];
  await act(async () => { root.render(<LoreBookSettings body={{ ...emptyLorebookBody(), tokenBudget }} styles={{}} onBook={(p) => patches.push(p)} />); });
  const label = [...host.querySelectorAll("label")].find((l) => l.textContent?.startsWith("Token budget"))!;
  return { input: label.querySelector("input")!, patches, done: () => { act(() => root.unmount()); host.remove(); } };
}

describe("Token budget field", () => {
  test("an unset budget (0, which the engine treats as unlimited) shows No limit", async () => {
    const { input, done } = await budgetInput(0);
    expect(input.value).toBe("");
    expect(input.placeholder).toBe("No limit");
    done();
  });

  test("a set budget shows its number", async () => {
    const { input, done } = await budgetInput(2048);
    expect(input.value).toBe("2048");
    done();
  });
});
