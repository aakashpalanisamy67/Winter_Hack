import { Link } from "react-router-dom";
import {
  Gift,
  ArrowRight,
  Users,
  Shuffle,
  ShieldCheck,
  Plus,
  Ticket,
  Snowflake,
  LockKeyhole,
  HeartHandshake,
} from "lucide-react";
import Present from "./Present";
export function Brand() {
  return (
    <Link className="brand" to="/">
      <Gift size={33} strokeWidth={2.3} />
      Secret Santa, Sorted
    </Link>
  );
}
export function Home() {
  return (
    <div role="main">
      <section className="hero wrap">
        <div>
          <div className="eyebrow flex items-center gap-2">
            <Snowflake size={18} /> Gift exchange planner
          </div>
          <h1>
            Secret Santa,
            <br />
            <em>Sorted.</em>
          </h1>
          <p>
            Invite your group, draw names privately, and share wishlists. Plan
            one gift exchange, even when everyone lives miles apart.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link className="btn" to="/create">
              <Plus />
              Create an Event
            </Link>
            <Link className="btn outline" to="/join">
              <Ticket />
              Join an Event
            </Link>
          </div>
          <small className="flex gap-2 items-center mt-6">
            <ShieldCheck size={18} /> Only you can reveal your recipient.
          </small>
        </div>
        <Present />
      </section>
      {[
        [
          [
            "Create your event",
            "Set a budget, pick a date, and invite your favorite people.",
            Users,
          ],
          [
            "Draw names",
            "Add pairing rules and let everyone reveal their own match.",
            Shuffle,
          ],
          [
            "Exchange gifts",
            "Share wishlist ideas and track gifts all the way to delivery.",
            Gift,
          ],
        ],
        [
          [
            "Private wishlists",
            "Only you and your assigned giver can read your list.",
            LockKeyhole,
          ],
          [
            "Flexible pairings",
            "Keep selected pairs apart with one-way or mutual rules.",
            Shuffle,
          ],
          [
            "Last-minute changes",
            "If someone leaves, we try to preserve the matches already seen.",
            HeartHandshake,
          ],
        ],
      ].map((cards, i) => (
        <section key={i} className="band" id={i ? "features" : "how"}>
          <div className="wrap">
            <h2>{i ? "Built for real groups" : "How it works"}</h2>
            <div className="grid md:grid-cols-3 gap-6">
              {cards.map(([title, desc, Icon], j) => (
                <article key={String(title)}>
                  <span className="badge">
                    <Icon size={28} />
                  </span>
                  {!i && <b>0{j + 1}</b>}
                  <h3>{String(title)}</h3>
                  <p>{String(desc)}</p>
                </article>
              ))}
            </div>
          </div>
        </section>
      ))}
      <section className="band" id="privacy">
        <div className="wrap text-center">
          <h2>Keep the surprise a secret</h2>
          <p className="mx-auto mb-7 max-w-xl">
            Even organizers only see their own match. They can follow group
            progress without seeing who’s giving to whom.
          </p>
          <Link className="btn" to="/create">
            Get Started <ArrowRight />
          </Link>
        </div>
      </section>
    </div>
  );
}
