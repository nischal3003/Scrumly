import React from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { useFrappeAuth } from "frappe-react-sdk";
import ScrumBoard from "./pages/ScrumBoard";
import Login from "./pages/Login";
import { ToastProvider } from "./components/ui/Toast";
import "./App.css";

function App() {
  const { currentUser, isLoading } = useFrappeAuth();

  if (isLoading) {
    return <div className="font-sans text-slate-500" style={{ display: "flex", height: "100vh", alignItems: "center", justifyContent: "center" }}>Loading...</div>;
  }

  return (
    <ToastProvider>
      <Routes>
        <Route path="/" element={currentUser ? <Navigate to="/app" replace /> : <Navigate to="/login" replace />} />
        <Route path="/app" element={currentUser ? <ScrumBoard /> : <Navigate to="/login" replace />} />
        <Route path="/board" element={currentUser ? <ScrumBoard /> : <Navigate to="/login" replace />} />
        <Route path="/login" element={!currentUser ? <Login /> : <Navigate to="/app" replace />} />
      </Routes>
    </ToastProvider>
  );
}

export default App;

/*

*/