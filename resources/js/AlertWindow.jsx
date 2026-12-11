import React, { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import styles from "./AlertWindow.module.css";

// How long the window stays open if nobody closes it (ms)
const DEFAULT_DURATION = 7000;

/*
 * Themed alert window used for every error.
 *
 * Props:
 *   alert    -> null (closed) or { kind, eyebrow, title, accent, text }
 *               kind: "locked" (purple) | "error" (red, default)
 *   onClose  -> called when closed by the X, a click outside, Esc or the 7s timer
 *   duration -> auto close delay in ms (default 7000)
 *
 * It is rendered into document.body, so no parent element
 * (overflow, transform, ...) can clip it, and the blur covers the whole page.
 */
const AlertWindow = ({ alert, onClose, duration = DEFAULT_DURATION }) => {
    // Always call the latest onClose without restarting the timer
    const closeRef = useRef(onClose);
    closeRef.current = onClose;

    // Auto close after `duration`
    useEffect(() => {
        if (!alert) return;

        const timer = setTimeout(() => closeRef.current(), duration);

        return () => clearTimeout(timer);
    }, [alert, duration]);

    // Esc closes it too
    useEffect(() => {
        if (!alert) return;

        const onKey = (e) => {
            if (e.key === "Escape") closeRef.current();
        };

        window.addEventListener("keydown", onKey);

        return () => window.removeEventListener("keydown", onKey);
    }, [alert]);

    if (!alert) return null;

    const isLocked = alert.kind === "locked";

    return createPortal(
        <div className={styles.overlay} onClick={() => onClose()}>
            <div
                className={`${styles.window} ${isLocked ? styles.locked : styles.error}`}
                role="alertdialog"
                aria-modal="true"
                aria-labelledby="alertWindowTitle"
                onClick={(e) => e.stopPropagation()}
            >
                <button
                    type="button"
                    className={styles.closeButton}
                    onClick={() => onClose()}
                    aria-label="Close"
                >
                    ✕
                </button>

                <div className={styles.icon}>{isLocked ? "🔒" : "⚠️"}</div>

                <span className={styles.eyebrow}>{alert.eyebrow}</span>

                <h3 id="alertWindowTitle" className={styles.title}>
                    {alert.title} <span>{alert.accent}</span>
                </h3>

                <p className={styles.text}>{alert.text}</p>

                {/* countdown bar, key restarts it for every new alert */}
                <span
                    key={`${alert.title}-${alert.text}`}
                    className={styles.timer}
                    style={{ animationDuration: `${duration}ms` }}
                />
            </div>
        </div>,
        document.body,
    );
};

export default AlertWindow;
