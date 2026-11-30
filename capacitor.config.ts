import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.quantdesk.ai',
  appName: 'Quant Desk AI',
  webDir: 'dist-mobile',
  android: {
    backgroundColor: '#050505',
    allowMixedContent: false,
  },
  server: {
    androidScheme: 'https',
  },
};

export default config;
