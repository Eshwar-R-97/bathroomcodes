"use client";

/**
 * Haptic feedback.
 * - Android / Chrome: the Vibration API.
 * - iOS Safari (17.4+): no Vibration API, but toggling a native `<input switch>`
 *   fires the system haptic, so we click a hidden one.
 * - Desktop: no-op.
 */

export type Haptic = "tap" | "select" | "success" | "warning" | "flush";

const PATTERNS: Record<Haptic, number | number[]> = {
  tap: 10,
  select: 18,
  success: [20, 50, 30],
  warning: [40, 60, 40],
  flush: [15, 30, 15, 30, 60],
};

let iosSwitch: HTMLLabelElement | null = null;

function iosTick() {
  if (!iosSwitch) {
    const label = document.createElement("label");
    label.setAttribute("aria-hidden", "true");
    label.style.cssText = "position:fixed;left:-9999px;width:1px;height:1px;opacity:0;pointer-events:none";
    const input = document.createElement("input");
    input.type = "checkbox";
    input.setAttribute("switch", "");
    input.tabIndex = -1;
    label.appendChild(input);
    document.body.appendChild(label);
    iosSwitch = label;
  }
  iosSwitch.click();
}

export function haptic(kind: Haptic = "tap") {
  if (typeof window === "undefined") return;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  if (typeof navigator.vibrate === "function") {
    navigator.vibrate(PATTERNS[kind]);
    return;
  }
  // iOS: one tick per "beat" of the pattern, spaced out.
  const beats = Array.isArray(PATTERNS[kind]) ? Math.ceil((PATTERNS[kind] as number[]).length / 2) : 1;
  for (let i = 0; i < beats; i++) setTimeout(iosTick, i * 90);
}
