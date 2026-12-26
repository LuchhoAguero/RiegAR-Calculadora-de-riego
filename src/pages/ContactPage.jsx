import React from "react";
import Contact from "../components/Contact/Contact.jsx";
import { LOCAL_API_ORIGIN } from "../utils/irrigationAvailability.js";

export default function ContactPage() {
  const { MODE, VITE_API_URL } = import.meta.env;
  const showForm = !["staging", "qa", "production"].includes(MODE) && ![LOCAL_API_ORIGIN, "http://127.0.0.1:4380"].includes(VITE_API_URL);
  return <Contact showForm={showForm} />;
}
