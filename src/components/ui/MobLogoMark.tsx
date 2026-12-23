"use client";

import React from "react";

export function MobLogoMark({
  className = "w-8 h-8",
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 128 128"
      fill="none"
      aria-hidden="true"
      className={`${className} shrink-0`}
    >
      <rect width="128" height="128" rx="30" fill="#F5F2EA" />
      <rect
        x="1.5"
        y="1.5"
        width="125"
        height="125"
        rx="28.5"
        stroke="#181715"
        strokeOpacity="0.12"
        strokeWidth="3"
      />
      <path
        d="M 27 84 C 19 54 39 22 76 20 C 57 32 49 48 53 63 L 38 78 C 33 83 28 86 27 84 Z"
        fill="#181715"
      />
      <path
        d="M 101 44 C 109 74 89 106 52 108 C 71 96 79 80 75 65 L 90 50 C 95 45 100 42 101 44 Z"
        fill="#C85A32"
      />
      <path
        d="M 64 41 C 65.8 55 73 62.2 87 64 C 73 65.8 65.8 73 64 87 C 62.2 73 55 65.8 41 64 C 55 62.2 62.2 55 64 41 Z"
        fill="#181715"
      />
      <circle cx="64" cy="64" r="5.5" fill="#2E7D5B" />
    </svg>
  );
}
