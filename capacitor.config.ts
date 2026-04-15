import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.soardev.jobharder',
  appName: 'PopQuest Ball',
  webDir: 'out',
  server: {
    androidScheme: 'https',
    androidHardwareAcceleration: false
  }
};

export default config;
