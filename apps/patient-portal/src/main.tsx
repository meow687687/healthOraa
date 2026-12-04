import React from "react";
import ReactDOM from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import App from "./App.tsx";
import { AuthProvider } from "./context/AuthContext";
import { PatientProvider } from "./context/PatientContext";
import { ToastProvider, isDemoDataRequested, setDemoDataMode } from "@healthoraa/ui";
import "@healthoraa/ui/portal-motion.css";
import "./index.css";

setDemoDataMode(isDemoDataRequested(import.meta.env));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5,
      retry: 1,
    },
  },
});

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <PatientProvider>
          <ToastProvider>
            <App />
          </ToastProvider>
        </PatientProvider>
      </AuthProvider>
    </QueryClientProvider>
  </React.StrictMode>,
);
