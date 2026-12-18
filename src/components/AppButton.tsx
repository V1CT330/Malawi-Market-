import React, { ReactNode, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator, Animated, Pressable, StyleProp, StyleSheet, Text,
  TextStyle, View, ViewStyle
} from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

export type AppButtonVariant = "primary" | "hero" | "secondary" | "outline" | "chip" | "chipActive" | "danger";

type AppButtonProps = {
  label: string;
  onPress: () => void;
  variant?: AppButtonVariant;
  disabled?: boolean;
  loading?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  fullWidth?: boolean;
  compact?: boolean;
  accessibilityLabel?: string;
};

const gradients: Record<string, [string, string, string]> = {
  primary: ["#FF7A00", "#F97316", "#EA580C"],
  hero: ["#1F2937", "#111827", "#111827"],
};

export function AppButton({
  label, onPress, variant = "primary", disabled = false, loading = false,
  leftIcon, rightIcon, style, textStyle, fullWidth = false, compact = false,
  accessibilityLabel,
}: AppButtonProps) {
  const scale = useRef(new Animated.Value(1)).current;
  const opacity = useRef(new Animated.Value(1)).current;
  const [measuredWidth, setMeasuredWidth] = useState<number | undefined>();
  useEffect(() => { setMeasuredWidth(undefined); }, [label, variant]);
  const inactive = disabled || loading;
  const gradient = disabled ? ["#9CA3AF", "#9CA3AF", "#9CA3AF"] : gradients[variant];
  const pressIn = () => Animated.parallel([
    Animated.spring(scale, { toValue: 0.96, speed: 30, bounciness: 4, useNativeDriver: true }),
    Animated.timing(opacity, { toValue: 0.9, duration: 100, useNativeDriver: true }),
  ]).start();
  const pressOut = () => Animated.parallel([
    Animated.spring(scale, { toValue: 1, speed: 24, bounciness: 5, useNativeDriver: true }),
    Animated.timing(opacity, { toValue: 1, duration: 100, useNativeDriver: true }),
  ]).start();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || label}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      onPressIn={pressIn}
      onPressOut={pressOut}
      style={[styles.pressable, fullWidth && styles.fullWidth, style, inactive && styles.disabled]}
    >
      <Animated.View style={[
        styles.base,
        styles[variant],
        compact && styles.compact,
        fullWidth && styles.fullWidth,
        gradient && styles.gradientBase,
        disabled && styles.disabledVisual,
        measuredWidth !== undefined && !fullWidth && { width: measuredWidth },
        { transform: [{ scale }], opacity },
      ]} onLayout={event => { if (measuredWidth === undefined && !fullWidth) setMeasuredWidth(event.nativeEvent.layout.width); }}>
        {gradient ? (
          <Svg pointerEvents="none" width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none" style={StyleSheet.absoluteFill}>
            <Defs>
              <LinearGradient id="marketButtonGradient" x1="0" y1="1" x2="1" y2="0">
                <Stop offset="0" stopColor={gradient[0]} />
                <Stop offset="0.55" stopColor={gradient[1]} />
                <Stop offset="1" stopColor={gradient[2]} />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="100" height="100" rx="14" fill="url(#marketButtonGradient)" />
          </Svg>
        ) : null}
        <View style={styles.content}>
          {loading ? <ActivityIndicator size="small" color={variant === "secondary" || variant === "outline" || variant === "chip" ? "#C2410C" : variant === "danger" ? "#DC2626" : "#FFFFFF"} /> : (
            <>
              {leftIcon}
              <Text numberOfLines={1} style={[styles.label, labelStyles[variant], textStyle]}>{label}</Text>
              {rightIcon}
            </>
          )}
        </View>
      </Animated.View>
    </Pressable>
  );
}

type IconButtonProps = {
  children: ReactNode;
  onPress: () => void;
  accessibilityLabel: string;
  style?: StyleProp<ViewStyle>;
  disabled?: boolean;
};

export function IconButton({ children, onPress, accessibilityLabel, style, disabled = false }: IconButtonProps) {
  const scale = useRef(new Animated.Value(1)).current;
  const opacity = useRef(new Animated.Value(1)).current;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      hitSlop={6}
      onPress={onPress}
      onPressIn={() => Animated.parallel([Animated.spring(scale, { toValue: 0.96, speed: 30, useNativeDriver: true }), Animated.timing(opacity, { toValue: 0.9, duration: 100, useNativeDriver: true })]).start()}
      onPressOut={() => Animated.parallel([Animated.spring(scale, { toValue: 1, speed: 24, useNativeDriver: true }), Animated.timing(opacity, { toValue: 1, duration: 100, useNativeDriver: true })]).start()}
      style={[styles.iconPressable, style, disabled && styles.disabled]}
    >
      <Animated.View style={[styles.iconButton, { transform: [{ scale }], opacity }]}>{children}</Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressable: { alignSelf: "flex-start" },
  fullWidth: { alignSelf: "stretch", width: "100%" },
  base: { minHeight: 50, borderRadius: 14, paddingHorizontal: 20, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  primary: { backgroundColor: "#F97316", borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.35)", shadowColor: "#F97316", shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.24, shadowRadius: 12, elevation: 5 },
  hero: { minHeight: 40, borderRadius: 999, paddingHorizontal: 18, backgroundColor: "#111827", borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.15)" },
  secondary: { minHeight: 46, backgroundColor: "#FFF7ED", borderWidth: 1.5, borderColor: "#FDBA74", paddingHorizontal: 16 },
  outline: { minHeight: 46, backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E5E7EB", paddingHorizontal: 16 },
  chip: { minHeight: 36, borderRadius: 999, backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E5E7EB", paddingHorizontal: 14 },
  chipActive: { minHeight: 36, borderRadius: 999, backgroundColor: "#F97316", borderWidth: 1, borderColor: "#F97316", paddingHorizontal: 14, shadowColor: "#F97316", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.16, shadowRadius: 5, elevation: 2 },
  danger: { minHeight: 48, backgroundColor: "#FEF2F2", borderWidth: 1, borderColor: "#FECACA", paddingHorizontal: 16 },
  gradientBase: { backgroundColor: "transparent", shadowColor: "#F97316" },
  compact: { minHeight: 40, paddingHorizontal: 14 },
  content: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  label: { color: "#FFFFFF", fontSize: 15, fontWeight: "700", letterSpacing: 0.15 },
  primaryLabel: { color: "#FFFFFF" },
  heroLabel: { color: "#FFFFFF", fontSize: 13 },
  secondaryLabel: { color: "#C2410C", fontSize: 14 },
  outlineLabel: { color: "#374151", fontSize: 14 },
  chipLabel: { color: "#4B5563", fontSize: 12, fontWeight: "600" },
  chipActiveLabel: { color: "#FFFFFF", fontSize: 12, fontWeight: "700" },
  dangerLabel: { color: "#DC2626", fontSize: 14 },
  disabled: { opacity: 0.45 },
  disabledVisual: { shadowOpacity: 0, shadowRadius: 0, elevation: 0 },
  iconPressable: { minWidth: 44, minHeight: 44 },
  iconButton: { width: 44, height: 44, borderRadius: 12, backgroundColor: "#FFF7ED", alignItems: "center", justifyContent: "center" },
});

const labelStyles: Record<AppButtonVariant, TextStyle> = {
  primary: styles.primaryLabel,
  hero: styles.heroLabel,
  secondary: styles.secondaryLabel,
  outline: styles.outlineLabel,
  chip: styles.chipLabel,
  chipActive: styles.chipActiveLabel,
  danger: styles.dangerLabel,
};
