import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.astrotune.player',
  appName: 'AstroTune',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  android: {
    allowMixedContent: false,
  },
  plugins: {
    CapacitorUpdater: {
      appId: 'com.astrotune.player',
      autoUpdate: true,
    },
  },
};

export default config;
