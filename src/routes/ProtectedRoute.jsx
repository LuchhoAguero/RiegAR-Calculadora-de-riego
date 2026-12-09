// src/routes/ProtectedRoute.jsx
import React, { useContext } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { AuthContext } from "../context/AuthContext";

export default function ProtectedRoute({ children }) {
  const { isLoggedIn } = useContext(AuthContext);
  const { pathname, search, hash } = useLocation();

  if (!isLoggedIn) {
    return <Navigate to="/login" replace state={{ from: { pathname, search, hash } }} />;
  }

  // Si está logueado, muestra el componente hijo (la página)
  return children;
}
