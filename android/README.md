# android/ — 차량 수신 스켈레톤

차 안에서 신호를 받아 여정 JSON 을 쓰고, 정차 때만 놀이를 열고, 차의 한 줄을 한 번 읽어 주는 Kotlin 코드의 **뼈대**입니다.
아직 빌드하지 않았고 실차·에뮬레이터에서 확인하지 않았습니다(2차 범위). 1차에서는 "어떻게 붙이는지"를 코드로 보이는 것이 목적입니다.

| 파일 | 하는 일 |
|---|---|
| `JourneyRecorder.kt` | Vehicle SDK(Wiper·Light·EvBattery·Fuel·Odometer)와 NaviHelper 를 구독해 `docs/여정-JSON-스키마.md` 형식으로 기기 안에 저장 |
| `ParkedGate.kt` | CarUxRestrictions·주차 상태로 놀이 잠금/열기, 주차 확인 뒤 TextToSpeech SDK(ON_DEVICE)로 차의 한 줄을 한 번 |

## 이름 규칙

- 공개 개발 문서에서 확인한 모듈·도메인·메서드 이름만 씁니다(2026-11-09 기준: Vehicle SDK v2.3.2, NaviHelper SDK v3.0.5, TextToSpeech SDK v3.3.1).
- 확인하지 못한 필드·콜백 이름은 `TODO(2차)` 주석으로 비워 두었습니다. 추측한 이름은 쓰지 않았습니다.
- 권한은 Pleos App Market 과 사전 협의·승인된 범위에서만 선언·호출합니다. 공모전 빌드가 실행되는 것과 입점할 수 있는 것은 다르다고 봅니다.

## 설계 원칙

차량 데이터는 읽기만 하고 운전을 채점하지 않습니다. 기록은 기기 안에 둡니다. 주행 중에는 화면·소리 없이 기록만 하고,
상태를 확인하지 못하면 잠금을 유지합니다. 지원하지 않는 신호는 "확인 불가"로 남겨 카드에서 추정·미확인을 구분합니다.

PC 시안(`../index.html`)은 같은 JSON 형식의 가상 여정(`../data/drive-log-*.json`)으로 돌아갑니다.
