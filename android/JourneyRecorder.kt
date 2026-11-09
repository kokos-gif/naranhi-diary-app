// 여정 기록기 — 차량 신호를 받아 여정 JSON(docs/여정-JSON-스키마.md)을 기기 안에 쓴다.
//
// 상태: 스켈레톤(빌드·실차 확인 전). 1차 제출에서는 "어떻게 붙일지"를 코드로 보이는 것이 목적이다.
// 이름 규칙:
//   · 공개 개발 문서에서 확인한 모듈·도메인·메서드 이름만 그대로 쓴다.
//   · 확인하지 못한 필드·메서드는 `TODO(2차)` 주석으로 비워 두고 추측한 이름을 쓰지 않는다.
// 확인한 것(2026-11-09, 공개 문서):
//   · Vehicle SDK v2.3.2 — 도메인 Wiper · Light · EvBattery · Fuel · Odometer · Brake, 도메인 객체는 getXxx(),
//     상태 변화는 리스너 등록(예: ai.pleos.playground.vehicle.listener.WiperStateListener), 비동기 결과는 onComplete/onFailed,
//     지원 여부는 checkXXXCapabilities 계열 호출로 먼저 확인한다.
//   · NaviHelper SDK v3.0.5 — NaviHelper.initialize()/addListener()/removeListener()/release(), NaviHelperEventListener,
//     남은 거리·시간 필드(remainDistance/remainTime)와 현재 위치 모델(CurrentLocationInfo).
//   · 권한은 Pleos App Market 과 사전 협의·승인된 범위에서만 선언·호출한다(미승인 권한 선언·호출 = 앱 심사 탈락).
//
// 설계 원칙(별지 1): 읽기만 한다 · 운전을 채점하지 않는다 · 기록은 기기 안에 둔다 · 주행 중에는 화면·소리 없이 기록만 한다.

package app.cardiary.record

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.io.File

// ---- Pleos Connect SDK (모듈·클래스 이름은 공개 문서 기준. 생성자·메서드 서명은 2차 빌드에서 맞춘다) ----
// import ai.pleos.playground.vehicle.Vehicle
// import ai.pleos.playground.vehicle.listener.WiperStateListener
// import ai.pleos.playground.navi.helper.NaviHelper
// import ai.pleos.playground.navi.helper.listener.NaviHelperEventListener
// import ai.pleos.playground.navi.data.CurrentLocationInfo

/** 여정 JSON 의 한 줄. 스키마 문서의 records[] 항목과 같다. */
data class Record(
    val t: Int,                 // 출발 뒤 초
    val lat: Double,
    val lon: Double,
    val gear: String,           // "P" | "D" | "R" | "N" | "?"(확인 불가)
    val event: String? = null,  // tunnel_in · tunnel_out · stop · charge_start · charge_pct · charge_end · fuel_start · fuel_end · rain_on · rain_off · window_open · hard_brake · arrive (PC 시안이 읽는 이름)
    val place: String? = null,  // rest_area · charger · gas_station · parking
    val value: Int? = null,     // charge_*: 배터리 % · fuel_*: 연료 %
    val estimated: Boolean = false, // 지도 추정(터널 등)처럼 차에서 직접 받지 않은 값이면 true → 카드에 "추정" 표시
)

/**
 * 한 구간(출발~도착 주차)의 기록을 모아 JSON 으로 쓴다.
 * 수신 경로: Vehicle SDK 리스너(와이퍼·전조등·충전·연료·주행거리) + NaviHelper 이벤트(출발·도착·위치).
 */
class JourneyRecorder(private val context: Context) {

    private val records = ArrayList<Record>()
    private var startedAtMs = 0L
    private var lastGear = "?"
    private var lastLat = Double.NaN
    private var lastLon = Double.NaN
    private var meta = JSONObject()

    // private lateinit var vehicle: Vehicle
    // private lateinit var navi: NaviHelper

    /** 시동·내비 출발 때 호출. 지원 여부를 먼저 확인하고, 지원하지 않는 신호는 "확인 불가"로 남긴다(정상인 척하지 않는다). */
    fun start(from: String?, to: String?) {
        startedAtMs = System.currentTimeMillis()
        records.clear()
        meta = JSONObject()
            .put("synthetic", false)
            .put("date", java.text.SimpleDateFormat("yyyy-MM-dd", java.util.Locale.KOREA).format(java.util.Date()))
            .put("start", java.text.SimpleDateFormat("HH:mm", java.util.Locale.KOREA).format(java.util.Date()))
            .put("from", from ?: JSONObject.NULL)
            .put("to", to ?: JSONObject.NULL)
            .put("vehicle", JSONObject().put("energy", "unknown"))   // EvBattery 지원이면 "ev", Fuel 지원이면 "fuel", 둘 다면 "hybrid"
            .put("capabilities", JSONObject())                      // 신호별 지원 여부를 그대로 남긴다 → 카드가 "추정"/"확인 불가"를 구분

        // vehicle = Vehicle(context)   // TODO(2차): 초기화 서명·권한 선언(App Market 협의 범위) 확인
        subscribeVehicle()
        subscribeNavi()
    }

    private fun subscribeVehicle() {
        // 와이퍼 — Wiper 도메인. 문서에 WiperStateListener 가 있다.
        // vehicle.checkWiperCapabilities(   // TODO(2차): checkXXXCapabilities 의 정확한 이름·반환형
        //     onComplete = { cap -> meta.getJSONObject("capabilities").put("wiper", cap.supported)
        //         if (cap.supported) vehicle.getWiper().addListener(object : WiperStateListener {
        //             // TODO(2차): 콜백 이름. 켜짐/꺼짐만 쓴다. 속도 단계는 쓰지 않는다.
        //             override fun onChanged(on: Boolean) = mark(if (on) "rain_on" else "rain_off", estimated = true)   // 와이퍼 → 비 '추정'
        //         }) },
        //     onFailed = { meta.getJSONObject("capabilities").put("wiper", "unavailable") })

        // 전조등 — Light 도메인. 켜짐/꺼짐만 기록. 밤길 판정은 시각과 함께 "추정"으로.
        // vehicle.getLight() ...                      TODO(2차): 전조등 상태 필드·리스너 이름

        // 충전 — EvBattery 도메인. 충전 시작/종료와 배터리 % 만. 현재 적용 차종에 EV 가 없으면 capabilities.ev=false 로 남는다.
        // vehicle.getEvBattery() ...                  TODO(2차): 충전 상태·잔량 필드 이름

        // 주유 — Fuel 도메인. 주유소 정차(연료 % 상승)를 fuel_start/fuel_end 로.
        // vehicle.getFuel() ...                       TODO(2차): 연료 잔량 필드 이름

        // 거리 — Odometer 도메인(총 주행거리·트립 거리·시간). 구간 거리 확인용. 보상에는 쓰지 않는다.
        // vehicle.getOdometer() ...                   TODO(2차): 트립 거리 필드 이름

        // 주차 상태 — Vehicle SDK 에 기어 도메인은 보이지 않는다(2026-11-09 문서 기준). 두 길을 둔다:
        //   ① Android Car API: CarPropertyManager + VehiclePropertyIds.GEAR_SELECTION (권한 협의 필요)
        //   ② Vehicle SDK Brake 도메인의 주차 브레이크 상태
        //   둘 다 못 읽으면 gear="?" 로 남기고 ParkedGate 가 잠금을 유지한다.
    }

    private fun subscribeNavi() {
        // navi = NaviHelper(context)   // TODO(2차): 생성·initialize 서명
        // navi.initialize()
        // navi.addListener(object : NaviHelperEventListener {
        //     // 현재 위치(CurrentLocationInfo) → 위치 표본. 간격은 10초 또는 200m 중 먼저 오는 쪽(스키마 문서 3절).
        //     // 안내 종료(도착) → mark("arrive", place = "parking")
        //     // 남은 거리·시간(remainDistance/remainTime)은 기록하지 않고, 도착 판단 보조로만 쓴다.
        // })
        // 터널: 내비 이벤트로 받을 수 있는지 확인되지 않았다 → 지도 경로 기반 추정값으로 estimated=true 를 붙여 기록한다.
    }

    /** 위치 표본 한 줄. 위치 모델에서 위경도를 꺼내 호출한다. */
    fun sample(lat: Double, lon: Double, gear: String = lastGear) {
        lastLat = lat; lastLon = lon; lastGear = gear
        records.add(Record(t = elapsedSec(), lat = lat, lon = lon, gear = gear))
    }

    /** 사건 한 줄. 직전 위치를 붙인다. */
    fun mark(event: String, place: String? = null, value: Int? = null, estimated: Boolean = false) {
        if (lastLat.isNaN()) return   // 위치를 아직 못 받았으면 사건만 따로 두지 않는다(순서가 꼬인다)
        records.add(Record(elapsedSec(), lastLat, lastLon, lastGear, event, place, value, estimated))
    }

    /** 도착 주차(또는 전원 꺼짐) 때 호출. 파일로 쓰고 리스너를 해제한다. 반환값 = WebView 에 넘길 파일. */
    fun finish(): File {
        mark("arrive", place = "parking")
        val arr = JSONArray()
        for (r in records) arr.put(JSONObject().apply {
            put("t", r.t); put("lat", r.lat); put("lon", r.lon); put("gear", r.gear)
            r.event?.let { put("event", it) }; r.place?.let { put("place", it) }; r.value?.let { put("value", it) }
            if (r.estimated) put("estimated", true)
        })
        val json = JSONObject(meta.toString()).put("records", arr)
        val dir = File(context.filesDir, "journeys").apply { mkdirs() }
        val out = File(dir, "${meta.getString("date")}-${meta.getString("start").replace(":", "")}.json")
        out.writeText(json.toString(), Charsets.UTF_8)     // 기기 안에만 저장. 서버 전송 없음.
        // navi.removeListener(...); navi.release()        TODO(2차)
        // vehicle 리스너 해제                               TODO(2차)
        return out
    }

    private fun elapsedSec(): Int = ((System.currentTimeMillis() - startedAtMs) / 1000).toInt()
}
