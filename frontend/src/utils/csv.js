import { rawToVolts } from "./measurements.js";

// CSV is always built client-side now — there's no backend to generate it,
// and the ESP32 only serves raw recording JSON.
export function recordingToCsv(recording) {
  const chIds = Object.keys(recording.samples?.channels || {});
  const gains = Object.fromEntries(chIds.map((c) => [c, recording.channels?.[c]?.gain || 1]));
  const header = ["index", "t_ms", ...chIds.flatMap((c) => [`${c}_raw`, `${c}_volts`])];
  const lines = [header.join(",")];
  const t = recording.samples?.t || [];
  for (let i = 0; i < t.length; i++) {
    const cells = [i, t[i].toFixed(3)];
    for (const c of chIds) {
      const raw = recording.samples.channels[c]?.[i];
      cells.push(raw ?? "", raw !== undefined ? rawToVolts(raw, gains[c]).toFixed(5) : "");
    }
    lines.push(cells.join(","));
  }
  return lines.join("\n");
}

export function downloadText(text, filename, mime = "text/csv") {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function safeFilename(name) {
  return (name || "capture").replace(/[^a-z0-9-_]+/gi, "_");
}
