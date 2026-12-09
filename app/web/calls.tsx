"use client";
import {
  createContext,
  type ReactNode,
  useContext,
  useEffectEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import type { Socket } from "socket.io-client";
import { api } from "./api";
import { useToken } from "./ui";
type Kind = "VOICE" | "VIDEO";
type Call = { id: string; conversationId: string; type: Kind; status: string };
type Signal = {
  type: string;
  candidate?: RTCIceCandidateInit;
  description?: RTCSessionDescriptionInit;
};
const Calls = createContext<{
  start: (conversationId: string, type: Kind) => Promise<void>;
} | null>(null);
export const useCalls = () => useContext(Calls);
export function CallsProvider({ children }: { children: ReactNode }) {
  const token = useToken();
  const current = useRef<Call | null>(null),
    incoming = useRef(false),
    socket = useRef<Socket | null>(null),
    peer = useRef<RTCPeerConnection | null>(null),
    stream = useRef<MediaStream | null>(null),
    remote = useRef<HTMLVideoElement>(null),
    pending = useRef<Signal[]>([]);
  const [view, setView] = useState<(Call & { incoming: boolean }) | null>(null),
    [error, setError] = useState(""),
    [muted, setMuted] = useState(false);
  function present(call: Call) {
    current.current = call;
    setView({ ...call, incoming: incoming.current });
  }
  function clear() {
    current.current = null;
    pending.current = [];
    peer.current?.close();
    peer.current = null;
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
    if (remote.current) remote.current.srcObject = null;
    setView(null);
    setMuted(false);
  }
  function send(callId: string, signal: Signal) {
    socket.current?.emit("chat:call:signal", { callId, signal });
  }
  async function handleSignal(id: string, signal: Signal) {
    if (id !== current.current?.id) return;
    const pc = peer.current;
    if (!pc) {
      pending.current.push(signal);
      return;
    }
    if (
      signal.type === "request_offer" &&
      !incoming.current &&
      pc.localDescription
    ) {
      send(id, { type: "offer", description: pc.localDescription.toJSON() });
      return;
    }
    if (signal.type === "candidate" && signal.candidate) {
      if (!pc.remoteDescription) pending.current.push(signal);
      else await pc.addIceCandidate(signal.candidate);
      return;
    }
    if (!signal.description || pc.remoteDescription) return;
    await pc.setRemoteDescription(signal.description);
    if (signal.type === "offer") {
      await pc.setLocalDescription(await pc.createAnswer());
      send(id, { type: "answer", description: pc.localDescription!.toJSON() });
    }
    for (const queued of pending.current.splice(0))
      await handleSignal(id, queued);
  }
  async function prepare(call: Call) {
    const media = await navigator.mediaDevices.getUserMedia({
      audio: true,
      video: call.type === "VIDEO",
    });
    if (current.current?.id !== call.id) {
      media.getTracks().forEach((t) => t.stop());
      return;
    }
    stream.current = media;
    const { iceServers } = await api<{ iceServers: RTCIceServer[] }>(
      "/chat/calls/ice-servers",
    );
    if (current.current?.id !== call.id) return;
    const pc = new RTCPeerConnection({ iceServers });
    peer.current = pc;
    media.getTracks().forEach((track) => pc.addTrack(track, media));
    pc.onicecandidate = (e) => {
      if (e.candidate)
        send(call.id, { type: "candidate", candidate: e.candidate.toJSON() });
    };
    pc.ontrack = (e) => {
      if (remote.current)
        remote.current.srcObject = e.streams[0] ?? new MediaStream([e.track]);
    };
    if (!incoming.current) {
      await pc.setLocalDescription(await pc.createOffer());
      send(call.id, {
        type: "offer",
        description: pc.localDescription!.toJSON(),
      });
    }
    for (const queued of pending.current.splice(0))
      await handleSignal(call.id, queued);
  }
  const receiveSignal = useEffectEvent(handleSignal);
  useEffect(() => {
    if (!token) return;
    let alive = true;
    let connection: Socket | undefined;
    import("socket.io-client").then(({ io }) => {
      if (!alive) return;
      connection = io(
        process.env.NEXT_PUBLIC_EVENTIS_API_URL ||
          "https://eventis-api.brother-1.hubfly.app",
        { transports: ["websocket"], auth: { token } },
      );
      socket.current = connection;
      connection.on("chat:call:incoming", (c: Call) => {
        if (current.current) return;
        incoming.current = true;
        setError("");
        present(c);
      });
      connection.on(
        "chat:call:signal",
        (p: { callId: string; signal: Signal }) => {
          void receiveSignal(p.callId, p.signal).catch((e) =>
            setError(e.message),
          );
        },
      );
      connection.on("chat:call:updated", (c: Call) => {
        if (c.id !== current.current?.id) return;
        if (["REJECTED", "CANCELLED", "MISSED", "ENDED"].includes(c.status))
          clear();
        else {
          present(c);
          const desc = peer.current?.localDescription;
          if (!incoming.current && c.status === "ACCEPTED" && desc)
            send(c.id, { type: "offer", description: desc.toJSON() });
        }
      });
    });
    return () => {
      alive = false;
      connection?.disconnect();
      socket.current = null;
      clear();
    };
  }, [token]);
  async function end(status: string) {
    const call = current.current;
    if (!call) return;
    try {
      await api("/chat/calls/" + call.id, "PATCH", { status });
    } finally {
      clear();
    }
  }
  async function start(conversationId: string, type: Kind) {
    if (current.current) throw new Error("Finish your current call first.");
    if (!socket.current?.connected)
      throw new Error("Connecting to calls. Try again in a moment.");
    const call = await api<Call>("/chat/calls", "POST", {
      conversationId,
      type,
    });
    incoming.current = false;
    setError("");
    present(call);
    try {
      await prepare(call);
    } catch (e) {
      await end("CANCELLED");
      throw e;
    }
  }
  return (
    <Calls.Provider value={{ start }}>
      {children}
      {view && (
        <aside role="dialog" aria-label="Eventis call" className="web-call">
          <h2>
            {view.incoming && view.status !== "ACCEPTED" ? "Incoming " : ""}
            {view.type === "VIDEO" ? "Video call" : "Voice call"}
          </h2>
          <p>{view.status.toLowerCase()}</p>
          <video autoPlay playsInline ref={remote} />
          {error && <p role="alert">{error}</p>}
          <div className="web-actions">
            {view.incoming && view.status !== "ACCEPTED" ? (
              <button
                onClick={async () => {
                  try {
                    await prepare(view);
                    await api("/chat/calls/" + view.id, "PATCH", {
                      status: "ACCEPTED",
                    });
                    send(view.id, { type: "request_offer" });
                  } catch (e) {
                    setError((e as Error).message);
                    await end("REJECTED");
                  }
                }}
              >
                Answer
              </button>
            ) : (
              <button
                onClick={() => {
                  stream.current
                    ?.getAudioTracks()
                    .forEach((t) => (t.enabled = muted));
                  setMuted(!muted);
                }}
              >
                {muted ? "Unmute" : "Mute"}
              </button>
            )}
            <button
              onClick={() =>
                void end(
                  view.status === "ACCEPTED"
                    ? "ENDED"
                    : incoming.current
                      ? "REJECTED"
                      : "CANCELLED",
                ).catch((e) => setError(e.message))
              }
            >
              Hang up
            </button>
          </div>
        </aside>
      )}
    </Calls.Provider>
  );
}
