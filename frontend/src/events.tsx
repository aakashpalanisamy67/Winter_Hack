import {
  useEffect,
  useState,
  useRef,
  useCallback,
  type ReactNode,
} from "react";
import { Link, useNavigate, useParams, useLocation } from "react-router-dom";
import { api, ApiError, createEvent } from "./service";
type Values = Record<string, string>;
type Wish = { items: Values[]; details: Values };
type EventData = {
  id: string;
  owner: string;
  title: string;
  description: string;
  minimum: string;
  maximum: string;
  currency: string;
  capacity: string;
  deadline: string;
  date: string;
  code: string;
  count: number;
  status: string;
  notice: string;
  gift: string;
  revision: number;
  admin: boolean;
  manuallyClosed?: boolean;
  people: Values[];
  rules: Values[];
  summary: Record<string, number>;
  wish: Wish;
  assignmentVersion: number;
  match?: { name: string; wish: Wish; assignmentVersion: number };
};
export function useLoad<T>(path: string, invite?: string) {
  const [data, set] = useState<T>(),
    [error, fail] = useState(""),
    generation = useRef(0);
  const reload = useCallback(async () => {
    const current = ++generation.current;
    try {
      const fresh: T = invite
        ? await api(path, "POST", { code: invite })
        : await api(path);
      if (generation.current === current) {
        set(fresh);
        fail("");
      }
      return fresh;
    } catch (e) {
      if (generation.current === current) {
        set(undefined);
        fail((e as Error).message);
      }
      return undefined;
    }
  }, [path, invite]);
  useEffect(() => {
    void reload();
    return () => {
      generation.current++;
    };
  }, [reload]);
  return {
    data,
    reload,
    pending: error ? (
      <div role="alert">
        {error} <button onClick={() => void reload()}>Retry</button>
      </div>
    ) : (
      <p role="status">Loading…</p>
    ),
  };
}
export function Form({
  children,
  submit,
  label,
  confirm,
  success,
}: {
  children?: ReactNode;
  submit: (v: Values) => Promise<unknown>;
  label: string;
  confirm?: string;
  success?: string;
}) {
  const [busy, set] = useState(false),
    [message, show] = useState(""),
    pending = useRef(false),
    modal = useRef<HTMLDialogElement>(null);
  async function run(form: HTMLFormElement) {
    if (pending.current) return;
    pending.current = true;
    set(true);
    show("");
    try {
      await submit(Object.fromEntries(new FormData(form)) as Values);
      show(success || "");
    } catch (e) {
      show((e as Error).message);
    } finally {
      pending.current = false;
      set(false);
    }
  }
  return (
    <form
      inert={busy}
      onClickCapture={() => show("")}
      onChange={() => show("")}
      onSubmit={(e) => {
        e.preventDefault();
        if (confirm) modal.current?.showModal();
        else run(e.currentTarget);
      }}
    >
      {children}
      <button disabled={busy} className={confirm ? "error" : "btn dark"}>
        {busy ? "Working…" : label}
      </button>
      {message && (
        <span role="status" className={message === success ? "" : "error"}>
          {message}
        </span>
      )}
      {confirm && (
        <dialog ref={modal} aria-label={label}>
          <h3>{label}?</h3>
          <p>{confirm}</p>
          <div className="row mt-5">
            <button type="button" onClick={() => modal.current?.close()}>
              Cancel
            </button>
            <button
              type="button"
              className="btn"
              onClick={(e) => {
                modal.current?.close();
                run(e.currentTarget.form!);
              }}
            >
              Confirm
            </button>
          </div>
        </dialog>
      )}
    </form>
  );
}
export function Field({
  name,
  label,
  value = "",
  type = "text",
  optional = false,
  max = 120,
  min,
  choices,
  autoComplete,
  minLength,
  onInput,
}: {
  name: string;
  label: string;
  value?: string;
  type?: string;
  optional?: boolean;
  max?: number;
  min?: number;
  choices?: string[];
  autoComplete?: string;
  minLength?: number;
  onInput?: (value: string) => void;
}) {
  const props = { name, defaultValue: value, required: !optional };
  return (
    <label>
      {label}
      {!optional && <span className="required" aria-hidden="true" />}
      {choices ? (
        <select {...props}>
          {choices.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      ) : type === "area" ? (
        <textarea {...props} maxLength={max} />
      ) : (
        <input
          {...props}
          autoComplete={autoComplete}
          type={type}
          minLength={minLength}
          onInput={
            onInput ? (event) => onInput(event.currentTarget.value) : undefined
          }
          maxLength={max}
          min={min ?? (type === "number" ? 0 : undefined)}
          max={type === "number" ? max : undefined}
          step={type === "number" && min !== 2 ? "0.01" : undefined}
        />
      )}
    </label>
  );
}
function EventForm({
  event,
  submit,
}: {
  event?: EventData;
  submit: (v: Values) => Promise<unknown>;
}) {
  return (
    <Form
      label={event ? "Save event" : "Create event"}
      success={event ? "Event updated" : undefined}
      submit={submit}
    >
      <small>* Required fields</small>
      <Field name="title" label="Event name" value={event?.title} max={80} />
      <Field
        name="description"
        type="area"
        label="Description (optional)"
        value={event?.description}
        max={600}
        optional
      />
      <div className="grid sm:grid-cols-2 gap-4">
        <Field
          name="minimum"
          label="Minimum budget"
          type="number"
          value={event?.minimum || "10"}
          max={100000}
        />
        <Field
          name="maximum"
          label="Maximum budget"
          type="number"
          value={event?.maximum || "30"}
          max={100000}
        />
        <Field
          name="currency"
          label="Currency"
          choices={["USD", "EUR", "GBP", "CAD", "AUD", "INR", "NZD"]}
          value={event?.currency || "USD"}
        />
        <Field
          name="capacity"
          label="Participant limit"
          type="number"
          min={2}
          max={50}
          value={event?.capacity || "12"}
        />
        <Field
          name="deadline"
          label="Registration deadline (UTC)"
          type="date"
          value={event?.deadline}
        />
        <Field
          name="date"
          label="Gift exchange date"
          type="date"
          value={event?.date}
        />
      </div>
    </Form>
  );
}
export function Create() {
  const go = useNavigate();
  return (
    <>
      <h2>Create an event</h2>
      <section className="panel">
        <p>
          As organizer, you’ll also take part in the draw. Your display name
          defaults to the part of your email before @. You can change it in My
          profile.
        </p>
        <EventForm
          submit={async (v) => go("/event/" + (await createEvent(v)))}
        />
      </section>
    </>
  );
}
function Info({ e }: { e: EventData }) {
  return (
    <>
      {e.description && <p>{e.description}</p>}
      <strong className="budget">
        {e.date} · {e.currency} {e.minimum}–{e.maximum}
      </strong>
      <p>
        {e.count} of {e.capacity} joined ·{" "}
        {e.status === "Open"
          ? e.count === Number(e.capacity)
            ? "Full"
            : "Register through " + e.deadline + " UTC"
          : e.status}
      </p>
    </>
  );
}
export function Join() {
  const params = new URLSearchParams(useLocation().hash.slice(1)),
    code = params.get("code"),
    go = useNavigate();
  return (
    <>
      <h2>Join an event</h2>
      <div className="panel">
        {code ? (
          <Preview code={code} />
        ) : (
          <Form
            label="View event"
            submit={async (v) => {
              if (!/^[A-Za-z0-9_-]{16}$/.test(v.code.trim()))
                throw Error("Enter the 16-character invitation code");
              go("/join#code=" + v.code.trim());
            }}
          >
            <Field name="code" label="Invitation code" />
          </Form>
        )}{" "}
        {code && <button onClick={() => go("/join")}>Use another code</button>}
      </div>
    </>
  );
}
function Preview({ code }: { code: string }) {
  const { data: e, pending } = useLoad<EventData>("/invites/preview", code),
    go = useNavigate();
  return e ? (
    <>
      <h3>{e.title}</h3>
      <Info e={e} />
      <small>
        Your display name is visible to the organizer and your giver. It
        defaults to the part of your email before @.
      </small>
      {e.status !== "Open" || e.count >= Number(e.capacity) ? (
        <p className="notice">Registration is closed or full.</p>
      ) : (
        <Form
          label="Confirm participation"
          submit={async () => {
            await api("/events/" + e.id + "/join", "POST", { code });
            go("/event/" + e.id, { replace: true });
          }}
        />
      )}
    </>
  ) : (
    pending
  );
}
export function Dashboard() {
  type Page = {
    events: EventData[];
    profile: {
      name: string;
      email: string;
      preferences: string;
      revision: number;
    };
    next: string | null;
  };
  const { data, pending } = useLoad<Page>("/me");
  const [more, setMore] = useState<Page>();
  if (!data) return pending;
  const { profile } = data;
  const { events, next } = more ?? data;
  return (
    <>
      <h2>My exchanges</h2>
      <div className="row mb-6">
        <strong>
          {next && "Showing "}
          {events.length} {events.length === 1 ? "event" : "events"} ·{" "}
          {events.filter((e) => e.status !== "Complete").length} active ·{" "}
          {events.filter((e) => e.admin).length} organized
        </strong>
        <div className="flex flex-wrap gap-3">
          <Link className="btn" to="/create">
            Create an Event
          </Link>
          <Link className="btn outline" to="/join">
            Join an Event
          </Link>
        </div>
      </div>
      <div className="grid sm:grid-cols-2 gap-4 mb-6">
        {events.map((e) => (
          <Link key={e.id} className="panel" to={"/event/" + e.id}>
            <small>
              {e.admin ? "Organizer" : "Participant"} ·{" "}
              {e.gift || "Awaiting draw"}
            </small>
            <h3>{e.title}</h3>
            <Info e={e} />
            {e.notice && <strong className="notice">{e.notice}</strong>}
          </Link>
        ))}
      </div>
      {next && (
        <Form
          label="Load more exchanges"
          submit={async () => {
            const page: Page = await api("/me/after/" + next);
            setMore({ ...page, events: [...events, ...page.events] });
          }}
        />
      )}
      {!events.length && (
        <p className="mb-6">Your first exchange will appear here.</p>
      )}
      <details className="panel">
        <summary>My profile · {profile.name}</summary>
        <p>{profile.email}</p>
        <Form
          label="Update profile"
          submit={async (v) => {
            await api("/me", "PATCH", { ...v, revision: profile.revision });
            location.reload();
          }}
        >
          <Field
            name="name"
            label="Display name"
            value={profile.name}
            max={40}
          />
          <Field
            optional
            name="preferences"
            label="Personal gift preferences (private)"
            value={profile.preferences}
          />
        </Form>
      </details>
    </>
  );
}
const fields = {
  interests: "Personal interests",
  preferred: "Preferred gift types",
  dislikes: "Disliked gift types",
  notes: "Additional notes",
};
function Wishlist({
  wish,
  save,
}: {
  wish: Wish;
  save: (v: Wish) => Promise<unknown>;
}) {
  const [keys, change] = useState(wish.items.map((_, i) => i));
  return (
    <details className="panel">
      <summary>My wishlist</summary>
      <Form
        label="Save wishlist"
        success="Wishlist saved"
        submit={(v) =>
          save({
            details: Object.fromEntries(
              Object.keys(fields).map((k) => [k, v[k]]),
            ),
            items: keys.map((i) =>
              Object.fromEntries(
                ["name", "description", "url", "price", "category"].map((k) => [
                  k,
                  v[k + i],
                ]),
              ),
            ),
          })
        }
      >
        <p>Only you and your assigned giver can see these ideas.</p>
        {keys.map((i) => (
          <article key={i} className="stack">
            {[
              "Gift name",
              "Description",
              "Product URL",
              "Estimated price",
              "Category",
            ].map((label, j) => {
              const k = ["name", "description", "url", "price", "category"][j];
              return (
                <Field
                  key={k}
                  name={k + i}
                  label={label}
                  optional={!!j}
                  type={j === 2 ? "url" : j === 3 ? "number" : "text"}
                  max={j === 3 ? 100000 : j === 2 ? 300 : 120}
                  value={wish.items[i]?.[k]}
                />
              );
            })}
            <small>Use an HTTPS product link without sign-in details.</small>
            <button
              type="button"
              onClick={() => change(keys.filter((x) => x !== i))}
            >
              Remove idea
            </button>
          </article>
        ))}
        {keys.length < 6 && (
          <button
            type="button"
            onClick={() =>
              change([...keys, Math.max(wish.items.length, ...keys) + 1])
            }
          >
            + Add gift idea
          </button>
        )}
        {Object.entries(fields).map(([k, l]) => (
          <Field key={k} optional name={k} label={l} value={wish.details[k]} />
        ))}
      </Form>
    </details>
  );
}
// Validate stored and legacy values again with the browser's URL parser.
export function ProductLink({ value }: { value: string }) {
  const url = URL.canParse(value) ? new URL(value) : null;
  if (
    !url ||
    url.protocol !== "https:" ||
    url.port ||
    url.username ||
    url.password ||
    !/^https:\/\/[a-z0-9.-]+(?::443)?(?:[/?#]|$)/i.test(value) ||
    !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(
      url.hostname,
    ) ||
    /\.(local|localhost|internal)$/.test(url.hostname) ||
    /[^!-~]|\\/.test(value)
  )
    return (
      <small>Product link unavailable. Ask for an updated HTTPS address.</small>
    );
  return (
    <div className="product">
      <small>
        External site · <bdi>{url.hostname}</bdi>
      </small>
      <a
        className="underline"
        href={url.href}
        rel="noopener noreferrer"
        target="_blank"
      >
        View product ↗
      </a>
    </div>
  );
}
function Recipient({ wish }: { wish: Wish }) {
  return (
    <>
      {wish.items.map((v, i) => (
        <article key={i}>
          <strong>{v.name}</strong>
          <p>
            {[v.description, v.category, v.price].filter(Boolean).join(" · ")}
          </p>
          {v.url && <ProductLink value={v.url} />}
        </article>
      ))}
      {Object.entries(fields).map(
        ([k, l]) =>
          wish.details[k] && (
            <p key={k}>
              {l} · {wish.details[k]}
            </p>
          ),
      )}
      {!wish.items.length && <p>No gift ideas yet.</p>}
    </>
  );
}
export function Exchange() {
  const { id } = useParams(),
    path = "/events/" + id,
    go = useNavigate(),
    { data: e, pending, reload } = useLoad<EventData>(path);
  const [match, setMatch] = useState<EventData["match"]>();
  useEffect(() => {
    function hide() {
      setMatch(undefined);
    }
    window.addEventListener("pagehide", hide);
    return () => window.removeEventListener("pagehide", hide);
  }, []);
  if (!e) return pending;
  const act = async (route: string, method = "POST", body: object = {}) => {
    try {
      const result = await api(path + route, method, {
        ...body,
        revision: e.revision,
      });
      if (route === "/dropout" || (!route && method === "DELETE")) {
        go("/dashboard");
        return;
      }
      const fresh = await reload();
      // A departure may have committed between this reveal and the next read.
      if (
        result.match &&
        result.match.assignmentVersion === fresh?.assignmentVersion
      )
        setMatch(result.match);
      else if (result.match || fresh?.assignmentVersion !== e.assignmentVersion)
        setMatch(undefined);
    } catch (error) {
      if (error instanceof ApiError && [403, 404, 409].includes(error.status))
        setMatch(undefined);
      throw error;
    }
  };
  const done = e.status === "Complete",
    drawn = !!e.gift,
    link = location.origin + "/join#code=" + e.code;
  return (
    <>
      <Link to="/dashboard">← My exchanges</Link>
      <h2>{e.title}</h2>
      <section className="panel">
        <strong className="role">
          {e.admin ? "Organizer" : "Participant"} · Confirmed
        </strong>
        <Info e={e} />
        {e.notice && <p className="notice">{e.notice}</p>}
        <button onClick={() => location.reload()}>Refresh event</button>
      </section>
      {drawn && (
        <section className="panel">
          <h3>Your Secret Santa</h3>
          {!match && (
            <p>Reveal your recipient when you’re somewhere private.</p>
          )}
          {match && match.assignmentVersion === e.assignmentVersion ? (
            <>
              <h3>You’re giving to {match.name}</h3>
              <Recipient wish={match.wish} />
              <button onClick={() => setMatch(undefined)}>
                Hide recipient
              </button>
            </>
          ) : (
            <Form label="Reveal my recipient" submit={() => act("/reveal")} />
          )}
          {done && <p>My outgoing gift · {e.gift}</p>}
          {!done && (
            <Form
              label="Update gift"
              success="Gift status updated"
              submit={(v) => act("/gift-status", "PATCH", v)}
            >
              <Field
                key={e.gift}
                name="gift"
                label="My outgoing gift"
                choices={["Assigned", "Preparing", "Ready", "Sent", "Received"]}
                value={e.gift}
              />
            </Form>
          )}
        </section>
      )}
      {done && (
        <details className="panel">
          <summary>My wishlist</summary>
          <Recipient wish={e.wish} />
        </details>
      )}
      {!done && (
        <Wishlist wish={e.wish} save={(v) => act("/my-wishlist", "PUT", v)} />
      )}
      {e.admin && (
        <>
          {!drawn && e.status === "Open" && (
            <section className="panel">
              <h3>Invite friends</h3>
              <small>
                Share this invitation privately. Anyone with it can preview the
                event and request to join while registration is open.
              </small>
              <strong className="code">{e.code}</strong>
              <input aria-label="Invitation link" readOnly value={link} />
              <Form
                key={e.code}
                label="Copy link"
                success="Invitation link copied"
                submit={async () => {
                  try {
                    await navigator.clipboard.writeText(link);
                  } catch {
                    throw Error("Select and copy the invitation link above.");
                  }
                }}
              />
              <Form
                label="Close registration"
                confirm="No more participants will be able to join."
                submit={() => act("/close")}
              />
            </section>
          )}
          {!drawn && e.status === "Closed" && (
            <section className="panel">
              <h3>Registration closed</h3>
              {e.deadline < new Date().toISOString().slice(0, 10) ? (
                <p>Edit the event to extend the registration deadline.</p>
              ) : (
                e.manuallyClosed && (
                  <Form
                    label="Reopen registration"
                    submit={() => act("/reopen")}
                  />
                )
              )}
            </section>
          )}
          <section className="panel">
            <h3>Participants ({e.count})</h3>
            {e.people.map((p) => (
              <div key={p.id} className="row">
                <span>{p.name} · Confirmed</span>
                {!drawn && p.id !== e.owner && (
                  <Form
                    label="Remove"
                    confirm={
                      "Remove " +
                      p.name +
                      " and their wishlist? The old invitation will stop working. Share the new link with anyone who still needs to join."
                    }
                    submit={() => act("/participants/" + p.id, "DELETE")}
                  />
                )}
              </div>
            ))}
            {!done && (
              <>
                <h3>Pairing restrictions</h3>
                {e.rules.map((r) => (
                  <div className="row" key={r.id}>
                    {r.label}
                    <Form
                      label="Delete rule"
                      submit={() => act("/restrictions/" + r.id, "DELETE")}
                    />
                  </div>
                ))}
                {!drawn &&
                  (e.count < 2 ? (
                    <p>
                      Invite at least one more person to set restrictions or
                      draw names.
                    </p>
                  ) : (
                    <>
                      <Form
                        label="Add restriction"
                        success="Restriction added"
                        submit={(v) => act("/restrictions", "POST", v)}
                      >
                        {["giver", "recipient"].map((k) => (
                          <label key={k}>
                            {k === "giver" ? "Giver" : "Cannot give to"}
                            <select
                              name={k}
                              defaultValue={e.people[k === "giver" ? 0 : 1]?.id}
                            >
                              {e.people.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.name}
                                </option>
                              ))}
                            </select>
                          </label>
                        ))}
                        <Field
                          name="direction"
                          label="Apply rule"
                          choices={["One way", "Both ways"]}
                        />
                      </Form>
                      <Form
                        label="Draw names"
                        confirm="This closes registration and privately assigns everyone a recipient. You cannot draw twice."
                        submit={() => act("/draw")}
                      />
                    </>
                  ))}
              </>
            )}
            {drawn && (
              <>
                <h3>Gift progress</h3>
                {Object.entries(e.summary).map(([k, v]) => (
                  <p key={k}>
                    {k} · {v}
                  </p>
                ))}
                {!done && (
                  <Form
                    label="Complete event"
                    confirm="This freezes gift updates and participation."
                    submit={() => act("/complete")}
                  />
                )}
              </>
            )}
          </section>
          {!drawn && (
            <details className="panel">
              <summary>Edit event</summary>
              <EventForm event={e} submit={(v) => act("", "PATCH", v)} />
              <Form
                label="Delete event"
                confirm="Delete the exchange and its wishlists? You cannot undo this in the app."
                submit={() => act("", "DELETE")}
              />
            </details>
          )}
        </>
      )}
      {!e.admin && !done && (
        <Form
          label="Leave event"
          confirm="Your wishlist will be removed. Existing matches may need to change."
          submit={() => act("/dropout")}
        />
      )}
    </>
  );
}
