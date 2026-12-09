import React, { lazy, Suspense } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import HomePage from "../pages/HomePage.jsx";
import CalculatorPage from "../pages/CalculatorPage.jsx";
import GuidePage from "../pages/GuidePage.jsx";
import ManningGuide from "../components/Guide/Guide.jsx";
import SettingsPage from "../pages/SettingsPage.jsx";
import ContactPage from "../pages/ContactPage.jsx";
import LoginPage from "../pages/LoginPage.jsx";
import RegisterPage from "../pages/RegisterPage.jsx";
import VerifyRegistrationPage from "../pages/VerifyRegistrationPage.jsx";
import PasswordRecoveryPage from "../pages/PasswordRecoveryPage.jsx";
import ProtectedRoute from "./ProtectedRoute.jsx";
import DashboardPage from "../pages/DashboardPage.jsx";
import FincaDetailPage from "../pages/FincaDetailPage.jsx";
import NuevoCalculoPage from "../pages/NuevoCalculoPage.jsx";
import FarmDetailPage from "../pages/FarmDetailPage.jsx";
import NewSimulationPage from "../pages/NewSimulationPage.jsx";
import IrrigationPage from "../pages/IrrigationPage.jsx";
import NotFoundPage from "../pages/NotFoundPage.jsx";
import FieldModePage from "../pages/FieldModePage.jsx";
import { academicDemoAvailable, IRRIGATION_MODULE_PATH, localSimulationPreparation } from "../utils/irrigationAvailability.js";
const AcademicDemoPage = academicDemoAvailable ? lazy(() => import("../pages/AcademicDemoPage.jsx")) : null;
const ResultsDemoPage = localSimulationPreparation ? lazy(() => import("../pages/ResultsDemoPage.jsx")) : null;
const SimulationDetailPage = lazy(() => import("../pages/SimulationDetailPage.jsx"));

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/calculadora" element={<CalculatorPage />} />
      <Route path="/guia" element={<GuidePage />} />
      <Route path="/guia-manning" element={<ManningGuide />} />
      <Route path="/configuracion" element={<SettingsPage />} />
      <Route path="/contacto" element={<ContactPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/registro" element={<RegisterPage />} />
      <Route path="/verificar-correo" element={<VerifyRegistrationPage />} />
      <Route path="/recuperar-contrasena" element={<PasswordRecoveryPage key="request" />} />
      <Route path="/restablecer-contrasena" element={<PasswordRecoveryPage key="reset" reset />} />
      <Route path={IRRIGATION_MODULE_PATH} element={<IrrigationPage />} />
      <Route path="/modo-de-campo" element={<FieldModePage />} />
      {AcademicDemoPage && <Route path="/demo/*" element={<Suspense fallback={<p className="container" role="status">Cargando la demostración...</p>}><AcademicDemoPage /></Suspense>} />}
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <Navigate to="/fincas" replace />
          </ProtectedRoute>
        }
      />
      <Route path="/fincas" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
      <Route path="/fincas/:fincaId" element={<ProtectedRoute><FarmDetailPage /></ProtectedRoute>} />
      <Route path="/fincas/:fincaId/simulaciones/nueva" element={<ProtectedRoute><NewSimulationPage /></ProtectedRoute>} />
      <Route path="/fincas/:fincaId/simulaciones/:simulationId" element={<ProtectedRoute><Suspense fallback={<p className="container" role="status">Cargando el detalle de simulación...</p>}><SimulationDetailPage /></Suspense></ProtectedRoute>} />
      {ResultsDemoPage && <Route path="/desarrollo/resultados-v2" element={<ProtectedRoute><Suspense fallback={<p className="container" role="status">Cargando la demostración...</p>}><ResultsDemoPage /></Suspense></ProtectedRoute>} />}
      <Route
        path="/finca/:id"
        element={
          <ProtectedRoute>
            <FincaDetailPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/finca/:id/nuevo-calculo"
        element={
          <ProtectedRoute>
            <NuevoCalculoPage />
          </ProtectedRoute>
        }
      />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
