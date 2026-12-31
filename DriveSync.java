package com.fincasannicolas.avicola;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.provider.OpenableColumns;
import android.webkit.WebView;
import android.widget.Toast;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public final class DriveSync {
    private static final String PREFS = "finca_drive_sync";
    private static final String URI_KEY = "document_uri";
    private static final String HASH_KEY = "last_local_hash";
    private static final String CONFLICT_KEY = "external_change";
    private static final ExecutorService WRITER = Executors.newSingleThreadExecutor();
    private static volatile String pendingData;
    private static volatile String pendingReadRequestId;
    private static volatile WebView pendingReadWeb;

    private DriveSync() {}

    private static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    public static boolean isConnected(Context context) {
        return prefs(context).getString(URI_KEY, null) != null;
    }

    public static boolean hasConflict(Context context) {
        return prefs(context).getBoolean(CONFLICT_KEY, false);
    }

    /** True only after a successful write established a baseline for conflict checks. */
    public static boolean isInitialized(Context context) {
        return prefs(context).getString(HASH_KEY, null) != null;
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
        if (requestCode != 3 && requestCode != 4) return;
        boolean repairing = requestCode == 4;
        if (resultCode != Activity.RESULT_OK || result == null || result.getData() == null) {
            if (repairing) finishPendingRead("No se seleccionó el archivo de Drive.");
            else pendingData = null;
            return;
        }
        Uri uri = result.getData();
        String pickedName = displayName(activity, uri);
        if (repairing && (pickedName == null || !pickedName.startsWith("Finca_San_Nicolas_datos"))) {
            finishPendingRead("Selecciona un archivo Finca_San_Nicolas_datos (por ejemplo Finca_San_Nicolas_datos.json).");
            return;
        }
        int flags = result.getFlags() & (Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
        int required = Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION;
        if ((flags & required) != required) {
            if (repairing) finishPendingRead("Drive no concedió permiso para leer y guardar ese archivo.");
            else {
                pendingData = null;
                toast(activity, "Drive no concedió permiso para leer y guardar el archivo");
            }
            return;
        }
        try {
            activity.getContentResolver().takePersistableUriPermission(uri, flags);
        } catch (RuntimeException error) {
            if (repairing) finishPendingRead("Android no pudo conservar el permiso de ese archivo.");
            else {
                pendingData = null;
                toast(activity, "No se pudo conservar el permiso de Drive; vuelve a conectar");
            }
            return;
        }
        String previous = prefs(activity).getString(URI_KEY, null);
        prefs(activity).edit().putString(URI_KEY, uri.toString()).apply();
        if (repairing) {
            if (previous != null && !previous.equals(uri.toString())) {
                try {
                    activity.getContentResolver().releasePersistableUriPermission(Uri.parse(previous),
                            Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
                } catch (RuntimeException ignored) {}
            }
            WebView web = pendingReadWeb;
            String id = pendingReadRequestId;
            pendingReadWeb = null;
            pendingReadRequestId = null;
            try {
                readAsync(activity, web, id);
            } catch (RuntimeException error) {
                deliverReadResult(web, id, "", "Android no pudo volver a leer el archivo seleccionado.");
            }
            return;
        }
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
        try {
            byte[] bytes = readBytes(context, Uri.parse(saved));
            return bytes == null ? null : new String(bytes, StandardCharsets.UTF_8);
        } catch (Exception error) {
            return null;
        }
    }

    /** Reads the selected Drive document away from the WebView/UI thread. */
    public static void readAsync(final Context context, final WebView web, final String requestId) {
        final String saved = prefs(context).getString(URI_KEY, null);
        if (saved == null) {
            deliverReadResult(web, requestId, "", "Drive no está conectado a un archivo.");
            return;
        }
        WRITER.execute(new Runnable() {
            @Override public void run() {
                String data = "";
                String error = "";
                try {
                    byte[] bytes = readBytes(context.getApplicationContext(), Uri.parse(saved));
                    if (bytes == null) {
                        error = "Drive no entregó el archivo. Revisa la conexión y el permiso de acceso.";
                    } else {
                        data = new String(bytes, StandardCharsets.UTF_8);
                        if (data.trim().isEmpty()) {
                            error = "El archivo conectado está vacío.";
                            data = "";
                        }
                    }
                } catch (SecurityException e) {
                    error = "Android perdió el permiso para leer el archivo de Drive. Vuelve a conectar el mismo archivo.";
                } catch (Exception e) {
                    error = "No se pudo leer el archivo de Drive (" + e.getClass().getSimpleName() + ").";
                }
                deliverReadResult(web, requestId, data, error);
            }
        });
    }

    /** Reopens the system document picker when the saved Drive URI can no longer be read. */
    public static void reconnectAndRead(final Activity activity, final WebView web, final String requestId) {
        activity.runOnUiThread(new Runnable() {
            @Override public void run() {
                if (pendingReadRequestId != null) {
                    deliverReadResult(web, requestId, "", "Ya hay una selección de archivo pendiente.");
                    return;
                }
                pendingReadWeb = web;
                pendingReadRequestId = requestId;
                Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("application/json");
                intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION
                        | Intent.FLAG_GRANT_WRITE_URI_PERMISSION
                        | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
                try {
                    activity.startActivityForResult(intent, 4);
                } catch (RuntimeException error) {
                    finishPendingRead("No se pudo abrir el selector de Drive.");
                }
            }
        });
    }

    private static String displayName(Context context, Uri uri) {
        try (Cursor cursor = context.getContentResolver().query(uri,
                new String[] { OpenableColumns.DISPLAY_NAME }, null, null, null)) {
            if (cursor == null || !cursor.moveToFirst()) return null;
            int index = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME);
            return index < 0 ? null : cursor.getString(index);
        } catch (RuntimeException error) {
            return null;
        }
    }

    private static void finishPendingRead(String error) {
        WebView web = pendingReadWeb;
        String id = pendingReadRequestId;
        pendingReadWeb = null;
        pendingReadRequestId = null;
        deliverReadResult(web, id, "", error);
    }

    private static void deliverReadResult(final WebView web, final String requestId,
                                          final String data, final String error) {
        if (web == null) return;
        final String script = "window.fincaDriveReadResult146&&window.fincaDriveReadResult146("
                + JSONObject.quote(requestId == null ? "" : requestId) + ","
                + JSONObject.quote(data == null ? "" : data) + ","
                + JSONObject.quote(error == null ? "" : error) + ");";
        web.post(new Runnable() {
            @Override public void run() {
                web.evaluateJavascript(script, null);
            }
        });
    }

    private static byte[] readBytes(Context context, Uri uri) throws Exception {
        try (InputStream input = context.getContentResolver().openInputStream(uri);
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
            return output.toByteArray();
        }
    }

    private static String hash(byte[] data) throws Exception {
        byte[] digest = java.security.MessageDigest.getInstance("SHA-256").digest(data);
        StringBuilder result = new StringBuilder(digest.length * 2);
        for (byte item : digest) {
            int value = item & 0xFF;
            result.append(Character.forDigit(value >>> 4, 16));
            result.append(Character.forDigit(value & 0x0F, 16));
        }
        return result.toString();
    }

    public static void acknowledge(Context context) {
        String saved = prefs(context).getString(URI_KEY, null);
        if (saved == null) return;
        final Context app = context.getApplicationContext();
        final Uri uri = Uri.parse(saved);
        WRITER.execute(new Runnable() {
            @Override public void run() {
                try {
                    byte[] current = readBytes(app, uri);
                    if (current == null) return;
                    prefs(app).edit().putString(HASH_KEY, hash(current)).putBoolean(CONFLICT_KEY, false).apply();
                } catch (Exception ignored) {}
            }
        });
    }

    public static void keepLocal(Context context, String json) {
        if (prefs(context).getString(URI_KEY, null) == null) return;
        prefs(context).edit().remove(HASH_KEY).putBoolean(CONFLICT_KEY, false).apply();
        sync(context, json);
    }

    public static void disconnect(Context context) {
        String saved = prefs(context).getString(URI_KEY, null);
        if (saved != null) {
            try {
                context.getContentResolver().releasePersistableUriPermission(Uri.parse(saved),
                        Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
            } catch (RuntimeException ignored) {}
        }
        prefs(context).edit().remove(URI_KEY).remove(HASH_KEY).remove(CONFLICT_KEY).apply();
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
            SharedPreferences state = prefs(context);
            try {
                String expected = state.getString(HASH_KEY, null);
                if (expected != null) {
                    byte[] current = readBytes(context, uri);
                    if (current == null) {
                        toast(context, "No se pudo revisar Drive. Verifica la conexión y el permiso; tus datos locales siguen guardados");
                        return;
                    }
                    if (!expected.equals(hash(current))) {
                        state.edit().putBoolean(CONFLICT_KEY, true).apply();
                        toast(context, "Drive tiene un cambio pendiente; no lo reemplacé. Revisa la corrección recibida");
                        return;
                    }
                }
                byte[] data = json.getBytes(StandardCharsets.UTF_8);
                try (OutputStream output = context.getContentResolver().openOutputStream(uri, "wt")) {
                    if (output == null) throw new IllegalStateException("No se abrió el archivo");
                    output.write(data);
                    output.flush();
                }
                state.edit().putString(HASH_KEY, hash(data)).putBoolean(CONFLICT_KEY, false).apply();
            } catch (Exception error) {
                toast(context, "Drive no pudo actualizar el archivo. Revisa la conexión y el permiso");
            }
        }
    }
}
