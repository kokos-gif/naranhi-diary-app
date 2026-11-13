// 날씨 카드(3D) 자료 — 날씨 8종 · 하늘 4가지 · 계절 땅색 · 예시 기록값, 그리고 "날씨 × 하늘" 색 한 벌을 만드는 palette().
// 32벌을 손으로 고르지 않는다: 하늘(빛 · 하늘색) × 날씨(구름 양 · 안개 · 무게) × 계절(땅색)을 곱해 만든다. 색을 고칠 때는 아래 표만 고친다.
// 카드에 찍히는 날짜 · 곳 · 수치는 시안용 예시값이다(실제 관측 아님). 해 뜸 · 해 짐만 날짜 · 좌표로 계산한다.

export const HOR = -0.1;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// ── 색 도우미(배열 [r, g, b] 로 섞고, 칠할 때 css() 로 바꾼다)
export const rgb = c => { if (Array.isArray(c)) return c; const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
export const mix = (a, b, t) => { const p = rgb(a), q = rgb(b); return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t]; };
const mul = (a, b) => { const p = rgb(a), q = rgb(b); return [p[0] * q[0] / 255, p[1] * q[1] / 255, p[2] * q[2] / 255]; };
const ch = v => Math.round(clamp(v, 0, 255));
export const css = (c, al = 1) => { const [r, g, b] = rgb(c).map(ch); return al >= 1 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${Math.max(0, al).toFixed(3)})`; };
export const hexOf = c => '#' + rgb(c).map(v => ch(v).toString(16).padStart(2, '0')).join('');
const desat = (c, t) => { const [r, g, b] = rgb(c), l = 0.299 * r + 0.587 * g + 0.114 * b; return mix(c, [l, l, l], t); };

// ── 하늘 4가지: 맑을 때 하늘색(sky) · 구름이 다 덮었을 때 하늘색(over, 같은 자리 수) · 해/달 · 땅을 비추는 빛(mul · tint) · 구름 색
// ly = 빛이 오는 높이(1 = 위, 음수 = 지평선 아래에서 구름 밑을 물들임)
export const SKIES = [
  { id: 'day', ko: '낮', en: 'DAYLIGHT',
    sky: [[0, '#1a4abf'], [0.42, '#3c83e6'], [0.78, '#96c3f4'], [1, '#e0efff']],
    over: [[0, '#7d899f'], [0.42, '#919cb1'], [0.78, '#aeb7c7'], [1, '#cfd5de']],
    orb: { x: -0.24, y: 0.34, r: 0.052, color: '#fffbea', g0: 'rgba(255,250,228,0.85)', g1: 'rgba(205,230,255,0)' },
    mul: '#ffffff', tint: null, ly: 1,
    cloud: { lit: '#ffffff', shade: '#a2b0cc', dark: '#6e7c9c', rim: '#ffffff' },
    frame: 0xeef0f8, title: '#ffffff', sub: '#eef4ff', stars: 0, dust: 0xffffff },
  { id: 'sunset', ko: '노을', en: 'SUNSET',
    sky: [[0, '#25276c'], [0.34, '#5b3e97'], [0.62, '#d0607b'], [0.82, '#f69869'], [1, '#ffd78a']],
    over: [[0, '#3c3560'], [0.34, '#5d4571'], [0.62, '#9e5a74'], [0.82, '#d27f6c'], [1, '#f0ae7c']],
    orb: { x: 0.1, y: 0.0, r: 0.06, color: '#fff1c6', g0: 'rgba(255,196,120,0.9)', g1: 'rgba(255,110,130,0)' },
    mul: '#ffd6b8', tint: ['#ff8a5c', 0.1], ly: -0.6,
    cloud: { lit: '#ffd2a0', shade: '#7c5c98', dark: '#4a3a6c', rim: '#ffe6b0' },
    frame: 0xf4e2d6, title: '#fff6e6', sub: '#ffe2cf', stars: 0, dust: 0xffd8b0 },
  { id: 'dawn', ko: '새벽', en: 'DAWN',
    sky: [[0, '#0f1544'], [0.38, '#34397b'], [0.68, '#9b76b1'], [0.88, '#eda5b5'], [1, '#ffe2cc']],
    over: [[0, '#2d2f5a'], [0.38, '#45476f'], [0.68, '#7b6b95'], [0.88, '#b695a9'], [1, '#d9bdc1']],
    orb: { x: 0.05, y: 0.04, r: 0.045, color: '#fff3e6', g0: 'rgba(255,205,205,0.75)', g1: 'rgba(205,165,255,0)' },
    mul: '#d8cbec', tint: ['#b48ac8', 0.1], ly: -0.4,
    cloud: { lit: '#ffdbe4', shade: '#5e5c9c', dark: '#383a6e', rim: '#ffd0dc' },
    frame: 0xe6e2f4, title: '#ffffff', sub: '#f1e8ff', stars: 120, dust: 0xffe0ee },
  { id: 'night', ko: '밤', en: 'NIGHT', night: true,
    sky: [[0, '#02041a'], [0.5, '#0a1648'], [0.85, '#1c2c6c'], [1, '#34448a']],
    over: [[0, '#07081a'], [0.5, '#0e1230'], [0.85, '#191e40'], [1, '#272d52']],
    orb: { x: -0.22, y: 0.32, r: 0.05, color: '#f6f2d6', g0: 'rgba(200,225,255,0.55)', g1: 'rgba(120,170,255,0)' },
    mul: '#5c6cab', tint: ['#0e1846', 0.12], ly: 1,
    cloud: { lit: '#8f9bd0', shade: '#222a56', dark: '#11152f', rim: '#c8d4ff' },
    frame: 0x283048, title: '#fff0b8', sub: '#c4ecff', stars: 460, dust: 0xd0d8ff },
];

// ── 계절 땅색(날씨마다 하나): 먼 산 · 야산 · 숲(상록 · 활엽) · 들 · 정자나무 · 앞 둔덕
const SEASON = {
  autumn: { ridge: ['#8a96c4', '#6c78aa'], hill: ['#b9783f', '#7a4a2d'], pine: ['#2f4a39', '#1d3428'], decid: ['#e3a644', '#cf6d32', '#b8462c', '#d9b04c'], pineRatio: 0.35,
    field: ['#d9b563', '#c79f4d', '#e2c27a', '#b98d43'], hedge: '#7a5a34', crop: '#8a6a32', tree: ['#f0b443', '#dc7a31', '#c45a2a'], trunk: '#4a3328',
    ground: ['#9a7a48', '#6a5032'], plume: '#f5ecd8', fg: 'reed' },
  late: { ridge: ['#8890b4', '#6a7298'], hill: ['#8e7458', '#5c4a3a'], pine: ['#2e4638', '#1c3026'], decid: ['#a8784a', '#8a6040', '#b88a52'], pineRatio: 0.45,
    field: ['#ab9670', '#9a8462', '#b8a47e', '#8a7656'], hedge: '#5e4c38', crop: '#6e5a40', tree: ['#c58a46', '#a8683a'], sparse: 0.55, trunk: '#46362e',
    ground: ['#7e6a50', '#544636'], plume: '#d8ccb4', fg: 'dry' },
  spring: { ridge: ['#8aa0c4', '#6e86ac'], hill: ['#86ba68', '#4f8c48'], pine: ['#3a6a48', '#264c34'], decid: ['#a9d470', '#c5e48c', '#f2c6d6', '#8cc466'], pineRatio: 0.3,
    field: ['#9fc673', '#86b65f', '#b4d38a', '#78a85e'], paddy: true, hedge: '#5c7a3c', crop: '#5e8a40', tree: ['#b9de84', '#93c564', '#cde89a'], blossom: '#f9d2de', trunk: '#4e3a2e',
    ground: ['#6e9a52', '#466a38'], plume: '#f0f4e0', fg: 'spring' },
  summer: { ridge: ['#7c96bc', '#5e7aa4'], hill: ['#3f8b45', '#1f5531'], pine: ['#24543a', '#163a28'], decid: ['#3d8f3f', '#4fa046', '#2f7a36'], pineRatio: 0.3,
    field: ['#5fae43', '#4c9a38', '#73bd52', '#3f8a33'], hedge: '#2f6a2c', crop: '#3a7a2e', tree: ['#3f9441', '#2b7333', '#58a84a'], trunk: '#3e3026',
    ground: ['#3f7a34', '#28522a'], plume: '#e0f0d0', fg: 'lush' },
  winter: { ridge: ['#eef2fa', '#b9c5e2'], hill: ['#f1f4fb', '#c3cde6'], pine: ['#24443a', '#16302a'], decid: ['#7c6c66'], pineRatio: 0.55, snow: true,
    field: ['#f5f7fc', '#e8edf7', '#eff3fa', '#dde4f1'], hedge: '#a8a0a0', crop: '#9a8a7a', tree: null, trunk: '#4a3a36',
    ground: ['#f2f5fb', '#c2cce6'], plume: '#ffffff', fg: 'snow' },
};

// ── 날씨 8종(대표가 고른 7종 + 흐림). cover = 구름 양, fog = 안개, heavy = 하늘이 어두운 정도.
// rec = 예시 기록(날짜 · 곳 · 가상 기상 수치). 현재 외부 기상 API는 연결하지 않았다. 실제 관측값으로 사용하지 않는다.
export const WEATHERS = [
  { id: 'clear', no: '01', ko: '맑음', en: 'CLEAR SKY', season: 'autumn', cover: 0.06, fog: 0, heavy: 0, clouds: 'fair', lights: false, wiper: '꺼짐',
    rec: { date: '2026-10-03', place: '강원 평창군', en: 'PYEONGCHANG', ll: [128.3903, 37.3705], temp: 17, hum: 41, wind: ['북서', 2.1], rain: null, vis: '20km 넘음' } },
  { id: 'fog', no: '02', ko: '안개', en: 'FOG', season: 'autumn', cover: 0.3, fog: 0.88, heavy: 0, clouds: 'thin', lights: true, wiper: '꺼짐',
    rec: { date: '2026-10-18', place: '강원 춘천시', en: 'CHUNCHEON', ll: [127.7298, 37.8813], temp: 8, hum: 98, wind: ['고요', 0.3], rain: null, vis: '0.3km' } },
  { id: 'drizzle', no: '03', ko: '보슬비', en: 'DRIZZLE', season: 'spring', cover: 0.66, fog: 0.5, heavy: 0.2, clouds: 'low', rain: 'drizzle', glass: 'drops', lights: true, wiper: '간헐',
    rec: { date: '2026-04-11', place: '전남 담양군', en: 'DAMYANG', ll: [126.9882, 35.3211], temp: 13, hum: 93, wind: ['남동', 1.2], rain: ['비', '0.6mm/h'], vis: '4km' } },
  { id: 'snow', no: '04', ko: '눈', en: 'SNOW', season: 'winter', cover: 0.5, fog: 0.12, heavy: 0.1, clouds: 'snow', snow: 'light', glass: 'frost', lights: false, wiper: '간헐',
    rec: { date: '2026-02-08', place: '강원 평창군 대관령면', en: 'DAEGWALLYEONG', ll: [128.7573, 37.6771], temp: -4, hum: 76, wind: ['북', 2.4], rain: ['적설', '1.2cm'], vis: '6km' } },
  { id: 'heavysnow', no: '05', ko: '함박눈', en: 'HEAVY SNOW', season: 'winter', cover: 0.86, fog: 0.38, heavy: 0.35, clouds: 'snowdeck', snow: 'heavy', glass: 'frost', lights: true, wiper: '연속',
    rec: { date: '2026-01-24', place: '강원 강릉시', en: 'GANGNEUNG', ll: [128.8761, 37.7519], temp: -1, hum: 91, wind: ['북동', 1.4], rain: ['적설', '시간당 3.1cm'], vis: '0.8km' } },
  { id: 'downpour', no: '06', ko: '폭우', en: 'DOWNPOUR', season: 'summer', cover: 0.96, fog: 0.42, heavy: 1, clouds: 'nimbo', rain: 'heavy', glass: 'streams', lights: true, wiper: '빠름',
    rec: { date: '2026-07-14', place: '충북 청주시', en: 'CHEONGJU', ll: [127.489, 36.6424], temp: 24, hum: 97, wind: ['남서', 6.8], rain: ['비', '42mm/h'], vis: '1.5km' } },
  { id: 'thunder', no: '07', ko: '번개', en: 'THUNDER', season: 'summer', cover: 0.5, fog: 0.16, heavy: 0.7, clouds: 'cb', rain: 'storm', glass: 'drops', bolt: true, lights: true, wiper: '연속',
    rec: { date: '2026-08-02', place: '대전 유성구', en: 'DAEJEON', ll: [127.3561, 36.3624], temp: 28, hum: 84, wind: ['서', 5.2], rain: ['비', '8mm/h'], vis: '6km', lightning: '1시간 23번' } },
  { id: 'cloudy', no: '08', ko: '흐림', en: 'CLOUDY', season: 'late', cover: 0.74, fog: 0.12, heavy: 0.15, clouds: 'strato', lights: false, wiper: '꺼짐',
    rec: { date: '2026-11-01', place: '충북 충주시', en: 'CHUNGJU', ll: [127.9259, 36.991], temp: 9, hum: 66, wind: ['서', 1.6], rain: null, vis: '12km' } },
];

// ── 해 뜸 · 해 짐(근사식, 한국 표준시). 앱 계산 값이라 뒷면에 "앱 계산"으로 적는다
export const hhmm = m => { const v = ((Math.round(m) % 1440) + 1440) % 1440; return `${String(Math.floor(v / 60)).padStart(2, '0')}:${String(v % 60).padStart(2, '0')}`; };
export function sunTimes(date, lat, lon) {
  const [y, m, d] = date.split('-').map(Number);
  const N = Math.round((Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 0)) / 864e5);
  const g = 2 * Math.PI / 365 * (N - 1 - 0.375);                            // 한국 정오 무렵
  const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const dec = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const la = lat * Math.PI / 180, z = 90.833 * Math.PI / 180;
  const ha = Math.acos(clamp(Math.cos(z) / (Math.cos(la) * Math.cos(dec)) - Math.tan(la) * Math.tan(dec), -1, 1)) * 180 / Math.PI;
  const riseM = 720 - 4 * (lon + ha) - eq + 540, setM = 720 - 4 * (lon - ha) - eq + 540;
  return { rise: hhmm(riseM), set: hhmm(setM), riseM, setM };
}

// ── "날씨 × 하늘" 한 벌
export function palette(w, s) {
  const si = SKIES.indexOf(s), cv = w.cover, heavy = w.heavy ?? 0, seas = SEASON[w.season], k = clamp(cv * 1.05);
  const skyA = s.sky.map(([o, c], j) => [o, mix(c, s.over[j][1], k)]);
  const skyAt = o => { for (let j = 1; j < skyA.length; j++) if (o <= skyA[j][0]) { const [o0, c0] = skyA[j - 1], [o1, c1] = skyA[j]; return mix(c0, c1, (o - o0) / (o1 - o0)); } return skyA.at(-1)[1]; };
  const horizonRGB = skyA.at(-1)[1];
  const fogRGB = s.night ? mix(horizonRGB, '#46507c', 0.35) : mix(horizonRGB, '#ffffff', 0.22);
  const light = mul(s.mul, mix('#ffffff', '#a6abb8', clamp(cv * 0.45 + heavy * 0.4)));
  const fogAt = d => clamp(w.fog * sm(0.1, 2.3, d) + 0.16 * sm(1.4, 2.4, d) * (1 - w.fog));
  // 땅 · 물체 색: 빛 곱하기 → 노을 · 새벽 물들이기 → 흐린 날 채도 빼기 → 깊이만큼 안개
  const LA = (c, d = 1) => { let q = mul(c, light); if (s.tint) q = mix(q, s.tint[0], s.tint[1]); q = desat(q, cv * 0.28); return mix(q, fogRGB, fogAt(d)); };
  const L = (c, d = 1, al = 1) => css(LA(c, d), al);
  const cl = s.cloud;
  const cloud = {
    lit: mix(cl.lit, cl.shade, cv * 0.25 + heavy * 0.35),
    shade: mix(cl.shade, '#2a2e40', heavy * 0.55),
    dark: mix(cl.dark, '#16182a', heavy * 0.6),
    rim: rgb(cl.rim),
  };
  const sun = sunTimes(w.rec.date, w.rec.ll[1], w.rec.ll[0]);
  const at = { day: 13 * 60 + 40, sunset: sun.setM - 6, dawn: sun.riseM - 24, night: sun.setM + 170 }[s.id];
  const tempOff = { day: 0, sunset: -2, dawn: -4, night: -3 }[s.id];
  return {
    w, s, seas, seed: 7100 + Number(w.no) * 37 + si * 11, night: !!s.night, ly: s.ly, lx: s.orb.x < 0 ? -1 : 1,
    sky: skyA.map(([o, c]) => [o, css(c)]), skyA, skyAt, horizonRGB, fogRGB, fogAt, L, LA,
    orb: s.orb, orbVis: (1 - sm(0.42, 0.92, cv)) * (w.rain || w.snow ? 0.45 : 1), stars: Math.round(s.stars * (1 - sm(0.2, 0.7, cv)) * (1 - w.fog * 0.85)),
    cloud, mist: s.night ? 'rgb(150,170,220)' : css(mix(fogRGB, '#ffffff', 0.4)),
    rain: s.night ? 'rgb(170,190,240)' : 'rgb(236,243,255)', snow: s.night ? '#e2e9ff' : '#ffffff', lamp: '#ffd98e',
    lightsOn: s.id !== 'day' || !!w.lights, windowsOn: s.id !== 'day' || heavy >= 0.7,
    frame: s.frame, title: s.title, sub: s.sub, dust: s.dust,
    time: hhmm(at), temp: w.rec.temp + tempOff, sun,
    skyName: s.id === 'day' && cv < 0.4 ? '청명한 낮' : s.ko,
  };
}
