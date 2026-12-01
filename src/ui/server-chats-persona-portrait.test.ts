/** Scene portraits serve the frozen persona separately from the character and retain the library gate. */
import { afterEach, expect, test } from "bun:test";
import { CANONICAL_SCHEMA_VERSION } from "../core/canonical";
import { chatRouteRig, cleanupChatRouteRigs, vera } from "./fake-server-chats-rig";
import { apiReq } from "./server-test-rig";

afterEach(cleanupChatRouteRigs);
const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";

test("the frozen persona portrait survives a later library edit and is never the character's portrait", async () => {
  const { store, settings, handler, post } = await chatRouteRig();
  await store.save(vera);
  await store.save({ schemaVersion: CANONICAL_SCHEMA_VERSION, kind: "persona", id: "chi", body: { name: "Chi", content: "", media: { portrait: { role: "portrait", ref: `data:image/png;base64,${PNG}`, mime: "image/png" } } } });
  await settings.update({ "persona.default": "chi" });
  const chat = await (await post("/api/chats/start", { characterId: "vera" })).json() as { id: string };
  await store.save({ schemaVersion: CANONICAL_SCHEMA_VERSION, kind: "persona", id: "chi", body: { name: "Chi", content: "" } }, { overwrite: true });
  const image = await handler(apiReq(`/api/chats/portrait?id=${chat.id}&kind=persona`));
  expect(image.status).toBe(200);
  expect(image.headers.get("content-type")).toBe("image/png");
  expect(new Uint8Array(await image.arrayBuffer())).toEqual(new Uint8Array(Buffer.from(PNG, "base64")));
  expect((await handler(apiReq(`/api/chats/portrait?id=${chat.id}`))).status).toBe(404);
  expect((await handler(apiReq(`/api/chats/portrait?id=${chat.id}&kind=lorebook`))).status).toBe(400);
  expect((await handler(apiReq(`/api/chats/portrait?id=${chat.id}&kind=persona&kind=character`))).status).toBe(400);
  const metadata = await handler(apiReq(`/api/chats/portrait-ref?id=${chat.id}&kind=persona`));
  const reference = await metadata.json() as { asset: { url: string }; snapshotVersion: number };
  expect(reference.asset.url).toContain("kind=persona");
  const head = await handler(apiReq(reference.asset.url, { method: "HEAD" }));
  expect(head.status).toBe(200);
  expect(head.headers.get("cache-control")).toBe("no-store");
  expect(head.headers.get("content-length")).toBe(String(Buffer.from(PNG, "base64").length));
  expect(await head.text()).toBe("");
  expect((await handler(apiReq(`/api/chats/portrait?id=${chat.id}&kind=persona&v=${reference.snapshotVersion + 1}`))).status).toBe(409);
  expect((await post("/api/library/lock", {})).status).toBe(200);
  expect((await handler(apiReq(reference.asset.url))).status).toBe(423);
});

test("a large frozen persona portrait resolves its own blob without loading unrelated authored text", async () => {
  const { store, settings, handler, post } = await chatRouteRig();
  await store.save(vera);
  const bytes = Buffer.concat([Buffer.from(PNG, "base64"), Buffer.alloc(20_000)]);
  await store.save({ schemaVersion: CANONICAL_SCHEMA_VERSION, kind: "persona", id: "chi", body: { name: "Chi", content: "unrelated prose ".repeat(50_000), media: { portrait: { role: "portrait", ref: `data:image/png;base64,${bytes.toString("base64")}`, mime: "image/png" } } } });
  await settings.update({ "persona.default": "chi" });
  const chat = await (await post("/api/chats/start", { characterId: "vera" })).json() as { id: string };
  const metadata = await (await handler(apiReq(`/api/chats/portrait-ref?id=${chat.id}&kind=persona`))).json() as { asset: { sha: string } };
  expect(metadata.asset.sha).toMatch(/^[a-f0-9]{64}$/);
  const response = await handler(apiReq(`/api/chats/portrait?id=${chat.id}&kind=persona`));
  expect(response.status).toBe(200);
  expect(new Uint8Array(await response.arrayBuffer())).toEqual(new Uint8Array(bytes));
});
