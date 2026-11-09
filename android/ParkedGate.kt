// 정차 관문 — 놀이는 주차 상태이고 주행 제한이 해제된 때만 열고, 차의 한 줄은 주차 확인 뒤 한 번만 읽어 준다.
//
// 상태: 스켈레톤(빌드·실차 확인 전). JourneyRecorder.kt 와 같은 이름 규칙을 따른다.
// 확인한 것(2026-11-09, 공개 문서):
//   · TextToSpeech SDK v3.3.1 — ai.pleos.playground.tts.TextToSpeech(applicationContext, Mode),
//     Mode = HYBRID(기본) · SERVER · ON_DEVICE. ON_DEVICE 만 쓰면 My Project 등록이 필요 없다.
//     순서: initialize() → addEventListener() → setLocale() → speak() → stop() → removeEventListener() → release().
//   · Android Car API — CarUxRestrictionsManager(주행 제한), CarPropertyManager + VehiclePropertyIds.GEAR_SELECTION(기어).
//
// 규칙(별지 1): 상태를 확인하지 못하면 잠금을 유지한다 · 주행 전환 시 진행 저장 후 화면·입력·소리·알림을 중단한다 ·
//              음성은 주차 확인 뒤 한 번, 보호자가 끌 수 있다 · 주행 중·잠금 중에는 소리를 내지 않는다.

package app.cardiary.gate

import android.content.Context
import android.webkit.WebView

// import android.car.Car
// import android.car.drivingstate.CarUxRestrictionsManager
// import android.car.hardware.property.CarPropertyManager
// import android.car.VehiclePropertyIds
// import ai.pleos.playground.tts.TextToSpeech
// import ai.pleos.playground.tts.TextToSpeech.Mode

enum class Gate { LOCKED_UNKNOWN, LOCKED_DRIVING, OPEN_PARKED }

class ParkedGate(private val context: Context, private val web: WebView, private val voiceEnabled: () -> Boolean) {

    @Volatile var state: Gate = Gate.LOCKED_UNKNOWN   // 기본값이 "잠금". 확인되기 전에는 열지 않는다.
        private set

    private var spokenThisStop = false
    // private var tts: TextToSpeech? = null

    fun start() {
        // val car = Car.createCar(context)
        // val ux = car.getCarManager(Car.CAR_UX_RESTRICTION_SERVICE) as CarUxRestrictionsManager
        // val props = car.getCarManager(Car.PROPERTY_SERVICE) as CarPropertyManager
        // ux.registerListener { r -> update(parked = readParked(props), restricted = r.isRequiresDistractionOptimization) }
        // props.registerCallback(..., VehiclePropertyIds.GEAR_SELECTION, ...) { update(parked = readParked(props), restricted = ...) }
        // TODO(2차): GEAR_SELECTION 권한은 App Market 협의 범위에서만. 못 읽으면 Vehicle SDK Brake(주차 브레이크)로 대체, 그것도 없으면 LOCKED_UNKNOWN 유지.
    }

    /** 신호가 바뀔 때마다 호출. 둘 다 확인되어야 연다. */
    fun update(parked: Boolean?, restricted: Boolean?) {
        val next = when {
            parked == null || restricted == null -> Gate.LOCKED_UNKNOWN
            parked && !restricted -> Gate.OPEN_PARKED
            else -> Gate.LOCKED_DRIVING
        }
        if (next == state) return
        val was = state
        state = next
        when (next) {
            Gate.OPEN_PARKED -> {
                web.evaluateJavascript("window.pleosGate && window.pleosGate('open')", null)
                if (!spokenThisStop && voiceEnabled()) { spokenThisStop = true; speakOnce(web) }
            }
            Gate.LOCKED_DRIVING, Gate.LOCKED_UNKNOWN -> {
                // 진행 저장 → 화면 잠금 → 소리 중단. 순서가 바뀌면 저장 전에 입력이 끊긴다.
                web.evaluateJavascript("window.pleosGate && window.pleosGate('lock')", null)
                stopVoice()
                if (was == Gate.OPEN_PARKED) spokenThisStop = false   // 다음 정차에서 다시 한 번만
            }
        }
    }

    /** 차의 한 줄(기록에서 규칙으로 만든 문장)을 WebView 에서 받아 한 번 읽는다. */
    private fun speakOnce(web: WebView) {
        web.evaluateJavascript("window.pleosDiaryLine ? window.pleosDiaryLine() : ''") { line ->
            val text = line?.trim('"') ?: return@evaluateJavascript
            if (text.isEmpty() || state != Gate.OPEN_PARKED) return@evaluateJavascript   // 읽는 사이 출발했으면 말하지 않는다
            // tts = TextToSpeech(context.applicationContext, Mode.ON_DEVICE).also {
            //     it.initialize()                 // TODO(2차): 콜백/동기 여부
            //     it.addEventListener(...)        // TODO(2차): 리스너 타입. 끝나면 release()
            //     it.setLocale(java.util.Locale.KOREAN)
            //     it.speak(text)                  // 한 번만. 반복·배경 재생 없음.
            // }
            // 미지원 환경: android.speech.tts.TextToSpeech 로 같은 문장을 한 번.
        }
    }

    private fun stopVoice() {
        // tts?.stop(); tts?.removeEventListener(...); tts?.release(); tts = null
    }
}
