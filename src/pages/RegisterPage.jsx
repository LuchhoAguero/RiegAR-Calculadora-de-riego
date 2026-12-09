import React from "react";
import { FiUserPlus } from "react-icons/fi";
import RegisterForm from "../components/RegisterForm/RegisterForm.jsx";
import PageFrame from "../components/PageFrame/PageFrame.jsx";

export default function RegisterPage() {
  return (
    <PageFrame title="Crear cuenta" description="Registrate para organizar tus fincas y guardar tus simulaciones." icon={FiUserPlus} focused>
      <RegisterForm />
    </PageFrame>
  );
}
