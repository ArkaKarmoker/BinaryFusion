"use client";

import { motion } from "motion/react";
import { EASE_OUT_EXPO } from "./MotionPrimitives";

export function MobileAppMockup() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.65, ease: EASE_OUT_EXPO }}
      className="relative flex justify-center py-6"
    >
      {/* Layer 1: Wide Pure Monochrome Studio Backlight Halo */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[112%] w-[420px] max-w-[95vw] rounded-full opacity-95 bg-[radial-gradient(ellipse_66%_68%_at_50%_48%,rgba(9,9,11,0.10)_0%,rgba(9,9,11,0.035)_45%,transparent_74%)] dark:bg-[radial-gradient(ellipse_66%_68%_at_50%_48%,rgba(255,255,255,0.14)_0%,rgba(255,255,255,0.045)_44%,transparent_74%)]"
      />

      {/* Layer 2: Tight Silhouette Rim Glow Tracing the Chassis */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[88%] w-[290px] sm:w-[310px] rounded-[52px] bg-zinc-900/[0.08] dark:bg-white/[0.09] blur-2xl"
      />

      {/* Layer 3: Grounded Elliptical Floor Contact Shadow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 left-1/2 -translate-x-1/2 h-7 w-[240px] rounded-full bg-zinc-950/28 dark:bg-black/90 blur-xl"
      />

      <motion.div
        whileHover={{ y: -6, rotate: -0.5 }}
        transition={{ type: "spring", stiffness: 260, damping: 22 }}
        className="relative select-none"
      >
        {/* Hardware Side Buttons — Right Edge (Volume Rocker + Power) */}
        <span
          aria-hidden="true"
          className="absolute -right-[3px] top-[104px] h-14 w-[3px] rounded-r-sm bg-gradient-to-b from-zinc-400 via-zinc-300 to-zinc-400 dark:from-zinc-600 dark:via-zinc-500 dark:to-zinc-700"
        />
        <span
          aria-hidden="true"
          className="absolute -right-[3px] top-[176px] h-9 w-[3px] rounded-r-sm bg-gradient-to-b from-zinc-400 via-zinc-300 to-zinc-400 dark:from-zinc-600 dark:via-zinc-500 dark:to-zinc-700"
        />

        {/* Machined Titanium Outer Chassis (Silver Titanium in Light Mode, Space-Black Titanium in Dark Mode) */}
        <div className="relative w-[282px] sm:w-[302px] rounded-[44px] p-[3px] bg-gradient-to-br from-zinc-200 via-zinc-400/90 to-zinc-300 dark:from-zinc-500/80 dark:via-zinc-800 dark:to-zinc-600/80 shadow-[0_34px_76px_-18px_rgba(9,9,11,0.34),0_10px_24px_-8px_rgba(9,9,11,0.18)] dark:shadow-[0_38px_88px_-14px_rgba(0,0,0,0.95),0_0_0_1px_rgba(255,255,255,0.12),0_0_44px_-12px_rgba(255,255,255,0.14)]">
          {/* Subtle Metallic Rim Specular Edge */}
          <div className="relative rounded-[41px] bg-[#0a0a0c] p-[8px] ring-1 ring-inset ring-white/15">
            {/* Edge-to-Edge OLED Screen */}
            <div className="relative flex flex-col aspect-[390/844] w-full overflow-hidden rounded-[34px] bg-background ring-1 ring-black/10 dark:ring-white/5">
              {/* Realistic Android Status Bar + Punch-Hole Camera */}
              <div className="relative z-10 flex h-7 shrink-0 items-center justify-between bg-background px-5 text-foreground">
                <span className="font-mono text-[10px] font-semibold tracking-tight">9:41</span>

                {/* Centered Punch-Hole Front Camera with Subtle Lens Reflection */}
                <span
                  aria-hidden="true"
                  className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex h-3 w-3 items-center justify-center rounded-full bg-zinc-950 ring-1 ring-zinc-700/70"
                >
                  <span className="h-1 w-1 rounded-full bg-sky-900/80 translate-x-[0.5px] -translate-y-[0.5px]" />
                </span>

                {/* Signal + Wi-Fi + Battery */}
                <div className="flex items-center gap-1.5 text-foreground" aria-hidden="true">
                  <svg className="h-2.5 w-3" viewBox="0 0 14 10" fill="currentColor">
                    <rect x="0" y="6.5" width="2.2" height="3.5" rx="0.6" />
                    <rect x="3.8" y="4.5" width="2.2" height="5.5" rx="0.6" />
                    <rect x="7.6" y="2.3" width="2.2" height="7.7" rx="0.6" />
                    <rect x="11.4" y="0" width="2.2" height="10" rx="0.6" />
                  </svg>
                  <svg className="h-2.5 w-4.5" viewBox="0 0 22 11" fill="none">
                    <rect
                      x="0.75"
                      y="0.75"
                      width="17.5"
                      height="9.5"
                      rx="2.2"
                      stroke="currentColor"
                      strokeOpacity="0.65"
                      strokeWidth="1.2"
                    />
                    <rect x="2.4" y="2.4" width="12.5" height="6.2" rx="1" fill="currentColor" />
                    <rect
                      x="19.5"
                      y="3.5"
                      width="1.8"
                      height="4"
                      rx="0.7"
                      fill="currentColor"
                      fillOpacity="0.65"
                    />
                  </svg>
                </div>
              </div>

              {/* Real Theme-Adaptive Mobile View of BinaryFusion v2 (scrollbar cleanly cropped) */}
              <div className="relative flex-1 overflow-hidden bg-background">
                <img
                  src="/images/mobile-mockup-dark.png?v=2"
                  alt="BinaryFusion mobile terminal in dark mode"
                  className="hidden dark:block h-full w-[calc(100%+6px)] max-w-none object-cover object-left-top"
                />
                <img
                  src="/images/mobile-mockup-light.png?v=2"
                  alt="BinaryFusion mobile terminal in light mode"
                  className="block dark:hidden h-full w-[calc(100%+6px)] max-w-none object-cover object-left-top"
                />
              </div>

              {/* Bottom System Gesture Pill */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex h-5 items-end justify-center bg-gradient-to-t from-background/90 via-background/40 to-transparent pb-1.5"
              >
                <span className="h-1 w-24 rounded-full bg-foreground/35" />
              </div>

              {/* Subtle Glass Specular Sheen */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-20 rounded-[34px] bg-gradient-to-tr from-transparent via-white/[0.025] to-white/[0.07] dark:via-white/[0.015] dark:to-white/[0.04]"
              />
            </div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
