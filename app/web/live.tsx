"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { Room } from "livekit-client";
import { Artwork } from "./presentation";
import { Icon } from "./icons";
import { api } from "./api";
import { ActionForm, Member, useData, useToken } from "./ui";

type Listing = {
  id: string;
  title: string;
  host: { name: string; avatar?: string };
  mode: "voice" | "video";
  viewers: number;
};
type Session = { roomName: string; listing: Listing };
type HostAccess = {
  eligible: boolean;
  canRequest: boolean;
  request?: { status: string };
};

function LiveDirectory({ version }: { version: number }) {
  const [retry, setRetry] = useState(0);
  const [filter, setFilter] = useState<"all" | Listing["mode"]>("all");
  const result = useData<{ rooms: Listing[] }>("/live/rooms", version + retry);
  const loading = !result || result.version !== version + retry;
  const rooms = result?.value?.rooms || [];
  const visible = rooms.filter(
    (item) => filter === "all" || item.mode === filter,
  );
  return (
    <section className="live-directory" aria-labelledby="live-directory-title">
      <div className="live-section-heading">
        <div>
          <h2 id="live-directory-title">Live now</h2>
          {rooms.length > 0 && (
            <span className="live-count">{rooms.length} on air</span>
          )}
        </div>
        <button
          className="live-refresh"
          aria-label="Refresh live rooms"
          disabled={loading}
          onClick={() => setRetry((n) => n + 1)}
        >
          <Icon name="refresh" size={17} />
        </button>
      </div>
      <div className="live-filters" role="group" aria-label="Filter live rooms">
        {(
          [
            ["all", "All"],
            ["video", "Video"],
            ["voice", "Voice"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            aria-pressed={filter === value}
            onClick={() => setFilter(value)}
          >
            {value !== "all" && (
              <Icon name={value === "video" ? "live" : "mic"} size={16} />
            )}
            {label}
          </button>
        ))}
      </div>
      {!result ? (
        <div className="live-directory-state" role="status">
          <span className="live-orbit">
            <Icon name="broadcast" size={34} />
          </span>
          <p>Finding live rooms…</p>
        </div>
      ) : result.error ? (
        <div className="live-directory-state live-directory-error">
          <span className="live-orbit">
            <Icon name="broadcast" size={34} />
          </span>
          <h3>Live rooms couldn’t load</h3>
          <p role="alert">{result.error.message}</p>
          <button
            className="live-secondary"
            onClick={() => setRetry((n) => n + 1)}
          >
            <Icon name="refresh" size={16} />
            Try again
          </button>
        </div>
      ) : visible.length ? (
        <div className="live-room-grid" aria-busy={loading}>
          {visible.map((listing) => (
            <Link
              className="live-room-card"
              key={listing.id}
              href={"/live/" + listing.id}
            >
              <div className="live-room-preview">
                <div className="live-room-badges">
                  <span className="live-on-air">
                    <span />
                    LIVE
                  </span>
                  <span className="live-viewers">
                    <Icon name="eye" size={14} />
                    {listing.viewers} <span className="sr-only">watching</span>
                  </span>
                </div>
                <Artwork
                  className="live-host-portrait"
                  src={listing.host.avatar}
                  initial={listing.host.name?.[0]}
                  icon="user"
                />
                <span className="live-room-mode">
                  <Icon
                    name={listing.mode === "video" ? "live" : "mic"}
                    size={14}
                  />
                  {listing.mode === "video" ? "Video live" : "Voice room"}
                </span>
              </div>
              <div className="live-room-copy">
                <h3>{listing.title}</h3>
                <p>{listing.host.name}</p>
                <span className="live-room-watch">
                  {listing.mode === "video"
                    ? "Watch live"
                    : "Join conversation"}
                  <Icon name="arrow" size={17} />
                </span>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <div className="live-directory-state">
          <span className="live-orbit">
            <Icon name="broadcast" size={34} />
          </span>
          <h3>
            {rooms.length
              ? `No ${filter} rooms right now`
              : "No one is live right now"}
          </h3>
          <p>
            {rooms.length
              ? "Try another filter to see who’s live."
              : "When creators and organisers go live, you’ll find their broadcasts right here."}
          </p>
          <button
            className="live-secondary"
            disabled={loading}
            onClick={() =>
              rooms.length ? setFilter("all") : setRetry((n) => n + 1)
            }
          >
            <Icon name={rooms.length ? "broadcast" : "refresh"} size={16} />
            {rooms.length
              ? "Show all rooms"
              : loading
                ? "Refreshing…"
                : "Refresh rooms"}
          </button>
          {!rooms.length && (
            <span className="live-empty-note">
              The next moment could be yours.
            </span>
          )}
        </div>
      )}
    </section>
  );
}

function HostStudio({
  version,
  refresh,
  join,
}: {
  version: number;
  refresh: () => void;
  join: (form: FormData) => Promise<void>;
}) {
  const token = useToken();
  const [retry, setRetry] = useState(0);
  const access = useData<HostAccess>(
    token ? "/live/host-access/me" : null,
    version + retry,
  );
  return (
    <aside
      className="live-studio"
      id="live-studio"
      tabIndex={-1}
      aria-labelledby="live-studio-title"
    >
      <div className="live-studio-intro">
        <span className="live-studio-mark">
          <Icon name="broadcast" size={27} />
        </span>
        <span className="live-studio-eyebrow">YOUR STAGE</span>
        <h2 id="live-studio-title">Go live</h2>
        <p>
          Share what’s happening.
          <br />
          Bring your community closer.
        </p>
        <div className="live-studio-formats">
          <span>
            <Icon name="live" size={15} />
            Video
          </span>
          <span>
            <Icon name="mic" size={15} />
            Voice
          </span>
        </div>
      </div>
      <div className="live-studio-body">
        {!token ? (
          <div className="live-host-notice">
            <h3>Your people are here.</h3>
            <p>Sign in to check your hosting access and start a live room.</p>
            <Link className="web-cta" href="/auth/login?next=%2Flive">
              Log in to go live
              <Icon name="arrow" size={16} />
            </Link>
          </div>
        ) : !access ? (
          <p className="live-host-loading" role="status">
            Checking hosting access…
          </p>
        ) : access.error ? (
          <div className="live-host-notice">
            <span className="live-host-status">
              <Icon name="clock" size={15} />
              Hosting unavailable
            </span>
            <p role="alert">
              {access.error.status === 404
                ? "Hosting access is currently unavailable. You can still watch live rooms."
                : access.error.message}
            </p>
            <button
              className="live-secondary"
              onClick={() => setRetry((n) => n + 1)}
            >
              <Icon name="refresh" size={16} />
              Try again
            </button>
          </div>
        ) : access.value?.eligible ? (
          <ActionForm label="Start broadcast" icon="broadcast" submit={join}>
            <label>
              Room title
              <input
                name="title"
                placeholder="What’s your live about?"
                required
                maxLength={80}
              />
            </label>
            <fieldset className="live-mode-picker">
              <legend>How do you want to go live?</legend>
              <div>
                <label>
                  <input
                    type="radio"
                    name="mode"
                    value="video"
                    defaultChecked
                  />
                  <span>
                    <Icon name="live" size={20} />
                    Video<small>Camera & mic</small>
                  </span>
                </label>
                <label>
                  <input type="radio" name="mode" value="voice" />
                  <span>
                    <Icon name="mic" size={20} />
                    Voice<small>Just your voice</small>
                  </span>
                </label>
              </div>
            </fieldset>
          </ActionForm>
        ) : access.value?.canRequest ? (
          <div className="live-host-notice">
            <p>
              Ready to host? Request access to start your own video or voice
              room.
            </p>
            <ActionForm
              label="Request hosting access"
              icon="broadcast"
              success="Request submitted."
              submit={async (form) => {
                await api("/live/host-requests", "POST", {
                  reason: String(form.get("reason") || "").trim(),
                });
                refresh();
              }}
            >
              <label>
                What would you like to share?
                <textarea
                  name="reason"
                  required
                  minLength={20}
                  maxLength={1000}
                  rows={3}
                  aria-describedby="live-reason-hint"
                />
                <small id="live-reason-hint" className="web-muted">
                  Tell us in 20–1,000 characters.
                </small>
              </label>
            </ActionForm>
          </div>
        ) : (
          <div className="live-host-notice">
            <span className="live-host-status">
              <Icon name="clock" size={15} />
              {access.value?.request?.status === "PENDING"
                ? "Request pending"
                : "Hosting access"}
            </span>
            <p>
              {access.value?.request
                ? access.value.request.status === "PENDING"
                  ? "Your request is being reviewed. In the meantime, explore live rooms and join the conversation."
                  : "Host request: " +
                    access.value.request.status
                      .toLowerCase()
                      .replaceAll("_", " ")
                : "Hosting is currently unavailable for this account. You can still join live rooms."}
            </p>
          </div>
        )}
      </div>
    </aside>
  );
}

export function Live({ id }: { id?: string }) {
  const [hosting, setHosting] = useState(false);
  const media = useRef<HTMLDivElement>(null),
    room = useRef<Room | null>(null),
    hostId = useRef<string | null>(null),
    operation = useRef(0);
  const [joined, setJoined] = useState<Listing | null>(null),
    [status, setStatus] = useState(""),
    [revision, refresh] = useState(0);
  async function disconnect() {
    operation.current++;
    const active = room.current;
    room.current = null;
    const host = hostId.current;
    hostId.current = null;
    await active?.disconnect();
    media.current?.replaceChildren();
    if (host) await api("/live/rooms/" + host, "DELETE");
  }
  useEffect(
    () => () => {
      void disconnect().catch(() => {});
    },
    [],
  );
  useEffect(() => {
    if (!joined || !hostId.current) return;
    const timer = setInterval(() => {
      void api("/live/rooms/" + joined.id + "/heartbeat", "POST").catch((e) =>
        setStatus(e.message),
      );
    }, 15000);
    return () => clearInterval(timer);
  }, [joined]);
  async function join(f?: FormData) {
    const current = ++operation.current;
    const host = !!f;
    const session = host
      ? await api<Session>("/live/rooms", "POST", {
          title: f.get("title"),
          mode: f.get("mode"),
          chatEnabled: true,
        })
      : await api<Session>("/live/rooms/" + id + "/watch", "POST");
    if (current !== operation.current) {
      if (host) await api("/live/rooms/" + session.listing.id, "DELETE");
      return;
    }
    if (host) hostId.current = session.listing.id;
    try {
      const [{ Room, RoomEvent }, credentials] = await Promise.all([
        import("livekit-client"),
        api<{ serverUrl: string; participantToken: string }>(
          "/live/token",
          "POST",
          { roomName: session.roomName },
        ),
      ]);
      if (current !== operation.current) return;
      const active = new Room();
      room.current = active;
      active.on(RoomEvent.TrackSubscribed, (track) => {
        media.current?.append(track.attach());
      });
      active.on(RoomEvent.TrackUnsubscribed, (track) =>
        track.detach().forEach((el) => el.remove()),
      );
      await active.connect(credentials.serverUrl, credentials.participantToken);
      if (current !== operation.current) {
        await active.disconnect();
        return;
      }
      await active.startAudio();
      if (host) {
        await active.localParticipant.setMicrophoneEnabled(true);
        if (session.listing.mode === "video") {
          const camera = await active.localParticipant.setCameraEnabled(true);
          const preview = camera?.track?.attach();
          if (preview) {
            preview.muted = true;
            media.current?.append(preview);
          }
        }
      }
      if (current === operation.current) {
        setHosting(host);
        setJoined(session.listing);
      }
    } catch (e) {
      await disconnect();
      throw e;
    }
  }
  return (
    <div className="live-space">
      <header className="live-page-header">
        <div>
          {id && (
            <Link className="live-back" href="/live">
              <Icon name="back" size={16} />
              Back to Live
            </Link>
          )}
          <h1>
            Live
            <span className="live-title-dot" />
          </h1>
          <p>Real people. Real moments. Right now.</p>
        </div>
        {!id && !joined && (
          <button
            className="web-cta live-start-link"
            onClick={() => {
              const studio = document.getElementById("live-studio");
              studio?.scrollIntoView({ block: "center" });
              studio?.focus({ preventScroll: true });
            }}
          >
            <Icon name="broadcast" size={19} />
            Go live
          </button>
        )}
      </header>
      <div ref={media} className="web-stream live-stage" hidden={!joined} />
      {status && <p role="status">{status}</p>}
      {joined ? (
        <section className="live-active-room">
          {joined.mode === "voice" && (
            <div className="live-audio-stage">
              <span className="live-orbit">
                <Icon name="mic" size={34} />
              </span>
              <p>{joined.host.name} · Voice room</p>
            </div>
          )}
          <div className="live-active-heading">
            <div>
              <span className="live-on-air">
                <span />
                LIVE
              </span>
              <h2>{joined.title}</h2>
              <p>
                {hosting
                  ? "You’re broadcasting"
                  : "Hosted by " + joined.host.name}
              </p>
            </div>
            <ActionForm
              label={hosting ? "End broadcast" : "Leave room"}
              submit={async () => {
                await disconnect();
                setJoined(null);
                setStatus("");
                refresh((v) => v + 1);
              }}
            />
          </div>
        </section>
      ) : id ? (
        <section className="live-entry">
          <span className="live-orbit">
            <Icon name="broadcast" size={34} />
          </span>
          <h2>Join the moment</h2>
          <p>Step into the room and see what’s happening live.</p>
          <Member>
            <ActionForm
              label="Join live room"
              icon="broadcast"
              submit={() => join()}
            />
          </Member>
        </section>
      ) : (
        <div className="live-columns">
          <LiveDirectory version={revision} />
          <HostStudio
            version={revision}
            refresh={() => refresh((n) => n + 1)}
            join={join}
          />
        </div>
      )}
    </div>
  );
}
