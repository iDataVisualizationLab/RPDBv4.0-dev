// config.js

export const route = `https://txrpdb-backend.azurewebsites.net/get-proxy?path=`
export const routeDownload = `https://txrpdb-backend.azurewebsites.net/download-proxy?path=`
export const routeUploadContent = `https://txrpdb-backend.azurewebsites.net/post-proxy?path=`
export const routePublic = process.env.NEXT_PUBLIC_DEPLOYMENT === "PRODUCTION"
    ? `/${process.env.NEXT_PUBLIC_REPO_NAME}`
    : "";
export const BASE_PATH = process.env.BASE_PATH || '';

export const RAG_CHAT_URL = process.env.NEXT_PUBLIC_DEPLOYMENT === "PRODUCTION"
    ? "https://txrpdb-backend.azurewebsites.net/rag/chat"
    : "http://localhost:8000/rag/chat";

export const USE_PRECOMPUTED_RANKINGS = true

export function getFrontendBaseUrl() {
  if (typeof window === 'undefined') return '';
  return `${window.location.origin}${BASE_PATH}`;
}