// Row styles shared by the Dragon tab, the companion list and the Evolve
// chooser, kept in their own module so those files don't import each other.

import { StyleSheet } from "react-native";
import { uiTheme } from "../../constants/theme";

const c = uiTheme.colors;
export const rowStyles = StyleSheet.create({
  root: { flex: 1 },
  statStrip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: c.panelStrong,
    borderBottomWidth: 1,
    borderBottomColor: c.border
  },
  stats: { flex: 1, flexDirection: "row", justifyContent: "space-between", gap: 4 },
  stat: { alignItems: "center", minWidth: 54 },
  inline: { flexDirection: "row", alignItems: "center", gap: 5, flexShrink: 1 },

  statValue: { color: c.text, fontSize: 14, fontWeight: "800" },
  statLabel: { color: c.faint, fontSize: 10, fontWeight: "700" },
  modes: { flexDirection: "row", gap: 4 },
  mode: { paddingHorizontal: 8, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: c.border, minWidth: 36, alignItems: "center" },
  modeActive: { backgroundColor: c.gold, borderColor: c.gold },
  modeText: { color: c.muted, fontSize: 12, fontWeight: "800" },
  modeTextActive: { color: c.goldDark },
  currency: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 14, paddingTop: 8, gap: 8 },
  goldAmount: { color: c.gold, fontSize: 24, fontWeight: "900", flexShrink: 1 },
  soulfire: { color: "#ffb37a", fontSize: 13, fontWeight: "800", flexShrink: 1 },
  currencyRight: { alignItems: "flex-end", gap: 2, flexShrink: 1 },
  starscale: { color: "#9fdcff", fontSize: 12, fontWeight: "800", flexShrink: 1 },
  rebirthFill: { backgroundColor: "#8fb8ff" },
  rebirthRow: { borderColor: "#8fb8ff", backgroundColor: "rgba(143,184,255,0.12)" },
  rebirthIconFrame: { borderColor: "#8fb8ff" },
  rebirthButton: { backgroundColor: "#8fb8ff" },
  rebirthText: { color: "#101a3a" },
  evolveProgress: { paddingHorizontal: 14, paddingTop: 4, gap: 3 },
  evolveTrack: { height: 5, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.1)", overflow: "hidden" },
  evolveFill: { height: "100%", backgroundColor: c.green },
  evolveNote: { color: c.faint, fontSize: 11 },
  list: { flex: 1 },
  listContent: { padding: 12, gap: 8 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 10,
    borderRadius: uiTheme.radius.sm,
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.panelRaised
  },
  evolveRow: { borderColor: c.green, backgroundColor: "rgba(143,255,210,0.12)" },
  iconFrame: {
    width: 48,
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: c.borderStrong,
    backgroundColor: "rgba(0,0,0,0.35)",
    alignItems: "center",
    justifyContent: "center"
  },
  evolveIconFrame: { borderColor: c.green },

  rowBody: { flex: 1, gap: 2 },
  rowName: { color: c.text, fontSize: 15, fontWeight: "800" },
  rowLevel: { color: c.muted, fontSize: 12, fontWeight: "700" },
  rowEffect: { color: c.muted, fontSize: 12 },
  nameLine: { flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" },
  bestRow: { borderColor: c.gold, backgroundColor: "rgba(255,206,92,0.08)" },
  bestTag: { paddingHorizontal: 6, paddingVertical: 1, borderRadius: 6, backgroundColor: c.gold },
  bestTagText: { color: c.goldDark, fontSize: 10, fontWeight: "900", letterSpacing: 0.5 },
  guideDot: { width: 20, height: 20, borderRadius: 10, borderWidth: 1, borderColor: c.borderStrong, alignItems: "center", justifyContent: "center" },
  guideDotText: { color: c.muted, fontSize: 12, fontWeight: "900" },
  costButton: { minWidth: 86, paddingVertical: 6, paddingHorizontal: 8, borderRadius: 10, backgroundColor: c.gold, alignItems: "center" },
  costButtonDisabled: { opacity: 0.35 },
  evolveButton: { backgroundColor: c.green },
  costCount: { color: c.goldDark, fontSize: 11, fontWeight: "800" },
  costValue: { color: c.goldDark, fontSize: 14, fontWeight: "900" }
});
