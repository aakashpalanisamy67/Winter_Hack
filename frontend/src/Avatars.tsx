export type AvatarId = "santa" | "tree" | "mountain" | "snowman" | "snowflake";

export const AVATAR_OPTIONS: { id: AvatarId; label: string }[] = [
  { id: "santa", label: "Santa silhouette" },
  { id: "tree", label: "Pine tree silhouette" },
  { id: "mountain", label: "Mountain silhouette" },
  { id: "snowman", label: "Snowman silhouette" },
  { id: "snowflake", label: "Snowflake silhouette" },
];

export function pickDefaultAvatar(seed?: string): AvatarId {
  if (!seed) return "santa";
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return AVATAR_OPTIONS[hash % AVATAR_OPTIONS.length].id;
}

export function SilhouetteAvatar({
  id = "santa",
  size = 28,
}: {
  id?: AvatarId;
  size?: number;
}) {
  const option = AVATAR_OPTIONS.find((a) => a.id === id) ?? AVATAR_OPTIONS[0];
  return (
    <svg
      width={size}
      height={size}
      viewBox="-3 -3 42 42"
      fill="none"
      role="img"
      aria-label={option.label}
      className="avatar-svg"
    >
      {id === "santa" && (
        <>
          <path
            d="M18 5C13 5 10 9 10 14H26C26 9 23 5 18 5Z"
            fill="currentColor"
          />
          <circle cx="26" cy="10" r="2.5" fill="currentColor" opacity="0.8" />
          <rect x="9" y="13.5" width="18" height="3" rx="1.5" fill="currentColor" opacity="0.65" />
          <path
            d="M10 18C10 24 13.5 30 18 30C22.5 30 26 24 26 18H10Z"
            fill="currentColor"
          />
        </>
      )}
      {id === "tree" && (
        <>
          <path d="M18 5L10 16H14L8.5 24H13.5L7.5 30H28.5L22.5 24H27.5L22 16H26L18 5Z" fill="currentColor" />
          <rect x="16.5" y="29" width="3" height="3" fill="currentColor" opacity="0.7" />
        </>
      )}
      {id === "mountain" && (
        <>
          <path d="M4 29L14.5 10L20.5 20L24.5 14L32 29H4Z" fill="currentColor" />
          <path d="M14.5 10L11.5 16H17.5L14.5 10Z" fill="currentColor" opacity="0.45" />
        </>
      )}
      {id === "snowman" && (
        <>
          <circle cx="18" cy="11.5" r="4.5" fill="currentColor" />
          <circle cx="18" cy="23" r="7" fill="currentColor" />
          <rect x="13" y="6" width="10" height="2" rx="1" fill="currentColor" opacity="0.7" />
        </>
      )}
      {id === "snowflake" && (
        <path
          d="M18 5V31M7 11.5L29 24.5M29 11.5L7 24.5M14.5 7.5L18 11L21.5 7.5M14.5 28.5L18 25L21.5 28.5"
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

export function ProfileAvatar({
  id = "santa",
  image,
  size = 28,
}: {
  id?: AvatarId;
  image?: string | null;
  size?: number;
}) {
  if (image && image.startsWith("data:image/")) {
    return (
      <img
        src={image}
        alt="Profile picture"
        className="avatar-img"
        style={{ width: size, height: size }}
      />
    );
  }
  return <SilhouetteAvatar id={id} size={size} />;
}
