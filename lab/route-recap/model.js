import { DATA } from './demo-data.js';
export { DATA };
export const DURATION = 30;
export const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = t => { t = clamp(t); return t * t * (3 - 2 * t); };
const stop = DATA.stops[0];
export function recordTime(playback) {
  if (playback <= 2.4) return 0;
  if (playback < 10.4) return lerp(0, stop.time, (playback - 2.4) / 8);
  if (playback < 13.4) return lerp(stop.time, stop.time + stop.durationSeconds, (playback - 10.4) / 3);
  return lerp(stop.time + stop.durationSeconds, DATA.durationSeconds, clamp((playback - 13.4) / 9));
}
export function sampleAt(time) {
  const records = DATA.records;
  time = clamp(time, 0, DATA.durationSeconds);
  let lo = 0, hi = records.length - 1;
  while (lo < hi) { const mid = Math.ceil((lo + hi) / 2); if (records[mid][0] <= time) lo = mid; else hi = mid - 1; }
  const a = records[lo], b = records[Math.min(lo + 1, records.length - 1)];
  const mix = b[0] === a[0] ? 0 : clamp((time - a[0]) / (b[0] - a[0]));
  const resting = time >= stop.time && time < stop.time + stop.durationSeconds;
  return { time, lon: lerp(a[1], b[1], mix), lat: lerp(a[2], b[2], mix), distance: lerp(a[3], b[3], mix), resting, arrived: time >= DATA.durationSeconds };
}
export function clockAt(time) {
  const [h, m] = DATA.start.split(':').map(Number);
  const all = h * 60 + m + Math.floor(time / 60);
  return `${String(Math.floor(all / 60)).padStart(2, '0')}:${String(all % 60).padStart(2, '0')}`;
}
export function minutesText(seconds) {
  const min = Math.floor(seconds / 60), h = Math.floor(min / 60), m = min % 60;
  return h ? `${h}시간 ${m}분` : `${m}분`;
}
export function phaseAt(t) {
  if (t >= 25.4) return 3;
  if (t >= 22.4) return 2;
  if (t >= 2.4) return 1;
  return 0;
}
export function snapshot() {
  return {schema: 1, id: DATA.id, synthetic: true, date: DATA.date, from: DATA.from, to: DATA.to, start: DATA.start, end: DATA.end, distanceMeters: DATA.distanceMeters, durationSeconds: DATA.durationSeconds, stops: DATA.stops, line: DATA.line, samples: DATA.records.map(r => [r[0], r[3]]), provenance: DATA.provenance};
}
