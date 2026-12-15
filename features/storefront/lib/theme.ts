// Colour presets for buttons and highlights, chosen under Dashboard > Store.
export const themes = {
  classic: { label: "Classic black", primary: "oklch(9.65% 0 0)", hue: 0 },
  indigo: { label: "Indigo", primary: "oklch(45% 0.2 277)", hue: 30 },
  emerald: { label: "Emerald", primary: "oklch(48% 0.11 163)", hue: 285 },
  rose: { label: "Rose", primary: "oklch(52% 0.2 12)", hue: 130 },
  orange: { label: "Orange", primary: "oklch(58% 0.17 45)", hue: 170 },
} as const

export type ThemeName = keyof typeof themes

export function getTheme(name?: string | null) {
  return themes[(name && name in themes ? name : "classic") as ThemeName]
}
