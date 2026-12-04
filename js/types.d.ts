export {};

declare global {
  interface Navigator {
    standalone?: boolean;
  }
  interface Window {
    CS?: any;
    CSPlatform?: any;
    CSFeatures?: any;
    CSDiagnostics?: any;
    CS_DATA?: any;
    CS_SYNC?: any;
    CS_TOOLS?: any;
    CS_SIMS?: any;
    CS_READER?: any;
    CS_OFFLINE?: any;
    CS_EGC_FLASHCARDS?: any;
    CS_FLASHCARDS_26EGC01?: any;
    CS_AUTH?: any;
    pdfjsLib?: any;
    __CS_FORCED_ADAPTER__?: string;
    __CS_WEB_ADAPTER__?: any;
    __CS_CAPACITOR_ADAPTER__?: any;
    __CS_TAURI_ADAPTER__?: any;
    __TAURI__?: any;
    __TAURI_INTERNALS__?: any;
    Capacitor?: any;
  }
}
