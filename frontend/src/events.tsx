import {
  useEffect,
  useState,
  useRef,
  useCallback,
  type ReactNode,
} from "react";
import { Link, useNavigate, useParams, useLocation } from "react-router-dom";
import QRCode from "qrcode";
import { api, ApiError, createEvent } from "./service";
import { GiftRevealBox } from "./Present";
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
      <button disabled={busy} className={confirm ? "btn-destructive" : "btn dark"}>
        {busy ? "Working…" : label}
      </button>
      {message && (
        <span
          role="status"
          className={
            message === success
              ? "status-banner status-banner--success"
              : "error status-banner status-banner--error"
          }
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden="true"
          >
            {message === success ? (
              <>
                <circle cx="8" cy="8" r="7" stroke="#FACC15" strokeWidth="1.75" />
                <path
                  d="M5 8.2l2 2 4-4.2"
                  stroke="#FFFFFF"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </>
            ) : (
              <>
                <circle cx="8" cy="8" r="7" stroke="#DC2626" strokeWidth="1.75" />
                <path
                  d="M8 4.5v4M8 11.2v.3"
                  stroke="#FFFFFF"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                />
              </>
            )}
          </svg>
          <span>{message}</span>
        </span>
      )}
      {confirm && (
        <dialog ref={modal} aria-label={label}>
          <h3>{label}?</h3>
          <p>{confirm}</p>
          <div className="row mt-5">
            <button
              type="button"
              className="btn outline"
              onClick={() => modal.current?.close()}
            >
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
  placeholder,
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
  placeholder?: string;
  onInput?: (value: string) => void;
}) {
  const props = { name, defaultValue: value, required: !optional, placeholder };
  return (
    <label>
      {label}
      {!optional && <span className="required" aria-hidden="true" />}
      {choices ? (
        <select
          name={name}
          defaultValue={value}
          required={!optional}
          onChange={
            onInput ? (event) => onInput(event.currentTarget.value) : undefined
          }
        >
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

const CURRENCY_SYMBOLS: Record<string, string> = {
  INR: "₹",
  USD: "$",
  EUR: "€",
  GBP: "£",
  CAD: "CA$",
  AUD: "A$",
  NZD: "NZ$",
};

const BUDGET_PRESETS: Record<string, { max: number; step: number }> = {
  INR: { max: 15000, step: 250 },
  USD: { max: 200, step: 5 },
  EUR: { max: 200, step: 5 },
  GBP: { max: 200, step: 5 },
  CAD: { max: 200, step: 5 },
  AUD: { max: 200, step: 5 },
  NZD: { max: 200, step: 5 },
};

function utcTodayIso() {
  return new Date().toISOString().slice(0, 10);
}

function CutoffBadge({ deadline }: { deadline: string }) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 60000);
    return () => clearInterval(id);
  }, []);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(deadline)) return null;
  const cutoff = new Date(deadline + "T23:59:59Z");
  if (Number.isNaN(cutoff.getTime())) return null;
  const diff = cutoff.getTime() - nowMs;
  const localText = cutoff.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
  let remaining = "Closed";
  if (diff > 0) {
    const mins = Math.floor(diff / 60000);
    const days = Math.floor(mins / 1440);
    const hours = Math.floor((mins % 1440) / 60);
    const remMins = mins % 60;
    remaining =
      days > 0
        ? `${days}d ${hours}h left`
        : hours > 0
          ? `${hours}h ${remMins}m left`
          : `${remMins}m left`;
  }
  return (
    <div className="cutoff-badge" role="status" aria-live="polite">
      <span>Local cutoff: {localText}</span>
      <span className={diff > 0 ? "pill pill-success" : "pill pill-error"}>
        {remaining}
      </span>
    </div>
  );
}

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function CalendarField({
  name,
  label,
  value,
  minDate,
  onChange,
}: {
  name: string;
  label: string;
  value: string;
  minDate: string;
  onChange: (v: string) => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const baseDate = /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? value
    : minDate || utcTodayIso();
  const [viewYear, setViewYear] = useState(() => Number(baseDate.slice(0, 4)));
  const [viewMonth, setViewMonth] = useState(
    () => Number(baseDate.slice(5, 7)) - 1,
  );
  const [draft, setDraft] = useState(value);

  function openPicker() {
    const seed = /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : minDate;
    setViewYear(Number(seed.slice(0, 4)));
    setViewMonth(Number(seed.slice(5, 7)) - 1);
    setDraft(value || seed);
    dialogRef.current?.showModal();
  }

  const firstDay = new Date(Date.UTC(viewYear, viewMonth, 1)).getUTCDay();
  const daysInMonth = new Date(
    Date.UTC(viewYear, viewMonth + 1, 0),
  ).getUTCDate();
  const currentYear = Number(utcTodayIso().slice(0, 4));
  const years = Array.from({ length: 10 }, (_, i) => currentYear + i);

  const inputId = "cal-" + name;
  return (
    <div className="field-group">
      <label htmlFor={inputId}>
        {label}
        <span className="required" aria-hidden="true" />
      </label>
      <div className="cal-input-row">
        <input
          id={inputId}
          name={name}
          type="text"
          placeholder="YYYY-MM-DD"
          pattern="\d{4}-\d{2}-\d{2}"
          required
          value={value}
          onChange={(e) => onChange(e.currentTarget.value)}
        />
        <button
          type="button"
          className="cal-trigger"
          aria-label={`Open calendar for ${label}`}
          onClick={openPicker}
        >
          Calendar
        </button>
      </div>
      <dialog
        ref={dialogRef}
        className="cal-dialog"
        aria-label={`${label} calendar`}
      >
        <div className="cal-header">
          <select
            aria-label="Month"
            value={viewMonth}
            onChange={(e) => setViewMonth(Number(e.currentTarget.value))}
          >
            {MONTHS.map((m, idx) => (
              <option key={m} value={idx}>
                {m}
              </option>
            ))}
          </select>
          <select
            aria-label="Year"
            value={viewYear}
            onChange={(e) => setViewYear(Number(e.currentTarget.value))}
          >
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
        <div className="cal-grid">
          {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => (
            <div key={d} className="cal-weekday">
              {d}
            </div>
          ))}
          {Array.from({ length: firstDay }, (_, i) => (
            <div key={"empty" + i} />
          ))}
          {Array.from({ length: daysInMonth }, (_, i) => {
            const day = i + 1;
            const iso = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
            const disabled = iso < minDate;
            const isToday = iso === utcTodayIso();
            return (
              <button
                key={iso}
                type="button"
                disabled={disabled}
                className={
                  "cal-day" +
                  (draft === iso ? " selected" : "") +
                  (isToday ? " today" : "")
                }
                onClick={() => setDraft(iso)}
              >
                {day}
              </button>
            );
          })}
        </div>
        <div className="row mt-4">
          <button
            type="button"
            className="btn outline"
            onClick={() => dialogRef.current?.close()}
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => {
              if (draft && draft >= minDate) onChange(draft);
              dialogRef.current?.close();
            }}
          >
            OK
          </button>
        </div>
      </dialog>
    </div>
  );
}

function EventForm({
  event,
  submit,
}: {
  event?: EventData;
  submit: (v: Values) => Promise<unknown>;
}) {
  const today = utcTodayIso();
  const [currency, setCurrency] = useState(event?.currency || "INR");
  const preset = BUDGET_PRESETS[currency] || BUDGET_PRESETS.USD;
  const [minimum, setMinimum] = useState(
    event?.minimum ?? (currency === "INR" ? "0" : "0"),
  );
  const [maximum, setMaximum] = useState(
    event?.maximum ?? String(preset.max),
  );
  const [capacity, setCapacity] = useState(Number(event?.capacity || 12));
  const [deadline, setDeadline] = useState(event?.deadline || "");
  const [date, setDate] = useState(event?.date || "");

  const sym = CURRENCY_SYMBOLS[currency] || currency;
  const minNum = Math.max(0, Math.min(preset.max, Number(minimum) || 0));
  const maxNum = Math.max(minNum, Math.min(preset.max, Number(maximum) || 0));
  const minPct = (minNum / preset.max) * 100;
  const maxPct = (maxNum / preset.max) * 100;
  const capPct = ((capacity - 2) / 48) * 100;

  const dateError =
    deadline && /^\d{4}-\d{2}-\d{2}$/.test(deadline) && deadline < today
      ? "Registration deadline cannot be in the past."
      : date &&
          deadline &&
          /^\d{4}-\d{2}-\d{2}$/.test(date) &&
          /^\d{4}-\d{2}-\d{2}$/.test(deadline) &&
          date < deadline
        ? "Gift exchange date must be on or after the registration deadline."
        : "";

  return (
    <Form
      label={event ? "Save event" : "Create event"}
      success={event ? "Event updated" : undefined}
      submit={async (v) => {
        if (dateError) throw Error(dateError);
        if (Number(v.minimum) > Number(v.maximum))
          throw Error("Minimum budget cannot exceed maximum budget");
        if (Number(v.maximum) > 15000 || Number(v.minimum) > 15000)
          throw Error("Maximum budget cannot exceed 15000");
        return submit(v);
      }}
    >
      <small>* Required fields</small>
      <div className="form-section">
        <span className="form-section-caption">Basics</span>
        <Field
          name="title"
          label="Event name"
          placeholder="e.g. Winter Office Secret Santa"
          value={event?.title}
          max={80}
        />
        <Field
          name="description"
          type="area"
          label="Description (optional)"
          placeholder="Share theme, delivery details, or gift exchange notes"
          value={event?.description}
          max={600}
          optional
        />
        <div className="grid sm:grid-cols-2 gap-4">
          <Field
            name="currency"
            label="Currency"
            choices={["INR", "USD", "EUR", "GBP", "CAD", "AUD", "NZD"]}
            value={currency}
            onInput={(nextCur) => {
              setCurrency(nextCur);
              if (!event) {
                const nextPreset = BUDGET_PRESETS[nextCur] || BUDGET_PRESETS.USD;
                setMinimum("0");
                setMaximum(String(nextPreset.max));
              }
            }}
          />
          <div>
            <div className="range-header">
              <label htmlFor="capacity-slider">
                Participant limit
                <span className="required" aria-hidden="true" />
              </label>
              <span className="range-badge">{capacity} participants</span>
            </div>
            <input
              id="capacity-slider"
              name="capacity"
              type="range"
              min={2}
              max={50}
              value={capacity}
              className="single-slider"
              style={{
                background: `linear-gradient(to right, var(--c-glow-1) ${capPct}%, var(--slider-track) ${capPct}%)`,
              }}
              onChange={(e) => setCapacity(Number(e.currentTarget.value))}
            />
          </div>
        </div>
      </div>

      <div className="form-section">
        <span className="form-section-caption">Budget</span>
        <div className="stack gap-2">
          <span className="font-semibold">Budget range ({currency})</span>
        <div className="dual-slider-box">
          <div className="dual-track">
            <div
              className="dual-fill"
              style={{ left: `${minPct}%`, width: `${Math.max(0, maxPct - minPct)}%` }}
            />
          </div>
          <span
            className="dual-thumb-badge"
            style={{
              left: `${minPct}%`,
              transform: `translateX(-${minPct}%)`,
            }}
          >
            {sym}
            {minNum.toLocaleString()}
          </span>
          <span
            className="dual-thumb-badge"
            style={{
              left: `${maxPct}%`,
              transform: `translateX(-${maxPct}%)`,
            }}
          >
            {sym}
            {maxNum.toLocaleString()}
          </span>
          <input
            type="range"
            aria-label="Minimum budget slider"
            className="dual-range"
            min={0}
            max={preset.max}
            step={preset.step}
            value={minNum}
            onChange={(e) => {
              const val = Math.min(Number(e.currentTarget.value), maxNum);
              setMinimum(String(val));
            }}
          />
          <input
            type="range"
            aria-label="Maximum budget slider"
            className="dual-range"
            min={0}
            max={preset.max}
            step={preset.step}
            value={maxNum}
            onChange={(e) => {
              const val = Math.max(Number(e.currentTarget.value), minNum);
              setMaximum(String(val));
            }}
          />
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          <label>
            Minimum budget
            <span className="required" aria-hidden="true" />
            <input
              name="minimum"
              type="number"
              min={0}
              max={15000}
              step="0.01"
              required
              placeholder={`e.g. ${currency === "INR" ? "500" : "10"}`}
              value={minimum}
              onChange={(e) => setMinimum(e.currentTarget.value)}
            />
          </label>
          <label>
            Maximum budget
            <span className="required" aria-hidden="true" />
            <input
              name="maximum"
              type="number"
              min={0}
              max={15000}
              step="0.01"
              required
              placeholder={`e.g. ${currency === "INR" ? "15000" : "50"}`}
              value={maximum}
              onChange={(e) => setMaximum(e.currentTarget.value)}
            />
          </label>
        </div>
      </div>
      </div>

      <div className="form-section">
        <span className="form-section-caption">Dates</span>
        <div className="grid sm:grid-cols-2 gap-4">
          <CalendarField
            name="deadline"
            label="Registration deadline (UTC)"
            value={deadline}
            minDate={today}
            onChange={setDeadline}
          />
          <CalendarField
            name="date"
            label="Gift exchange date"
            value={date}
            minDate={
              deadline && /^\d{4}-\d{2}-\d{2}$/.test(deadline) && deadline >= today
                ? deadline
                : today
            }
            onChange={setDate}
          />
        </div>
        {deadline && <CutoffBadge deadline={deadline} />}
        {dateError && (
          <span role="alert" className="error">
            {dateError}
          </span>
        )}
      </div>
    </Form>
  );
}
export function Create() {
  const go = useNavigate();
  return (
    <>
      <h2>Create an event</h2>
      <div className="create-layout">
        <section className="panel">
          <p>
            As organizer, you’ll also take part in the draw. Your display name
            can be updated anytime in{" "}
            <Link className="whitespace-nowrap" to="/profile">
              My profile
            </Link>
            .
          </p>
          <EventForm
            submit={async (v) => go("/event/" + (await createEvent(v)))}
          />
        </section>
        <aside className="panel" aria-label="Event creation guide">
          <h3>How your exchange works</h3>
          <div className="guide-step">
            <span className="guide-step-num guide-step-num--red" aria-hidden="true">
              1
            </span>
            <div className="guide-step-body">
              <strong>Private invite link &amp; QR</strong>
              <small>
                After creating, you’ll get a private 16-character code,
                scannable QR, and WhatsApp share button.
              </small>
            </div>
          </div>
          <div className="guide-step">
            <span className="guide-step-num guide-step-num--mint" aria-hidden="true">
              2
            </span>
            <div className="guide-step-body">
              <strong>Fair draw with exclusions</strong>
              <small>
                Add one-way or mutual pairing rules once at least 3
                participants have joined.
              </small>
            </div>
          </div>
          <div className="guide-step">
            <span className="guide-step-num guide-step-num--cream" aria-hidden="true">
              3
            </span>
            <div className="guide-step-body">
              <strong>Private match reveals</strong>
              <small>
                Even organizers only see their own Secret Santa recipient and
                wishlist.
              </small>
            </div>
          </div>
        </aside>
      </div>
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
function extractInviteCode(raw: string) {
  const trimmed = raw.trim();
  if (/^[A-Za-z0-9_-]{16}$/.test(trimmed)) return trimmed;
  try {
    const u = new URL(trimmed, location.origin);
    const candidate =
      new URLSearchParams(u.hash.slice(1)).get("code") ||
      u.searchParams.get("code") ||
      "";
    if (/^[A-Za-z0-9_-]{16}$/.test(candidate.trim())) return candidate.trim();
  } catch {
    // ignore invalid URL
  }
  return null;
}

export function Join() {
  const loc = useLocation(),
    params = new URLSearchParams(loc.hash.slice(1) || loc.search),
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
              const extracted = extractInviteCode(v.code || "");
              if (!extracted)
                throw Error(
                  "Enter the 16-character invitation code or full invitation link",
                );
              go("/join#code=" + extracted);
            }}
          >
            <Field
              name="code"
              label="Invitation code"
              placeholder="Paste 16-character code or full invitation link"
            />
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
function nextStepLabel(e: EventData) {
  if (e.status === "Complete") return "View exchange";
  if (e.gift) return e.gift === "Assigned" ? "Reveal recipient" : "Update gift";
  if (e.admin) return e.count >= 3 && e.status === "Open" ? "Draw names" : "Invite friends";
  return "Add wishlist";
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
  const { events, next } = more ?? data;
  const totalParticipants = events.reduce(
    (sum, e) => sum + (Number(e.count) || 0),
    0,
  );
  const todayStr = new Date().toLocaleDateString("en-CA");
  const nextDrawDate =
    events
      .map((e) => e.date)
      .filter((d): d is string => Boolean(d) && d >= todayStr)
      .sort()[0] ?? "No upcoming draw";

  return (
    <>
      <div className="row mb-6">
        <h2>My exchanges</h2>
        {events.length > 0 && (
          <div className="flex flex-wrap gap-3 dashboard-header-actions">
            <Link className="btn" to="/create">
              Create an Event
            </Link>
            <Link className="btn outline" to="/join">
              Join an Event
            </Link>
          </div>
        )}
      </div>
      {events.length > 0 && (
        <section className="dash-summary-tile" aria-label="Exchanges summary">
          <div className="dash-summary-stat">
            <span className="bento-kicker">
              {next ? "Showing exchanges" : "Exchanges"}
            </span>
            <strong className="dash-summary-value">{events.length}</strong>
          </div>
          <div className="dash-summary-stat">
            <span className="bento-kicker">Participants joined</span>
            <strong className="dash-summary-value">{totalParticipants}</strong>
          </div>
          <div className="dash-summary-stat">
            <span className="bento-kicker">Next upcoming draw</span>
            <strong className="dash-summary-value">{nextDrawDate}</strong>
          </div>
        </section>
      )}
      {events.length > 0 ? (
        <div
          className={`dash-grid${events.length >= 3 ? " dash-grid--bento" : ""}`}
        >
          {events.map((e) => {
            const cap = Math.max(1, Number(e.capacity) || 1);
            const pct = Math.min(100, Math.round((e.count / cap) * 100));
            return (
              <article key={e.id} className="panel dash-card">
                <div className="stack gap-2">
                  <small className={e.gift ? "role role-drawn" : "role role-open"}>
                    {e.admin ? "Organizer" : "Participant"} ·{" "}
                    {e.gift || "Awaiting draw"}
                  </small>
                  <h3>
                    <Link to={"/event/" + e.id}>{e.title}</Link>
                  </h3>
                  <Info e={e} />
                  <div className="progress-wrap">
                    <div className="progress-meta">
                      <span>Participants</span>
                      <span>
                        {e.count} / {e.capacity} joined
                      </span>
                    </div>
                    <div
                      className="progress-bar"
                      role="progressbar"
                      aria-valuenow={e.count}
                      aria-valuemin={0}
                      aria-valuemax={cap}
                      aria-label={`${e.count} of ${e.capacity} joined`}
                    >
                      <div
                        className="progress-fill"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                  {e.notice && <strong className="notice">{e.notice}</strong>}
                </div>
                <Link className="btn" to={"/event/" + e.id}>
                  {nextStepLabel(e)}
                </Link>
              </article>
            );
          })}
          {events.length < 3 && (
            <Link to="/create" className="panel dash-card dash-create-tile">
              <span className="bento-kicker">New exchange</span>
              <strong>Create your next exchange</strong>
              <small>Start another Secret Santa group in seconds.</small>
            </Link>
          )}
        </div>
      ) : (
        <section className="empty-state" aria-label="No exchanges yet">
          <svg
            width="72"
            height="72"
            viewBox="0 0 72 72"
            fill="none"
            aria-hidden="true"
          >
            <circle cx="36" cy="36" r="34" fill="var(--bg-page)" />
            <rect
              x="18"
              y="30"
              width="36"
              height="24"
              rx="4"
              fill="var(--bg-surface)"
              stroke="var(--brand-primary)"
              strokeWidth="2.5"
            />
            <rect
              x="15"
              y="22"
              width="42"
              height="9"
              rx="3"
              fill="var(--brand-primary)"
            />
            <rect
              x="33"
              y="22"
              width="6"
              height="32"
              fill="var(--border-soft)"
            />
          </svg>
          <h3>No gift exchanges yet</h3>
          <p>
            Start your first Secret Santa group or join one with an invitation
            code.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link className="btn" to="/create">
              Create an Event
            </Link>
            <Link className="btn outline" to="/join">
              Enter Invite Code
            </Link>
          </div>
        </section>
      )}
      {next && (
        <Form
          label="Load more exchanges"
          submit={async () => {
            const page: Page = await api("/me/after/" + next);
            setMore({ ...page, events: [...events, ...page.events] });
          }}
        />
      )}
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
  currency,
  minimum,
  maximum,
  save,
}: {
  wish: Wish;
  currency: string;
  minimum: string;
  maximum: string;
  save: (v: Wish) => Promise<unknown>;
}) {
  const [keys, change] = useState(wish.items.map((_, i) => i));
  const [names, setNames] = useState<Record<number, string>>(() =>
    Object.fromEntries(wish.items.map((it, i) => [i, it.name || ""])),
  );
  const [descriptions, setDescriptions] = useState<Record<number, string>>(() =>
    Object.fromEntries(wish.items.map((it, i) => [i, it.description || ""])),
  );
  const [urls, setUrls] = useState<Record<number, string>>(() =>
    Object.fromEntries(wish.items.map((it, i) => [i, it.url || ""])),
  );
  const [prices, setPrices] = useState<Record<number, string>>(() =>
    Object.fromEntries(wish.items.map((it, i) => [i, it.price || ""])),
  );
  const [categories, setCategories] = useState<Record<number, string>>(() =>
    Object.fromEntries(wish.items.map((it, i) => [i, it.category || ""])),
  );
  const [detailValues, setDetailValues] = useState<Values>(() => ({
    ...wish.details,
  }));
  const [addWarning, setAddWarning] = useState("");
  const [preview, setPreview] = useState(false);
  const sym = CURRENCY_SYMBOLS[currency] || currency;
  const minBudget = Number(minimum);
  const maxBudget = Number(maximum);
  const hasBlankRow = keys.some((i) => !(names[i] ?? "").trim());
  const previewItems = keys
    .map((i) => ({
      name: (names[i] ?? "").trim(),
      description: (descriptions[i] ?? "").trim(),
      url: (urls[i] ?? "").trim(),
      price: (prices[i] ?? "").trim(),
      category: (categories[i] ?? "").trim(),
    }))
    .filter((it) => it.name);
  const hasAnyDetails = Object.keys(fields).some((k) =>
    (detailValues[k] || "").trim(),
  );

  return (
    <details className="panel">
      <summary>My wishlist</summary>
      <div className="row mb-4">
        <p>Only you and your assigned giver can see these ideas.</p>
        <button
          type="button"
          className="btn outline"
          aria-pressed={preview}
          onClick={() => setPreview((p) => !p)}
        >
          {preview ? "Hide Santa preview" : "Preview what my Santa sees"}
        </button>
      </div>
      {preview && (
        <div className="preview-card mb-4" aria-label="Santa wishlist preview">
          <strong>What your Secret Santa sees</strong>
          {previewItems.length === 0 && !hasAnyDetails ? (
            <p className="notice">
              Your wishlist is empty right now — add a few ideas or preferences
              so your Secret Santa has clues to shop with!
            </p>
          ) : (
            <>
              {previewItems.map((it, idx) => {
                const pNum = Number(it.price);
                const hasPrice = it.price !== "" && !Number.isNaN(pNum);
                const inBudget =
                  hasPrice && pNum >= minBudget && pNum <= maxBudget;
                return (
                  <article key={idx}>
                    <div className="row">
                      <strong>{it.name}</strong>
                      {hasPrice && (
                        <span
                          className={
                            inBudget ? "pill pill-success" : "pill pill-warning"
                          }
                        >
                          {sym}
                          {it.price} ·{" "}
                          {inBudget ? "Fits budget" : "Outside budget"}
                        </span>
                      )}
                    </div>
                    {(it.description || it.category) && (
                      <p>
                        {[it.description, it.category]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    )}
                    {it.url && <ProductLink value={it.url} />}
                  </article>
                );
              })}
              {Object.entries(fields).map(
                ([k, l]) =>
                  (detailValues[k] || "").trim() && (
                    <p key={k}>
                      {l} · {detailValues[k]}
                    </p>
                  ),
              )}
            </>
          )}
        </div>
      )}
      <Form
        label="Save wishlist"
        success="Wishlist saved"
        submit={(v) => {
          if (keys.some((i) => !(v["name" + i] || "").trim()))
            throw Error("Each gift idea needs a gift name.");
          return save({
            details: Object.fromEntries(
              Object.keys(fields).map((k) => [k, v[k]]),
            ),
            items: keys.map((i) =>
              Object.fromEntries(
                ["name", "description", "url", "price", "category"].map((k) => [
                  k,
                  (v[k + i] || "").trim(),
                ]),
              ),
            ),
          });
        }}
      >
        {keys.map((i) => {
          const rawPrice = prices[i] ?? "";
          const numPrice = Number(rawPrice);
          const showBudgetPill =
            rawPrice.trim() !== "" && !Number.isNaN(numPrice);
          const inBudget =
            showBudgetPill && numPrice >= minBudget && numPrice <= maxBudget;
          return (
            <article key={i} className="stack">
              {[
                "Gift name",
                "Description",
                "Product URL",
                `Estimated price (${sym})`,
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
                    placeholder={
                      j === 0
                        ? "e.g. Ceramic pour-over kettle"
                        : j === 2
                          ? "https://..."
                          : undefined
                    }
                    value={wish.items[i]?.[k]}
                    onInput={(val) => {
                      if (j === 0) {
                        setNames((prev) => ({ ...prev, [i]: val }));
                        if (val.trim()) setAddWarning("");
                      } else if (j === 1) {
                        setDescriptions((prev) => ({ ...prev, [i]: val }));
                      } else if (j === 2) {
                        setUrls((prev) => ({ ...prev, [i]: val }));
                      } else if (j === 3) {
                        setPrices((prev) => ({ ...prev, [i]: val }));
                      } else if (j === 4) {
                        setCategories((prev) => ({ ...prev, [i]: val }));
                      }
                    }}
                  />
                );
              })}
              {showBudgetPill && (
                <span
                  className={inBudget ? "pill pill-success" : "pill pill-warning"}
                >
                  {inBudget
                    ? `Fits budget (${sym}${minimum}–${sym}${maximum})`
                    : `Outside budget (${sym}${minimum}–${sym}${maximum})`}
                </span>
              )}
              <small>Use an HTTPS product link without sign-in details.</small>
              <button
                type="button"
                onClick={() => {
                  setAddWarning("");
                  change(keys.filter((x) => x !== i));
                }}
              >
                Remove idea
              </button>
            </article>
          );
        })}
        {addWarning && (
          <span role="alert" className="error">
            {addWarning}
          </span>
        )}
        {keys.length < 6 && (
          <button
            type="button"
            aria-disabled={hasBlankRow}
            onClick={() => {
              if (hasBlankRow) {
                setAddWarning(
                  "Enter a gift name for the current idea before adding another.",
                );
                return;
              }
              setAddWarning("");
              const nextKey = Math.max(wish.items.length, ...keys, -1) + 1;
              setNames((prev) => ({ ...prev, [nextKey]: "" }));
              setPrices((prev) => ({ ...prev, [nextKey]: "" }));
              change([...keys, nextKey]);
            }}
          >
            + Add gift idea
          </button>
        )}
        {Object.entries(fields).map(([k, l]) => (
          <Field
            key={k}
            optional
            name={k}
            label={l}
            value={wish.details[k]}
            onInput={(val) =>
              setDetailValues((prev) => ({ ...prev, [k]: val }))
            }
          />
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
function StageStepper({ e }: { e: EventData }) {
  const drawn = !!e.gift;
  const stage =
    e.status === "Complete"
      ? 3
      : drawn
        ? 2
        : e.count >= 3
          ? 1
          : 0;
  const stages = ["Inviting", "Ready to Draw", "Gifting", "Complete"];
  return (
    <div className="stack gap-2">
      <ol className="stepper" aria-label="Event progress">
        {stages.map((label, idx) => {
          const state =
            idx < stage ? "done" : idx === stage ? "current" : "upcoming";
          return (
            <li
              key={label}
              className={`step-item ${state}`}
              aria-current={state === "current" ? "step" : undefined}
            >
              <span className="step-dot" aria-hidden="true">
                {state === "done" ? "✓" : idx + 1}
              </span>
              <span>{label}</span>
            </li>
          );
        })}
      </ol>
      {!drawn && e.count < 3 && (
        <span className="info-banner" role="status">
          Need at least 3 participants before names can be drawn
        </span>
      )}
    </div>
  );
}

function ShareKit({ title, link }: { title: string; link: string }) {
  const [svg, setSvg] = useState("");
  useEffect(() => {
    let active = true;
    QRCode.toString(link, {
      type: "svg",
      margin: 1,
      color: { dark: "#1A0B12", light: "#FFF3E0" },
    })
      .then((out) => {
        if (active) setSvg(out);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [link]);
  const whatsappUrl =
    "https://wa.me/?text=" +
    encodeURIComponent(`Join "${title}" on Secret Santa, Sorted! ${link}`);
  return (
    <div className="share-kit">
      <div className="share-controls">
        <input aria-label="Invitation link" readOnly value={link} />
        <div className="flex flex-wrap gap-3">
          <Form
            key={link}
            label="Copy link"
            success="Link copied"
            submit={async () => {
              try {
                await navigator.clipboard.writeText(link);
              } catch {
                throw Error("Select and copy the invitation link above.");
              }
            }}
          />
          <a
            className="btn outline"
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            Share on WhatsApp
          </a>
        </div>
      </div>
      {svg && (
        <div className="qr-box">
          <div
            aria-label="Event invitation QR code"
            role="img"
            dangerouslySetInnerHTML={{ __html: svg }}
          />
          <small>Scan to join</small>
        </div>
      )}
    </div>
  );
}

export function Exchange() {
  const { id } = useParams(),
    path = "/events/" + id,
    go = useNavigate(),
    { data: e, pending, reload } = useLoad<EventData>(path);
  const [match, setMatch] = useState<EventData["match"]>();
  const [blurred, setBlurred] = useState(false);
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
      <div className="event-layout">
        <div className="event-main">
          <section className="panel">
            <h3>Exchange overview</h3>
            <strong
              className={
                drawn
                  ? "role role-drawn"
                  : e.status === "Open"
                    ? "role role-open"
                    : "role role-pending"
              }
            >
              {e.admin ? "Organizer" : "Participant"} · Confirmed
            </strong>
            <Info e={e} />
            {e.notice && <p className="notice">{e.notice}</p>}
            <button onClick={() => location.reload()}>Refresh event</button>
          </section>
          {drawn && (
            <section className="gift-reveal-stage">
              <span className="bento-kicker">Secret Santa Reveal</span>
              {match && match.assignmentVersion === e.assignmentVersion ? (
                <>
                  <GiftRevealBox />
                  <div
                    className={
                      blurred
                        ? "reveal-card-body reveal-blurred"
                        : "reveal-card-body"
                    }
                  >
                    <h3>You’re giving to {match.name}</h3>
                    <Recipient wish={match.wish} />
                  </div>
                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      className="btn outline"
                      aria-pressed={blurred}
                      onClick={() => setBlurred((b) => !b)}
                    >
                      {blurred ? "Show recipient details" : "Privacy blur"}
                    </button>
                    <button onClick={() => setMatch(undefined)}>
                      Hide recipient
                    </button>
                  </div>
                </>
              ) : (
                <div className="reveal-unopened">
                  <div className="reveal-mystery-mark" aria-hidden="true">
                    ?
                  </div>
                  <p className="reveal-tap-note">
                    Only you can see this · Reveal your recipient when you’re
                    somewhere private.
                  </p>
                  <Form
                    label="Reveal my recipient"
                    submit={() => act("/reveal")}
                  />
                </div>
              )}
            </section>
          )}
          {drawn && (
            <section className="panel panel-plain">
              <h3>Your outgoing gift</h3>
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
                    choices={[
                      "Assigned",
                      "Preparing",
                      "Ready",
                      "Sent",
                      "Received",
                    ]}
                    value={e.gift}
                  />
                </Form>
              )}
            </section>
          )}
          {e.admin && (
            <>
              {!drawn && e.status === "Open" && (
                <section className="panel">
                  <h3>Invite friends</h3>
                  <small>
                    Share this invitation privately. Anyone with it can preview
                    the event and request to join while registration is open.
                  </small>
                  <strong className="code">{e.code}</strong>
                  <ShareKit title={e.title} link={link} />
                  <Form
                    label="Close registration"
                    confirm="No more participants will be able to join."
                    submit={() => act("/close")}
                  />
                </section>
              )}
              {!drawn && e.status === "Closed" && (
                <section className="panel panel-plain">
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
              <section className="panel panel-plain">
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
                                  defaultValue={
                                    e.people[k === "giver" ? 0 : 1]?.id
                                  }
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
                <details className="panel panel-plain">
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
        </div>
        <aside className="event-aside">
          <StageStepper e={e} />
          {done && (
            <details className="panel panel-plain">
              <summary>My wishlist</summary>
              <Recipient wish={e.wish} />
            </details>
          )}
          {!done && (
            <Wishlist
              wish={e.wish}
              currency={e.currency}
              minimum={e.minimum}
              maximum={e.maximum}
              save={(v) => act("/my-wishlist", "PUT", v)}
            />
          )}
        </aside>
      </div>
    </>
  );
}
