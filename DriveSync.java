package com.fincasannicolas.avicola;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.widget.Toast;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public final class DriveSync {
    private static final String PREFS = "finca_drive_sync";
    private static final String URI_KEY = "document_uri";
    private static final ExecutorService WRITER = Executors.newSingleThreadExecutor();
    private static volatile String pendingData;

    private DriveSync() {}

    private static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    public static boolean isConnected(Context context) {
        return prefs(context).getString(URI_KEY, null) != null;
    }

    public static void connect(final Activity activity, final String json) {
        activity.runOnUiThread(new Runnable() {
            @Override public void run() {
                if (isConnected(activity)) {
                    sync(activity, json);
                    toast(activity, "Drive ya está conectado; se actualizó el archivo");
                    return;
                }
                pendingData = json;
                Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("application/json");
                intent.putExtra(Intent.EXTRA_TITLE, "Finca_San_Nicolas_datos.json");
                try {
                    activity.startActivityForResult(intent, 3);
                } catch (RuntimeException error) {
                    pendingData = null;
                    toast(activity, "No se pudo abrir el selector de Drive");
                }
            }
        });
    }

    public static void onActivityResult(Activity activity, int requestCode, int resultCode, Intent result) {
        if (requestCode != 3) return;
        if (resultCode != Activity.RESULT_OK || result == null || result.getData() == null) {
            pendingData = null;
            return;
        }
        Uri uri = result.getData();
        int flags = result.getFlags() & (Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
        if ((flags & Intent.FLAG_GRANT_WRITE_URI_PERMISSION) == 0) {
            pendingData = null;
            toast(activity, "Drive no concedió permiso para guardar el archivo");
            return;
        }
        try {
            activity.getContentResolver().takePersistableUriPermission(uri, flags);
        } catch (RuntimeException error) {
            pendingData = null;
            toast(activity, "No se pudo conservar el permiso de Drive; vuelve a conectar");
            return;
        }
        prefs(activity).edit().putString(URI_KEY, uri.toString()).apply();
        String data = pendingData;
        pendingData = null;
        if (data != null) sync(activity, data);
        toast(activity, "Drive conectado; se actualizará el mismo archivo al guardar");
    }

    public static void sync(Context context, String json) {
        String saved = prefs(context).getString(URI_KEY, null);
        if (saved == null || json == null) return;
        WRITER.execute(new WriteTask(context.getApplicationContext(), Uri.parse(saved), json));
    }

    public static String read(Context context) {
        String saved = prefs(context).getString(URI_KEY, null);
        if (saved == null) return null;
        try (InputStream input = context.getContentResolver().openInputStream(Uri.parse(saved));
             ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            if (input == null) return null;
            byte[] buffer = new byte[8192];
            int total = 0;
            int count;
            while ((count = input.read(buffer)) != -1) {
                total += count;
                if (total > 25 * 1024 * 1024) return null;
                output.write(buffer, 0, count);
            }
            return output.toString("UTF-8");
        } catch (Exception error) {
            return null;
        }
    }

    public static void disconnect(Context context) {
        String saved = prefs(context).getString(URI_KEY, null);
        if (saved != null) {
            try {
                context.getContentResolver().releasePersistableUriPermission(Uri.parse(saved),
                        Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
            } catch (RuntimeException ignored) {}
        }
        prefs(context).edit().remove(URI_KEY).apply();
        toast(context, "Sincronización con Drive desconectada");
    }

    private static void toast(final Context context, final String message) {
        new Handler(Looper.getMainLooper()).post(new Runnable() {
            @Override public void run() {
                Toast.makeText(context.getApplicationContext(), message, Toast.LENGTH_LONG).show();
            }
        });
    }

    private static final class WriteTask implements Runnable {
        private final Context context;
        private final Uri uri;
        private final String json;

        WriteTask(Context context, Uri uri, String json) {
            this.context = context;
            this.uri = uri;
            this.json = json;
        }

        @Override public void run() {
            try (OutputStream output = context.getContentResolver().openOutputStream(uri, "wt")) {
                if (output == null) throw new IllegalStateException("No se abrió el archivo");
                output.write(json.getBytes(StandardCharsets.UTF_8));
                output.flush();
            } catch (Exception error) {
                toast(context, "Drive no pudo actualizar el archivo. Revisa la conexión y el permiso");
            }
        }
    }
}
