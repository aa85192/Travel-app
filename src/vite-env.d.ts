/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_KAKAO_JS_KEY?: string;
  readonly VITE_KAKAO_REST_API_KEY?: string;
  readonly VITE_NAVER_CLIENT_ID?: string;
  readonly VITE_NAVER_CLIENT_SECRET?: string;
  readonly GEMINI_API_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
