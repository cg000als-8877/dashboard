"use client";

import React from 'react';

/* eslint-disable @next/next/no-img-element */
export function BrandLogo({ className = 'w-7 h-7' }) {
  return (
    <span className={`relative inline-flex items-center justify-center shrink-0 select-none ${className}`}>
      <img
        src="/DAY%20MODE.png"
        alt="Byzid Apparels logo"
        className="w-full h-full object-contain dark:hidden"
        loading="eager"
        decoding="sync"
        draggable={false}
      />
      <img
        src="/NIGHT%20MODE.png"
        alt="Byzid Apparels logo"
        className="w-full h-full object-contain hidden dark:block"
        loading="eager"
        decoding="sync"
        draggable={false}
      />
    </span>
  );
}

export default BrandLogo;
