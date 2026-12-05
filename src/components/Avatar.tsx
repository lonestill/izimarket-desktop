import { useEffect, useState } from "react";
import type { AvatarSource } from "../types";

export type AvatarSize = "top" | "sm" | "md" | "lg";

function resolveSrc(avatar: AvatarSource | undefined): string | undefined {
  if (!avatar) return undefined;
  const value =
    typeof avatar === "string"
      ? avatar
      : avatar.medium ?? avatar.original ?? avatar.thumb;
  if (!value) return undefined;
  if (value.startsWith("/")) return `https://izi.market${value}`;
  return value;
}

function letter(name: string | null | undefined): string {
  const trimmed = name?.trim();
  if (!trimmed) return "?";
  return Array.from(trimmed)[0].toUpperCase();
}

export function Avatar({
  name,
  avatar,
  size = "md",
  className,
}: {
  name?: string | null;
  avatar?: AvatarSource;
  size?: AvatarSize;
  className?: string;
}) {
  const src = resolveSrc(avatar);
  const [brokenSrc, setBrokenSrc] = useState<string | null>(null);

  useEffect(() => {
    setBrokenSrc(null);
  }, [src]);

  const showImage = Boolean(src) && brokenSrc !== src;

  return (
    <span
      className={[
        "avatar",
        `avatar--${size}`,
        showImage ? "avatar--image" : "",
        className ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {showImage ? (
        <img
          src={src}
          alt=""
          draggable={false}
          loading="lazy"
          onError={() => setBrokenSrc(src ?? null)}
        />
      ) : (
        letter(name)
      )}
    </span>
  );
}
