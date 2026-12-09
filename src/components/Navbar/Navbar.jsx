import React, { useState, useContext, useEffect, useRef, startTransition } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { FiChevronDown, FiLogIn, FiLogOut, FiMenu, FiUser, FiUserPlus, FiX } from "react-icons/fi";
import s from "./Navbar.module.scss";
import logo from "../../assets/images/riegar-logo.png";
import { AuthContext } from "../../context/AuthContext";
import Modal from "../Modal/Modal.jsx";
import { IRRIGATION_MODULE_PATH } from "../../utils/irrigationAvailability.js";

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  const menuButton = useRef(null);
  const account = useRef(null);
  const accountButton = useRef(null);
  const location = useLocation();
  const navigate = useNavigate();
  const { isLoggedIn, logout } = useContext(AuthContext);

  const closeNavigation = () => {
    setOpen(false);
    setAccountOpen(false);
  };

  const handleNavigationKeyDown = event => {
    if (event.key !== "Escape") return;
    if (accountOpen) {
      event.preventDefault();
      setAccountOpen(false);
      accountButton.current?.focus();
    } else if (open) {
      event.preventDefault();
      closeNavigation();
      menuButton.current?.focus();
    }
  };

  useEffect(() => {
    setOpen(false);
    setAccountOpen(false);
  }, [location, isLoggedIn]);

  useEffect(() => {
    if (!accountOpen) return;

    const closeOutside = event => {
      if (!account.current?.contains(event.target)) setAccountOpen(false);
    };

    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, [accountOpen]);

  const handleLogoutClick = () => {
    accountButton.current?.focus();
    setAccountOpen(false);
    setIsLogoutModalOpen(true);
  };

  const confirmLogout = () => {
    startTransition(() => {
      logout();
      closeNavigation();
      setIsLogoutModalOpen(false);
      navigate("/", { replace: true });
    });
  };

  return (
    <header className={s.navbar}>
      <div className={s.row}>
        <Link className={s.brand} to="/" onClick={closeNavigation}>
          <img src={logo} alt="" width="56" height="56" />
          <span>Rieg<span className={s.em}>AR</span></span>
        </Link>
        <span className={s.tagline}>Gestión profesional de riego</span>

        <button
          className={s.burger}
          ref={menuButton}
          type="button"
          aria-label={open ? "Cerrar menú" : "Abrir menú"}
          aria-expanded={open}
          aria-controls="primary-navigation"
          onClick={() => {
            setOpen(!open);
            setAccountOpen(false);
          }}
          onKeyDown={handleNavigationKeyDown}
        >
          {open ? <FiX aria-hidden="true" /> : <FiMenu aria-hidden="true" />}
        </button>

        <nav
          id="primary-navigation"
          aria-label="Navegación principal"
          onKeyDown={handleNavigationKeyDown}
          className={open ? s.openMenu : s.menu}
        >
          <NavLink end to="/" onClick={closeNavigation}>Inicio</NavLink>
          <NavLink to="/fincas" onClick={closeNavigation}>Mis fincas</NavLink>
          <NavLink to={IRRIGATION_MODULE_PATH} onClick={closeNavigation}>Simulación</NavLink>
          <NavLink to="/contacto" onClick={closeNavigation}>Contacto</NavLink>

          <div
            className={s.account}
            ref={account}
            onBlur={event => {
              if (!event.currentTarget.contains(event.relatedTarget)) setAccountOpen(false);
            }}
          >
            <button
              className={s.accountButton}
              ref={accountButton}
              type="button"
              aria-expanded={accountOpen}
              aria-controls="account-navigation"
              onClick={() => setAccountOpen(previous => !previous)}
            >
              <FiUser aria-hidden="true" />
              <span>Mi cuenta</span>
              <FiChevronDown className={s.chevron} aria-hidden="true" />
            </button>

            <div className={s.accountPanel} id="account-navigation" hidden={!accountOpen}>
              {isLoggedIn ? (
                <button type="button" onClick={handleLogoutClick}>
                  <FiLogOut aria-hidden="true" /> Cerrar sesión
                </button>
              ) : (
                <>
                  <Link to="/login" onClick={closeNavigation}>
                    <FiLogIn aria-hidden="true" /> Iniciar sesión
                  </Link>
                  <Link to="/registro" onClick={closeNavigation}>
                    <FiUserPlus aria-hidden="true" /> Crear cuenta
                  </Link>
                </>
              )}
            </div>
          </div>
        </nav>
      </div>

      <Modal
        isOpen={isLogoutModalOpen}
        onClose={() => setIsLogoutModalOpen(false)}
        onConfirm={confirmLogout}
        title="¿Cerrar sesión?"
        message="¿Querés salir de tu cuenta?"
        type="danger"
        confirmText="Cerrar sesión"
        cancelText="Cancelar"
      />
    </header>
  );
}
