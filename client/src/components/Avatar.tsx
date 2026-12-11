type AvatarProps = {
  name: string;
  className?: string;
};

export default function Avatar({ name, className = "" }: AvatarProps) {
  const initials = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("") || "?";

  return (
    <span
      role="img"
      aria-label={`${name || "User"} initials`}
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-emerald-50 font-semibold text-emerald-800 ring-1 ring-emerald-100 ${className}`}
    >
      {initials}
    </span>
  );
}
