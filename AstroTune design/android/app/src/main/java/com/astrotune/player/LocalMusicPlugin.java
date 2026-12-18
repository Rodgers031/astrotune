package com.astrotune.player;

import android.Manifest;
import android.content.ContentUris;
import android.content.Context;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.media.MediaMetadataRetriever;
import android.net.Uri;
import android.provider.MediaStore;
import android.util.Base64;

import java.io.ByteArrayOutputStream;
import java.util.HashMap;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;

/**
 * Scans the device MediaStore for audio files so AstroTune can list and
 * play the user's real local songs. Called from JS via the "LocalMusic"
 * plugin bridge. Files are served to the WebView through Capacitor's
 * built-in local server: https://localhost/_capacitor_file_<path>
 * (WebViewLocalServer turns that into a FileInputStream and answers
 * HTTP Range requests, so seek works).
 */
@CapacitorPlugin(
    name = "LocalMusic",
    permissions = {
        @Permission(alias = "audio", strings = { Manifest.permission.READ_MEDIA_AUDIO }),
        @Permission(alias = "storage", strings = { Manifest.permission.READ_EXTERNAL_STORAGE })
    }
)
public class LocalMusicPlugin extends Plugin {

    @PluginMethod
    public void scan(PluginCall call) {
        try {
            JSArray tracks = new JSArray();
            // Album art is the same for every song on an album: cache by album|artist.
            HashMap<String, String> artCache = new HashMap<>();
            String[] projection = {
                MediaStore.Audio.Media._ID,
                MediaStore.Audio.Media.TITLE,
                MediaStore.Audio.Media.ARTIST,
                MediaStore.Audio.Media.ALBUM,
                MediaStore.Audio.Media.DURATION,
                MediaStore.Audio.Media.YEAR,
                MediaStore.Audio.Media.MIME_TYPE,
                MediaStore.Audio.Media.DATA
            };
            try (Cursor cursor = getContext().getContentResolver().query(
                MediaStore.Audio.Media.EXTERNAL_CONTENT_URI,
                projection,
                MediaStore.Audio.Media.DURATION + " > 0",
                null,
                MediaStore.Audio.Media.TITLE + " ASC"
            )) {
            if (cursor != null) {
                int idCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media._ID);
                int titleCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.TITLE);
                int artistCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.ARTIST);
                int albumCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.ALBUM);
                int durationCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.DURATION);
                int yearCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.YEAR);
                int mimeCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.MIME_TYPE);
                int dataCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.DATA);
                while (cursor.moveToNext()) {
                    String data = cursor.getString(dataCol);
                    if (data == null || data.isEmpty()) {
                        continue;
                    }
                    long id = cursor.getLong(idCol);
                    Uri contentUri = ContentUris.withAppendedId(
                        MediaStore.Audio.Media.EXTERNAL_CONTENT_URI, id);
                    String album = clean(cursor.getString(albumCol), "Unknown album");
                    String artist = clean(cursor.getString(artistCol), "Unknown artist");
                    JSObject track = new JSObject();
                    track.put("id", id);
                    track.put("title", clean(cursor.getString(titleCol), "Unknown title"));
                    track.put("artist", artist);
                    track.put("album", album);
                    track.put("durationMs", cursor.getLong(durationCol));
                    track.put("year", cursor.getInt(yearCol));
                    track.put("mime", clean(cursor.getString(mimeCol), ""));
                    track.put("uri", contentUri.toString());
                    track.put("path", data);
                    // Keep "/" literal; Uri.getPath() on the server side decodes %XX.
                    track.put("url", "https://localhost/_capacitor_file_" + Uri.encode(data, "/"));
                    String artKey = album + "|" + artist;
                    String art;
                    if (artCache.containsKey(artKey)) {
                        art = artCache.get(artKey);
                    } else {
                        art = extractArt(getContext(), contentUri);
                        artCache.put(artKey, art);
                    }
                    if (art != null) {
                        track.put("art", art);
                    }
                    tracks.put(track);
                }
            }
            JSObject result = new JSObject();
            result.put("tracks", tracks);
            call.resolve(result);
            }
        } catch (Exception ex) {
            call.reject("MediaStore scan failed", ex);
        }
    }

    private static String clean(String value, String fallback) {
        return (value == null || value.trim().isEmpty()) ? fallback : value.trim();
    }

    /**
     * Read the embedded cover art of one audio file and return it as a small
     * JPEG data URL (max 192px), or null when the file has no cover.
     */
    private static String extractArt(Context context, Uri uri) {
        MediaMetadataRetriever retriever = new MediaMetadataRetriever();
        try {
            retriever.setDataSource(context, uri);
            byte[] raw = retriever.getEmbeddedPicture();
            if (raw == null || raw.length == 0) {
                return null;
            }
            BitmapFactory.Options bounds = new BitmapFactory.Options();
            bounds.inJustDecodeBounds = true;
            BitmapFactory.decodeByteArray(raw, 0, raw.length, bounds);
            int largest = Math.max(bounds.outWidth, bounds.outHeight);
            int sample = 1;
            while (largest / sample > 192) {
                sample *= 2;
            }
            BitmapFactory.Options opts = new BitmapFactory.Options();
            opts.inSampleSize = sample;
            Bitmap bitmap = BitmapFactory.decodeByteArray(raw, 0, raw.length, opts);
            if (bitmap == null) {
                return null;
            }
            int w = bitmap.getWidth();
            int h = bitmap.getHeight();
            float scale = Math.min(1f, 192f / Math.max(w, h));
            if (scale < 1f) {
                bitmap = Bitmap.createScaledBitmap(
                    bitmap,
                    Math.max(1, Math.round(w * scale)),
                    Math.max(1, Math.round(h * scale)),
                    true);
            }
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            bitmap.compress(Bitmap.CompressFormat.JPEG, 72, out);
            return "data:image/jpeg;base64," + Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP);
        } catch (Exception ex) {
            return null;
        } finally {
            try {
                retriever.release();
            } catch (Exception ignored) {
                // Nothing to do.
            }
        }
    }

}
