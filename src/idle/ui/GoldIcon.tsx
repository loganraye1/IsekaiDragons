// A small drawn gold coin (styled View, no image) so gold reads the same on
// every platform. The 🪙 emoji is missing from older Windows/Android fonts.

import { StyleSheet, View } from "react-native";

export default function GoldIcon({ size = 14 }: { size?: number }) {
  return (
    <View style={[styles.coin, { width: size, height: size, borderRadius: size / 2, borderWidth: Math.max(1, size * 0.12) }]}>
      <View style={[styles.shine, { width: size * 0.38, height: size * 0.38, borderRadius: size * 0.19 }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  coin: { backgroundColor: "#f8c24a", borderColor: "#a8711a", alignItems: "center", justifyContent: "center" },
  shine: { backgroundColor: "#ffe7a3" }
});
