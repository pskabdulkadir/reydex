/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_FIREBASE_API_KEY: string;
  readonly VITE_FIREBASE_AUTH_DOMAIN: string;
  readonly VITE_FIREBASE_PROJECT_ID: string;
  readonly VITE_FIREBASE_STORAGE_BUCKET: string;
  readonly VITE_FIREBASE_MESSAGING_SENDER_ID: string;
  readonly VITE_FIREBASE_APP_ID: string;
  readonly VITE_API_URL: string;
  readonly VITE_PING_MESSAGE: string;
  readonly VITE_DEFAULT_SCAN_DEPTH: string;
  readonly VITE_DEFAULT_SCAN_AREA: string;
  readonly VITE_MASTER_ADMIN_EMAIL?: string;
  readonly VITE_PUBLIC_BUILDER_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
