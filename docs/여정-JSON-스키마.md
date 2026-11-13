# 여정 JSON 스키마

차가 기록하는 한 구간(출발~도착 주차)의 형식입니다. 차량 수신 뼈대(`android/JourneyRecorder.kt`)의 목표 출력 형식이며, PC 시안(`src/source.js` → `normalize()`)은 시연 기록으로 일기·카드·놀이판을 만듭니다. 실제 SDK 수신·저장은 통합 전입니다.
같은 JSON 이면 같은 카드와 같은 판이 나옵니다(`tools/check-determinism.mjs`). 파일 시연 기록 A1·A2·B1·B2·C1과 코드로 구성하는 G1이 있으며, 시연 기록은 `synthetic: true`입니다.

## 1. 머리

| 키 | 형 | 뜻 |
|---|---|---|
| `synthetic` | bool | 가상 기록이면 `true`. 화면에 "시연용 가상 주행 기록" 띠를 띄움. 실차 기록은 `false` |
| `label` | string | 사람용 꼬리표(가상 기록에만) |
| `name` · `journey` · `leg` | string · string · int | 기록 이름(A1), 여정 글자(A), 구간 번호(1). 실차에서는 날짜·시각으로 대신 |
| `title` | string | 카드 제목 후보("맑은 토요일 낮"). 비우면 날씨·시각에서 규칙으로 만듦 |
| `date` · `start` | "YYYY-MM-DD" · "HH:mm" | 출발 날짜·시각 |
| `from` · `to` | string \| null | 출발지·도착지 이름(NaviHelper). 보호자 설정으로 가릴 수 있음 |
| `road` | string \| null | 주된 도로 이름(선택) |
| `vehicle.energy` | "ev" \| "fuel" \| "hybrid" \| "unknown" | 충전(EvBattery)·주유(Fuel) 중 어느 신호가 있는지. 현재 적용 차종은 fuel·hybrid |
| `capabilities` | object | 신호별 지원 여부(`wiper`·`light`·`ev`·`fuel`·`odometer`·`gear` → `true`/`false`/`"unavailable"`). 가상 기록에는 없음 |
| `route` | string | (가상 기록만) 경로 파일. 실차에서는 `records` 의 위치 표본이 경로 |
| `records` | array | 아래 2절 |

## 2. `records[]` 한 줄

| 키 | 형 | 뜻 |
|---|---|---|
| `t` | int | 출발 뒤 초 |
| `lat` · `lon` | number | 위경도(NaviHelper 현재 위치 모델) |
| `gear` | "P" \| "D" \| "R" \| "N" \| "?" | 그 시점 기어. 못 읽으면 `"?"`(잠금 유지) |
| `event` | string(선택) | 아래 표. PC 시안이 읽는 이름 그대로 |
| `place` | string(선택) | `rest_area` · `charger` · `gas_station` · `parking` |
| `value` | int(선택) | `charge_start`·`charge_pct`·`charge_end` 는 배터리 %, `fuel_*` 는 연료 % |
| `estimated` | bool(선택) | 차에서 직접 받지 않고 지도·시각에서 추정했으면 `true` → 카드에 "추정" 표시 |

| `event` | 출처 | 카드·놀이에 나타나는 자리 |
|---|---|---|
| `tunnel_in` · `tunnel_out` | 지도 경로 추정(`estimated: true`) | 터널 탐험 카드, 놀이판의 터널·보스 |
| `rain_on` · `rain_off` | Vehicle SDK Wiper(와이퍼 켜짐·꺼짐을 비로 추정) | 비 구간, 카드색 청록, 빗길 호위 카드, 놀이판의 비 |
| `window_open` | 차창 열림(Vehicle SDK Window) | 놀이판의 깃발 구간과 "창문이 열렸어" 칩. 카드 없음 |
| `light_on` · `light_off`(계획) | Vehicle SDK Light | 밤길 판정 보조. 지금 시안은 출발 시각으로 밤을 정함 |
| `hard_brake` | 기록만 | 우리 차 브레이크등 연출뿐. 카드·점수·칩 없음(운전을 채점하지 않는다) |
| `stop` | 내비·정차 시간 | 휴게소 보급 카드(`place: rest_area`) |
| `charge_start` · `charge_pct` · `charge_end` | Vehicle SDK EvBattery | 차의 한 줄("25분 충전하며 쉬었어"), 도착 장면 |
| `fuel_start` · `fuel_end` | Vehicle SDK Fuel | 차의 한 줄("주유하고 10분 쉬었어") |
| `arrive` | NaviHelper 안내 종료 | 구간 끝(`place: parking`). 놀이는 이 뒤 정차 동안 한 판 |

## 3. 기록 간격·크기(실차 수신 설계 목표)

- 위치 표본은 10초 또는 200m 중 먼저 오는 쪽. 3시간 주행이면 약 1,100줄, 100KB 안팎.
- 사건 줄은 사건이 날 때만. 와이퍼가 10초 안에 껐다 켜지면(간헐) 한 번의 `rain_on`으로 합친다.
- 기록은 기기 안 `files/journeys/` 에만 둔다. 서버 전송 없음. 보호자가 여정 단위로 삭제할 수 있다.

## 4. 가상 기록과 실차 기록의 차이

| | 가상(`data/`) | 실차(계획) |
|---|---|---|
| `synthetic` | `true` | `false` |
| 경로 | `route` 파일 + 표본 | 표본만 |
| `capabilities` | 없음(전부 있다고 봄) | 지원 여부 그대로 |
| 터널 | 미리 넣은 사건 | 지도 추정 + `estimated: true` |
| 충전·주유 | 여정 A 는 주유(`gas_station`), B 는 충전(`charger`) 예시 | 차종에 따라 `fuel_*` 또는 `charge_*` |
