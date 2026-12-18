import React, { useEffect, useRef } from "react";
import { Animated, StyleSheet, View } from "react-native";

export function MarketSkeleton({ variant = "home" }: { variant?: "home" | "grid" }) {
  const opacity = useRef(new Animated.Value(0.48)).current;
  useEffect(() => {
    const animation = Animated.loop(Animated.sequence([
      Animated.timing(opacity, { toValue: 0.92, duration: 650, useNativeDriver: true }),
      Animated.timing(opacity, { toValue: 0.48, duration: 650, useNativeDriver: true }),
    ]));
    animation.start();
    return () => animation.stop();
  }, [opacity]);

  const Block = ({ style }: { style: any }) => (
    <Animated.View style={[styles.block, style, { opacity }]} />
  );

  if (variant === "grid") {
    return (
      <View style={styles.grid}>
        {[0, 1, 2, 3].map((item) => (
          <View key={item} style={styles.product}>
            <Block style={styles.square} />
            <Block style={styles.lineLong} />
            <Block style={styles.linePrice} />
            <Block style={styles.lineShort} />
          </View>
        ))}
      </View>
    );
  }

  return (
    <View style={styles.home}>
      <Block style={styles.hero} />
      <View style={styles.categories}>
        {[0, 1, 2, 3].map((item) => <Block key={item} style={styles.category} />)}
      </View>
      <View style={styles.grid}>
        {[0, 1].map((item) => (
          <View key={item} style={styles.product}>
            <Block style={styles.square} />
            <Block style={styles.lineLong} />
            <Block style={styles.linePrice} />
            <Block style={styles.lineShort} />
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  home: { paddingHorizontal: 14, paddingTop: 12, paddingBottom: 20 },
  block: { backgroundColor: "#E5E7EB", borderRadius: 10 },
  hero: { height: 150, borderRadius: 18, marginBottom: 18 },
  categories: { flexDirection: "row", gap: 10, marginBottom: 20 },
  category: { flex: 1, height: 88, borderRadius: 14 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12, paddingHorizontal: 14, paddingBottom: 24 },
  product: { width: "48%", gap: 8, marginBottom: 8 },
  square: { width: "100%", aspectRatio: 1, borderRadius: 14 },
  lineLong: { height: 12, width: "92%", marginTop: 2 },
  linePrice: { height: 15, width: "58%" },
  lineShort: { height: 10, width: "72%" },
});
