// 실제 후처리 모듈을 읽고 GPU 호출만 기록한다. 셰이더 컴파일·화면 품질·FPS 검사는 별도다.
// 실행: node tools/check-dino-render.mjs
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import * as THREE from '../vendor/three.module.js';
import * as GLSL from '../src/gfx/glsl.js';
import { DINO_QUALITY, createDinoQualityController } from '../v2/src/quality.js';

// 브라우저 import map의 'three'를 저장소의 같은 라이브러리로 연결한다.
async function load(relative, names, bindings) {
  const source = (await readFile(new URL(relative, import.meta.url), 'utf8'))
    .replace(/^import .*;\r?$/gm, '')
    .replace(/^export (?=(?:class|function|const)\b)/gm, '');
  return vm.runInNewContext(`${source}\n({${names.join(',')}})`, bindings, { filename: relative });
}
const { FullscreenQuad, BAKE_VERT } = await load('../src/gfx/bake.js', ['FullscreenQuad', 'BAKE_VERT'], { THREE, ...GLSL });
const { Bloom } = await load('../src/gfx/bloom.js', ['Bloom'], { THREE, FullscreenQuad, BAKE_VERT });
const { createFinalMaterial } = await load('../src/gfx/final.js', ['createFinalMaterial'], { THREE, BAKE_VERT, ...GLSL });
const { Post2 } = await load('../v2/src/post2.js', ['Post2'], { THREE, FullscreenQuad, BAKE_VERT, Bloom, createFinalMaterial });
let checks = 0;
const check = (name, fn) => { fn(); checks++; console.log(`통과 · ${name}`); };

function fixture(options) {
  const draws = [], scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(44, 16 / 9, 0.5, 2600);
  const renderer = {
    target: null,
    setRenderTarget(target) { this.target = target; },
    render(object) {
      const u = object.material?.uniforms;
      // Bloom은 같은 재질을 재사용하므로 호출 순간의 입력을 보존한다.
      draws.push({ target: this.target, material: object.material, src: u?.tSrc?.value,
        base: u?.tBase?.value, color: u?.tColor?.value, bloom: u?.tBloom?.value });
    },
  };
  const post = new Post2(renderer, options);
  post.setSize(1600, 900);
  return { post, renderer, draws, render: blur => post.render(scene, camera, 1, { focus: 9, blur }) };
}
function verifyInputs(draws) {
  for (const draw of draws) {
    if (!draw.target) continue;
    for (const texture of [draw.src, draw.base, draw.color, draw.bloom]) {
      assert.notEqual(texture, draw.target.texture, '출력 타깃의 텍스처를 동시에 입력으로 읽으면 안 됨');
    }
  }
}

function feed(controller, seconds, frames, active = true) {
  let changes = 0;
  for (let i = 0; i < frames; i++) if (controller.sample(seconds, active)) changes++;
  return changes;
}
const warm = controller => feed(controller, 1 / 60, 300);
check('공룡의 기존 그림자·MSAA·DOF·Bloom과 전체 패스 경로 보존', () => {
  assert.equal(DINO_QUALITY.maxRenderHeight, 1080);
  assert.equal(DINO_QUALITY.maxPixelRatio, 1.5);
  assert.equal(DINO_QUALITY.shadowMapSize, 2048);
  const f = fixture(DINO_QUALITY.post); f.render(0.5);
  assert.equal(f.post.rt.samples, 4);
  assert.equal(f.post.bloom.levels, 6);
  assert.ok(f.post.dof); assert.ok(f.post.rtB);
  assert.equal(f.draws.length, 15); // 장면 1 + AO 1 + DOF 1 + Bloom 11 + Final 1
  assert.equal(f.draws[1].target, f.post.rtA);
  assert.equal(f.draws[2].target, f.post.rtB);
  assert.equal(f.draws[3].src, f.post.rtB.texture);
  assert.equal(f.draws.at(-1).target, null);
  assert.equal(f.draws.at(-1).color, f.post.rtB.texture);
  assert.equal(f.draws.at(-1).bloom, f.post.bloom.up[0].texture);
  verifyInputs(f.draws);
});
check('정상 프레임에서는 해상도를 낮추거나 크기 갱신을 요청하지 않음', () => {
  const controller = createDinoQualityController();
  assert.equal(feed(controller, 1 / 60, 1200), 0);
  assert.equal(controller.maxRenderHeight, 1080);
});
check('5초 준비와 연속 2초 저성능을 모두 확인한 후 한 번 조정', () => {
  const controller = createDinoQualityController();
  assert.equal(feed(controller, 0.05, 100), 0); // 준비 5초
  assert.equal(feed(controller, 0.05, 20), 0); // 저성능 1초
  assert.equal(controller.maxRenderHeight, 1080);
  assert.equal(feed(controller, 0.05, 20), 1);
  assert.equal(controller.maxRenderHeight, 900);
});
check('평균 45ms 임계값을 적용하고 그보다 빠른 프레임은 유지', () => {
  const faster = createDinoQualityController(); warm(faster);
  assert.equal(feed(faster, 0.044, 200), 0);
  assert.equal(faster.maxRenderHeight, 1080);
  const atThreshold = createDinoQualityController(); warm(atThreshold);
  assert.equal(feed(atThreshold, 0.045, 46), 1); // 1.035초 창 2개
});
check('저성능 창 사이에 정상 창이 있으면 연속 누적 초기화', () => {
  const controller = createDinoQualityController(); warm(controller);
  assert.equal(feed(controller, 0.05, 20), 0);
  assert.equal(feed(controller, 1 / 60, 60), 0);
  assert.equal(feed(controller, 0.05, 20), 0);
  assert.equal(controller.maxRenderHeight, 1080);
  assert.equal(feed(controller, 0.05, 20), 1);
});
check('일시정지·숨김 등 비활성 상태는 준비와 저성능 누적을 초기화', () => {
  const controller = createDinoQualityController(); warm(controller);
  feed(controller, 0.05, 20);
  assert.equal(controller.sample(0, false), false);
  assert.equal(feed(controller, 0.05, 100), 0); // 복귀 후 준비 5초
  assert.equal(feed(controller, 0.05, 20), 0);
  assert.equal(controller.maxRenderHeight, 1080);
  assert.equal(feed(controller, 0.05, 20), 1);
});
check('정상 프레임 사이의 단발 긴 정지는 해상도를 낮추지 않음', () => {
  const controller = createDinoQualityController();
  for (let i = 0; i < 20; i++) {
    assert.equal(controller.sample(i % 2 ? 0.3 : 1, true), false);
    assert.equal(feed(controller, 1 / 60, 60), 0);
  }
  assert.equal(controller.maxRenderHeight, 1080);
});
for (const seconds of [0.3, 1]) {
  check(`${seconds * 1000}ms 프레임이 계속되면 4fps 미만에서도 한 번 조정`, () => {
    const controller = createDinoQualityController();
    // 처음 두 긴 프레임은 제외한다. 이후 250ms씩 준비 5초와 저성능 2초를 확인한다.
    assert.equal(feed(controller, seconds, 29), 0);
    assert.equal(controller.maxRenderHeight, 1080);
    assert.equal(controller.sample(seconds, true), true);
    assert.equal(controller.maxRenderHeight, 900);
    assert.equal(feed(controller, seconds, 100), 0);
  });
}
check('정상 프레임이 끼면 긴 프레임의 연속 판정을 초기화', () => {
  const controller = createDinoQualityController(); warm(controller);
  assert.equal(feed(controller, 0.05, 20), 0); // 저성능 1초
  assert.equal(feed(controller, 0.3, 2), 0);
  assert.equal(controller.sample(0.02, true), false);
  assert.equal(feed(controller, 0.3, 2), 0); // 다시 처음 두 긴 프레임이므로 제외
  assert.equal(feed(controller, 0.05, 19), 0);
  assert.equal(controller.maxRenderHeight, 1080);
  assert.equal(controller.sample(0.05, true), true);
});
check('비활성 상태는 긴 프레임 연속 판정과 준비 시간을 함께 초기화', () => {
  const controller = createDinoQualityController();
  assert.equal(feed(controller, 0.3, 2), 0);
  assert.equal(controller.sample(1, false), false);
  assert.equal(feed(controller, 0.3, 29), 0);
  assert.equal(controller.sample(0.3, true), true);
});
check('잘못된 시간값은 긴 프레임 연속 판정을 끊고 준비에 포함하지 않음', () => {
  for (const invalid of [0, -1, NaN, Infinity]) {
    const controller = createDinoQualityController();
    assert.equal(feed(controller, 0.3, 2), 0);
    assert.equal(controller.sample(invalid, true), false);
    assert.equal(feed(controller, 0.3, 29), 0);
    assert.equal(controller.sample(0.3, true), true);
  }
});
check('한 번 낮춘 뒤 프레임 회복·일시정지에도 재조정하지 않음', () => {
  const controller = createDinoQualityController(); warm(controller);
  assert.equal(feed(controller, 0.05, 40), 1);
  assert.equal(feed(controller, 1 / 60, 600), 0);
  assert.equal(controller.sample(0, false), false);
  assert.equal(feed(controller, 0.05, 200), 0);
  assert.equal(controller.maxRenderHeight, 900);
});

// 실제 공룡 화면의 resize 함수를 실행해 controller 연결까지 확인한다.
const playSource = await readFile(new URL('../v2/src/play.js', import.meta.url), 'utf8');
const resizeSource = playSource.match(/function resize\(\) \{[\s\S]*?\n\}/)?.[0];
assert.ok(resizeSource, '공룡 화면의 resize 함수가 필요함');
check('실제 resize가 기본 1080px·저성능 900px과 DPR 상한을 적용', () => {
  for (const reduced of [false, true]) {
    const renderQuality = createDinoQualityController();
    if (reduced) { warm(renderQuality); feed(renderQuality, 0.05, 40); }
    for (const [width, height, devicePixelRatio] of [[2560, 1440, 1], [1280, 720, 3], [800, 480, 1]]) {
      const { post } = fixture(DINO_QUALITY.post);
      const camera = new THREE.PerspectiveCamera();
      const renderer = {
        ratio: 0, width: 0, height: 0,
        setPixelRatio(value) { this.ratio = value; },
        setSize(w, h) { this.width = w; this.height = h; },
        getDrawingBufferSize(out) { return out.set(Math.floor(this.width * this.ratio), Math.floor(this.height * this.ratio)); },
      };
      vm.runInNewContext(`(${resizeSource})();`, {
        THREE, DINO_QUALITY, renderQuality, renderer, camera, post, devicePixelRatio,
        canvas: { clientWidth: width, clientHeight: height }, innerWidth: width, innerHeight: height,
      });
      assert.ok(renderer.ratio <= DINO_QUALITY.maxPixelRatio);
      assert.ok(renderer.ratio <= devicePixelRatio);
      assert.equal(post.h, Math.floor(Math.min(height * devicePixelRatio, height * 1.5, reduced ? 900 : 1080)));
      assert.equal(camera.aspect, width / height);
    }
  }
});
console.log(`공룡 품질·후처리 ${checks}건 통과 · GPU/에뮬레이터 실행 없음`);
