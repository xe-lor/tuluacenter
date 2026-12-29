
import React, { useState, useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import styles from "./topbar.module.css";
import useLogout from "./useLogout";
import { useLanguage } from "./LanguageContext";
import { Settings } from "lucide-react";

const TopBar = () => {
  const [open, setOpen] = useState(false);
  const [role, setRole] = useState(localStorage.getItem("user_role"));

  const [dark, setDark] = useState(
    () => localStorage.getItem("theme") === "dark"
  );

  const menuRef = useRef(null);
  const { pathname } = useLocation();
  const { lang, setLang, t } = useLanguage();
  const logout = useLogout();

  // Apply theme
  useEffect(() => {
    localStorage.setItem("theme", dark ? "dark" : "light");
    document.body.classList.toggle("dark-mode", dark);
  }, [dark]);

  // Update role and close menu on navigation
  useEffect(() => {
    const updateRole = () => setRole(localStorage.getItem("user_role"));

    updateRole();
    setOpen(false);

    window.addEventListener("updateRole", updateRole);
    return () => window.removeEventListener("updateRole", updateRole);
  }, [pathname]);

  // Close menu on outside click or Escape
  useEffect(() => {
    if (!open) return;

    const onPointer = (e) => {
      if (!menuRef.current?.contains(e.target)) setOpen(false);
    };

    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };

    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);

    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const handleLogout = () => {
    setOpen(false);
    logout();
  };

  return (
    <div className={styles.wrapper} ref={menuRef} data-no-translate>

      {/* SETTINGS GEAR */}
      <button
        type="button"
        className={`${styles.trigger} ${dark ? styles.active : ""} ${
          open ? styles.rotated : ""
        }`}
        onClick={() => setOpen((prev) => !prev)}
        aria-label={t("Settings")}
        aria-expanded={open}
        aria-haspopup="true"
      >

<Settings
  className={styles.gear}
  size={23}
  strokeWidth={2}
/>

      </button>

      {/* SETTINGS PANEL */}
      {open && (
        <div className={styles.menu}>

          <div className={styles.menuHeader}>
            <span>{t("Settings")}</span>
            <button
              type="button"
              className={styles.closeButton}
              onClick={() => setOpen(false)}
              aria-label="Close settings"
            >
              ×
            </button>
          </div>

          {/* LANGUAGE */}
          <div className={styles.section}>
            <span className={styles.sectionLabel}>
              {t("Language")}
            </span>

            <button
              type="button"
              className={styles.item}
              onClick={() => setLang(lang === "en" ? "fr" : "en")}
            >
              <span>{lang === "en" ? "English" : "Français"}</span>
              <span className={styles.value}>
                {lang === "en" ? "EN" : "FR"}
              </span>
            </button>
          </div>

          {/* DARK MODE */}
          <div className={styles.section}>
            <span className={styles.sectionLabel}>
              {t("Appearance")}
            </span>

            <button
              type="button"
              className={styles.themeItem}
              onClick={() => setDark((prev) => !prev)}
              aria-pressed={dark}
            >
              <div className={styles.themeInfo}>
                <span className={styles.themeIcon}>
                  {dark ? "☾" : "☀"}
                </span>

                <div className={styles.themeText}>
                  <span>{t("Dark mode")}</span>
                  <small>{t(dark ? "Enabled" : "Disabled")}</small>
                </div>
              </div>

              <span
                className={`${styles.switch} ${
                  dark ? styles.switchActive : ""
                }`}
              >
                <span className={styles.switchKnob} />
              </span>
            </button>
          </div>

          {/* LOGOUT */}
          {role && (
            <>
              <div className={styles.separator} />

              <button
                type="button"
                className={styles.logoutItem}
                onClick={handleLogout}
              >
                <span>↪</span>
                <span>{t("Logout")}</span>
              </button>
            </>
          )}

        </div>
      )}
    </div>
  );
};

export default TopBar;
