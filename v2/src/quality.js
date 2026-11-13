// 기존 그림 효과와 1080px 상한을 유지한다. 지속적인 저성능이 확인되면 해상도만 한 번 낮춘다.
export const DINO_QUALITY = Object.freeze({
  maxPixelRatio: 1.5,
  maxRenderHeight: 1080,
  reducedRenderHeight: 900,
  shadowMapSize: 2048,
  post: Object.freeze({ msaa: 4 }),
});

const WARMUP_SECONDS = 5;
const WINDOW_SECONDS = 1;
const SLOW_FRAME_SECONDS = 0.045;
const SLOW_SECONDS = 2;
const STALL_SECONDS = 0.25;
const EPSILON = 1e-9;

export function createDinoQualityController() {
  let maxRenderHeight = DINO_QUALITY.maxRenderHeight;
  let warmup = 0, elapsed = 0, frames = 0, slowElapsed = 0;
  function resetSamples() {
    warmup = 0;
    elapsed = 0;
    frames = 0;
    slowElapsed = 0;
  }
  return Object.freeze({
    get maxRenderHeight() { return maxRenderHeight; },
    // 반환값이 true일 때만 타깃 크기를 갱신한다. 일시정지·복귀에 따른 크기 왕복은 없다.
    sample(rawSeconds, active) {
      if (!active) { resetSamples(); return false; }
      if (maxRenderHeight !== DINO_QUALITY.maxRenderHeight) return false;
      if (!Number.isFinite(rawSeconds) || rawSeconds <= 0 || rawSeconds > STALL_SECONDS) return false;
      if (warmup < WARMUP_SECONDS) {
        warmup = Math.min(WARMUP_SECONDS, warmup + rawSeconds);
        if (WARMUP_SECONDS - warmup < EPSILON) warmup = WARMUP_SECONDS;
        return false;
      }
      elapsed += rawSeconds;
      frames++;
      if (elapsed + EPSILON < WINDOW_SECONDS) return false;
      const average = elapsed / frames;
      slowElapsed = average + EPSILON >= SLOW_FRAME_SECONDS ? slowElapsed + elapsed : 0;
      elapsed = 0;
      frames = 0;
      if (slowElapsed + EPSILON < SLOW_SECONDS) return false;
      maxRenderHeight = DINO_QUALITY.reducedRenderHeight;
      return true;
    },
  });
}
