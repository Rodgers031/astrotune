package com.astrotune.player;

import android.Manifest;
import android.content.ContentUris;
import android.database.Cursor;
import android.net.Uri;
import android.provider.MediaStore;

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
            Cursor cursor = getContext().getContentResolver().query(
                MediaStore.Audio.Media.EXTERNAL_CONTENT_URI,
                projection,
                MediaStore.Audio.Media.DURATION + " > 0",
                null,
                MediaStore.Audio.Media.TITLE + " ASC"
            );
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
                    JSObject track = new JSObject();
                    track.put("id", id);
                    track.put("title", clean(cursor.getString(titleCol), "Unknown title"));
                    track.put("artist", clean(cursor.getString(artistCol), "Unknown artist"));
                    track.put("album", clean(cursor.getString(albumCol), "Unknown album"));
                    track.put("durationMs", cursor.getLong(durationCol));
                    track.put("year", cursor.getInt(yearCol));
                    track.put("mime", clean(cursor.getString(mimeCol), ""));
                    track.put("uri", contentUri.toString());
                    track.put("path", data);
                    // Keep "/" literal; Uri.getPath() on the server side decodes %XX.
                    track.put("url", "https://localhost/_capacitor_file_" + Uri.encode(data, "/"));
                    tracks.put(track);
                }
                cursor.close();
            }
            JSObject result = new JSObject();
            result.put("tracks", tracks);
            call.resolve(result);
        } catch (Exception ex) {
            call.reject("MediaStore scan failed", ex);
        }
    }

    private static String clean(String value, String fallback) {
        return (value == null || value.trim().isEmpty()) ? fallback : value.trim();
    }

}
