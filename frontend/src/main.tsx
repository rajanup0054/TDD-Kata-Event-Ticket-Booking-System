import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { createApiClient } from "./api/apiClient";
import { AppRoot, type CreateApi } from "./AppRoot";
import { createLocalStorageSessionStore } from "./auth/localStorageSessionStore";
import "./index.css";

const container = document.getElementById("root");
if (!container) {
  throw new Error("Root element #root was not found in index.html.");
}

const apiUrl = import.meta.env.VITE_API_URL;
if (!apiUrl) {
  throw new Error("VITE_API_URL is not set. Copy frontend/.env.example to frontend/.env and restart the dev server.");
}

const sessionStore = createLocalStorageSessionStore();
const createApi: CreateApi = (hooks) => createApiClient({ baseUrl: apiUrl, ...hooks });

createRoot(container).render(
  <StrictMode>
    <BrowserRouter>
      <AppRoot sessionStore={sessionStore} createApi={createApi} />
    </BrowserRouter>
  </StrictMode>,
);