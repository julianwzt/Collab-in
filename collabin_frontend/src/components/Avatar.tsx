"use client";

import React, { useState } from "react";

interface AvatarProps {
  src?: string | null;
  name?: string | null;
  size?: number;
  className?: string;
}

export function Avatar({ src, name, size = 40, className = "" }: AvatarProps) {
  const [imgError, setImgError] = useState(false);

  const initials = (name || "U")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");

  if (src && !imgError) {
    return (
      <img
        src={src}
        alt={name || "User"}
        width={size}
        height={size}
        onError={() => setImgError(true)}
        style={{ width: size, height: size }}
        className={`rounded-full object-cover border border-gray-200 bg-orange-50 shrink-0 ${className}`}
      />
    );
  }

  return (
    <div
      style={{ width: size, height: size, fontSize: Math.max(12, Math.round(size * 0.36)) }}
      className={`rounded-full bg-[#FFF1E0] text-[#F7941D] font-bold flex items-center justify-center border border-orange-200 shrink-0 select-none ${className}`}
    >
      {initials || "U"}
    </div>
  );
}
