/** Memory snapshot reads over the owning chat records, without copying unselected payloads. */
import type { CastSnapshotCodec, ChatStore } from "../../contracts/chat-store";
import type { ChatRecord } from "./chat-records";

export function snapshotMethods(chats: ReadonlyMap<string, ChatRecord>, codec: CastSnapshotCodec): Pick<ChatStore, "castSnapshot" | "castSnapshotVersioned" | "lightCastSnapshot" | "castPortraitRef"> {
  return {
    async castSnapshot(chatId) {
      const record = chats.get(chatId);
      return record && record.deletedAt === null ? codec.assemble(structuredClone(record.snapshotParts)) : null;
    },
    async castSnapshotVersioned(chatId) {
      const record = chats.get(chatId);
      return record && record.deletedAt === null
        ? { snapshot: codec.assemble(structuredClone(record.snapshotParts)), snapshotVersion: record.chat.snapshotVersion }
        : null;
    },
    async lightCastSnapshot(chatId) {
      const record = chats.get(chatId);
      return record && record.deletedAt === null
        ? { snapshot: codec.light(record.snapshotParts), snapshotVersion: record.chat.snapshotVersion }
        : null;
    },
    async castPortraitRef(chatId, member = "character") {
      const record = chats.get(chatId);
      if (!record || record.deletedAt !== null) return null;
      if (member === "persona") {
        const parts = record.snapshotParts.filter((part) => codec.personaPortraitParts.includes(part.name));
        for (const part of parts) {
          const expected = codec.portraitBlobKeys(part);
          if (part.blobs.length !== expected.length || new Set(part.blobs.map((blob) => blob.key)).size !== expected.length || part.blobs.some((blob) => !expected.includes(blob.key))) throw new Error("persona portrait blob topology is corrupt");
        }
        const portrait = codec.personaPortrait(parts);
        if (portrait.ref) {
          const ref = portrait.ref;
          const payload = parts.flatMap((part) => part.blobs).find((blob) => blob.key === ref.sha)?.payload;
          if (payload?.kind !== "bytes" || payload.bytes.byteLength > codec.portraitContentBytes) throw new Error("persona portrait payload is missing or exceeds its read limit");
          portrait.content = { bytes: payload.bytes.slice(), sha: ref.sha, mime: ref.mime };
        }
        return { snapshotVersion: record.chat.snapshotVersion, ...portrait, liveCardFallback: record.chat.snapshotVersion === 0 };
      }
      const art = record.snapshotParts.find((part) => part.name === "art/character");
      if (record.chat.snapshotVersion > 0 && !art) throw new Error("frozen portrait metadata part is missing");
      return { snapshotVersion: record.chat.snapshotVersion, ref: codec.portraitReference(art ?? null), liveCardFallback: record.chat.snapshotVersion === 0 };
    },
  };
}
