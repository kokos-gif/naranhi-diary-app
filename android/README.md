# Android 시연 앱

`app/`은 기존 웹 프로토타입을 오프라인으로 실행하는 Android 앱입니다. 모든 화면 위에 **시연용 · 가상 여행 기록 · 차량 연결 없음**을 표시합니다. 실제 차량 SDK나 주차 상태를 연결한 앱이 아닙니다.

## 빌드

- JDK 17, Android SDK Platform 35, Build Tools 35.0.0
- Gradle 8.9, Android Gradle Plugin 8.7.3, AndroidX WebKit 1.12.1
- 최소 Android 9(API 28), OpenGL ES 3.0과 최신 Android System WebView 필요
- Gradle을 직접 실행할 때는 `ANDROID_HOME` 또는 이 폴더의 비공개 `local.properties`에 SDK 위치를 설정합니다. 최상위 안내의 `build-release.ps1`을 사용하려면 `JAVA_HOME`과 `ANDROID_HOME`을 모두 설정해야 합니다.

이 폴더에서 실행합니다.

```powershell
.\gradlew.bat :app:assembleDebug
```

Debug 결과: `app/build/outputs/apk/debug/app-debug.apk`. Debug 앱은 별도 패키지 `app.naranhi.diary.demo.debug`를 사용합니다.

Release는 저장소 밖의 서명키와 다음 환경 변수를 먼저 준비합니다. 서명키·암호를 Git이나 문서에 넣지 않습니다.

| 환경 변수 | 값 |
|---|---|
| `NARANHI_STORE_FILE` | 서명키 파일의 절대 경로 |
| `NARANHI_STORE_PASSWORD` | 키 저장소 암호 |
| `NARANHI_KEY_ALIAS` | 서명키 별칭 |
| `NARANHI_KEY_PASSWORD` | 서명키 암호 |

```powershell
.\gradlew.bat :app:assembleRelease :app:lintRelease
```

Release 결과: `app/build/outputs/apk/release/app-release.apk`. 현재 버전은 `1.0.4-demo`(`versionCode 5`)입니다. 서명 설정이 빠지면 release 빌드를 중단합니다. 최종 제출 APK와 실제 설치 검증 결과는 저장소 최상위 README에서 안내합니다. 제출용 `build-release.ps1`은 소스 변경을 먼저 커밋해야 실행할 수 있습니다. 빌드 도중 소스가 바뀌거나 APK의 웹 파일이 소스와 다르면 기존 제출 APK를 교체하지 않고 중단합니다.

`syncWebAssets` 작업이 저장소 최상위의 실행용 HTML·CSS·JS·데이터·그림·모델·라이브러리를 빌드 출력 폴더로 복사합니다. 원본 웹 파일을 Android 소스에 중복 보관하지 않습니다. 내부 문서·raw 자료·캡처·영상과 공룡 놀이의 로컬 QA 도구는 패키징하지 않습니다.

## 실행 범위

- 가상 HTTPS 주소에서 `WebViewAssetLoader`로 로컬 콘텐츠만 읽습니다. 인터넷 권한·위치 권한·차량 권한을 요청하지 않습니다.
- 외부 페이지 로딩, 파일 URL 접근과 외부 창 열기를 허용하지 않습니다.
- 현재 브라우저 시연의 P/D 설정을 사용합니다. 실제 네이티브 차량 모드용 `PleosNative` 브리지는 제공하지 않습니다.
- 상단의 **‹ 뒤로** 버튼은 이전 웹 화면이 있을 때만 활성화됩니다. 터치 영역은 96×48dp이며 시연 안내를 가리지 않습니다. Android 시스템 뒤로가기는 첫 화면에서 앱을 종료할 수 있습니다.
- 화면이 가려지면 `blur`와 `naranhi:pause` 이벤트를 보내고 WebView·타이머를 정지합니다. 복귀 때 타이머를 복원하며 게임 시작 명령은 보내지 않습니다.
- `NaranhiDemo.savePng(filename, base64)`는 PNG 형식·크기·해상도를 확인한 후 Android 파일 저장창을 엽니다. 실제 저장창이 없는 Pleos 환경에서는 Android 10 이상에서 MediaStore를 통해 `Pictures/NaranhiDiary`에 저장합니다. 광범위한 저장소 권한을 요청하지 않습니다.
- Release에서 WebView 원격 디버깅은 비활성화합니다.

## 차량 연동 설계 파일

기존 `JourneyRecorder.kt`와 `ParkedGate.kt`는 후속 개발을 위한 **미완성 설계 뼈대**이며 현재 앱의 빌드 소스에 포함하지 않습니다. SDK 구독·주차 신호·음성 연결 코드는 주석 또는 TODO 상태입니다. 이 파일의 존재를 실제 차량 연동이나 에뮬레이터 안전 검증 완료로 해석하지 않습니다.

## 설치한 release APK 계측 검사

`ReleaseSmokeTest`는 제품 APK에 포함되지 않는 `androidTest` 소스입니다. `testBuildType`을 `release`로 설정해 실제 release 변형을 검사합니다. 위의 서명 환경 변수를 준비한 상태에서 두 APK를 빌드하고, 같은 인증서로 서명됐는지 확인한 뒤 설치합니다.

```powershell
.\gradlew.bat :app:assembleRelease :app:assembleReleaseAndroidTest
& "$env:ANDROID_HOME\build-tools\35.0.0\apksigner.bat" verify --print-certs app/build/outputs/apk/release/app-release.apk
& "$env:ANDROID_HOME\build-tools\35.0.0\apksigner.bat" verify --print-certs app/build/outputs/apk/androidTest/release/app-release-androidTest.apk
```

데스크톱 창과 소리 없이 검사하려면, 준비된 Pleos AVD를 다음과 같이 실행할 수 있습니다. `YOUR_PLEOS_AVD`를 설치한 AVD 이름으로 바꿉니다. 기존에 사용 중인 에뮬레이터가 있다면 새로 실행하지 않고 해당 장치 ID를 사용합니다.

```powershell
Start-Process -FilePath "$env:ANDROID_HOME\emulator\emulator.exe" -WindowStyle Hidden -ArgumentList @('-avd', 'YOUR_PLEOS_AVD', '-port', '5580', '-no-window', '-no-audio')
```

다음 예시는 `adb`가 PATH에 있고 에뮬레이터 부팅이 끝난 상태를 전제로 합니다. Pleos의 활성 Android 사용자에 설치·실행합니다.

```powershell
$deviceId = 'emulator-5580'
$androidUser = (adb -s $deviceId shell am get-current-user).Trim()
adb -s $deviceId install --user $androidUser -r app/build/outputs/apk/release/app-release.apk
adb -s $deviceId install --user $androidUser -r -t app/build/outputs/apk/androidTest/release/app-release-androidTest.apk
```

각 메서드는 **별도 `am instrument` 프로세스로 실행**하는 것을 권장합니다. 아래 반복문도 검사마다 독립된 프로세스를 시작합니다. 이미지 증거가 포함된 출력은 화면에 길게 표시하지 않고 저장소 밖의 로그 파일로 저장합니다.

```powershell
$evidenceDir = Join-Path $env:TEMP 'naranhi-apk-check'
New-Item -ItemType Directory -Force $evidenceDir | Out-Null
$checks = @('navigationAndNativeBack', 'pngBridgeValidatesBeforeOpeningDocumentPicker', 'memoryGameRequiresManualResume', 'ownedCityNavigationAndFullSizePng', 'dinosaurLaunchPauseAndDrivingLock')
foreach ($checkMethod in $checks) {
    $testClass = "app.naranhi.diary.demo.ReleaseSmokeTest#$checkMethod"
    $logFile = Join-Path $evidenceDir "$checkMethod.log"
    adb -s $deviceId shell am instrument --user $androidUser -w -e class $testClass app.naranhi.diary.demo.test/androidx.test.runner.AndroidJUnitRunner | Set-Content -LiteralPath $logFile -Encoding utf8
}
```

프로세스 종료만으로 통과를 판정하지 않고, 각 로그의 `OK (1 test)`와 실패·예외 유무를 확인합니다. 단계별 진행은 Logcat의 `NaranhiTest` 태그에서 볼 수 있습니다.

| 메서드 | 검사 범위 |
|---|---|
| `navigationAndNativeBack` | 보이는 앱 창에서 홈→앨범→수집함 터치 이동, 상단 뒤로가기 활성화와 이전 URL 복귀, 메뉴 경계, 지도 자동 기울기 값의 시간에 따른 변화, 앨범 SVG의 실제 크기·경로, 날씨 그림의 원본·표시 크기 |
| `pngBridgeValidatesBeforeOpeningDocumentPicker` | 잘못된 PNG·과도한 크기 차단. 정상 문서 저장창이 있으면 창 호출 후 테스트가 취소. Pleos처럼 저장창이 없으면 MediaStore에 PNG를 저장하고 동일한 바이트를 읽는지 확인 |
| `ownedCityNavigationAndFullSizePng` | 도시 카드 보유 상태에서 9개 개별 클릭 대상, 실제 도시 상세 진입·이동 없는 첫 왼쪽 탭, 실제 저장 버튼으로 MediaStore에 1179×2556 PNG 저장. 기존 보유 데이터는 검사 후 복원 |
| `memoryGameRequiresManualResume` | 카드 짝 찾기에서 **실제 Activity의 `onPause`·`onResume` 콜백을 계측 코드로 호출**해 판 상태 보존과 수동 재개를 확인. 자동차 OS에서 앱을 실제로 배경으로 보내거나 다시 띄우는 동작은 검사하지 않음 |
| `dinosaurLaunchPauseAndDrivingLock` | G1 일기에서 공룡 실행, 실제 터치로 자동 쏘기 선택·자연 시계와 점수 진행, 일시정지, 시연용 D 잠금판·조작 비활성, 잠금판에서 P 복귀 후 수동 재개, 네이티브 뒤로 G1 일기 복귀. 전체 완주나 실차 신호 검사는 포함하지 않음 |

이 검사는 실제 차량 SDK 수신이나 실차 주행 잠금 검증을 포함하지 않습니다. 설치 환경과 최종 APK의 검증 결과는 저장소 최상위 README를 참고합니다.

### 화면·기하·저장 증거

스크린샷, DOM·네이티브 경계 JSON, `album-cover-layout.json`, `collection-weather-layout.json`, 지도 움직임·PNG 읽기 결과와 콘솔 오류 기록을 테스트가 실행된 Android 사용자의 앱 외부 파일 폴더에 저장합니다.

```text
/storage/emulated/<Android 사용자 ID>/Android/data/app.naranhi.diary.demo/files/verification/
```

다중 사용자 환경에서는 `adb pull` 접근이 제한될 수 있어, 같은 파일을 `Instrumentation.sendStatus(2, Bundle)`로도 전달합니다. 위에서 저장한 로그에 다음 필드가 포함됩니다.

| 필드 | 의미 |
|---|---|
| `evidence_name` | 파일 이름 |
| `evidence_part` | 조각 번호, 0부터 시작 |
| `evidence_parts` | 전체 조각 수 |
| `evidence_data` | 최대 49,152자의 Base64 조각 |

같은 파일 이름의 마지막 완전한 세트를 선택해 조각 번호 순서대로 `evidence_data`를 이어 붙인 뒤 Base64로 디코딩합니다. 파일이 비어 있어도 한 조각을 전달합니다. 원시 증거 로그는 저장소 밖에 보관하며, 공개 검증 문서에는 필요한 화면만 선별합니다.
