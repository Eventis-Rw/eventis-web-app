import { PageIntro, ActionTile } from "@/app/web/presentation";

export default function About() {
  return (
    <article className="web-sequence">
      <PageIntro title="About Eventis" art="concert" />
      <section className="web-panel">
        <p>
          Eventis brings events, organisers and communities together. Discover
          what’s on, keep the events you like, and connect with people through
          chat, FindLove and live rooms.
        </p>
      </section>
      <div className="tile-grid">
        <ActionTile title="Discover events" icon="compass" href="/" />
        <ActionTile title="Help & support" icon="chat" href="/help" />
      </div>
    </article>
  );
}
