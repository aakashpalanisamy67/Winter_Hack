import { useState } from "react";
import { Link } from "react-router-dom";
import { api, local } from "./service";
import { Field, Form, useLoad } from "./events";
import {
  AVATAR_OPTIONS,
  SilhouetteAvatar,
  type AvatarId,
} from "./Avatars";

type MePage = {
  events: { id: string; admin: boolean; status: string }[];
  profile: {
    name: string;
    email: string;
    preferences: string;
    revision: number;
  };
  next: string | null;
};

export function Profile({
  onSignOut,
  onProfileUpdate,
  avatarId = "santa",
  onAvatarChange,
}: {
  onSignOut: () => Promise<void>;
  onProfileUpdate?: (profile: { name: string; email: string }) => void;
  avatarId?: AvatarId;
  onAvatarChange?: (id: AvatarId) => void;
}) {
  const { data, pending, reload } = useLoad<MePage>("/me");
  const [busyOut, setBusyOut] = useState(false);
  const [signOutError, setSignOutError] = useState("");
  if (!data) return pending;

  const { profile, events } = data;
  const hostedCount = events.filter((e) => e.admin).length;
  const joinedCount = events.length;

  return (
    <div className="stack">
      <div className="row">
        <div>
          <Link to="/dashboard">← Back to dashboard</Link>
          <h2>My profile</h2>
        </div>
        <span className="pill pill-success">
          {local ? "Local development account" : "Cloud Cognito account"}
        </span>
      </div>

      <div className="profile-grid">
        <section className="panel">
          <div className="flex items-center gap-4">
            <span className="profile-hero-badge">
              <SilhouetteAvatar id={avatarId} size={42} />
            </span>
            <div>
              <h3>Profile details</h3>
              <p>{profile.email}</p>
            </div>
          </div>
          <div className="stack gap-2">
            <strong>Choose Avatar</strong>
            <div
              className="avatar-picker"
              role="group"
              aria-label="Choose Avatar"
            >
              {AVATAR_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className="avatar-option"
                  aria-label={opt.label}
                  aria-pressed={avatarId === opt.id}
                  onClick={() => onAvatarChange?.(opt.id)}
                >
                  <SilhouetteAvatar id={opt.id} size={26} />
                </button>
              ))}
            </div>
          </div>
          <Form
            label="Update profile"
            success="Profile updated"
            submit={async (v) => {
              const updated = await api("/me", "PATCH", {
                name: v.name,
                preferences: v.preferences ?? "",
                revision: profile.revision,
              });
              onProfileUpdate?.({
                name: updated.name,
                email: updated.email,
              });
              await reload();
            }}
          >
            <Field
              name="name"
              label="Display name"
              placeholder="How your group sees you"
              value={profile.name}
              max={40}
            />
            <Field
              optional
              name="preferences"
              label="Personal gift preferences (private)"
              placeholder="Sizes, allergies, favorite colors, or general notes"
              value={profile.preferences}
            />
          </Form>
        </section>

        <div className="stack">
          <section className="panel">
            <h3>Exchange summary</h3>
            <div className="grid grid-cols-2 gap-4">
              <div className="preview-card">
                <small>Events hosted</small>
                <strong className="text-3xl">{hostedCount}</strong>
              </div>
              <div className="preview-card">
                <small>Events joined</small>
                <strong className="text-3xl">{joinedCount}</strong>
              </div>
            </div>
            <div className="flex flex-wrap gap-3 mt-2">
              <Link className="btn" to="/dashboard">
                Dashboard
              </Link>
              <Link className="btn outline" to="/create">
                Create an Event
              </Link>
              <Link className="btn outline" to="/join">
                Join with Code
              </Link>
            </div>
          </section>

          <section className="panel">
            <h3>Account actions</h3>
            <p>
              Sign out of your current session on this browser. You can sign
              back in anytime.
            </p>
            {signOutError && (
              <span role="alert" className="error">
                {signOutError}
              </span>
            )}
            <button
              type="button"
              className="btn outline"
              disabled={busyOut}
              onClick={async () => {
                setBusyOut(true);
                setSignOutError("");
                try {
                  await onSignOut();
                } catch (e) {
                  setSignOutError((e as Error).message);
                  setBusyOut(false);
                }
              }}
            >
              {busyOut ? "Signing out…" : "Sign out"}
            </button>
          </section>
        </div>
      </div>
    </div>
  );
}
