package com.astrotune.player;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Must run before super.onCreate: Bridge is created there.
        registerPlugin(LocalMusicPlugin.class);
        registerPlugin(MediaPlaybackPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
