const pastelPalette = [
  "#dcfce7",
  "#bae6fd",
  "#fee2e2",
  "#fef3c7",
  "#e0e7ff",
  "#f5d0fe",
  "#bbf7d0",
  "#c7d2fe",
  "#fed7aa",
  "#a5f3fc",
  "#fde68a",
  "#fecaca"
];

function getContrastColor(hex) {
  if (!hex) return "#111827";
  const c = String(hex).replace("#", "");
  if (c.length !== 6) return "#111827";
  const r = parseInt(c.substring(0, 2), 16);
  const g = parseInt(c.substring(2, 4), 16);
  const b = parseInt(c.substring(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.6 ? "#111827" : "#f9fafb";
}
