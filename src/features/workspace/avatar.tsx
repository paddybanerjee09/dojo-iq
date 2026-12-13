import Image from "next/image";

export function Avatar({ profile, size = 36 }: {
  profile: { displayName: string; avatar: string | null };
  size?: number;
}) {
  const names = profile.displayName.trim().split(/\s+/);
  const initials = [names[0], ...(names.length > 1 ? names.slice(-1) : [])]
    .map((part) => Array.from(part)[0]).join("").toUpperCase();
  return (
    <span className="ws-avatar" aria-hidden="true"
      style={{ width: size, height: size, fontSize: size * 0.42 }}>
      {profile.avatar ? (
        <Image src={profile.avatar} alt="" width={size} height={size} />
      ) : initials}
    </span>
  );
}
