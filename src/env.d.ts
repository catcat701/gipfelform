/// <reference types="vite/client" />

/** Version aus package.json, beim Bauen eingesetzt. */
declare const __APP_VERSION__: string;

/** true im Web-Teil der iOS-App (Capacitor), sonst false. */
declare const __NATIVE__: boolean;
