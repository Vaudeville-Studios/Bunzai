/** Browser Studio serves each frozen cast member's own portrait through the same memory snapshot codec. */
import { expect, test } from "bun:test";
import { memoryChatStore } from "../stage/store/chat-store";
import { createContentStore } from "../stage/store/content-store";
import { memoryDocumentBackend } from "../stage/store/memory/document-backend";
import { StudioStore } from "../studio/store";
import { handlePocketAsset } from "./asset-routes";

test("frozen persona GET and HEAD preserve kind, version and closure boundaries", async () => {
  const chats = memoryChatStore();
  const store = new StudioStore("unused-memory-only", () => createContentStore(memoryDocumentBackend()));
  const png = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";
  const chat = await chats.createChat({ title: "Night", cast: { character: { id: "vera", version: 1 }, persona: { id: "chi", version: 1 } }, snapshot: { character: { id: "vera" }, persona: { id: "chi", body: { media: { portrait: { ref: `data:image/png;base64,${png}` } } } } } });
  const read = (path: string, method = "GET", open = true) => {
    const request = new Request(`https://example.test${path}`, { method });
    return handlePocketAsset(request, new URL(request.url), store, chats, () => open);
  };
  const path = `/api/chats/portrait?id=${chat.id}&kind=persona`;
  const image = await read(path);
  expect(image?.status).toBe(200);
  expect(new Uint8Array(await image!.arrayBuffer())).toEqual(new Uint8Array(Buffer.from(png, "base64")));
  const metadata = await (await read(`/api/chats/portrait-ref?id=${chat.id}&kind=persona`))!.json() as { asset: { url: string } };
  expect(metadata.asset.url).toContain("kind=persona");
  const head = await read(metadata.asset.url, "HEAD");
  expect(head?.status).toBe(200);
  expect(await head!.text()).toBe("");
  expect((await read(path + "&v=999"))?.status).toBe(409);
  expect((await read(path + "&kind=character"))?.status).toBe(400);
  expect((await read(path, "GET", false))?.status).toBe(423);
});

test("large persona art remains owned by its frozen memory scene after the library original is purged", async () => {
  const chats = memoryChatStore();
  const content = createContentStore(memoryDocumentBackend());
  const store = new StudioStore("unused-memory-only", () => content);
  const bytes = Buffer.concat([Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64"), Buffer.alloc(20_000)]);
  const persona = { schemaVersion: "1", kind: "persona", id: "chi", body: { name: "Chi", content: "", media: { portrait: { role: "portrait", ref: `data:image/png;base64,${bytes.toString("base64")}`, mime: "image/png" } } } };
  await store.save(persona);
  const chat = await chats.createChat({ title: "Night", cast: { character: { id: "vera", version: 1 }, persona: { id: "chi", version: 1 } }, snapshot: { character: { id: "vera" }, persona } });
  const request = new Request(`https://example.test/api/chats/portrait?id=${chat.id}&kind=persona`);
  const read = () => handlePocketAsset(request, new URL(request.url), store, chats, () => true);
  expect((await read())?.status).toBe(200);
  await content.delete("persona", "chi");
  await content.purge(Date.now() + 1_000);
  const frozen = await read();
  expect(frozen?.status).toBe(200);
  expect(new Uint8Array(await frozen!.arrayBuffer())).toEqual(new Uint8Array(bytes));
});
