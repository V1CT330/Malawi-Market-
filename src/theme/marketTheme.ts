import type { TextStyle } from "react-native";

export const marketColors = {
  primary: "#F26B1D",
  gradientStart: "#FF6A00",
  gradientEnd: "#FF3D00",
  charcoal: "#202124",
  canvas: "#F7F8FA",
  surface: "#FFFFFF",
  border: "#E8EAED",
  text: "#202124",
  secondaryText: "#5F6368",
  muted: "#5F6368",
  placeholder: "#9CA3AF",
  peach: "#FFF4EB",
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
  hero: { fontSize: 22, fontWeight: "700" as const, letterSpacing: -0.35, lineHeight: 28 },
  screenTitle: { fontSize: 22, fontWeight: "600" as const, letterSpacing: -0.25 },
  sectionTitle: { fontSize: 16, fontWeight: "600" as const, letterSpacing: -0.1 },
  cardTitle: { fontSize: 14, fontWeight: "500" as const, lineHeight: 19, color: marketColors.text },
  metadata: { fontSize: 12, fontWeight: "400" as const, color: marketColors.muted },
  price: { fontSize: 15, fontWeight: "700" as const, letterSpacing: -0.2, fontVariant: ["tabular-nums"] as TextStyle["fontVariant"] },
};

export const marketElevation = {
  card: {
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.035,
    shadowRadius: 5,
    elevation: 1,
  },
  primary: {
    shadowColor: "#F97316",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 9,
    elevation: 3,
  },
} as const;
