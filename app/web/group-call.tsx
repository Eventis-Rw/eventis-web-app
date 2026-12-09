"use client";
import { useEffect, useRef, useState } from "react";
import type { Room } from "livekit-client";
import {
  formatGroupCallInvite,
  makeGroupCallRoomName,
  type GroupCallInvite,
} from "../lib/group-call-invite";
import { api } from "./api";
import { ActionForm } from "./ui";
export function GroupCall({
  id,
  invite,
}: {
  id: string;
  invite?: GroupCallInvite;
}) {
  const media = useRef<HTMLDivElement>(null),
    room = useRef<Room | null>(null),
    generation = useRef(0);
  const [joined, setJoined] = useState(false);
  useEffect(
    () => () => {
      generation.current++;
      void room.current?.disconnect();
    },
    [],
  );
  async function enter(type: "VOICE" | "VIDEO") {
    const version = ++generation.current;
    const roomName = invite?.roomName || makeGroupCallRoomName(id, type);
    const [sdk, credentials] = await Promise.all([
      import("livekit-client"),
      api<{ serverUrl: string; participantToken: string }>(
        "/chat/calls/group-token",
        "POST",
        { roomName, conversationId: id },
      ),
    ]);
    if (version !== generation.current) return;
    const active = new sdk.Room();
    room.current = active;
    active.on(sdk.RoomEvent.TrackSubscribed, (track) =>
      media.current?.append(track.attach()),
    );
    active.on(sdk.RoomEvent.TrackUnsubscribed, (track) =>
      track.detach().forEach((el) => el.remove()),
    );
    try {
      await active.connect(credentials.serverUrl, credentials.participantToken);
      if (version !== generation.current) {
        await active.disconnect();
        return;
      }
      await active.startAudio();
      await active.localParticipant.setMicrophoneEnabled(true);
      if (type === "VIDEO")
        await active.localParticipant.setCameraEnabled(true);
      if (!invite)
        await api("/chat/conversations/" + id + "/messages", "POST", {
          content: formatGroupCallInvite(type, roomName),
          clientMessageId: crypto.randomUUID(),
        });
      setJoined(true);
    } catch (e) {
      await active.disconnect();
      room.current = null;
      throw e;
    }
  }
  return (
    <>
      <div className="web-stream" ref={media} />
      {joined ? (
        <ActionForm
          label="Leave group call"
          submit={async () => {
            await room.current?.disconnect();
            room.current = null;
            media.current?.replaceChildren();
            setJoined(false);
          }}
        />
      ) : (
        <ActionForm
          label={invite ? "Join group call" : "Start group call"}
          submit={async (f) =>
            enter(
              invite?.type || (f.get("type") === "VIDEO" ? "VIDEO" : "VOICE"),
            )
          }
        >
          {!invite && (
            <label>
              Call mode
              <select name="type">
                <option value="VOICE">Voice</option>
                <option value="VIDEO">Video</option>
              </select>
            </label>
          )}
        </ActionForm>
      )}
    </>
  );
}
