import React, { useState, useEffect, useRef } from "react";
import { flushSync } from "react-dom";
import { useLocation } from "react-router-dom";
import styles from "./topbar.module.css";
import useLogout from "./useLogout";
import { useLanguage } from "./LanguageContext";
import { Settings, LogOut, Moon, Sun } from "lucide-react";

const TopBar = () => {
    const [open, setOpen] = useState(false);

    const [role, setRole] = useState(() => localStorage.getItem("user_role"));

    const [dark, setDark] = useState(
        () => localStorage.getItem("theme") === "dark",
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
        const updateRole = () => {
            setRole(localStorage.getItem("user_role"));
        };

        updateRole();
        setOpen(false);

        window.addEventListener("updateRole", updateRole);

        return () => {
            window.removeEventListener("updateRole", updateRole);
        };
    }, [pathname]);

    // Close menu on outside click or Escape
    useEffect(() => {
        if (!open) return;

        const onPointer = (e) => {
            if (!menuRef.current?.contains(e.target)) {
                setOpen(false);
            }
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

    // Switch theme with a screen transition
    const toggleTheme = (e) => {
        const next = !dark;
        const apply = () => {
            document.body.classList.toggle("dark-mode", next);
            flushSync(() => setDark(next));
        };

        const reduce = window.matchMedia(
            "(prefers-reduced-motion: reduce)",
        ).matches;
        if (!document.startViewTransition || reduce) return apply();

        const box = e.currentTarget.getBoundingClientRect();
        const root = document.documentElement;
        root.style.setProperty("--x", `${box.left + box.width / 2}px`);
        root.style.setProperty("--y", `${box.top + box.height / 2}px`);
        document.startViewTransition(apply);
    };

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
                <Settings className={styles.gear} size={23} strokeWidth={2} />
            </button>

            {/* SETTINGS PANEL */}
            {open && (
                <div className={styles.menu}>
                    <div className={styles.menuHeader}>
                        <span>{t("Settings")}</span>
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
                            <span>
                                {lang === "en" ? "English" : "Français"}
                            </span>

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
                            onClick={toggleTheme}
                            aria-pressed={dark}
                        >
                            <div className={styles.themeInfo}>
                                {/* SVG THEME ICON */}
                                <span className={styles.themeIcon}>
                                    <Sun
                                        size={21}
                                        strokeWidth={1.8}
                                        className={
                                            dark
                                                ? styles.iconHidden
                                                : styles.iconShown
                                        }
                                    />
                                    <Moon
                                        size={21}
                                        strokeWidth={1.8}
                                        className={
                                            dark
                                                ? styles.iconShown
                                                : styles.iconHidden
                                        }
                                    />
                                </span>

                                <div className={styles.themeText}>
                                    <span>{t("Dark mode")}</span>
                                    <small>
                                        {t(dark ? "Enabled" : "Disabled")}
                                    </small>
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

                    {/* LOGOUT - ONLY WHEN AUTHENTICATED */}
                    {role && (
                        <>
                            <div className={styles.separator} />

                            <button
                                type="button"
                                className={styles.logoutItem}
                                onClick={handleLogout}
                            >
                                <LogOut size={19} strokeWidth={2} />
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