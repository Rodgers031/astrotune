package com.astrotune.player;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.drawable.BitmapDrawable;
import android.graphics.drawable.Drawable;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import android.os.SystemClock;

import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;
import androidx.media.app.NotificationCompat.MediaStyle;
import android.support.v4.media.MediaMetadataCompat;
import android.support.v4.media.session.MediaSessionCompat;
import android.support.v4.media.session.PlaybackStateCompat;

/**
 * Foreground media-playback service. Keeps the app process alive while
 * music plays in the background (screen off / other apps open) and shows
 * the media notification + lock-screen controls. Tapping a control sends
 * an action back to the JS player (which owns the actual audio) via
 * MediaPlaybackPlugin.emitMediaAction.
 */
public class MediaPlaybackService extends Service {

    static final String ACTION_UPDATE = "com.astrotune.player.MEDIA_UPDATE";
    static final String ACTION_STOP = "com.astrotune.player.MEDIA_STOP";
    private static final String ACTION_TOGGLE = "com.astrotune.player.MEDIA_TOGGLE";
    private static final String ACTION_NEXT = "com.astrotune.player.MEDIA_NEXT";
    private static final String ACTION_PREVIOUS = "com.astrotune.player.MEDIA_PREVIOUS";

    static final String EXTRA_TITLE = "title";
    static final String EXTRA_ARTIST = "artist";
    static final String EXTRA_ALBUM = "album";
    static final String EXTRA_PLAYING = "isPlaying";
    static final String EXTRA_DURATION_MS = "durationMs";
    static final String EXTRA_POSITION_MS = "positionMs";

    private static final int NOTIFICATION_ID = 1001;
    private static final String CHANNEL_ID = "playback";

    private MediaSessionCompat mediaSession;
    private PowerManager.WakeLock wakeLock;

    private String title = "";
    private String artist = "";
    private String album = "";
    private boolean isPlaying = false;
    private long durationMs = 0;
    private long positionMs = 0;
    private long stateUpdatedAtMs = 0;

    @Override
    public void onCreate() {
        super.onCreate();
        createChannel();
        mediaSession = new MediaSessionCompat(this, "AstroTune");
        mediaSession.setCallback(new MediaSessionCompat.Callback() {
            @Override
            public void onPlay() {
                MediaPlaybackPlugin.emitMediaAction("togglePlay", positionMs);
            }

            @Override
            public void onPause() {
                MediaPlaybackPlugin.emitMediaAction("togglePlay", positionMs);
            }

            @Override
            public void onSkipToNext() {
                MediaPlaybackPlugin.emitMediaAction("next", positionMs);
            }

            @Override
            public void onSkipToPrevious() {
                MediaPlaybackPlugin.emitMediaAction("previous", positionMs);
            }

            @Override
            public void onSeekTo(long pos) {
                MediaPlaybackPlugin.emitMediaAction("seek", pos);
            }

            @Override
            public void onStop() {
                MediaPlaybackPlugin.emitMediaAction("stop", positionMs);
            }
        });
        mediaSession.setActive(true);
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null) {
            stopSelf();
            return START_NOT_STICKY;
        }
        String action = intent.getAction();
        if (ACTION_STOP.equals(action)) {
            stopPlayback();
            return START_NOT_STICKY;
        }
        if (ACTION_TOGGLE.equals(action)) {
            MediaPlaybackPlugin.emitMediaAction("togglePlay", positionMs);
            return START_STICKY;
        }
        if (ACTION_NEXT.equals(action)) {
            MediaPlaybackPlugin.emitMediaAction("next", positionMs);
            return START_STICKY;
        }
        if (ACTION_PREVIOUS.equals(action)) {
            MediaPlaybackPlugin.emitMediaAction("previous", positionMs);
            return START_STICKY;
        }
        // ACTION_UPDATE (or no action): refresh state from extras.
        if (intent.hasExtra(EXTRA_TITLE)) {
            title = nullSafe(intent.getStringExtra(EXTRA_TITLE));
            artist = nullSafe(intent.getStringExtra(EXTRA_ARTIST));
            album = nullSafe(intent.getStringExtra(EXTRA_ALBUM));
            isPlaying = intent.getBooleanExtra(EXTRA_PLAYING, false);
            durationMs = intent.getLongExtra(EXTRA_DURATION_MS, 0);
            positionMs = intent.getLongExtra(EXTRA_POSITION_MS, 0);
            stateUpdatedAtMs = SystemClock.elapsedRealtime();
        }
        if (title.isEmpty()) {
            stopSelf();
            return START_NOT_STICKY;
        }
        showForegroundNotification();
        updateMediaSession();
        updateWakeLock();
        return START_STICKY;
    }

    private void showForegroundNotification() {
        Notification notification = buildNotification();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(
                NOTIFICATION_ID,
                notification,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK
            );
        } else {
            startForeground(NOTIFICATION_ID, notification);
        }
    }

    private Notification buildNotification() {
        String subtitle = artist;
        if (!album.isEmpty()) {
            subtitle = subtitle.isEmpty() ? album : subtitle + " · " + album;
        }
        int playPauseIcon = isPlaying ? R.drawable.ic_stat_pause : R.drawable.ic_stat_play;
        NotificationCompat.Builder builder = new NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_play)
            .setContentTitle(title.isEmpty() ? "AstroTune" : title)
            .setContentText(subtitle)
            .setContentIntent(openAppIntent())
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setOnlyAlertOnce(true)
            .setOngoing(isPlaying)
            .addAction(R.drawable.ic_stat_prev, "Previous", actionIntent(ACTION_PREVIOUS, 1))
            .addAction(playPauseIcon, isPlaying ? "Pause" : "Play", actionIntent(ACTION_TOGGLE, 2))
            .addAction(R.drawable.ic_stat_next, "Next", actionIntent(ACTION_NEXT, 3));

        Bitmap artwork = appIconBitmap();
        if (artwork != null) {
            builder.setLargeIcon(artwork);
        }
        MediaStyle style = new MediaStyle()
            .setMediaSession(mediaSession.getSessionToken())
            .setShowActionsInCompactView(0, 1, 2);
        builder.setStyle(style);
        return builder.build();
    }

    private Bitmap appIconBitmap() {
        try {
            Drawable drawable = ContextCompat.getDrawable(this, R.mipmap.ic_launcher);
            if (drawable == null) return null;
            if (drawable instanceof BitmapDrawable) {
                return ((BitmapDrawable) drawable).getBitmap();
            }
            int size = 192;
            Bitmap bitmap = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
            Canvas canvas = new Canvas(bitmap);
            drawable.setBounds(0, 0, size, size);
            drawable.draw(canvas);
            return bitmap;
        } catch (Exception ignored) {
            return null;
        }
    }

    private PendingIntent openAppIntent() {
        Intent intent = new Intent(this, MainActivity.class);
        intent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        return PendingIntent.getActivity(
            this,
            0,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }

    private PendingIntent actionIntent(String action, int requestCode) {
        Intent intent = new Intent(this, MediaPlaybackService.class);
        intent.setAction(action);
        return PendingIntent.getService(
            this,
            requestCode,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }

    private void updateMediaSession() {
        long actions = PlaybackStateCompat.ACTION_PLAY
            | PlaybackStateCompat.ACTION_PAUSE
            | PlaybackStateCompat.ACTION_PLAY_PAUSE
            | PlaybackStateCompat.ACTION_SKIP_TO_NEXT
            | PlaybackStateCompat.ACTION_SKIP_TO_PREVIOUS
            | PlaybackStateCompat.ACTION_SEEK_TO
            | PlaybackStateCompat.ACTION_STOP;
        long extrapolatedPosition = positionMs;
        if (isPlaying && stateUpdatedAtMs > 0) {
            extrapolatedPosition += Math.max(0, SystemClock.elapsedRealtime() - stateUpdatedAtMs);
            if (durationMs > 0) {
                extrapolatedPosition = Math.min(extrapolatedPosition, durationMs);
            }
        }
        PlaybackStateCompat.Builder stateBuilder = new PlaybackStateCompat.Builder()
            .setActions(actions)
            .setState(
                isPlaying ? PlaybackStateCompat.STATE_PLAYING : PlaybackStateCompat.STATE_PAUSED,
                extrapolatedPosition,
                isPlaying ? 1.0f : 0f,
                stateUpdatedAtMs
            );
        mediaSession.setPlaybackState(stateBuilder.build());

        MediaMetadataCompat.Builder metadata = new MediaMetadataCompat.Builder()
            .putString(MediaMetadataCompat.METADATA_KEY_TITLE, title)
            .putString(MediaMetadataCompat.METADATA_KEY_ARTIST, artist)
            .putString(MediaMetadataCompat.METADATA_KEY_ALBUM, album)
            .putString(MediaMetadataCompat.METADATA_KEY_DISPLAY_TITLE, title)
            .putString(MediaMetadataCompat.METADATA_KEY_DISPLAY_SUBTITLE, artist);
        if (durationMs > 0) {
            metadata.putLong(MediaMetadataCompat.METADATA_KEY_DURATION, durationMs);
        }
        mediaSession.setMetadata(metadata.build());
    }

    private void updateWakeLock() {
        if (isPlaying) {
            if (wakeLock == null) {
                PowerManager powerManager = (PowerManager) getSystemService(Context.POWER_SERVICE);
                if (powerManager != null) {
                    wakeLock = powerManager.newWakeLock(
                        PowerManager.PARTIAL_WAKE_LOCK,
                        "AstroTune:playback"
                    );
                    wakeLock.setReferenceCounted(false);
                }
            }
            if (wakeLock != null && !wakeLock.isHeld()) {
                wakeLock.acquire();
            }
        } else if (wakeLock != null && wakeLock.isHeld()) {
            wakeLock.release();
        }
    }

    private void stopPlayback() {
        if (wakeLock != null && wakeLock.isHeld()) {
            wakeLock.release();
        }
        stopForeground(STOP_FOREGROUND_REMOVE);
        if (mediaSession != null) {
            mediaSession.setActive(false);
            mediaSession.release();
            mediaSession = null;
        }
        stopSelf();
    }

    @Override
    public void onDestroy() {
        if (wakeLock != null && wakeLock.isHeld()) {
            wakeLock.release();
        }
        if (mediaSession != null) {
            mediaSession.setActive(false);
            mediaSession.release();
        }
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    private void createChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID,
                "Music playback",
                NotificationManager.IMPORTANCE_LOW
            );
            channel.setDescription("Shows the song that is playing in AstroTune");
            channel.setShowBadge(false);
            NotificationManager manager = getSystemService(NotificationManager.class);
            if (manager != null) {
                manager.createNotificationChannel(channel);
            }
        }
    }

    private static String nullSafe(String value) {
        return value == null ? "" : value;
    }
}
