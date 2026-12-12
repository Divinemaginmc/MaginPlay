package off.kys.openarcade.ui.main

import android.app.Activity
import android.content.Intent
import android.content.pm.ActivityInfo
import android.graphics.Bitmap
import android.graphics.Canvas
import android.net.Uri
import android.os.Bundle
import android.provider.Settings
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.ComponentActivity
import androidx.activity.result.contract.ActivityResultContracts
import androidx.activity.OnBackPressedCallback
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.lifecycle.lifecycleScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import off.kys.openarcade.core.data.local.preferences.ArcadePreferences
import off.kys.openarcade.features.games_launcher.ui.GamesLauncherUiEvent
import off.kys.openarcade.features.games_launcher.ui.GamesLauncherViewModel
import off.kys.openarcade.features.settings.ui.ScreenOrientation
import org.json.JSONArray
import org.json.JSONObject
import org.koin.android.ext.android.inject
import org.koin.androidx.viewmodel.ext.android.viewModel
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream

/** Local-only dashboard. The JavaScript bridge is never attached to remote content. */
class DashboardActivity : ComponentActivity() {
    private val appModel: AppViewModel by viewModel()
    private val launcher: GamesLauncherViewModel by viewModel()
    private val prefs: ArcadePreferences by inject()
    private lateinit var web: WebView
    private var ready = false
    private var chooser: ValueCallback<Array<Uri>>? = null
    private val pickImage = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
        chooser?.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result.resultCode, result.data))
        chooser = null
    }
    private val host = "appassets.androidplatform.net"
    private val origin = "https://$host"

    override fun onCreate(savedInstanceState: Bundle?) {
        installSplashScreen()
        super.onCreate(savedInstanceState)
        web = WebView(this).apply {
            setBackgroundColor(android.graphics.Color.rgb(11, 12, 16))
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.allowFileAccess = false
            settings.allowContentAccess = true
            settings.mixedContentMode = android.webkit.WebSettings.MIXED_CONTENT_NEVER_ALLOW
            addJavascriptInterface(Bridge(), "MaginAndroid")
            webViewClient = object : WebViewClient() {
                override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean = true
                override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse {
                    val uri = request.url
                    if (uri.scheme != "https" || uri.host != host) return blocked()
                    val path = uri.path.orEmpty()
                    if (path.startsWith("/icon/")) return iconResponse(path.removePrefix("/icon/"))
                    if (!path.startsWith("/maginplay/") || path.contains("..")) return blocked()
                    val asset = path.removePrefix("/")
                    val mime = when (asset.substringAfterLast('.', "")) {
                        "html" -> "text/html"; "js" -> "text/javascript"; "css" -> "text/css"
                        "json" -> "application/json"; "svg" -> "image/svg+xml"; "webp" -> "image/webp"
                        "woff2" -> "font/woff2"; else -> "application/octet-stream"
                    }
                    return try { WebResourceResponse(mime, null, assets.open(asset)) } catch (_: Exception) { blocked() }
                }
            }
            webChromeClient = object : WebChromeClient() {
                override fun onShowFileChooser(view: WebView, callback: ValueCallback<Array<Uri>>, params: FileChooserParams): Boolean {
                    chooser?.onReceiveValue(null)
                    chooser = callback
                    return try {
                        pickImage.launch(Intent(Intent.ACTION_GET_CONTENT).apply { type = "image/*"; addCategory(Intent.CATEGORY_OPENABLE) })
                        true
                    } catch (_: Exception) { chooser = null; false }
                }
            }
            loadUrl("$origin/maginplay/index.html")
        }
        setContentView(web)
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() { send(JSONObject().put("type", "back")) }
        })
        lifecycleScope.launch {
            appModel.appState.collect { state ->
                if (ready && state is AppState.Ready) publish(state)
            }
        }
    }

    private fun blocked() = WebResourceResponse("text/plain", "UTF-8", 403, "Forbidden", emptyMap(), ByteArrayInputStream(ByteArray(0)))
    private fun iconResponse(pkg: String): WebResourceResponse {
        if (!pkg.matches(Regex("[A-Za-z0-9_.]+"))) return blocked()
        return try {
            val drawable = packageManager.getApplicationIcon(pkg)
            val bitmap = Bitmap.createBitmap(96, 96, Bitmap.Config.ARGB_8888)
            drawable.setBounds(0, 0, 96, 96); drawable.draw(Canvas(bitmap))
            val output = ByteArrayOutputStream(); bitmap.compress(Bitmap.CompressFormat.PNG, 100, output); bitmap.recycle()
            WebResourceResponse("image/png", null, ByteArrayInputStream(output.toByteArray()))
        } catch (_: Exception) { blocked() }
    }
    private fun send(message: JSONObject) {
        if (!ready) return
        // Quote the JSON string so user-supplied names cannot become executable code.
        web.evaluateJavascript("window.maginReceive({data:${JSONObject.quote(message.toString())}})", null)
    }
    private fun publish(state: AppState.Ready) {
        val data = state.data
        if (data.keepScreenOn) window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        else window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        val insets = WindowCompat.getInsetsController(window, window.decorView)
        insets.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        if (data.immersiveMode) insets.hide(WindowInsetsCompat.Type.systemBars()) else insets.show(WindowInsetsCompat.Type.systemBars())
        val orientation = when {
            data.consoleMode -> ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE
            data.screenOrientation == ScreenOrientation.Portrait -> ActivityInfo.SCREEN_ORIENTATION_PORTRAIT
            data.screenOrientation == ScreenOrientation.Landscape -> ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE
            else -> ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
        }
        if (requestedOrientation != orientation) requestedOrientation = orientation
        val games = JSONArray()
        data.games.filter { it.packageName != packageName && it.isInstalled }.forEach { game ->
            games.put(JSONObject().put("id", "android:${game.packageName}").put("pkg", game.packageName)
                .put("name", game.displayName).put("type", "android").put("genre", game.category.name.lowercase().replaceFirstChar { it.uppercase() })
                .put("icon", "$origin/icon/${game.packageName}").put("favorite", game.isFavorite)
                .put("tags", JSONArray(game.customCategories)).put("played", game.lastPlayed).put("time", game.totalPlayTime))
        }
        send(JSONObject().put("type", "games").put("items", games))
        val homeIntent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME)
        val defaultHome = packageManager.resolveActivity(homeIntent, android.content.pm.PackageManager.MATCH_DEFAULT_ONLY)?.activityInfo?.packageName == packageName
        send(JSONObject().put("type", "system").put("values", JSONObject().put("defaultHome", defaultHome)
            .put("battery", data.systemStatus.batteryLevel).put("storage", data.systemStatus.storageUsagePercentage)
            .put("usage", data.systemStatus.hasUsageStatsPermission).put("immersive", data.immersiveMode)
            .put("keep", data.keepScreenOn).put("orientation", data.screenOrientation.name)))
    }
    private fun apps() {
        lifecycleScope.launch {
            val items = withContext(Dispatchers.IO) {
                val intent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
                val pm = packageManager
                pm.queryIntentActivities(intent, 0).filter { it.activityInfo.packageName != packageName }
                    .distinctBy { it.activityInfo.packageName }.map {
                        val pkg = it.activityInfo.packageName
                        JSONObject().put("pkg", pkg).put("name", it.loadLabel(pm).toString()).put("icon", "$origin/icon/$pkg")
                    }.sortedBy { it.optString("name").lowercase() }
            }
            send(JSONObject().put("type", "apps").put("items", JSONArray(items)))
        }
    }
    private fun open(intent: Intent) {
        try { startActivity(intent) } catch (_: Exception) { send(JSONObject().put("type", "error").put("message", "Unable to open that action.")) }
    }
    inner class Bridge {
        @JavascriptInterface fun postMessage(raw: String) {
            if (raw.length > 100_000) return
            val msg = try { JSONObject(raw) } catch (_: Exception) { return }
            runOnUiThread {
                val pkg = msg.optString("pkg")
                when (msg.optString("action")) {
                    "ready" -> { ready = true; (appModel.appState.value as? AppState.Ready)?.let(::publish); apps() }
                    "apps" -> apps()
                    "launch" -> {
                        val intent = packageManager.getLaunchIntentForPackage(pkg)
                        if (intent != null && pkg != packageName) {
                            open(intent)
                            send(JSONObject().put("type", "launched").put("id", "android:$pkg"))
                        } else send(JSONObject().put("type", "error").put("message", "This app is no longer available."))
                    }
                    "add" -> { launcher.onEvent(GamesLauncherUiEvent.AddGamesRequested(listOf(pkg))); send(JSONObject().put("type", "added").put("id", "android:$pkg")) }
                    "edit" -> when (msg.optString("field")) {
                        "favorite" -> launcher.onEvent(GamesLauncherUiEvent.FavoriteToggled(pkg, msg.optBoolean("value")))
                        "name" -> launcher.onEvent(GamesLauncherUiEvent.RenameRequested(pkg, msg.optString("value").take(100)))
                    }
                    "link" -> {
                        val url = Uri.parse(msg.optString("url"))
                        if (url.scheme == "https" && !url.host.isNullOrBlank() && url.userInfo == null) {
                            open(Intent(Intent.ACTION_VIEW, url)); send(JSONObject().put("type", "launched").put("id", msg.optString("id")))
                        }
                    }
                    "app-info" -> open(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:$pkg")))
                    "home-settings" -> open(Intent(Settings.ACTION_HOME_SETTINGS))
                    "usage-settings" -> open(Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS))
                    "classic" -> open(Intent(this@DashboardActivity, MainActivity::class.java))
                    "background" -> moveTaskToBack(true)
                    "share" -> open(Intent.createChooser(Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, msg.optString("text")), "Share"))
                    "keep" -> prefs.setKeepScreenOn(msg.optBoolean("value"))
                    "immersive" -> prefs.setImmersiveMode(msg.optBoolean("value"))
                    "orientation" -> ScreenOrientation.entries.find { it.name.equals(msg.optString("value"), true) }?.let { prefs.setScreenOrientation(it) }
                }
            }
        }
    }
    override fun onResume() {
        super.onResume()
        if (ready) {
            launcher.onEvent(GamesLauncherUiEvent.RefreshRequested)
            launcher.onEvent(GamesLauncherUiEvent.RefreshStats)
            apps()
        }
    }
    override fun onNewIntent(intent: Intent) { super.onNewIntent(intent); send(JSONObject().put("type", "home")) }
    override fun onDestroy() { chooser?.onReceiveValue(null); web.removeJavascriptInterface("MaginAndroid"); web.destroy(); super.onDestroy() }
}
