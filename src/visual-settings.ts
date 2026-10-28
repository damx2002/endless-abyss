// Presentation preferences deliberately live outside the character/cloud payload.
export const VISUAL_KEY = "endless-abyss-visual-v05";
export interface VisualSettings {
  effects: boolean;
  reducedMotion: boolean;
  lowPower: boolean;
  sound: boolean;
}
export function readVisualSettings(raw: string | null, prefersReduced = false): VisualSettings {
  const defaults = { effects: true, reducedMotion: prefersReduced, lowPower: false, sound: false };
  try {
    const value = JSON.parse(raw ?? "null");
    if (!value || typeof value !== "object") return defaults;
    for (const key of Object.keys(defaults) as (keyof VisualSettings)[])
      if (typeof value[key] === "boolean") defaults[key] = value[key];
  } catch { /* A broken preference must never block a character save. */ }
  return defaults;
}
let raw: string | null = null;
try { if (typeof localStorage !== "undefined") raw = localStorage.getItem(VISUAL_KEY); } catch {}
export const visuals = readVisualSettings(raw,
  typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches);
export function applyVisualSettings(patch: Partial<VisualSettings>) {
  Object.assign(visuals, patch);
  try { localStorage.setItem(VISUAL_KEY, JSON.stringify(visuals)); } catch {}
  document.documentElement.classList.toggle("reduce-motion", visuals.reducedMotion || visuals.lowPower);
  document.documentElement.classList.toggle("low-power", visuals.lowPower);
  window.dispatchEvent(new Event("visual-settings-change"));
}
