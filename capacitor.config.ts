import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.sanzo.colorscanner",
  appName: "Sanzo Color Scanner",
  webDir: "out",
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
  server: {
    url: "https://killeragent47.github.io/sanzo-color-scanner/",
    androidScheme: "https",
    cleartext: false,
  },
};

export default config;
