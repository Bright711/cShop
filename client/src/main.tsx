import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import StoreProvider from "@/StoreProvider";
import App from "@/App";
import "@/styles.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <StoreProvider>
      <BrowserRouter>
        <Toaster />
        <App />
      </BrowserRouter>
    </StoreProvider>
  </React.StrictMode>,
);
