import React, { ReactNode, useRef } from "react";
import {
  ActivityIndicator, Animated, Pressable, StyleProp, StyleSheet, Text,
  TextStyle, View, ViewStyle
} from "react-native";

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

export function AppButton({
  label, onPress, variant = "primary", disabled = false, loading = false,
  leftIcon, rightIcon, style, textStyle, fullWidth = false, compact = false,
  accessibilityLabel,
}: AppButtonProps) {
  const scale = useRef(new Animated.Value(1)).current;
  const opacity = useRef(new Animated.Value(1)).current;
  const inactive = disabled || loading;

  const pressIn = () => {
    if (inactive) return;
    Animated.parallel([
      Animated.spring(scale, { toValue: 0.97, speed: 30, bounciness: 3, useNativeDriver: true }),
      Animated.timing(opacity, { toValue: 0.92, duration: 100, useNativeDriver: true }),
    ]).start();
  };

  const pressOut = () => {
    Animated.parallel([
      Animated.spring(scale, { toValue: 1, speed: 24, bounciness: 4, useNativeDriver: true }),
      Animated.timing(opacity, { toValue: 1, duration: 100, useNativeDriver: true }),
    ]).start();
  };

  const spinnerColor = variant === "secondary" || variant === "outline" || variant === "chip" || variant === "chipActive"
    ? "#C2410C"
    : variant === "danger" ? "#DC2626" : "#FFFFFF";

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || label}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      onPressIn={pressIn}
      onPressOut={pressOut}
      style={[styles.pressable, fullWidth && styles.fullWidth, style, disabled && styles.disabled]}
    >
      <Animated.View
        style={[
          styles.base,
          styles[variant],
          compact && styles.compact,
          fullWidth && styles.fullWidth,
          { transform: [{ scale }], opacity },
        ]}
      >
        <View style={styles.content}>
          {loading ? (
            <ActivityIndicator size="small" color={spinnerColor} />
          ) : (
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
      onPressIn={() => Animated.parallel([
        Animated.spring(scale, { toValue: 0.97, speed: 30, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.92, duration: 100, useNativeDriver: true }),
      ]).start()}
      onPressOut={() => Animated.parallel([
        Animated.spring(scale, { toValue: 1, speed: 24, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 1, duration: 100, useNativeDriver: true }),
      ]).start()}
      style={[styles.iconPressable, style, disabled && styles.disabled]}
    >
      <Animated.View style={[styles.iconButton, { transform: [{ scale }], opacity }]}>{children}</Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressable: { alignSelf: "flex-start" },
  fullWidth: { alignSelf: "stretch", width: "100%" },
  base: {
    minHeight: 46, borderRadius: 14, paddingHorizontal: 18,
    alignItems: "center", justifyContent: "center", overflow: "hidden",
  },
  primary: { backgroundColor: "#F26B1D", borderWidth: 1, borderColor: "#F26B1D" },
  hero: { minHeight: 44, borderRadius: 14, paddingHorizontal: 18, backgroundColor: "#202124", borderWidth: 1, borderColor: "#202124" },
  secondary: { minHeight: 44, backgroundColor: "#FFF4EB", borderWidth: 1, borderColor: "#F6D7C4", paddingHorizontal: 16 },
  outline: { minHeight: 44, backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E4E7EB", paddingHorizontal: 16 },
  chip: { minHeight: 34, borderRadius: 11, backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E4E7EB", paddingHorizontal: 13 },
  chipActive: { minHeight: 34, borderRadius: 11, backgroundColor: "#FFF0E5", borderWidth: 1, borderColor: "#F26B1D", paddingHorizontal: 13 },
  danger: { minHeight: 44, backgroundColor: "#FEF2F2", borderWidth: 1, borderColor: "#FECACA", paddingHorizontal: 16 },
  compact: { minHeight: 40, paddingHorizontal: 14 },
  content: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  label: { color: "#FFFFFF", fontSize: 14, fontWeight: "600", letterSpacing: 0, flexShrink: 1, textAlign: "center" },
  primaryLabel: { color: "#FFFFFF" },
  heroLabel: { color: "#FFFFFF", fontSize: 13 },
  secondaryLabel: { color: "#C2410C", fontSize: 14 },
  outlineLabel: { color: "#374151", fontSize: 14 },
  chipLabel: { color: "#4B5563", fontSize: 12, fontWeight: "600" },
  chipActiveLabel: { color: "#B94B0C", fontSize: 12, fontWeight: "700" },
  dangerLabel: { color: "#DC2626", fontSize: 14 },
  disabled: { opacity: 0.48 },
  iconPressable: { minWidth: 44, minHeight: 44 },
  iconButton: { width: 44, height: 44, borderRadius: 14, backgroundColor: "#FFF7ED", alignItems: "center", justifyContent: "center" },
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
