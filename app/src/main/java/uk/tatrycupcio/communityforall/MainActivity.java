package uk.tatrycupcio.communityforall;

import android.app.Activity;
import android.widget.FrameLayout;
import android.view.WindowManager;
import android.graphics.Color;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import android.os.Bundle;
import android.os.Build;
import android.Manifest;
import android.content.Intent;
import android.content.ClipData;
import android.provider.MediaStore;
import androidx.core.content.FileProvider;
import java.io.File;
import android.content.ActivityNotFoundException;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.util.Log;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.ValueCallback;
import android.webkit.WebResourceRequest;
import android.window.OnBackInvokedDispatcher;

import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import androidx.webkit.JavaScriptReplyProxy;

import com.google.firebase.messaging.FirebaseMessaging;

import org.json.JSONObject;

import java.util.Collections;

public class MainActivity extends Activity {

    private WebView webView;
    private ValueCallback<Uri[]> fileCallback;
    private Uri pendingCameraUri;
    private String pendingNativeNotification;
    private boolean notificationPageReady = false;

    private static final int FILE_REQUEST = 1001;

    private static final String APP_URL =
            "https://tatrycupcio.uk/";

    private static final String TRUSTED_ORIGIN =
            "https://tatrycupcio.uk";

    private JavaScriptReplyProxy firebaseReplyProxy;

    private boolean isTrustedUrl(Uri uri) {
        return uri != null
                && "https".equalsIgnoreCase(uri.getScheme())
                && "tatrycupcio.uk".equalsIgnoreCase(uri.getHost())
                && uri.getPort() == -1;
    }

    // Payment returns accept only a canonical reference, never auth tokens, results or roles.
    // Recovery links use the separate strict HTTPS handler below; Supabase validates them.
    private String paymentReturnUrl(Intent intent) {
        if (intent == null || !Intent.ACTION_VIEW.equals(intent.getAction())) return null;
        Uri uri = intent.getData();
        if (uri == null || uri.isOpaque() || uri.getUserInfo() != null
                || !"tatrycupcio.uk".equalsIgnoreCase(uri.getHost())
                || !("https".equalsIgnoreCase(uri.getScheme())
                     || "http".equalsIgnoreCase(uri.getScheme()))
                || (uri.getPort() != -1 && uri.getPort() != 443)
                || !("/".equals(uri.getPath()) || "".equals(uri.getPath()))) return null;
        try {
            String key = null;
            if (uri.getQueryParameterNames().contains("cfa-donation")) key = "cfa-donation";
            if (uri.getQueryParameterNames().contains("cfa-live")) {
                if (key != null) return null;
                key = "cfa-live";
            }
            if (key == null || uri.getQueryParameters(key).size() != 1) return null;
            String id = uri.getQueryParameter(key);
            if (id == null || !id.matches("(?i)^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$")) return null;
            return APP_URL + "?" + key + "=" + Uri.encode(id);
        } catch (RuntimeException ignored) { return null; }
    }

    // BEGIN CFA RECOVERY LINKS (pure Java; regression-tested without user tokens)
    static final class RecoveryLinks {
        private static java.util.Map<String, String> parameters(String raw) throws Exception {
            java.util.Map<String, String> result = new java.util.LinkedHashMap<>();
            if (raw == null || raw.isEmpty()) return result;
            for (String pair : raw.split("&", -1)) {
                if (pair.isEmpty()) continue;
                String[] parts = pair.split("=", 2);
                String key = java.net.URLDecoder.decode(parts[0], "UTF-8");
                String value = parts.length == 2 ? java.net.URLDecoder.decode(parts[1], "UTF-8") : "";
                if (result.containsKey(key) || key.length() > 80 || value.length() > 10000) return null;
                result.put(key, value);
                if (result.size() > 16) return null;
            }
            return result;
        }

        private static boolean only(java.util.Map<String, String> values, String... keys) {
            java.util.Set<String> allowed = new java.util.HashSet<>(java.util.Arrays.asList(keys));
            return allowed.containsAll(values.keySet());
        }

        static String from(String raw) {
            if (raw == null || raw.length() > 20000) return null;
            try {
                java.net.URI uri = new java.net.URI(raw);
                if (uri.isOpaque() || !"https".equalsIgnoreCase(uri.getScheme())
                        || !"tatrycupcio.uk".equalsIgnoreCase(uri.getHost())
                        || uri.getRawUserInfo() != null || (uri.getPort() != -1 && uri.getPort() != 443)
                        || !("/".equals(uri.getRawPath()) || "".equals(uri.getRawPath()))) return null;
                java.util.Map<String, String> query = parameters(uri.getRawQuery());
                java.util.Map<String, String> fragment = parameters(uri.getRawFragment());
                if (query == null || fragment == null
                        || !only(query, "cfa-auth", "type", "code", "error", "error_code", "error_description")
                        || !only(fragment, "type", "access_token", "refresh_token", "token_type", "expires_in", "expires_at", "error", "error_code", "error_description")) return null;
                if (query.containsKey("cfa-auth") && !"recovery".equals(query.get("cfa-auth"))) return null;
                if (query.containsKey("type") && !"recovery".equals(query.get("type"))) return null;
                if (fragment.containsKey("type") && !"recovery".equals(fragment.get("type"))) return null;
                boolean recovery = "recovery".equals(fragment.get("type"))
                        || "recovery".equals(query.get("type")) || "recovery".equals(query.get("cfa-auth"));
                if (!recovery) return null;
                String access = fragment.get("access_token"), refresh = fragment.get("refresh_token");
                String code = query.get("code");
                boolean tokenPair = access != null && refresh != null
                        && access.matches("^[A-Za-z0-9_-]+\\.[A-Za-z0-9_-]+\\.[A-Za-z0-9_-]+$")
                        && refresh.matches("^[A-Za-z0-9._~-]{1,4096}$");
                boolean authCode = code != null && code.matches("^[A-Za-z0-9._~-]{1,4096}$");
                boolean hasTokens = access != null || refresh != null;
                boolean error = query.containsKey("error") || fragment.containsKey("error");
                if (hasTokens && !tokenPair) return null;
                if (tokenPair && authCode) return null;
                if (error && (hasTokens || authCode)) return null;
                if (fragment.containsKey("token_type") && !"bearer".equalsIgnoreCase(fragment.get("token_type"))) return null;
                for (String key : new String[]{"expires_in", "expires_at"}) {
                    if (fragment.containsKey(key) && !fragment.get(key).matches("^[0-9]{1,12}$")) return null;
                }
                // A marker-only URL can show the invalid-link/request-new-link UI, never authenticate.
                // Supabase Auth, not this parser, validates credentials and establishes the session.
                String rawQuery = uri.getRawQuery();
                String suffix = rawQuery == null || rawQuery.isEmpty() ? "" : rawQuery + "&";
                if (!query.containsKey("cfa-auth")) suffix += "cfa-auth=recovery";
                else if (suffix.endsWith("&")) suffix = suffix.substring(0, suffix.length() - 1);
                return "https://tatrycupcio.uk/?" + suffix
                        + (uri.getRawFragment() == null ? "" : "#" + uri.getRawFragment());
            } catch (Exception ignored) {
                return null;
            }
        }
    }
    // END CFA RECOVERY LINKS

    private String authRecoveryUrl(Intent intent) {
        if (intent == null || !Intent.ACTION_VIEW.equals(intent.getAction()) || intent.getData() == null) return null;
        return RecoveryLinks.from(intent.getData().toString());
    }

    private void commitPasswordAutofill() {
        if (Build.VERSION.SDK_INT < 26) return;
        try {
            android.view.autofill.AutofillManager manager = getSystemService(android.view.autofill.AutofillManager.class);
            if (manager != null) manager.commit();
        } catch (RuntimeException ignored) {
            // Saving through the user's password manager is optional and must never block sign-in.
        }
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        if (Build.VERSION.SDK_INT >= 33 &&
                checkSelfPermission(
                        Manifest.permission.POST_NOTIFICATIONS
                ) != PackageManager.PERMISSION_GRANTED) {

            requestPermissions(
                    new String[]{
                            Manifest.permission.POST_NOTIFICATIONS
                    },
                    1002
            );
        }

        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        getWindow().setSoftInputMode(
                WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE
        );

        FrameLayout safeArea = new FrameLayout(this);
        safeArea.setBackgroundColor(Color.rgb(245, 249, 251));
        webView = new WebView(this);
        safeArea.addView(webView, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
        ));
        setContentView(safeArea);

        WindowInsetsControllerCompat systemBars =
                new WindowInsetsControllerCompat(getWindow(), safeArea);
        systemBars.setAppearanceLightStatusBars(true);
        systemBars.setAppearanceLightNavigationBars(true);

        ViewCompat.setOnApplyWindowInsetsListener(safeArea, (view, insets) -> {
            Insets bars = insets.getInsets(
                    WindowInsetsCompat.Type.systemBars()
                            | WindowInsetsCompat.Type.displayCutout()
            );
            Insets keyboard = insets.getInsets(WindowInsetsCompat.Type.ime());
            view.setPadding(
                    bars.left,
                    bars.top,
                    bars.right,
                    Math.max(bars.bottom, keyboard.bottom)
            );
            // The wrapper handles these areas, so WebView must not add them twice.
            return WindowInsetsCompat.CONSUMED;
        });
        safeArea.post(() -> ViewCompat.requestApplyInsets(safeArea));

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        if (Build.VERSION.SDK_INT >= 26) {
            webView.setImportantForAutofill(android.view.View.IMPORTANT_FOR_AUTOFILL_YES);
        }

        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setSupportZoom(true);
        settings.setBuiltInZoomControls(true);
        settings.setDisplayZoomControls(false);

        if (WebViewFeature.isFeatureSupported(
                WebViewFeature.WEB_MESSAGE_LISTENER)) {

            WebViewCompat.addWebMessageListener(
                    webView,
                    "AndroidFirebase",
                    Collections.singleton(TRUSTED_ORIGIN),
                    (view, message, sourceOrigin,
                     isMainFrame, replyProxy) -> {

                        if (!isMainFrame) {
                            return;
                        }

                        if (!TRUSTED_ORIGIN.equals(
                                sourceOrigin.toString())) {
                            return;
                        }

                        if ("commitAutofill".equals(message.getData())) {
                            commitPasswordAutofill();
                            return;
                        }

                        if (!"requestToken".equals(
                                message.getData())) {
                            return;
                        }

                        firebaseReplyProxy = replyProxy;
                        sendFirebaseToken(replyProxy);
                    }
            );
        }

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageStarted(WebView view, String url, android.graphics.Bitmap icon) {
                notificationPageReady = false;
                super.onPageStarted(view, url, icon);
            }
            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                notificationPageReady = isTrustedUrl(Uri.parse(url));
                deliverNativeNotification();
            }


            @Override
            public boolean shouldOverrideUrlLoading(
                    WebView view,
                    WebResourceRequest request) {

                Uri uri = request.getUrl();

                if (isTrustedUrl(uri)) {
                    return false;
                }

                if (request.isForMainFrame()) {
                    openExternalUrl(uri);
                }

                return true;
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {

            @Override
            public boolean onShowFileChooser(
                    WebView view,
                    ValueCallback<Uri[]> callback,
                    FileChooserParams params) {

                if (!isTrustedUrl(Uri.parse(view.getUrl() == null ? "" : view.getUrl()))) {
                    callback.onReceiveValue(null);
                    return true;
                }
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = callback;
                pendingCameraUri = null;
                try {
                    Intent intent;
                    if (params.isCaptureEnabled()) {
                        File directory = new File(getCacheDir(), "camera");
                        if (!directory.exists() && !directory.mkdirs()) throw new java.io.IOException("Camera directory");
                        File[] older = directory.listFiles();
                        if (older != null) for (File old : older) {
                            if (old.lastModified() < System.currentTimeMillis() - 2L * 24 * 60 * 60 * 1000) old.delete();
                        }
                        File photo = File.createTempFile("cfa-photo-", ".jpg", directory);
                        pendingCameraUri = FileProvider.getUriForFile(
                                MainActivity.this, getPackageName() + ".fileprovider", photo);
                        intent = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
                        intent.putExtra(MediaStore.EXTRA_OUTPUT, pendingCameraUri);
                        intent.setClipData(ClipData.newRawUri("CFA photo", pendingCameraUri));
                        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
                    } else {
                        intent = params.createIntent();
                    }
                    startActivityForResult(intent, FILE_REQUEST);
                } catch (Exception e) {
                    pendingCameraUri = null;
                    fileCallback = null;
                    callback.onReceiveValue(null);
                    new android.app.AlertDialog.Builder(MainActivity.this)
                            .setMessage("Fotoaparat alebo vyber suboru sa nepodarilo otvorit. / Could not open the camera or file picker.")
                            .setPositiveButton(android.R.string.ok, null).show();
                }
                return true;
            }
        });

        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher()
                    .registerOnBackInvokedCallback(
                            OnBackInvokedDispatcher.PRIORITY_DEFAULT,
                            () -> handleBack()
                    );
        }

        pendingNativeNotification = savedInstanceState == null ? null : savedInstanceState.getString("cfa_pending_notification");
        String initialNotification = savedInstanceState == null ? notificationPayload(getIntent()) : null;
        if (pendingNativeNotification == null) pendingNativeNotification = initialNotification;
        String recoveryReturn = authRecoveryUrl(getIntent());
        String paymentReturn = paymentReturnUrl(getIntent());
        if (recoveryReturn != null) {
            getIntent().setData(null); // Do not replay a one-use callback on Activity recreation.
            pendingNativeNotification = null;
        }
        String startUrl = recoveryReturn != null ? recoveryReturn
                : paymentReturn != null ? paymentReturn
                : pendingNativeNotification == null ? APP_URL
                : APP_URL + "#cfa_notice=" + Uri.encode(pendingNativeNotification);
        // The page consumes the cold-start hash after authentication is restored.
        pendingNativeNotification = null;
        webView.loadUrl(startUrl);
    }

    private String notificationPayload(Intent intent) {
        if (intent == null) return null;
        try {
            String raw = intent.getStringExtra("cfa_notification_payload");
            JSONObject source = raw != null && raw.length() <= 8192 ? new JSONObject(raw) : new JSONObject();
            JSONObject safe = new JSONObject();
            String[] fields = {"type", "notification_type", "source_table", "source_id", "message_id", "messageId", "conversation_id", "conversationId", "sender_id", "senderId", "actor_id", "recipient_id", "recipientId", "event_id", "eventId", "booking_id", "url", "link"};
            for (String key : fields) {
                String value = source.has(key) ? source.optString(key, "") : intent.getStringExtra(key);
                if (value != null && !value.isEmpty() && value.length() <= 2048) safe.put(key, value);
            }
            if (safe.length() == 0) {
                if (raw == null && !intent.hasExtra("google.message_id") && !"CFA_OPEN_NOTIFICATION".equals(intent.getAction())) return null;
                safe.put("type", "notifications");
            }
            return safe.toString();
        } catch (Exception ignored) { return null; }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        String recoveryReturn = authRecoveryUrl(intent);
        if (recoveryReturn != null && webView != null) {
            intent.setData(null);
            pendingNativeNotification = null;
            notificationPageReady = false;
            webView.loadUrl(recoveryReturn);
            return;
        }
        String paymentReturn = paymentReturnUrl(intent);
        if (paymentReturn != null && webView != null) {
            pendingNativeNotification = null;
            notificationPageReady = false;
            webView.loadUrl(paymentReturn);
            return;
        }
        String payload = notificationPayload(intent);
        if (payload != null) {
            pendingNativeNotification = payload;
            deliverNativeNotification();
        }
    }

    private void deliverNativeNotification() {
        if (!notificationPageReady || pendingNativeNotification == null || webView == null) return;
        if (!isTrustedUrl(Uri.parse(webView.getUrl() == null ? "" : webView.getUrl()))) return;
        final String payload = pendingNativeNotification;
        pendingNativeNotification = null;
        String script = "(function(){if(window.CFANotificationRouter){window.CFANotificationRouter.open(JSON.parse("
                + JSONObject.quote(payload) + "));return true;}return false;})()";
        webView.evaluateJavascript(script, result -> {
            if (!"true".equals(result)) {
                notificationPageReady = false;
                webView.loadUrl(APP_URL + "?cfa_notice_reload=" + System.currentTimeMillis()
                        + "#cfa_notice=" + Uri.encode(payload));
            }
        });
    }

    @Override
    protected void onSaveInstanceState(Bundle state) {
        state.putString("cfa_pending_notification", pendingNativeNotification);
        super.onSaveInstanceState(state);
    }

    private void sendFirebaseToken(
            JavaScriptReplyProxy replyProxy) {

        FirebaseMessaging.getInstance()
                .getToken()
                .addOnCompleteListener(task -> {

                    if (!task.isSuccessful()) {
                        Log.e(
                                "CFA_FCM",
                                "Firebase token request failed",
                                task.getException()
                        );
                        return;
                    }

                    String token = task.getResult();

                    if (token == null || token.isEmpty()) {
                        return;
                    }

                    try {
                        JSONObject response = new JSONObject();
                        response.put("type", "firebaseToken");
                        response.put("token", token);

                        runOnUiThread(() ->
                                replyProxy.postMessage(
                                        response.toString()
                                )
                        );

                    } catch (Exception e) {
                        Log.e(
                                "CFA_FCM",
                                "Cannot prepare Firebase token",
                                e
                        );
                    }
                });
    }

    private void openExternalUrl(Uri uri) {
        try {
            startActivity(
                    new Intent(Intent.ACTION_VIEW, uri)
            );
        } catch (ActivityNotFoundException e) {
            Log.e(
                    "CFA_WEB",
                    "Cannot open external URL",
                    e
            );
        }
    }

    private void handleBack() {
        if (webView != null) {
            webView.evaluateJavascript(
                    "window.history.back();",
                    null
            );
        }
    }

    @Override
    public void onBackPressed() {
        handleBack();
    }

    @Override
    protected void onActivityResult(
            int requestCode,
            int resultCode,
            Intent data) {

        super.onActivityResult(
                requestCode,
                resultCode,
                data
        );

        if (requestCode == FILE_REQUEST &&
                fileCallback != null) {

            Uri[] results = null;

            if (resultCode == RESULT_OK) {
                results = pendingCameraUri != null
                        ? new Uri[]{pendingCameraUri}
                        : WebChromeClient.FileChooserParams.parseResult(resultCode, data);
            }

            fileCallback.onReceiveValue(results);
            fileCallback = null;
            pendingCameraUri = null;
        }
    }
}
