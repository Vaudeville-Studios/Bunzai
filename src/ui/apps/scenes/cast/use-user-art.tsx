/** Stable user avatars follow the message's persona stamp and the scene's frozen cast identity. */
import { useMemo, type JSX } from "react";
import type { AppContext } from "../../../app-contract";
import type { OpenScene } from "../../../../studio/scenes";
import { SceneArt } from "../../../_shared/scene-art";
import type { Message } from "../../../../stage/contracts/chat-store";

export function useUserArt(ctx: AppContext, scene: OpenScene | null, personaName: string): (name: string, persona: Message["persona"]) => JSX.Element {
  const chatId = scene?.chat.id;
  const version = scene?.chat.snapshotVersion ?? 0;
  const personaId = scene?.chat.cast.persona?.id;
  return useMemo(() => {
    const arts = new Map<string, JSX.Element>();
    return (name, persona) => {
      const key = JSON.stringify([persona === undefined ? "legacy" : persona === null ? "none" : "stamped", persona?.id, name]);
      let art = arts.get(key);
      if (!art) arts.set(key, (art = <div className="por">{chatId && personaId && (persona === undefined ? name === personaName : persona?.id === personaId)
        ? <SceneArt ctx={ctx} chatId={chatId} pieceId={personaId} kind="persona" snapshotVersion={version} hasArt name={name} />
        : <span className="ini">{name.charAt(0).toUpperCase()}</span>}</div>));
      return art;
    };
  }, [ctx, chatId, version, personaId, personaName]);
}
