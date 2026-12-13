package com.astrotune.player;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.lang.ref.WeakReference;

/**
 * Bridge for background playback: while a song plays, a foreground
 * media-playback Service keeps the process (and the WebView audio) alive
 * when the user switches apps or locks the screen, and shows a media
 * notification with prev / play-pause / next. Android 14 (targetSdk 34)
 * requires the FOREGROUND_SERVICE_MEDIA_PLAYBACK permission and the
 * mediaPlayback foreground-service type for this; on API 33+ the
 * notification UI additionally needs POST_NOTIFICATIONS.
 *
 * Audio itself stays in the WebView (Howler). This plugin only carries
 * state JS -> native and transport actions native -> JS.
 */
@CapacitorPlugin(
    name = "MediaPlayback",
    permissions = {
        @Permission(alias = "notifications", strings = { Manifest.permission.POST_NOTIFICATIONS })
    }
)
public class MediaPlaybackPlugin extends Plugin {

    private static WeakReference<MediaPlaybackPlugin> instanceRef;

    @Override
    public void load() {
        instanceRef = new WeakReference<>(this);
    }

    /** Called by the Service / MediaSession when the user taps a control. */
    static void emitMediaAction(String action, long positionMs) {
        MediaPlaybackPlugin plugin = instanceRef != null ? instanceRef.get() : null;
        if (plugin == null) return;
        JSObject payload = new JSObject();
        payload.put("action", action);
        payload.put("positionMs", positionMs);
        plugin.notifyListeners("mediaAction", payload, true);
    }

    @PluginMethod
    public void updateState(PluginCall call) {
        try {
            String title = call.getString("title", "");
            if (title == null || title.isEmpty()) {
                call.resolve(new JSObject());
                return;
            }
            Intent intent = new Intent(getContext(), MediaPlaybackService.class);
            intent.setAction(MediaPlaybackService.ACTION_UPDATE);
            intent.putExtra(MediaPlaybackService.EXTRA_TITLE, title);
            intent.putExtra(MediaPlaybackService.EXTRA_ARTIST, nullSafe(call.getString("artist", "")));
            intent.putExtra(MediaPlaybackService.EXTRA_ALBUM, nullSafe(call.getString("album", "")));
            intent.putExtra(MediaPlaybackService.EXTRA_PLAYING, Boolean.TRUE.equals(call.getBoolean("isPlaying", false)));
            intent.putExtra(MediaPlaybackService.EXTRA_DURATION_MS, longValue(call, "durationMs", 0));
            intent.putExtra(MediaPlaybackService.EXTRA_POSITION_MS, longValue(call, "positionMs", 0));
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                getContext().startForegroundService(intent);
            } else {
                getContext().startService(intent);
            }
            call.resolve(new JSObject());
        } catch (Exception ex) {
            call.reject("updateState failed", ex);
        }
    }

    @PluginMethod
    public void stop(PluginCall call) {
        try {
            Intent intent = new Intent(getContext(), MediaPlaybackService.class);
            intent.setAction(MediaPlaybackService.ACTION_STOP);
            // ACTION_STOP makes the service remove its notification and
            // stop itself in onStartCommand. Do NOT also call stopService
            // here: destroying the service can race ahead of the stop
            // intent being delivered.
            getContext().startService(intent);
            call.resolve(new JSObject());
        } catch (Exception ex) {
            call.reject("stop failed", ex);
        }
    }

    @PluginMethod
    public void requestNotificationPermission(PluginCall call) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
            JSObject result = new JSObject();
            result.put("notifications", "granted");
            call.resolve(result);
            return;
        }
        requestPermissionForAlias("notifications", call, "notificationPermissionCallback");
    }

    @PermissionCallback
    private void notificationPermissionCallback(PluginCall call) {
        JSObject result = new JSObject();
        result.put("notifications", getPermissionState("notifications").toString());
        call.resolve(result);
    }

    private static String nullSafe(String value) {
        return value == null ? "" : value;
    }

    private static long longValue(PluginCall call, String key, long fallback) {
        Number value = call.getData().optNumber(key);
        return value != null ? value.longValue() : fallback;
    }
}
