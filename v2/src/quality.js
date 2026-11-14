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
const LONG_FRAME_CONFIRM_COUNT = 3;
const EPSILON = 1e-9;

export function createDinoQualityController() {
  let maxRenderHeight = DINO_QUALITY.maxRenderHeight;
  let warmup = 0, elapsed = 0, frames = 0, slowElapsed = 0, longFrames = 0;
  function resetSamples() {
    warmup = 0;
    elapsed = 0;
    frames = 0;
    slowElapsed = 0;
    longFrames = 0;
  }
  return Object.freeze({
    get maxRenderHeight() { return maxRenderHeight; },
    // 반환값이 true일 때만 타깃 크기를 갱신한다. 일시정지·복귀에 따른 크기 왕복은 없다.
    sample(rawSeconds, active) {
      if (!active) { resetSamples(); return false; }
      if (maxRenderHeight !== DINO_QUALITY.maxRenderHeight) return false;
      if (!Number.isFinite(rawSeconds) || rawSeconds <= 0) { longFrames = 0; return false; }
      let seconds = rawSeconds;
      if (rawSeconds > STALL_SECONDS) {
        // 단발 정지는 제외하되 연속 3회부터는 지속 저성능으로 판정한다.
        // 긴 한 프레임이 준비·평균 구간을 한꺼번에 채우지 않도록 250ms만 반영한다.
        longFrames = Math.min(LONG_FRAME_CONFIRM_COUNT, longFrames + 1);
        if (longFrames < LONG_FRAME_CONFIRM_COUNT) return false;
        seconds = STALL_SECONDS;
      } else longFrames = 0;
      if (warmup < WARMUP_SECONDS) {
        warmup = Math.min(WARMUP_SECONDS, warmup + seconds);
        if (WARMUP_SECONDS - warmup < EPSILON) warmup = WARMUP_SECONDS;
        return false;
      }
      elapsed += seconds;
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
