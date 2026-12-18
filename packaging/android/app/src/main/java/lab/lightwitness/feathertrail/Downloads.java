package lab.lightwitness.feathertrail;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.util.Base64;
import android.webkit.WebMessage;
import android.webkit.WebMessagePort;
import android.webkit.WebView;
import android.widget.Toast;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.stream.Collectors;

// One origin-bound channel, one user-selected destination, no filesystem permission.
final class Downloads extends WebMessagePort.WebMessageCallback {
    private final MainActivity activity;
    private final WebMessagePort port;
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private OutputStream output; // Only accessed by the I/O thread.
    private boolean pending;
    private int remaining;

    Downloads(MainActivity activity, WebView web) {
        this.activity = activity;
        WebMessagePort[] ports = web.createWebMessageChannel();
        port = ports[0];
        port.setWebMessageCallback(this);
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(
                activity.getResources().openRawResource(R.raw.download), StandardCharsets.UTF_8))) {
            web.evaluateJavascript(reader.lines().collect(Collectors.joining("\n")), ignored ->
                    web.postWebMessage(new WebMessage("feather-trail:downloads",
                            new WebMessagePort[]{ports[1]}), MainActivity.ORIGIN));
        } catch (IOException e) {
            throw new IllegalStateException("Missing download adapter", e);
        }
    }

    @Override public void onMessage(WebMessagePort port, WebMessage message) {
        String data = message.getData();
        if (io.isShutdown() || data == null) return;
        if (data.startsWith("save:") && !pending) {
            String name = data.substring(5);
            boolean json = name.endsWith(".json");
            if (!name.startsWith("旷野之翼-") || name.length() > 128 || name.contains("/") ||
                    name.contains("\\") || (!json && !name.endsWith(".jpg"))) {
                finish("文件名无效");
                return;
            }
            pending = true;
            remaining = (json ? 512 : 12) * 1024 * 1024;
            try {
                activity.startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT)
                        .addCategory(Intent.CATEGORY_OPENABLE)
                        .setType(json ? "application/json" : "image/jpeg")
                        .putExtra(Intent.EXTRA_TITLE, name), MainActivity.EXPORT);
            } catch (ActivityNotFoundException e) {
                finish("无法打开系统文件选择器");
            }
        } else {
            io.execute(() -> write(data));
        }
    }

    void selected(Uri uri) {
        if (!pending) return;
        if (uri == null) { finish(null); return; }
        io.execute(() -> {
            try {
                output = activity.getContentResolver().openOutputStream(uri);
                if (output == null) throw new IOException();
                next();
            } catch (IOException | SecurityException e) {
                finish("无法写入，请选择其他位置");
            }
        });
    }

    private void write(String data) {
        try {
            if (output == null || data.equals("failed") || data.length() > 256 * 1024) throw new IOException();
            if (data.equals("done")) {
                output.close();
                output = null;
                finish("文件已保存");
                return;
            }
            byte[] chunk = Base64.decode(data, Base64.NO_WRAP);
            remaining -= chunk.length;
            if (remaining < 0) throw new IOException();
            output.write(chunk);
            next();
        } catch (IOException | IllegalArgumentException e) {
            closeStream();
            finish("保存失败，请检查剩余空间后重试");
        }
    }

    private void next() {
        activity.runOnUiThread(() -> {
            if (!io.isShutdown()) port.postMessage(new WebMessage("next"));
        });
    }

    private void finish(String toast) {
        activity.runOnUiThread(() -> {
            if (io.isShutdown()) return;
            pending = false;
            port.postMessage(new WebMessage("end"));
            if (toast != null) Toast.makeText(activity, toast, Toast.LENGTH_LONG).show();
        });
    }

    private void closeStream() {
        if (output == null) return;
        try { output.close(); } catch (IOException ignored) {}
        output = null;
    }

    void close() {
        port.close();
        io.execute(this::closeStream);
        io.shutdown();
    }
}
