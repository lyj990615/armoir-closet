import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.armoir.closet',
  appName: 'ARMOIR 简橱',
  webDir: 'dist',
  backgroundColor: '#FFFFFF',
  android: {
    backgroundColor: '#FFFFFF',
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false
  },
  ios: {
    backgroundColor: '#FFFFFF',
    contentInset: 'automatic'
  },
  plugins: {
    StatusBar: {
      overlaysWebView: false,
      style: 'LIGHT',
      backgroundColor: '#FFFFFF'
    },
    SplashScreen: {
      launchShowDuration: 900,
      launchAutoHide: true,
      backgroundColor: '#FFFFFF',
      showSpinner: false
    }
  }
};

export default config;
