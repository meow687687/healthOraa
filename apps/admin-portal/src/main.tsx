import React from "react";
import ReactDOM from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import App from "./App.tsx";
import { AuthProvider } from "./context/AuthContext";
import { AdminThemeProvider } from "./context/ThemeContext";
import { isDemoDataRequested, setDemoDataMode } from "@healthoraa/ui";
import "@healthoraa/ui/portal-motion.css";
import "./index.css";

setDemoDataMode(isDemoDataRequested(import.meta.env));

setDemoDataMode(isDemoDataRequested(import.meta.env));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 minutes
      retry: 1,
    },
  },
});

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <AdminThemeProvider>
        <AuthProvider>
          <App />
        </AuthProvider>
      </AdminThemeProvider>
    </QueryClientProvider>
  </React.StrictMode>,
);
