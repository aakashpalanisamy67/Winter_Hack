import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api, local } from "./service";
import { Field, Form, useLoad } from "./events";
import {
  AVATAR_OPTIONS,
  ProfileAvatar,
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

const ALLOWED_IMAGE_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

async function processAvatarFile(file: File): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      typeof reader.result === "string"
        ? resolve(reader.result)
        : reject(Error("Could not read image"));
    reader.onerror = () => reject(Error("Could not read image"));
    reader.readAsDataURL(file);
  });
  try {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) return dataUrl;
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(Error("Invalid image"));
      el.src = dataUrl;
    });
    const size = 256;
    canvas.width = size;
    canvas.height = size;
    const side = Math.min(img.width, img.height);
    const sx = (img.width - side) / 2;
    const sy = (img.height - side) / 2;
    ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
    return canvas.toDataURL("image/jpeg", 0.85);
  } catch {
    return dataUrl;
  }
}

export function Profile({
  onSignOut,
  onProfileUpdate,
  avatarId = "santa",
  avatarImage = null,
  onAvatarChange,
  onAvatarImageChange,
}: {
  onSignOut: () => Promise<void>;
  onProfileUpdate?: (profile: { name: string; email: string }) => void;
  avatarId?: AvatarId;
  avatarImage?: string | null;
  onAvatarChange?: (id: AvatarId) => void;
  onAvatarImageChange?: (dataUrl: string | null) => void;
}) {
  const { data, pending, reload } = useLoad<MePage>("/me");
  const [busyOut, setBusyOut] = useState(false);
  const [signOutError, setSignOutError] = useState("");
  const [photoError, setPhotoError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  if (!data) return pending;

  const { profile, events } = data;
  const hostedCount = events.filter((e) => e.admin).length;
  const joinedCount = events.length;

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.currentTarget.files?.[0];
    e.currentTarget.value = "";
    if (!file) return;
    setPhotoError("");
    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      setPhotoError("Please choose a PNG, JPG, or WebP image.");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setPhotoError("Image must be 5 MB or smaller.");
      return;
    }
    try {
      const processed = await processAvatarFile(file);
      onAvatarImageChange?.(processed);
    } catch {
      setPhotoError("Could not process that image. Please try another file.");
    }
  }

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
              <ProfileAvatar id={avatarId} image={avatarImage} size={72} />
            </span>
            <div>
              <h3>Profile details</h3>
              <p>{profile.email}</p>
            </div>
          </div>
          <div className="field-group">
            <div className="flex flex-wrap items-center gap-3">
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="sr-only"
                aria-label="Upload photo file"
                onChange={(e) => void handleFileChange(e)}
              />
              <button
                type="button"
                className="btn outline"
                onClick={() => fileRef.current?.click()}
              >
                Upload photo
              </button>
              {avatarImage && (
                <button
                  type="button"
                  className="btn outline"
                  onClick={() => {
                    setPhotoError("");
                    onAvatarImageChange?.(null);
                  }}
                >
                  Remove photo
                </button>
              )}
            </div>
            <small>PNG, JPG, or WebP · Max 5 MB · Shown for this session.</small>
            {photoError && (
              <span role="alert" className="error">
                {photoError}
              </span>
            )}
          </div>
          <div className="field-group">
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
                  aria-pressed={!avatarImage && avatarId === opt.id}
                  onClick={() => {
                    setPhotoError("");
                    onAvatarImageChange?.(null);
                    onAvatarChange?.(opt.id);
                  }}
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
