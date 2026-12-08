// Shared compact number format for the idle screens: 999, 1.2K, 3.4M, 5.6B,
// 7.8T, then letter suffixes aa, ab, ... for anything bigger.

const NAMED = ["", "K", "M", "B", "T"];

function suffixFor(group: number) {
  if (group < NAMED.length) return NAMED[group];
  const i = group - NAMED.length; // 0 => "aa"
  return String.fromCharCode(97 + Math.floor(i / 26) % 26) + String.fromCharCode(97 + (i % 26));
}

export function formatNumber(value: number) {
  if (!Number.isFinite(value)) return "0";
  const sign = value < 0 ? "-" : "";
  const abs = Math.abs(value);
  if (abs < 1000) {
    return sign + (abs < 10 && !Number.isInteger(abs) ? abs.toFixed(1) : Math.floor(abs).toString());
  }
  let group = Math.floor(Math.log10(abs) / 3);
  let scaled = abs / Math.pow(1000, group);
  // One decimal under 100, none above; decide after rounding so 99.96K reads 100K.
  let text = scaled.toFixed(Number(scaled.toFixed(1)) >= 100 ? 0 : 1);
  // 999.6K should read 1.0M, not 1000K.
  if (Number(text) >= 1000) {
    group += 1;
    scaled /= 1000;
    text = scaled.toFixed(1);
  }
  return `${sign}${text}${suffixFor(group)}`;
}
