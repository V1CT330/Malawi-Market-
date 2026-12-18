import type { TextStyle } from "react-native";

export const marketColors = {
  primary: "#F97316",
  gradientStart: "#FF7A00",
  gradientEnd: "#EA580C",
  charcoal: "#111827",
  canvas: "#F6F7F9",
  surface: "#FFFFFF",
  border: "#E5E7EB",
  text: "#111827",
  secondaryText: "#4B5563",
  muted: "#6B7280",
  placeholder: "#9CA3AF",
  peach: "#FFF7ED",
  peachBorder: "#FDBA74",
  emerald: "#10B981",
  emeraldTint: "#ECFDF5",
  indigo: "#4F46E5",
  indigoTint: "#EEF2FF",
  amber: "#F59E0B",
  amberTint: "#FFFBEB",
  danger: "#DC2626",
  dangerTint: "#FEF2F2",
} as const;

export const marketType = {
  hero: { fontSize: 24, fontWeight: "800" as const, letterSpacing: -0.6, lineHeight: 30 },
  screenTitle: { fontSize: 23, fontWeight: "700" as const, letterSpacing: -0.4 },
  sectionTitle: { fontSize: 17, fontWeight: "700" as const, letterSpacing: -0.2 },
  cardTitle: { fontSize: 14, fontWeight: "600" as const, lineHeight: 19, color: marketColors.text },
  metadata: { fontSize: 12, fontWeight: "400" as const, color: marketColors.muted },
  price: { fontSize: 16, fontWeight: "800" as const, letterSpacing: -0.3, fontVariant: ["tabular-nums"] as TextStyle["fontVariant"] },
};

export const marketElevation = {
  card: {
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  primary: {
    shadowColor: "#F97316",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.22,
    shadowRadius: 16,
    elevation: 6,
  },
} as const;
