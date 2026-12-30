
import React, { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import styles from "./sidebar.module.css";
import { useLanguage } from "../topBar/LanguageContext.jsx";

const SideBar = () => {
  const [role, setRole] = useState(
    () => localStorage.getItem("user_role")
  );

  const [mobileOpen, setMobileOpen] = useState(false);

  const [hidden, setHidden] = useState(
    () => localStorage.getItem("sidebar_hidden") === "true"
  );

  const { t } = useLanguage();
  const sidebarRef = useRef(null);

  // Update role when login/logout changes it
  useEffect(() => {
    const updateRole = () => {
      setRole(localStorage.getItem("user_role"));
    };

    updateRole();

    window.addEventListener("updateRole", updateRole);

    return () => {
      window.removeEventListener("updateRole", updateRole);
    };
  }, []);

  // Measure sidebar width
  useEffect(() => {
    const el = sidebarRef.current;
    if (!el || !role) return;

    const observer = new ResizeObserver(() => {
      document.documentElement.style.setProperty(
        "--sidebar-width",
        `${el.offsetWidth}px`
      );
    });

    observer.observe(el);

    return () => observer.disconnect();
  }, [role]);

  // Save sidebar visibility
  useEffect(() => {
    localStorage.setItem("sidebar_hidden", hidden);

    document.body.classList.toggle(
      "sidebar-hidden",
      hidden && Boolean(role)
    );

    return () => {
      document.body.classList.remove("sidebar-hidden");
    };
  }, [hidden, role]);

  // IMPORTANT: Hide EVERYTHING when logged out
  if (!role) return null;

  // ADMIN LINKS
  const adminLinks = [
    { label: "Classes", to: "/classes/index" },
    { label: "Levels", to: "/niveaux" },
    { label: "Teachers", to: "/teachers" },
    { label: "Assistant", to: "/assistances" },
    { label: "Subjects", to: "/matieres" },
    { label: "History", to: "/history" },
    { label: "Restricted", to: "/restricted" },
  ];

  // ASSISTANT LINKS
  const assistantLinks = [
    { label: "Add Student", to: "/payment/add" },
    { label: "All Students", to: "/payment/index" },
    { label: "Students Cards", to: "/students/studentsQr" },
    { label: "Scanner", to: "/students/scanner" },
  ];

  // TEACHER LINKS
  const teacherLinks = [
    { label: "Stats Page", to: "/teacher/statistiques" },
    { label: "Students Page", to: "/teacher/students" },
    { label: "Account", to: "/teacher/account" },
  ];

  // SELECT LINKS BASED ON ROLE
  let links = [];

  switch (role) {
    case "admin":
      links = adminLinks;
      break;

    case "assistant":
      links = assistantLinks;
      break;

    case "teacher":
      links = teacherLinks;
      break;

    default:
      links = [];
  }

  const handleMobileLinkClick = () => {
    setMobileOpen(false);
  };

  return (
    <>
      {/* DESKTOP SHOW / HIDE BUTTON */}
      <button
        type="button"
        className={`${styles.desktopToggle} ${
          hidden ? styles.desktopToggleHidden : ""
        }`}
        onClick={() => setHidden((prev) => !prev)}
        aria-label={t(hidden ? "Show sidebar" : "Hide sidebar")}
        aria-expanded={!hidden}
        aria-controls="app-sidebar"
      />

      <aside
        id="app-sidebar"
        ref={sidebarRef}
        className={`${styles.sidebar} ${
          mobileOpen ? styles.mobileOpen : ""
        } ${hidden ? styles.sidebarHidden : ""}`}
      >
        {/* SIDEBAR BACKGROUND IMAGE */}
        <img
          src="/images/neonLogin.gif"
          alt=""
          className={styles.sidebarBackground}
        />

        <div className={styles.sidebarOverlay}></div>

        {/* MOBILE TOP BAR */}
        <div className={styles.mobileHeader}>
          <div className={styles.mobileBrand}>
            <span className={styles.brandMark}>
              <img src="/images/Logo.png" alt="" />
            </span>

            <div>
              <span className={styles.brandName}>TULUA</span>
              <span className={styles.brandLabel}>CENTER</span>
            </div>
          </div>

          <button
            type="button"
            className={`${styles.menuToggle} ${
              mobileOpen ? styles.menuToggleOpen : ""
            }`}
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={t(
              mobileOpen ? "Close navigation" : "Open navigation"
            )}
            aria-expanded={mobileOpen}
          >
            <span></span>
            <span></span>
            <span></span>
          </button>
        </div>

        {/* SIDEBAR CONTENT */}
        <div className={styles.sidebarInner}>

          {/* DESKTOP BRAND */}
          <div className={styles.brand}>
            <img
              src="/images/Logo.png"
              alt=""
              style={{ width: 60, height: 60 }}
            />

            <div>
              <span className={styles.brandName}>TULUA</span>
              <span className={styles.brandLabel}>CENTER</span>
            </div>
          </div>

          {/* ROLE */}
          <div className={styles.role}>
            <span className={styles.roleLine} />
            <span>{t(role)}</span>
          </div>

          {/* NAVIGATION */}
          <nav className={styles.navigation}>
            <div className={styles.navLabel}>
              {t("Navigation")}
            </div>

            {links.map((link, index) => (
              <React.Fragment key={link.to}>
                <Link
                  className={styles.navLink}
                  to={link.to}
                  onClick={handleMobileLinkClick}
                >
                  <span className={styles.navNumber}>
                    {String(index + 1).padStart(2, "0")}
                  </span>

                  <span>{t(link.label)}</span>

                  <span className={styles.arrow}>→</span>
                </Link>

                <div className={styles.separator} />
              </React.Fragment>
            ))}
          </nav>
        </div>
      </aside>
    </>
  );
};

export default SideBar;
