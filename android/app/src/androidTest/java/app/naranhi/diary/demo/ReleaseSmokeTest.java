package app.naranhi.diary.demo;

import static org.junit.Assert.*;

import android.app.Activity;
import android.app.Instrumentation;
import android.content.Intent;
import android.content.ContentUris;
import android.database.Cursor;
import android.net.Uri;
import android.provider.MediaStore;
import android.content.IntentFilter;
import android.content.pm.ApplicationInfo;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.os.ParcelFileDescriptor;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.os.SystemClock;
import android.util.Base64;
import android.view.MotionEvent;
import android.view.View;
import android.webkit.WebView;
import android.widget.Button;

import androidx.test.runner.lifecycle.ActivityLifecycleCallback;
import androidx.test.runner.lifecycle.ActivityLifecycleMonitorRegistry;
import androidx.test.runner.lifecycle.Stage;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;

import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.After;
import org.junit.Before;
import org.junit.Rule;
import org.junit.Test;
import org.junit.rules.TestName;
import org.junit.runner.RunWith;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.lang.reflect.Method;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;

/** Runs against the signed release variant. Test helpers never ship in the app APK. */
@RunWith(AndroidJUnit4.class)
public final class ReleaseSmokeTest {
    private static final String BASE = "https://appassets.androidplatform.net/assets/web/";
    @Rule public final TestName testName = new TestName();
    private Instrumentation instrumentation;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private volatile MainActivity currentActivity;
    private volatile Stage currentStage;
    private ActivityLifecycleCallback lifecycleCallback;
    private File evidence;
    private long started;

    @Before
    public void startRelease() throws Exception {
        instrumentation = InstrumentationRegistry.getInstrumentation();
        started = System.currentTimeMillis();
        assertEquals("app.naranhi.diary.demo", instrumentation.getTargetContext().getPackageName());
        assertEquals("The target must be the release APK", 0,
                instrumentation.getTargetContext().getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE);
        evidence = new File(instrumentation.getTargetContext().getExternalFilesDir(null), "verification");
        assertTrue(evidence.isDirectory() || evidence.mkdirs());
        progress("launch requested");
        lifecycleCallback = (activity, stage) -> {
            if (activity instanceof MainActivity) {
                if (stage == Stage.DESTROYED && currentActivity != null && currentActivity != activity) return;
                currentActivity = (MainActivity) activity;
                currentStage = stage;
                progress("lifecycle " + stage);
            }
        };
        runMain(() -> ActivityLifecycleMonitorRegistry.getInstance().addLifecycleCallback(lifecycleCallback));
        instrumentation.getTargetContext().startActivity(new Intent(instrumentation.getTargetContext(), MainActivity.class)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TASK));
        waitStage(Stage.RESUMED, 20000);
        waitAppVisible();
        waitJs("document.readyState === 'complete' && location.pathname.endsWith('/home.html')", 45000);
        waitJs("document.querySelector('#mapBg')?.contentDocument?.querySelector('#tilt')?.style.transform.length > 0", 45000);
    }

    @After
    public void collectFinalEvidence() throws Exception {
        try {
            if (currentActivity != null && currentStage == Stage.RESUMED) {
                capture(testName.getMethodName() + "-final");
            }
        } finally {
            write(testName.getMethodName() + "-console-errors.txt", consoleErrors());
            if (currentActivity != null && !currentActivity.isDestroyed()) {
                progress("finish requested");
                runMain(() -> currentActivity.finish());
                waitStage(Stage.DESTROYED, 20000);
            }
            if (lifecycleCallback != null) runMain(() -> ActivityLifecycleMonitorRegistry.getInstance().removeLifecycleCallback(lifecycleCallback));
            progress("test cleanup complete");
        }
    }

    @Test
    public void navigationAndNativeBack() throws Exception {
        progress("navigation: checking native toolbar");
        assertNativeToolbar(false);
        progress("navigation: checking menu bounds");
        assertNavFits();
        String frame = "document.querySelector('#mapBg').contentWindow";
        String probe = "(function(){const w=" + frame + ";return {yaw:w.__embed.idleYaw(),time:w.performance.now(),transform:w.document.querySelector('#tilt').style.transform};})()";
        waitJs("typeof " + frame + ".__embed?.idleYaw === 'function'", 10000);
        progress("navigation: waiting for automatic yaw beyond 0.25 degrees");
        JSONObject before;
        long yawUntil = SystemClock.uptimeMillis() + 30000;
        do {
            before = new JSONObject(evaluate(probe));
            if (Math.abs(before.getDouble("yaw")) > 0.25) break;
            SystemClock.sleep(150);
        } while (SystemClock.uptimeMillis() < yawUntil);
        assertTrue("Automatic yaw must exceed 0.25 degrees", Math.abs(before.getDouble("yaw")) > 0.25);
        SystemClock.sleep(1100);
        waitJs("Math.abs(" + frame + ".__embed.idleYaw() - " + before.getDouble("yaw") + ") > 0.05", 15000);
        JSONObject after = new JSONObject(evaluate(probe));
        assertTrue("Automatic yaw must change after at least one second", after.getDouble("time") - before.getDouble("time") >= 1000);
        assertTrue("Automatic yaw change must exceed 0.05 degrees", Math.abs(after.getDouble("yaw") - before.getDouble("yaw")) > 0.05);
        write("home-map-motion.json", new JSONObject().put("before", before).put("after", after)
                .put("changed", true).put("measurement", "automatic idleYaw in degrees; not initial tilt settling").toString(2));
        capture("01-home");

        tap("#navDiary");
        waitJs("location.pathname.endsWith('/index.html') && document.querySelector('#shelf')?.hidden === false && document.querySelectorAll('#shelfList [data-trip]').length === 3", 45000);
        assertNativeToolbar(true);
        assertNavFits();
        captureAlbumCoverLayout();
        capture("02-album");

        tap("#shelf nav a[href*='collect.html']");
        waitJs("location.pathname.endsWith('/collect.html') && document.readyState === 'complete'", 45000);
        assertNativeToolbar(true);
        assertNavFits();
        captureWeatherImageLayout();
        capture("03-collection");

        nativeBack();
        waitJs("location.pathname.endsWith('/index.html') && document.querySelector('#shelf')?.hidden === false", 45000);
        assertNativeToolbar(true);
        nativeBack();
        waitJs("location.pathname.endsWith('/home.html') && document.readyState === 'complete'", 45000);
        assertNativeToolbar(false);
        capture("04-home-back");
        assertCleanConsole();
    }

    @Test
    public void pngBridgeValidatesBeforeOpeningDocumentPicker() throws Exception {
        Instrumentation.ActivityMonitor picker = instrumentation.addMonitor(
                new IntentFilter(Intent.ACTION_CREATE_DOCUMENT),
                new Instrumentation.ActivityResult(Activity.RESULT_CANCELED, null), true);
        try {
            evaluate("(function(){NaranhiDemo.savePng('../invalid.png','aGVsbG8=');return true;})()");
            waitJs("document.readyState === 'complete'", 5000);
            SystemClock.sleep(300);
            assertEquals("Invalid data must not open the picker", 0, picker.getHits());

            Bitmap image = Bitmap.createBitmap(2, 2, Bitmap.Config.ARGB_8888);
            image.eraseColor(Color.CYAN);
            ByteArrayOutputStream buffer = new ByteArrayOutputStream();
            assertTrue(image.compress(Bitmap.CompressFormat.PNG, 100, buffer));
            image.recycle();
            byte[] png = buffer.toByteArray();
            Method validate = MainActivity.class.getDeclaredMethod("isValidPng", byte[].class);
            validate.setAccessible(true);
            assertEquals(true, validate.invoke(null, (Object) png));
            byte[] invalid = png.clone(); invalid[0] = 0;
            assertEquals(false, validate.invoke(null, (Object) invalid));
            assertEquals(false, validate.invoke(null, (Object) new byte[16 * 1024 * 1024 + 1]));
            byte[] oversized = png.clone(); oversized[16] = 0x7f;
            assertEquals(false, validate.invoke(null, (Object) oversized));

            String base64 = Base64.encodeToString(png, Base64.NO_WRAP);
            String filename = "android-smoke-" + started + ".png";
            evaluate("(function(){NaranhiDemo.savePng(" + JSONObject.quote(filename) + "," + JSONObject.quote(base64) + ");return true;})()");
            long until = SystemClock.uptimeMillis() + 12000;
            JSONObject saved = null;
            do {
                saved = findSavedImage(filename);
                if (saved != null || picker.getHits() > 0) break;
                SystemClock.sleep(100);
            } while (SystemClock.uptimeMillis() < until);
            JSONObject result = new JSONObject().put("invalidHeaderRejected", true)
                    .put("oversizedPayloadRejected", true).put("oversizedDimensionsRejected", true);
            if (saved != null) {
                Uri uri = Uri.parse(saved.getString("uri"));
                byte[] actual;
                try (java.io.InputStream input = instrumentation.getTargetContext().getContentResolver().openInputStream(uri)) {
                    assertNotNull(input); actual = readBytes(input);
                }
                assertArrayEquals("The PNG read back from MediaStore must match the bridge payload", png, actual);
                Files.write(new File(evidence, "png-roundtrip.png").toPath(), actual);
                emitEvidence(new File(evidence, "png-roundtrip.png"));
                result.put("savedImage", saved).put("roundTripBytesMatch", true).put("saveMode", "MediaStore");
                assertEquals("Stub DocumentsUI must not be launched", 0, picker.getHits());
            } else {
                assertEquals("A real document picker must open once", 1, picker.getHits());
                result.put("saveMode", "DocumentsUI").put("pickerResult", "cancelled by test; no file saved");
            }
            write("png-validation.json", result.toString(2));
        } finally {
            instrumentation.removeMonitor(picker);
        }
        assertCleanConsole();
    }

    @Test
    public void memoryGameRequiresManualResume() throws Exception {
        load("mem/play.html?log=G1&from=diary");
        waitJs("!!window.__mem && !document.querySelector('#start').hidden", 45000);
        capture("05-memory-start");
        tap("#go");
        waitJs("!!window.__mem.game && document.querySelector('#prep').hidden && document.querySelector('#start').hidden && document.querySelectorAll('#board .card').length === 16", 120000);
        tap("#board .card");
        waitJs("window.__mem.game.flips === 1", 10000);
        String before = evaluate("JSON.stringify({flips:window.__mem.game.flips,turn:window.__mem.game.turn,score:window.__mem.game.score})");
        progress("calling the real Activity onPause callback");
        onActivity(activity -> instrumentation.callActivityOnPause(activity));
        try {
            waitStage(Stage.PAUSED, 10000);
            SystemClock.sleep(600);
        } finally {
            progress("calling the real Activity onResume callback");
            onActivity(activity -> instrumentation.callActivityOnResume(activity));
        }
        waitStage(Stage.RESUMED, 10000);
        waitJs("window.__mem.paused && !document.querySelector('#pause').hidden", 12000);
        assertEquals("The suspended game must retain its state", before,
                evaluate("JSON.stringify({flips:window.__mem.game.flips,turn:window.__mem.game.turn,score:window.__mem.game.score})"));
        capture("06-memory-paused");
        tap("#resume");
        waitJs("!window.__mem.paused && document.querySelector('#pause').hidden", 10000);
        capture("07-memory-resumed");
        write("memory-lifecycle.json", new JSONObject().put("pauseResumePreservedState", true)
                .put("requiredManualResume", true).put("state", before)
                .put("scope", "Activity onPause/onResume callbacks; OS task backgrounding is not asserted").toString(2));
        assertCleanConsole();
    }

    @Test
    public void ownedCityNavigationAndFullSizePng() throws Exception {
        String oldCities = evaluate("localStorage.getItem('escort-ufo-cards')");
        try {
            evaluate("localStorage.setItem('escort-ufo-cards',JSON.stringify({gangneung:{visits:['G1'],last:'G1',at:'2026-11-15T13:00:00'}}))");
            load("collect.html");
            waitJs("document.querySelectorAll('.deck.d9 a[href*=\"city-card2/deep\"]').length >= 9", 45000);
            JSONObject targets = new JSONObject(evaluate("(function(){const a=[...document.querySelector('.deck.d9').querySelectorAll('a')];return {count:a.length,targets:a.map(e=>{e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return {href:e.getAttribute('href'),hit:document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)?.closest('a')?.getAttribute('href')};})};})()"));
            assertEquals(9, targets.getInt("count"));
            JSONArray links = targets.getJSONArray("targets");
            for (int i=0;i<links.length();i++) {
                JSONObject link=links.getJSONObject(i);
                assertEquals("Each city must receive its own tap", link.getString("href"), link.getString("hit"));
            }
            write("owned-city-targets.json", targets.toString(2));
            evaluate("document.querySelector('.deck.d9 a').scrollIntoView({block:'center'})");
            tap(".deck.d9 a");
            waitJs("location.pathname.endsWith('/deep.html') && window.__c3d?.cards === 2", 60000);
            // No pointermove is sent: a first tap on the left must select palette 1.
            evaluate("window.__testCardClicks=[];document.querySelector('#stage').addEventListener('click',e=>window.__testCardClicks.push(e.clientX),{capture:true})");
            tapFraction(0.25f, 0.55f);
            waitJs("window.__testCardClicks.length===1 && window.__testCardClicks[0]<innerWidth/2",10000);
            String city = new JSONArray("[" + evaluate("window.__c3d.cityId") + "]").getString(0);
            String filename = "나란히-다이어리-" + city + "-1.png";
            JSONObject previous = findSavedImage(filename);
            String previousUri = previous == null ? "" : previous.getString("uri");
            tap("#wall");
            JSONObject saved = null;
            long until=SystemClock.uptimeMillis()+60000;
            do {
                saved=findSavedImage(filename);
                if(saved!=null && !saved.getString("uri").equals(previousUri)) break;
                SystemClock.sleep(150);
            } while(SystemClock.uptimeMillis()<until);
            assertNotNull("The left card must save with palette 1 in its filename", saved);
            assertNotEquals("A new image must be created", previousUri, saved.getString("uri"));
            Uri savedUri=Uri.parse(saved.getString("uri"));
            try (java.io.InputStream input=instrumentation.getTargetContext().getContentResolver().openInputStream(savedUri)) {
                assertNotNull(input);
                BitmapFactory.Options options=new BitmapFactory.Options(); options.inJustDecodeBounds=true;
                byte[] actual = readBytes(input);
                BitmapFactory.decodeByteArray(actual,0,actual.length,options);
                Files.write(new File(evidence,"full-size-card.png").toPath(),actual);
                emitEvidence(new File(evidence,"full-size-card.png"));
                assertEquals(1179,options.outWidth); assertEquals(2556,options.outHeight);
                write("full-size-card-png.json",saved.put("width",options.outWidth).put("height",options.outHeight)
                        .put("leftTapWithoutMove",true).toString(2));
            }
            assertCleanConsole();
        } finally {
            evaluate("(function(){const old="+oldCities+";if(old===null)localStorage.removeItem('escort-ufo-cards');else localStorage.setItem('escort-ufo-cards',old);})()");
        }
    }

    @Test
    public void dinosaurLaunchPauseAndDrivingLock() throws Exception {
        // Use a stable diary URL so Android's native history returns to the same diary.
        load("index.html?diary=G1");
        waitJs("document.querySelector('#diary')?.hidden === false && document.querySelector('#diary [data-play=\"dino\"]')?.disabled === false", 45000);
        evaluate("document.querySelector('#diary [data-play=\"dino\"]').scrollIntoView({block:'center'})");
        tap("#diary [data-play='dino']");
        waitJs("location.pathname.endsWith('/v2/play.html') && location.search.includes('log=G1') && location.search.includes('from=diary') && document.querySelector('#go')?.disabled === false", 90000);
        assertNativeToolbar(true);
        assertEquals("Release gameplay must not expose test controls", "true", evaluate("typeof window.__v2 === 'undefined'"));
        assertEquals("Dinosaur canvas must have a drawing buffer", "true", evaluate("document.querySelector('#view').width > 0 && document.querySelector('#view').height > 0"));

        String snapshot = "(function(){const c=document.querySelector('#view');return {clock:document.querySelector('#clock').textContent,score:document.querySelector('#score').textContent,progress:document.querySelector('#progBar').style.width,canvasWidth:c.width,canvasHeight:c.height,viewportWidth:innerWidth,viewportHeight:innerHeight};})()";
        String frozenHud = "JSON.stringify({clock:document.querySelector('#clock').textContent,score:document.querySelector('#score').textContent,progress:document.querySelector('#progBar').style.width,hp:document.querySelector('#hpNum').textContent})";
        JSONObject report = new JSONObject().put("beforeStart", new JSONObject(evaluate(snapshot)));
        String beforeStartClock = report.getJSONObject("beforeStart").getString("clock");
        tap("#firePick [data-fire='auto']");
        waitJs("document.querySelector('#firePick [data-fire=\"auto\"]').classList.contains('on')", 5000);
        tap("#go");
        waitJs("document.querySelector('#start').hidden && document.querySelector('#pauseMenu').hidden", 10000);
        waitJs("document.querySelector('#clock').textContent !== " + JSONObject.quote(beforeStartClock)
                + " && Number(document.querySelector('#score').textContent.replaceAll(',', '')) > 0", 90000);
        report.put("playing", new JSONObject(evaluate(snapshot)));
        capture("dinosaur-real-gameplay");

        tap("#pauseGame");
        waitJs("!document.querySelector('#pauseMenu').hidden && !document.querySelector('#resumeGame').disabled", 10000);
        String pausedState = evaluate(frozenHud);
        SystemClock.sleep(1800);
        assertEquals("Pause must freeze the visible clock, score, progress and health", pausedState, evaluate(frozenHud));
        String pausedClock = new JSONObject(evaluate(snapshot)).getString("clock");
        tap("#resumeGame");
        waitJs("document.querySelector('#pauseMenu').hidden && document.querySelector('#clock').textContent !== "
                + JSONObject.quote(pausedClock), 30000);

        tap("#pauseGame");
        waitJs("!document.querySelector('#pauseMenu').hidden", 10000);
        tap("#pauseMenu summary");
        waitJs("document.querySelector('#pauseMenu details').open && !document.querySelector('#demoGear').hidden", 5000);
        tap("#demoGear");
        waitJs("document.querySelector('#demoGear').textContent.includes('(D)') && document.querySelector('#resumeGame').disabled && document.querySelector('#go').disabled", 10000);
        assertEquals("Driving status must be explained", "true", evaluate("document.querySelector('#pauseTitle').textContent === '주행 중'"));
        waitJs("!document.querySelector('#gateLock').hidden && document.querySelector('#gateLock').dataset.state === 'restricted' && document.querySelector('#pauseMenu').inert && document.querySelector('#view').inert", 10000);
        String drivingState = evaluate(frozenHud);
        SystemClock.sleep(1800);
        assertEquals("Driving lock must freeze gameplay behind the inert controls", drivingState, evaluate(frozenHud));
        assertEquals("Driving lock must keep the pause dialog open", "true", evaluate("!document.querySelector('#pauseMenu').hidden"));
        report.put("drivingLocked", new JSONObject(evaluate(snapshot)));

        // The driving overlay owns the P control; the pause menu is deliberately inert.
        tap("#gateDemo");
        waitJs("document.querySelector('#gateLock').hidden && !document.querySelector('#pauseMenu').inert && !document.querySelector('#view').inert && document.querySelector('#demoGear').textContent.includes('(P)') && !document.querySelector('#resumeGame').disabled", 10000);
        String parkedState = evaluate(frozenHud);
        SystemClock.sleep(1800);
        assertEquals("Returning to P must not resume automatically", parkedState, evaluate(frozenHud));
        assertEquals("P must retain the explicit resume dialog", "true", evaluate("!document.querySelector('#pauseMenu').hidden"));
        String parkedClock = new JSONObject(evaluate(snapshot)).getString("clock");
        tap("#resumeGame");
        waitJs("document.querySelector('#pauseMenu').hidden && document.querySelector('#clock').textContent !== "
                + JSONObject.quote(parkedClock), 30000);
        report.put("afterManualResume", new JSONObject(evaluate(snapshot)));
        assertEquals("No test handle may appear during gameplay", "true", evaluate("typeof window.__v2 === 'undefined'"));

        nativeBack();
        waitJs("location.pathname.endsWith('/index.html') && location.search.includes('diary=G1') && document.querySelector('#diary')?.hidden === false && document.querySelector('#diary [data-play=\"dino\"]')?.disabled === false", 45000);
        report.put("naturalGameClock", true).put("automaticFireSelectedThroughUi", true)
                .put("pauseFreezesVisibleState", true).put("drivingDisablesAndInertsControls", true)
                .put("parkingRequiresManualResume", true).put("nativeBackReturnsToG1Diary", true)
                .put("scope", "Release WebView, normal animation loop and native touch input; partial gameplay only, no full round or real vehicle integration assertion");
        write("dinosaur-launch-pause-driving.json", report.toString(2));
        assertCleanConsole();
    }

    private JSONObject findSavedImage(String filename) throws Exception {
        if (Build.VERSION.SDK_INT < 29) return null;
        String[] columns = {MediaStore.Images.Media._ID, MediaStore.Images.Media.SIZE,
                MediaStore.Images.Media.DISPLAY_NAME, MediaStore.Images.Media.RELATIVE_PATH,
                MediaStore.Images.Media.IS_PENDING};
        try (Cursor cursor = instrumentation.getTargetContext().getContentResolver().query(
                MediaStore.Images.Media.EXTERNAL_CONTENT_URI, columns,
                MediaStore.Images.Media.DISPLAY_NAME + " = ? OR " + MediaStore.Images.Media.DISPLAY_NAME + " LIKE ?",
                new String[]{filename, filename.replace(".png", " (%).png")}, MediaStore.Images.Media._ID + " DESC")) {
            if (cursor == null || !cursor.moveToFirst() || cursor.getLong(1) <= 0 || cursor.getInt(4) != 0) return null;
            Uri uri = ContentUris.withAppendedId(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, cursor.getLong(0));
            return new JSONObject().put("uri", uri.toString()).put("bytes", cursor.getLong(1))
                    .put("filename", cursor.getString(2)).put("relativePath", cursor.getString(3));
        }
    }

    private void nativeBack() {
        progress("native back click");
        onActivity(activity -> {
            Button button = activity.findViewById(R.id.demo_back);
            assertTrue(button.isShown());
            assertTrue(button.isEnabled());
            assertTrue(button.performClick());
        });
    }

    private void assertNativeToolbar(boolean canGoBack) {
        long until = SystemClock.uptimeMillis() + 3000;
        boolean[] state = new boolean[1];
        do {
            onActivity(activity -> state[0] = activity.findViewById(R.id.demo_back).isEnabled());
            if (state[0] == canGoBack) break;
            SystemClock.sleep(50);
        } while (SystemClock.uptimeMillis() < until);
        onActivity(activity -> {
            View toolbar = activity.findViewById(R.id.demo_toolbar);
            Button button = activity.findViewById(R.id.demo_back);
            WebView web = activity.findViewById(R.id.demo_web);
            float density = activity.getResources().getDisplayMetrics().density;
            assertTrue("Toolbar must remain visible", toolbar.isShown());
            assertTrue("Back must remain visible", button.isShown());
            assertEquals("Back enabled state", canGoBack, button.isEnabled());
            assertTrue("48dp minimum touch height", button.getHeight() / density >= 47.5f);
            assertTrue("88dp minimum touch width", button.getWidth() / density >= 87.5f);
            int[] barAt = new int[2], webAt = new int[2];
            toolbar.getLocationOnScreen(barAt); web.getLocationOnScreen(webAt);
            assertTrue("The toolbar must not cover web content", webAt[1] >= barAt[1] + toolbar.getHeight());
        });
    }

    private void assertNavFits() throws Exception {
        JSONObject result = new JSONObject(evaluate("(function(){const visible=e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&getComputedStyle(e).visibility!=='hidden'&&!e.closest('[hidden]');};const a=[...document.querySelectorAll('nav a')].filter(visible);return {count:a.length,fit:a.every(e=>{const r=e.getBoundingClientRect();return r.left>=-1&&r.top>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1;})};})()"));
        assertTrue("The three main navigation links must be present", result.getInt("count") >= 3);
        assertTrue("Main navigation must fit the WebView viewport", result.getBoolean("fit"));
    }

    private void load(String path) {
        onActivity(activity -> ((WebView) activity.findViewById(R.id.demo_web)).loadUrl(BASE + path));
    }

    private String evaluate(String expression) throws Exception {
        CountDownLatch ready = new CountDownLatch(1);
        AtomicReference<String> value = new AtomicReference<>();
        onActivity(activity -> {
            WebView web = activity.findViewById(R.id.demo_web);
            assertNotNull("Web renderer must remain alive", web);
            web.evaluateJavascript(expression, result -> { value.set(result); ready.countDown(); });
        });
        assertTrue("WebView evaluation timed out: " + expression, ready.await(20, TimeUnit.SECONDS));
        return value.get();
    }

    private void waitJs(String expression, long timeout) throws Exception {
        progress("wait JS: " + expression);
        long until = SystemClock.uptimeMillis() + timeout;
        do {
            if ("true".equals(evaluate("Boolean(" + expression + ")"))) { progress("JS condition reached"); return; }
            SystemClock.sleep(150);
        } while (SystemClock.uptimeMillis() < until);
        fail("Timed out waiting for: " + expression);
    }

    private void tap(String selector) throws Exception {
        progress("tap " + selector + ": locating");
        JSONObject target = new JSONObject(evaluate("(function(){const e=document.querySelector(" + JSONObject.quote(selector)
                + ");if(!e)return {};const r=e.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,w:innerWidth,h:innerHeight,visible:r.width>0&&r.height>0&&!e.closest('[hidden]')};})()"));
        assertTrue("Visible control required: " + selector, target.getBoolean("visible"));
        float[] xy = new float[2];
        onActivity(activity -> {
            WebView web = activity.findViewById(R.id.demo_web);
            int[] at = new int[2]; web.getLocationOnScreen(at);
            xy[0] = at[0] + (float) (target.optDouble("x") * web.getWidth() / target.optDouble("w"));
            xy[1] = at[1] + (float) (target.optDouble("y") * web.getHeight() / target.optDouble("h"));
        });
        long now = SystemClock.uptimeMillis();
        MotionEvent down = MotionEvent.obtain(now, now, MotionEvent.ACTION_DOWN, xy[0], xy[1], 0);
        MotionEvent up = MotionEvent.obtain(now, now + 90, MotionEvent.ACTION_UP, xy[0], xy[1], 0);
        progress("tap " + selector + ": down");
        instrumentation.sendPointerSync(down);
        progress("tap " + selector + ": up");
        instrumentation.sendPointerSync(up);
        down.recycle(); up.recycle();
        progress("tap " + selector + ": dispatched");
    }

    private void tapFraction(float x, float y) {
        float[] xy=new float[2];
        onActivity(activity -> {
            WebView web=activity.findViewById(R.id.demo_web); int[] at=new int[2]; web.getLocationOnScreen(at);
            xy[0]=at[0]+x*web.getWidth(); xy[1]=at[1]+y*web.getHeight();
        });
        long now=SystemClock.uptimeMillis();
        MotionEvent down=MotionEvent.obtain(now,now,MotionEvent.ACTION_DOWN,xy[0],xy[1],0);
        MotionEvent up=MotionEvent.obtain(now,now+90,MotionEvent.ACTION_UP,xy[0],xy[1],0);
        instrumentation.sendPointerSync(down); instrumentation.sendPointerSync(up); down.recycle(); up.recycle();
    }

    private void captureAlbumCoverLayout() throws Exception {
        progress("measuring album cover SVG geometry");
        JSONObject report = new JSONObject(evaluate("(function(){const box=e=>{if(!e)return null;const r=e.getBoundingClientRect(),s=getComputedStyle(e);return {tag:e.tagName,classes:e.getAttribute('class'),x:r.x,y:r.y,width:r.width,height:r.height,clientWidth:e.clientWidth,clientHeight:e.clientHeight,offsetWidth:e.offsetWidth,offsetHeight:e.offsetHeight,display:s.display,position:s.position,cssWidth:s.width,cssHeight:s.height,minWidth:s.minWidth,minHeight:s.minHeight,maxWidth:s.maxWidth,maxHeight:s.maxHeight,flex:s.flex,flexBasis:s.flexBasis,alignItems:s.alignItems,alignSelf:s.alignSelf,overflow:s.overflow,visibility:s.visibility,opacity:s.opacity,transform:s.transform,aspectRatio:s.aspectRatio};};const covers=[...document.querySelectorAll('#shelfList [data-trip]')].map(card=>{const pic=card.querySelector('.cv-pic'),svg=pic?.querySelector('svg');let contentBox=null;if(svg){try{const b=svg.getBBox();contentBox={x:b.x,y:b.y,width:b.width,height:b.height};}catch(e){contentBox={error:String(e)};}}return {trip:card.dataset.trip,card:box(card),pic:box(pic),svg:box(svg),band:box(card.querySelector('.cv-band')),parent:box(card.parentElement),grandparent:box(card.parentElement?.parentElement),svgWidth:svg?.getAttribute('width'),svgHeight:svg?.getAttribute('height'),viewBox:svg?.getAttribute('viewBox'),preserveAspectRatio:svg?.getAttribute('preserveAspectRatio'),pathCount:svg?.querySelectorAll('path').length??0,visiblePaths:svg?[...svg.querySelectorAll('path')].filter(p=>getComputedStyle(p).display!=='none'&&getComputedStyle(p).visibility!=='hidden').length:0,contentBox};});return {url:location.href,width:innerWidth,height:innerHeight,covers};})()"));
        write("album-cover-layout.json", report.toString(2));
        JSONArray covers = report.getJSONArray("covers");
        assertEquals("All three album covers need geometry", 3, covers.length());
        for (int i = 0; i < covers.length(); i++) {
            JSONObject cover = covers.getJSONObject(i), svg = cover.getJSONObject("svg");
            assertTrue("Album SVG must have visible width: " + cover.getString("trip"), svg.getDouble("width") > 0);
            assertTrue("Album SVG must have visible height: " + cover.getString("trip"), svg.getDouble("height") > 0);
            assertTrue("Album SVG must contain map paths: " + cover.getString("trip"), cover.getInt("pathCount") > 0);
        }
    }

    private void captureWeatherImageLayout() throws Exception {
        progress("measuring collection weather image geometry");
        waitJs("document.querySelectorAll('.mc.wx').length > 0 && [...document.querySelectorAll('.mc.wx')].every(e=>{const i=e.querySelector('img');return i&&i.complete&&i.naturalWidth>0;})", 30000);
        JSONObject report = new JSONObject(evaluate("(function(){const box=e=>{if(!e)return null;const r=e.getBoundingClientRect(),s=getComputedStyle(e);return {x:r.x,y:r.y,width:r.width,height:r.height,clientWidth:e.clientWidth,clientHeight:e.clientHeight,display:s.display,position:s.position,overflow:s.overflow,objectFit:s.objectFit,objectPosition:s.objectPosition};};return {url:location.href,width:innerWidth,height:innerHeight,images:[...document.querySelectorAll('.mc.wx')].map(card=>{const img=card.querySelector('img');return {weather:card.dataset.wxc,label:card.querySelector('b')?.textContent,card:box(card),wrapper:box(card.querySelector('.wx-img')),image:box(img),naturalWidth:img?.naturalWidth??0,naturalHeight:img?.naturalHeight??0,complete:img?.complete??false};})};})()"));
        write("collection-weather-layout.json", report.toString(2));
    }

    private void capture(String name) throws Exception {
        waitAppVisible();
        progress("capture " + name + ": DOM");
        JSONObject dom = new JSONObject(evaluate("(function(){const visible=e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&!e.closest('[hidden]')&&getComputedStyle(e).visibility!=='hidden';};const box=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return {tag:e.tagName,id:e.id,text:(e.innerText||e.getAttribute('aria-label')||'').trim().slice(0,110),x:r.x,y:r.y,width:r.width,height:r.height,fontSize:s.fontSize,lineHeight:s.lineHeight,inViewport:r.left>=-1&&r.top>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1,scrollWidth:e.scrollWidth,clientWidth:e.clientWidth};};return {url:location.href,title:document.title,width:innerWidth,height:innerHeight,devicePixelRatio,bodyScrollWidth:document.body.scrollWidth,bodyScrollHeight:document.body.scrollHeight,elements:[...document.querySelectorAll('nav a,button,h1,h2,[role=dialog]')].filter(visible).map(box)};})()"));
        AtomicReference<JSONObject> nativeBounds = new AtomicReference<>();
        onActivity(activity -> {
            JSONObject bounds = new JSONObject();
            try {
                bounds.put("density", activity.getResources().getDisplayMetrics().density);
                bounds.put("windowFocus", activity.hasWindowFocus());
                bounds.put("windowVisibility", activity.getWindow().getDecorView().getWindowVisibility());
                bounds.put("decorShown", activity.getWindow().getDecorView().isShown());
                for (int id : new int[]{R.id.demo_toolbar, R.id.demo_back, R.id.demo_notice, R.id.demo_web}) {
                    View view = activity.findViewById(id); int[] at = new int[2]; view.getLocationOnScreen(at);
                    bounds.put(activity.getResources().getResourceEntryName(id), new JSONObject()
                            .put("x", at[0]).put("y", at[1]).put("width", view.getWidth()).put("height", view.getHeight())
                            .put("enabled", view.isEnabled()).put("visible", view.isShown()));
                }
            } catch (Exception ex) { throw new AssertionError(ex); }
            nativeBounds.set(bounds);
        });
        dom.put("native", nativeBounds.get());
        awaitVisualFrame();
        progress("capture " + name + ": screenshot after visual state and two frames");
        Bitmap shot = instrumentation.getUiAutomation().takeScreenshot();
        assertNotNull("Headless display screenshot", shot);
        try (FileOutputStream out = new FileOutputStream(new File(evidence, name + ".png"))) {
            assertTrue(shot.compress(Bitmap.CompressFormat.PNG, 100, out));
        } finally { shot.recycle(); }
        emitEvidence(new File(evidence, name + ".png"));
        write(name + ".json", dom.toString(2));
    }

    private void awaitVisualFrame() throws Exception {
        progress("waiting for WebView visual state and two animation frames");
        CountDownLatch ready = new CountDownLatch(1);
        onActivity(activity -> {
            WebView web = activity.findViewById(R.id.demo_web);
            assertNotNull("Web renderer must remain alive", web);
            assertTrue("WebView must be attached for visual state", web.isAttachedToWindow());
            assertTrue("WebView must be visible for visual state", web.isShown());
            web.postVisualStateCallback(SystemClock.uptimeMillis(), new WebView.VisualStateCallback() {
                @Override public void onComplete(long requestId) {
                    progress("WebView visual state reached; waiting two animation frames");
                    web.invalidate();
                    web.postOnAnimation(() -> web.postOnAnimation(ready::countDown));
                }
            });
        });
        assertTrue("WebView visual state and two frames exceeded 20 seconds", ready.await(20, TimeUnit.SECONDS));
        progress("WebView visual frame ready");
    }

    private String consoleErrors() throws Exception {
        String text;
        try (ParcelFileDescriptor fd = instrumentation.getUiAutomation().executeShellCommand("logcat -d -v epoch -s NaranhiDemo:E *:S");
             ParcelFileDescriptor.AutoCloseInputStream input = new ParcelFileDescriptor.AutoCloseInputStream(fd)) {
            text = new String(readBytes(input), StandardCharsets.UTF_8);
        }
        StringBuilder current = new StringBuilder();
        boolean include = false;
        for (String line : text.split("\\R")) {
            String first = line.trim().split("\\s+", 2)[0];
            try { include = Double.parseDouble(first) * 1000 >= started; }
            catch (NumberFormatException ignored) { }
            if (include) current.append(line).append('\n');
        }
        return current.toString();
    }

    private void assertCleanConsole() throws Exception {
        String errors = consoleErrors();
        write(testName.getMethodName() + "-console-errors.txt", errors);
        assertTrue("WebView console/resource errors: " + errors, errors.trim().isEmpty());
    }

    private static byte[] readBytes(java.io.InputStream input) throws java.io.IOException {
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        byte[] buffer = new byte[8192];
        int count;
        while ((count = input.read(buffer)) != -1) bytes.write(buffer, 0, count);
        return bytes.toByteArray();
    }

    private void write(String filename, String text) throws Exception {
        File file = new File(evidence, filename);
        Files.write(file.toPath(), text.getBytes(StandardCharsets.UTF_8));
        emitEvidence(file);
    }

    private void emitEvidence(File file) throws Exception {
        String encoded = Base64.encodeToString(Files.readAllBytes(file.toPath()), Base64.NO_WRAP);
        int size = 49152, parts = Math.max(1, (encoded.length() + size - 1) / size);
        progress("evidence " + file.getName() + ": " + file.length() + " bytes, " + parts + " parts");
        for (int part = 0; part < parts; part++) {
            Bundle status = new Bundle();
            status.putString("evidence_name", file.getName());
            status.putInt("evidence_part", part);
            status.putInt("evidence_parts", parts);
            status.putString("evidence_data", encoded.substring(part * size, Math.min(encoded.length(), (part + 1) * size)));
            instrumentation.sendStatus(2, status);
        }
    }

    private interface ActivityAction { void run(MainActivity activity); }

    private void onActivity(ActivityAction action) {
        runMain(() -> {
            MainActivity activity = currentActivity;
            assertNotNull("Activity must be created", activity);
            assertFalse("Activity must remain alive", activity.isDestroyed());
            action.run(activity);
        });
    }

    private void runMain(Runnable action) {
        CountDownLatch ready = new CountDownLatch(1);
        AtomicReference<Throwable> failure = new AtomicReference<>();
        mainHandler.post(() -> {
            try { action.run(); } catch (Throwable error) { failure.set(error); }
            finally { ready.countDown(); }
        });
        try { assertTrue("Main-thread callback exceeded 20 seconds", ready.await(20, TimeUnit.SECONDS)); }
        catch (InterruptedException error) { Thread.currentThread().interrupt(); throw new AssertionError(error); }
        if (failure.get() != null) throw new AssertionError("Main-thread callback failed", failure.get());
    }

    private void waitAppVisible() {
        progress("checking app window visibility and focus");
        long until = SystemClock.uptimeMillis() + 15000;
        boolean[] state = new boolean[3];
        do {
            onActivity(activity -> {
                View decor = activity.getWindow().getDecorView();
                state[0] = decor.isShown();
                state[1] = decor.getWindowVisibility() == View.VISIBLE;
                state[2] = activity.hasWindowFocus();
            });
            if (state[0] && state[1] && state[2]) { progress("app window is visible and focused"); return; }
            SystemClock.sleep(100);
        } while (SystemClock.uptimeMillis() < until);
        fail("App window is not ready: shown=" + state[0] + ", visible=" + state[1] + ", focused=" + state[2]);
    }

    private void waitStage(Stage expected, long timeout) {
        progress("wait lifecycle " + expected);
        long until = SystemClock.uptimeMillis() + timeout;
        while (currentStage != expected && SystemClock.uptimeMillis() < until) SystemClock.sleep(100);
        assertEquals("Activity lifecycle deadline", expected, currentStage);
        progress("lifecycle reached " + expected);
    }

    private void progress(String message) {
        Log.i("NaranhiTest", testName.getMethodName() + " :: " + message);
    }
}
