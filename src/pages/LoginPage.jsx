import React from "react";
import { FiLogIn } from "react-icons/fi";
import LoginForm from "../components/LoginForm/LoginForm.jsx";
import PageFrame from "../components/PageFrame/PageFrame.jsx";

export default function LoginPage() {
  return (
    <PageFrame title="Iniciar sesión" description="Accedé a tus fincas y consultá tus simulaciones guardadas." icon={FiLogIn} focused>
      <LoginForm />
    </PageFrame>
  );
}
