import React, { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { exportTableToExcel } from "../utils/exportExcel";
import { exportTableToPdf } from "../utils/exportPdf";
import { useNavigate } from "react-router-dom";
import API from "../api.js";
import TableSkeleton from "../TableSkeleton.jsx";
import styles from "../shared.module.css";
import AlertWindow from "../AlertWindow.jsx";

// School year order (used to list the locked months nicely)
const SCHOOL_MONTHS = [9, 10, 11, 12, 1, 2, 3, 4, 5, 6];

const PAGE_SIZE = 10;

const MONTH_NAMES = {
    1: "January",
    2: "February",
    3: "March",
    4: "April",
    5: "May",
    6: "June",
    7: "July",
    8: "August",
    9: "September",
    10: "October",
    11: "November",
    12: "December",
};

// A class is shown in hard red once it has this many unpaid due months
const OVERDUE_HARD_AFTER = 2;

// Buttons the connected secretary is not allowed to use stay in place but
// become unclickable, with a see-through gray layer on top of them.
const lockedButtonStyle = {
    position: "relative",
    isolation: "isolate",
    overflow: "hidden",
    cursor: "not-allowed",
    opacity: 1,
    transform: "none",
    filter: "none",
};

const lockOverlayStyle = {
    position: "absolute",
    display: "block",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 10,
    pointerEvents: "none",
    background: "rgba(120, 120, 120, 0.58)",
    borderRadius: "inherit",
};

const LockOverlay = () => <span aria-hidden="true" style={lockOverlayStyle} />;

const Index = () => {
    const [students, setStudents] = useState([]);
    const [classes, setClasses] = useState([]);
    const [toggleRows, setToggleRows] = useState({});
    const [stateButtonColor, setStateButtonColor] = useState({});
    const [canceledMonth, setCanceledMonth] = useState({});
    const [monthFilter, setMonthFilter] = useState(0);
    const [isOpen, setIsOpen] = useState({});
    const [search, setSearch] = useState("");
    const [stateFilter, setStateFilter] = useState("");
    const [matiereFilter, setMatiereFilter] = useState("");
    const [levelFilter, setLevelFilter] = useState("");
    const [classColor, setClasscolor] = useState({});
    const [classTextColor, setClassTextcolor] = useState({});
    const [studentClasses, setStudentClasses] = useState({});
    const [loading, setLoading] = useState(true);

    // Payments due section: its own toggle and its own filters
    const [dueOpen, setDueOpen] = useState(false);
    const [dueSearch, setDueSearch] = useState("");
    const [dueMonth, setDueMonth] = useState("");
    const [dueMatiere, setDueMatiere] = useState("");
    const [dueLevel, setDueLevel] = useState("");

    // Months (1-12) the connected secretary is not allowed to touch
    const [lockedMonths, setLockedMonths] = useState([]);

    /*
     * One alert window for ALL errors (replaces the browser alert()).
     * Shape: { eyebrow, title, accent, text }  |  null = closed
     */
    const [alertModal, setAlertModal] = useState(null);

    /*Pagination states*/

    const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
    const [loadingMore, setLoadingMore] = useState(false);
    const [exporting, setExporting] = useState(false);
    const tableWrapperRef = useRef(null);
    const loadingMoreRef = useRef(false);

    const navigate = useNavigate();

    // ---------------------------------------------------------------
    // Alert window helpers
    // ---------------------------------------------------------------

    const openAlert = (
        title,
        accent,
        text,
        eyebrow = "Something went wrong",
    ) => {
        setAlertModal({ eyebrow, title, accent, text });
    };

    const closeAlert = () => setAlertModal(null);

    // ---------------------------------------------------------------
    // Locked months helpers
    // The backend enforces the lock too, this only gives instant feedback.
    // ---------------------------------------------------------------
    const isLocked = (month) => lockedMonths.includes(Number(month));

    const studentHasLockedMonths = (student) =>
        student.payments.some((p) => p.months.some((m) => isLocked(m.month)));

    const showError = (err) => {
        console.error(err);
        openAlert(
            "Action",
            "failed.",
            err.response?.data?.message || "Something went wrong.",
        );
    };

    useEffect(() => {
        API.get("/payment/getStudents")
            .then((res) => {
                setStudents(res.data.students);

                const map = {};
                res.data.students.forEach((s) => {
                    map[s.student_id] = s.payments.map((p) => p.class_id);
                });
                setStudentClasses(map);
            })
            .catch((err) => console.error(err))
            .finally(() => setLoading(false));
    }, []);

    useEffect(() => {
        API.get("/payment/getClasses").then((res) => {
            (setClasses(res.data.classes), console.log(res.data.classes));
        });
    }, []);

    useEffect(() => {
        // ⚠️ Adjust this path to match your real "mine" route
        // (same path as in CreateStudent)
        API.get("/restricted-data/mine")
            .then((res) => {
                setLockedMonths((res.data.locked_months ?? []).map(Number));
            })
            .catch((err) => console.error(err));
    }, []);

    const setStateToPayed = async (paymentId, classId, month, studentId) => {
        try {
            const res = await API.post("/payment/setPayment", {
                paymentId,
                classId,
                month,
                studentId,
            });

            if (res.data.updated) {
                setStateButtonColor((prev) => {
                    const next = { ...prev };
                    res.data.updated.forEach((u) => {
                        next[u.payment_id] = u.status;
                    });
                    return next;
                });
            }
        } catch (err) {
            showError(err);
        }
    };

    const setStateToPayAll = async (studentId, month) => {
        try {
            const res = await API.post("/payment/setPaymentAll", {
                studentId,
                month,
            });

            if (res.data.updated) {
                setStateButtonColor((prev) => {
                    const next = { ...prev };
                    res.data.updated.forEach((u) => {
                        next[u.payment_id] = u.status;
                    });
                    return next;
                });
            }
        } catch (err) {
            showError(err);
        }
    };

    const Delete = async (Id) => {
        const student = students.find((t) => t.student_id === Id);

        // Locked student: unclickable (the button is grayed out too)
        if (student && studentHasLockedMonths(student)) return;

        const ok = window.confirm(
            "Are you sure you want to delete this student?",
        );
        if (!ok) return;

        try {
            await API.delete(`/payment/deleteStudent/${Id}`).then((res) => {
                setStudents(students.filter((t) => t.student_id !== Id));
            });
        } catch (err) {
            console.error(err);
            openAlert(
                "Student",
                "not deleted.",
                err.response?.data?.message || "Error deleting student",
            );
        }
    };

    //cancel methods

    const setStateToCanceled = async (month, studentId, classId) => {
        try {
            const res = await API.post("/payment/setPaymentToCanceled", {
                studentId,
                classId,
                month,
            });

            if (res.data.updated) {
                setStateButtonColor((prev) => {
                    const next = { ...prev };
                    res.data.updated.forEach((u) => {
                        next[u.payment_id] = u.status;
                    });
                    return next;
                });
            }
        } catch (err) {
            showError(err);
        }
    };

    const setStateToCanceledAll = async (month, studentId) => {
        try {
            const res = await API.post("/payment/setPaymentToCanceledAll", {
                studentId,
                month,
            });

            if (res.data.allUpdated) {
                setStateButtonColor((prev) => {
                    const next = { ...prev };
                    res.data.allUpdated.forEach((u) => {
                        next[u.payment_id] = u.status;
                    });
                    return next;
                });
            }
        } catch (err) {
            showError(err);
        }
    };

    //filters methods

    const statusToColors = (status) => {
        switch (status) {
            case "paye":
                return {
                    backgroundColor: "#198754",
                    borderColor: "#FFFFFF",
                    color: "#fff",
                };

            case "canceled":
                return {
                    backgroundColor: "#ffc107",
                    borderColor: "#FFFFFF",
                    color: "#000",
                };

            default:
                return {
                    backgroundColor: "#dc3545",
                    borderColor: "#FFFFFF",
                    color: "#fff",
                };
        }
    };

    const getMonthStatus = (paymentId, fallbackStatus) => {
        return stateButtonColor[paymentId] !== undefined
            ? stateButtonColor[paymentId]
            : fallbackStatus;
    };

    const resolveMonthStatus = (payments, month) => {
        let MONTH = payments.map((p) => p.months).flat();
        let day = MONTH.find((p) => String(p.month) === String(month))?.day;
        let previousMonth = month === 1 ? 12 : month - 1;
        const prevMonthRecord = MONTH.find(
            (p) => Number(p.month) === previousMonth,
        );
        let today = new Date().getDate();

        if (!month) return { status: "—", color: "btn btn-secondary" };

        const statuses = payments
            .map((p) => p.months)
            .flat()
            .filter((m) => String(m.month) === String(month))
            .map((m) => m.status);
        if (!statuses.length)
            return { status: "—", color: "btn btn-secondary" };

        let status = "";

        if (
            statuses.includes("impaye") &&
            Number(day) > Number(today) &&
            prevMonthRecord?.status === "paye"
        ) {
            status = "paye";
        } else if (statuses.includes("impaye")) {
            status = "impaye";
        } else if (statuses.includes("paye")) {
            status = "paye";
        } else {
            status = "annule";
        }

        const color =
            status === "impaye"
                ? "btn btn-danger"
                : status === "paye"
                  ? "btn btn-success"
                  : "btn btn-warning";
        return { status, color };
    };

    const studentStateFilter = (student, stateFilter, month) => {
        if (!stateFilter) return true;

        if (month) {
            const monthToCheck = Number(month) || 0;
            const monthStatus = resolveMonthStatus(
                student.payments,
                monthToCheck,
            );
            return monthStatus.status === stateFilter;
        } else if (!month) {
            const curMonth = new Date().getMonth() + 1 || 0;
            const monthStatus = resolveMonthStatus(student.payments, curMonth);
            return monthStatus.status === stateFilter;
        }
    };

    const studentMatchesSearch = (student, search) => {
        if (!search) return true;

        const q = search.toLowerCase();

        return (
            student.student_name.toLowerCase().includes(q) ||
            student.student_lastname.toLowerCase().includes(q)
        );
    };

    const studentClassFilter = (student, matiereFilter) => {
        if (!matiereFilter) return true;
        const selectedMatiere = matiereFilter;
        return student.payments.some((p) => p.class_name === selectedMatiere);
    };

    const studentNiveauFilter = (student, levelFilter) => {
        if (!levelFilter) return true;
        const selectedLevel = levelFilter;
        return student.payments.some((p) => p.class_niveau === selectedLevel);
    };

    const classesSelect = (studentId, value, classIds) => {
        setCanceledMonth((prev) => ({
            ...prev,
            [studentId]: value,
        }));

        classIds.forEach((classId) => {
            const student = students.find((s) => s.student_id == studentId);
            const monthRecord = student?.payments
                .find((p) => p.class_id === classId)
                ?.months.find((m) => String(m.month) === String(value));

            // Read the latest React state first, then fall back to the original API data.
            const paymentState = monthRecord
                ? getMonthStatus(monthRecord.payment_id, monthRecord.status)
                : undefined;

            let color;
            let text;
            switch (paymentState) {
                case "paye":
                    color = { backgroundColor: "#198754", color: "#fff" };
                    text = { color: "white" };
                    break;
                case "canceled":
                    color = { backgroundColor: "#ffc107", color: "#000" };
                    text = { color: "white" };
                    break;
                case "impaye":
                    color = { backgroundColor: "#dc3545", color: "#fff" };
                    text = { color: "white" };
                    break;
                default:
                    color = { backgroundColor: "#d1cece", color: "#fff" };
                    text = { color: "black" };
            }

            setClassTextcolor((prev) => ({
                ...prev,
                [classId]: text,
            }));

            setClasscolor((prev) => ({
                ...prev,
                [classId]: color,
            }));
        });
    };

    // Keep the subject cards in sync when a payment status changes through the API.
    useEffect(() => {
        const nextClassColors = {};
        const nextClassTextColors = {};

        students.forEach((student) => {
            const selectedMonth = canceledMonth[student.student_id];

            // A student with no month selection should keep the default card styling.
            if (selectedMonth === undefined) return;

            student.payments.forEach((payment) => {
                const monthRecord = payment.months.find(
                    (m) => String(m.month) === String(selectedMonth),
                );
                const paymentState = monthRecord
                    ? getMonthStatus(monthRecord.payment_id, monthRecord.status)
                    : undefined;

                switch (paymentState) {
                    case "paye":
                        nextClassColors[payment.class_id] = {
                            backgroundColor: "#198754",
                            color: "#fff",
                        };
                        nextClassTextColors[payment.class_id] = {
                            color: "white",
                        };
                        break;
                    case "canceled":
                        nextClassColors[payment.class_id] = {
                            backgroundColor: "#ffc107",
                            color: "#000",
                        };
                        nextClassTextColors[payment.class_id] = {
                            color: "white",
                        };
                        break;
                    case "impaye":
                        nextClassColors[payment.class_id] = {
                            backgroundColor: "#dc3545",
                            color: "#fff",
                        };
                        nextClassTextColors[payment.class_id] = {
                            color: "white",
                        };
                        break;
                    default:
                        nextClassColors[payment.class_id] = {
                            backgroundColor: "#d1cece",
                            color: "#fff",
                        };
                        nextClassTextColors[payment.class_id] = {
                            color: "black",
                        };
                }
            });
        });

        setClasscolor(nextClassColors);
        setClassTextcolor(nextClassTextColors);
    }, [students, canceledMonth, stateButtonColor]);

    const toggleClasses = (studentId, classId) => {
        const key = `${studentId}-${classId}`;

        setIsOpen((prev) => ({
            ...prev,
            [key]: !prev[key],
        }));
    };

    // ---------------------------------------------------------------
    // Payments due section
    // ---------------------------------------------------------------

    // A month is due once its billing day has arrived (school year order: Sep → Jun)
    const isMonthDue = (m) => {
        const now = new Date();
        const curIdx = SCHOOL_MONTHS.indexOf(now.getMonth() + 1);
        // July/August are outside the school year: every school month is already past
        const currentIdx = curIdx === -1 ? SCHOOL_MONTHS.length : curIdx;
        const idx = SCHOOL_MONTHS.indexOf(Number(m.month));

        if (idx === -1) return false;
        if (idx < currentIdx) return true;
        if (idx === currentIdx) {
            return m.day == null || Number(m.day) <= now.getDate();
        }
        return false;
    };

    // Students that have at least one unpaid, already-due month.
    // Uses the section's own filters (dueSearch / dueMonth / dueMatiere / dueLevel).
    const dueStudents = students
        .reduce((acc, s) => {
            if (!studentMatchesSearch(s, dueSearch)) return acc;

            const dueClasses = [];

            s.payments.forEach((p) => {
                if (dueMatiere && p.class_name !== dueMatiere) return;
                if (dueLevel && p.class_niveau !== dueLevel) return;

                // Every unpaid month that is already due (this decides the red level)
                const allDue = p.months
                    .filter(
                        (m) =>
                            getMonthStatus(m.payment_id, m.status) === "impaye",
                    )
                    .filter(isMonthDue)
                    .sort(
                        (a, b) =>
                            SCHOOL_MONTHS.indexOf(Number(a.month)) -
                            SCHOOL_MONTHS.indexOf(Number(b.month)),
                    );

                // The month filter only changes what is displayed, not the red level
                const months = allDue.filter(
                    (m) => !dueMonth || String(m.month) === String(dueMonth),
                );

                if (months.length) {
                    dueClasses.push({
                        class_id: p.class_id,
                        class_name: p.class_name,
                        months,
                        totalDue: allDue.length,
                    });
                }
            });

            if (dueClasses.length) {
                const worst = Math.max(...dueClasses.map((c) => c.totalDue));
                acc.push({
                    student: s,
                    dueClasses,
                    worst,
                    hard: worst >= OVERDUE_HARD_AFTER,
                });
            }
            return acc;
        }, [])
        .sort((a, b) => b.worst - a.worst);

    const criticalCount = dueStudents.filter((d) => d.hard).length;

    const hasDueFilters = Boolean(
        dueSearch || dueMonth || dueMatiere || dueLevel,
    );

    const clearDueFilters = () => {
        setDueSearch("");
        setDueMonth("");
        setDueMatiere("");
        setDueLevel("");
    };

    const dueMatiereOptions = [
        ...new Set(
            classes.flatMap((c) => c.matieres ?? []).map((m) => m.matiere_name),
        ),
    ];

    const dueLevelOptions = [...new Set(classes.map((n) => n.niveau_name))];

    const dueInitials = (st) =>
        `${st.student_name?.[0] ?? ""}${st.student_lastname?.[0] ?? ""}`.toUpperCase();

    // Click on a due row/chip: open the student row + the class details in the table
    const openDueStudent = (studentId, classIds) => {
        setToggleRows((prev) => ({ ...prev, [studentId]: true }));
        setIsOpen((prev) => {
            const next = { ...prev };
            classIds.forEach((id) => {
                next[`${studentId}-${id}`] = true;
            });
            return next;
        });
        setTimeout(() => {
            document
                .getElementById(`student-row-${studentId}`)
                ?.scrollIntoView({ behavior: "smooth", block: "center" });
        }, 50);
    };

    const filtredStudentsNumber = students.filter(
        (s) =>
            studentMatchesSearch(s, search) &&
            studentStateFilter(s, stateFilter, monthFilter) &&
            studentClassFilter(s, matiereFilter) &&
            studentNiveauFilter(s, levelFilter),
    );

    const visibleStudents = exporting
        ? filtredStudentsNumber
        : filtredStudentsNumber.slice(0, visibleCount);
    const hasMore = visibleCount < filtredStudentsNumber.length;

    // Reset pagination when any student-table filter changes.
    useEffect(() => {
        loadingMoreRef.current = false;
        setLoadingMore(false);
        setVisibleCount(PAGE_SIZE);
        if (tableWrapperRef.current) {
            tableWrapperRef.current.scrollTop = 0;
        }
    }, [search, stateFilter, monthFilter, matiereFilter, levelFilter]);

    // Start loading the next batch only once at a time.
    const loadMoreStudents = () => {
        if (loading || exporting || !hasMore || loadingMoreRef.current) return;
        loadingMoreRef.current = true;
        setLoadingMore(true);
    };

    // Load another batch when the scrollable table reaches its bottom.
    const handleTableScroll = () => {
        const container = tableWrapperRef.current;
        if (!container) return;

        const reachedBottom =
            container.scrollTop + container.clientHeight >=
            container.scrollHeight - 80;

        if (reachedBottom) loadMoreStudents();
    };

    // Keep the skeleton visible briefly, then append the next 20 students.
    useEffect(() => {
        if (!loadingMore) return;

        const timer = setTimeout(() => {
            setVisibleCount((current) =>
                Math.min(current + PAGE_SIZE, filtredStudentsNumber.length),
            );
            setLoadingMore(false);
            loadingMoreRef.current = false;
        }, 500);

        return () => clearTimeout(timer);
    }, [loadingMore, filtredStudentsNumber.length]);

    // If the first batch (or a filtered batch) is too short to create a
    // scrollbar, automatically append batches until scrolling is possible.
    useEffect(() => {
        if (loading || exporting || loadingMore || !hasMore) return;

        const container = tableWrapperRef.current;
        if (!container) return;

        const frame = requestAnimationFrame(() => {
            if (container.scrollHeight <= container.clientHeight + 10) {
                loadMoreStudents();
            }
        });

        return () => cancelAnimationFrame(frame);
    }, [loading, exporting, loadingMore, hasMore, visibleStudents.length]);

    // Render every filtered row while exporting
    const exportAll = async (exportFn) => {
        flushSync(() => setExporting(true));
        try {
            await exportFn();
        } finally {
            setExporting(false);
        }
    };

    return (
        <div className={styles.payment_index_pageContainer}>
            <div className={styles.payment_index_managementCard}>
                {/* HEADER */}
                <div className={styles.payment_index_cardHeader}>
                    {/* Header background image */}
                    <img
                        src="/images/neonImage.png"
                        alt=""
                        aria-hidden="true"
                        className={styles.payment_index_headerBackground}
                    />

                    {/* Dark overlay over the image */}
                    <div className={styles.payment_index_headerOverlay}></div>

                    <div className={styles.payment_index_headerContent}>
                        <span className={styles.payment_index_headerLabel}>
                            Student Management
                        </span>

                        <h1 className={styles.payment_index_headerTitle}>
                            All
                            <span> Students.</span>
                        </h1>

                        <p className={styles.payment_index_headerSubtitle}>
                            Manage students, payments and monthly enrollment
                            status.
                        </p>
                    </div>

                    <div className={styles.payment_index_studentCounter}>
                        <span>Students Number</span>
                        <strong>
                            {students.length}
                            <small> / {filtredStudentsNumber.length}</small>
                        </strong>
                    </div>
                </div>

                {/* BODY */}
                <div className={styles.payment_index_contentLayout}>
                    {/* PAYMENTS DUE (outside #main-table, so it is never exported) */}
                    {!loading && (
                        <section className={styles.payment_index_dueSection}>
                            <div className={styles.payment_index_dueHeader}>
                                <div
                                    className={
                                        styles.payment_index_dueTitleGroup
                                    }
                                >
                                    <span
                                        className={
                                            styles.payment_index_sectionNumber
                                        }
                                    >
                                        00
                                    </span>

                                    <div>
                                        <span
                                            className={
                                                styles.payment_index_sectionLabel
                                            }
                                        >
                                            Attention
                                        </span>
                                        <h2>Payments due</h2>
                                    </div>
                                </div>

                                <div
                                    className={
                                        styles.payment_index_dueHeaderRight
                                    }
                                >
                                    <span
                                        className={
                                            styles.payment_index_dueCount
                                        }
                                        title="Students with a payment due"
                                    >
                                        {dueStudents.length}
                                    </span>

                                    {criticalCount > 0 && (
                                        <span
                                            className={
                                                styles.payment_index_dueCountHard
                                            }
                                            title={`Students with ${OVERDUE_HARD_AFTER}+ unpaid months`}
                                        >
                                            {criticalCount} critical
                                        </span>
                                    )}

                                    <button
                                        type="button"
                                        className={
                                            styles.payment_index_dueToggle
                                        }
                                        aria-expanded={dueOpen}
                                        onClick={() => setDueOpen((o) => !o)}
                                    >
                                        {dueOpen ? "Hide" : "Show"}
                                        <span
                                            aria-hidden="true"
                                            className={`${styles.payment_index_dueChevron} ${
                                                dueOpen
                                                    ? styles.payment_index_dueChevronOpen
                                                    : ""
                                            }`}
                                        >
                                            ▾
                                        </span>
                                    </button>
                                </div>
                            </div>

                            {dueOpen && (
                                <div className={styles.payment_index_dueBody}>
                                    {/* Section filters */}
                                    <div
                                        className={
                                            styles.payment_index_dueFilters
                                        }
                                    >
                                        <input
                                            type="text"
                                            className={
                                                styles.payment_index_filterInput
                                            }
                                            value={dueSearch}
                                            onChange={(e) =>
                                                setDueSearch(e.target.value)
                                            }
                                            placeholder="Search student..."
                                        />

                                        <div
                                            className={
                                                styles.payment_index_selectWrapper
                                            }
                                        >
                                            <select
                                                className={
                                                    styles.payment_index_filterSelect
                                                }
                                                value={dueMonth}
                                                onChange={(e) =>
                                                    setDueMonth(e.target.value)
                                                }
                                            >
                                                <option value="">
                                                    All months
                                                </option>
                                                {SCHOOL_MONTHS.map((m) => (
                                                    <option key={m} value={m}>
                                                        {MONTH_NAMES[m]}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>

                                        <div
                                            className={
                                                styles.payment_index_selectWrapper
                                            }
                                        >
                                            <select
                                                className={
                                                    styles.payment_index_filterSelect
                                                }
                                                value={dueMatiere}
                                                onChange={(e) =>
                                                    setDueMatiere(
                                                        e.target.value,
                                                    )
                                                }
                                            >
                                                <option value="">
                                                    All subjects
                                                </option>
                                                {dueMatiereOptions.map(
                                                    (name) => (
                                                        <option
                                                            key={name}
                                                            value={name}
                                                        >
                                                            {name}
                                                        </option>
                                                    ),
                                                )}
                                            </select>
                                        </div>

                                        <div
                                            className={
                                                styles.payment_index_selectWrapper
                                            }
                                        >
                                            <select
                                                className={
                                                    styles.payment_index_filterSelect
                                                }
                                                value={dueLevel}
                                                onChange={(e) =>
                                                    setDueLevel(e.target.value)
                                                }
                                            >
                                                <option value="">
                                                    All levels
                                                </option>
                                                {dueLevelOptions.map((name) => (
                                                    <option
                                                        key={name}
                                                        value={name}
                                                    >
                                                        {name}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>

                                        {hasDueFilters && (
                                            <button
                                                type="button"
                                                className={
                                                    styles.payment_index_dueClear
                                                }
                                                onClick={clearDueFilters}
                                            >
                                                Clear
                                            </button>
                                        )}
                                    </div>

                                    {/* Legend */}
                                    <div
                                        className={
                                            styles.payment_index_dueLegend
                                        }
                                    >
                                        <span>
                                            <i
                                                className={
                                                    styles.payment_index_dueDot
                                                }
                                            />
                                            Under {OVERDUE_HARD_AFTER} unpaid
                                            months
                                        </span>
                                        <span>
                                            <i
                                                className={`${styles.payment_index_dueDot} ${styles.payment_index_dueDotHard}`}
                                            />
                                            {OVERDUE_HARD_AFTER}+ unpaid months
                                        </span>
                                        <span>
                                            Click a line to open it in the table
                                        </span>
                                    </div>

                                    {/* List */}
                                    {dueStudents.length === 0 ? (
                                        <p
                                            className={
                                                styles.payment_index_dueEmpty
                                            }
                                        >
                                            {hasDueFilters
                                                ? "No student matches these filters."
                                                : "No pending payments right now."}
                                        </p>
                                    ) : (
                                        <ul
                                            className={
                                                styles.payment_index_dueList
                                            }
                                        >
                                            {dueStudents.map(
                                                ({
                                                    student,
                                                    dueClasses,
                                                    worst,
                                                    hard,
                                                }) => (
                                                    <li
                                                        key={student.student_id}
                                                    >
                                                        <div
                                                            role="button"
                                                            tabIndex={0}
                                                            className={`${styles.payment_index_dueRow} ${
                                                                hard
                                                                    ? styles.payment_index_dueRowHard
                                                                    : ""
                                                            }`}
                                                            onClick={() =>
                                                                openDueStudent(
                                                                    student.student_id,
                                                                    dueClasses.map(
                                                                        (c) =>
                                                                            c.class_id,
                                                                    ),
                                                                )
                                                            }
                                                            onKeyDown={(e) => {
                                                                if (
                                                                    e.key ===
                                                                    "Enter"
                                                                )
                                                                    openDueStudent(
                                                                        student.student_id,
                                                                        dueClasses.map(
                                                                            (
                                                                                c,
                                                                            ) =>
                                                                                c.class_id,
                                                                        ),
                                                                    );
                                                            }}
                                                        >
                                                            <div
                                                                className={
                                                                    styles.payment_index_dueIdentity
                                                                }
                                                            >
                                                                <span
                                                                    className={
                                                                        styles.payment_index_dueAvatar
                                                                    }
                                                                >
                                                                    {dueInitials(
                                                                        student,
                                                                    )}
                                                                </span>
                                                                <div>
                                                                    <strong
                                                                        className={
                                                                            styles.payment_index_dueName
                                                                        }
                                                                    >
                                                                        {
                                                                            student.student_name
                                                                        }{" "}
                                                                        {
                                                                            student.student_lastname
                                                                        }
                                                                    </strong>
                                                                    <small
                                                                        className={
                                                                            styles.payment_index_dueSub
                                                                        }
                                                                    >
                                                                        {
                                                                            dueClasses.length
                                                                        }{" "}
                                                                        {dueClasses.length ===
                                                                        1
                                                                            ? "class"
                                                                            : "classes"}{" "}
                                                                        due
                                                                    </small>
                                                                </div>
                                                            </div>

                                                            <div
                                                                className={
                                                                    styles.payment_index_dueChips
                                                                }
                                                            >
                                                                {dueClasses.map(
                                                                    (c) => (
                                                                        <button
                                                                            key={
                                                                                c.class_id
                                                                            }
                                                                            type="button"
                                                                            className={
                                                                                styles.payment_index_dueChip
                                                                            }
                                                                            onClick={(
                                                                                e,
                                                                            ) => {
                                                                                e.stopPropagation();
                                                                                openDueStudent(
                                                                                    student.student_id,
                                                                                    [
                                                                                        c.class_id,
                                                                                    ],
                                                                                );
                                                                            }}
                                                                        >
                                                                            {
                                                                                c.class_name
                                                                            }{" "}
                                                                            ·{" "}
                                                                            {c.months
                                                                                .map(
                                                                                    (
                                                                                        m,
                                                                                    ) =>
                                                                                        MONTH_NAMES[
                                                                                            Number(
                                                                                                m.month,
                                                                                            )
                                                                                        ].slice(
                                                                                            0,
                                                                                            3,
                                                                                        ),
                                                                                )
                                                                                .join(
                                                                                    ", ",
                                                                                )}
                                                                        </button>
                                                                    ),
                                                                )}
                                                            </div>

                                                            <span
                                                                className={
                                                                    styles.payment_index_dueBadge
                                                                }
                                                            >
                                                                {worst}{" "}
                                                                {worst === 1
                                                                    ? "month"
                                                                    : "months"}{" "}
                                                                unpaid
                                                            </span>

                                                            <span
                                                                aria-hidden="true"
                                                                className={
                                                                    styles.payment_index_dueArrow
                                                                }
                                                            >
                                                                →
                                                            </span>
                                                        </div>
                                                    </li>
                                                ),
                                            )}
                                        </ul>
                                    )}
                                </div>
                            )}
                        </section>
                    )}

                    {/* FILTERS */}
                    <section className={styles.payment_index_filtersSection}>
                        <div className={styles.payment_index_sectionHeading}>
                            <span
                                className={styles.payment_index_sectionNumber}
                            >
                                01
                            </span>

                            <div>
                                <span
                                    className={
                                        styles.payment_index_sectionLabel
                                    }
                                >
                                    Filters
                                </span>
                                <h2>Refine the list</h2>
                            </div>
                        </div>

                        <div className={styles.payment_index_filtersContainer}>
                            <input
                                type="text"
                                className={styles.payment_index_filterInput}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Search student..."
                            />

                            <div className={styles.payment_index_selectWrapper}>
                                <select
                                    onChange={(e) =>
                                        setMonthFilter(e.target.value)
                                    }
                                    className={
                                        styles.payment_index_filterSelect
                                    }
                                    name="month"
                                    id="month"
                                >
                                    <option value="">Select a Month</option>
                                    <option value="9">September</option>
                                    <option value="10">October</option>
                                    <option value="11">November</option>
                                    <option value="12">December</option>
                                    <option value="1">January</option>
                                    <option value="2">February</option>
                                    <option value="3">March</option>
                                    <option value="4">April</option>
                                    <option value="5">May</option>
                                    <option value="6">June</option>
                                </select>
                            </div>

                            <div className={styles.payment_index_selectWrapper}>
                                <select
                                    onChange={(e) =>
                                        setStateFilter(e.target.value)
                                    }
                                    className={
                                        styles.payment_index_filterSelect
                                    }
                                    name="state"
                                    id="state"
                                >
                                    <option value="">Select a State</option>
                                    <option value="paye">payed</option>
                                    <option value="impaye">unpayed</option>
                                    <option value="annule">canceled</option>
                                </select>
                            </div>

                            <div className={styles.payment_index_selectWrapper}>
                                <select
                                    onChange={(e) =>
                                        setMatiereFilter(e.target.value)
                                    }
                                    className={
                                        styles.payment_index_filterSelect
                                    }
                                >
                                    <option value="">Select a Subject</option>

                                    {classes
                                        .flatMap((c) => c.matieres)
                                        .map((m) => (
                                            <option
                                                key={m.matiere_id}
                                                value={m.matiere_name}
                                            >
                                                {m.matiere_name}
                                            </option>
                                        ))}
                                </select>
                            </div>

                            <div className={styles.payment_index_selectWrapper}>
                                <select
                                    onChange={(e) =>
                                        setLevelFilter(e.target.value)
                                    }
                                    className={
                                        styles.payment_index_filterSelect
                                    }
                                >
                                    <option value="">Select a Level</option>

                                    {classes.map((n) => (
                                        <option
                                            key={n.niveau_id}
                                            value={n.niveau_name}
                                        >
                                            {n.niveau_name}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>
                    </section>

                    {/* STUDENTS TABLE */}
                    <section className={styles.payment_index_tableSection}>
                        <div className={styles.payment_index_sectionHeading}>
                            <span
                                className={styles.payment_index_sectionNumber}
                            >
                                02
                            </span>

                            <div>
                                <span
                                    className={
                                        styles.payment_index_sectionLabel
                                    }
                                >
                                    Records
                                </span>
                                <h2>Student list</h2>
                            </div>
                        </div>

                        <div className={styles.payment_index_actionsRow}>
                            <div className={styles.payment_index_actionsInfo}>
                                <span>Export Data</span>
                                <div
                                    className={styles.payment_index_actionLine}
                                ></div>
                            </div>

                            <div className={styles.payment_index_exportButtons}>
                                <button
                                    className={`${styles.payment_index_actionButton} ${styles.payment_index_excelButton}`}
                                    onClick={() => exportAll(() => exportTableToExcel("main-table", "table.xlsx"))}
                                >
                                    <span>Excel</span>
                                    <span
                                        className={
                                            styles.payment_index_buttonArrow
                                        }
                                    >
                                        →
                                    </span>
                                </button>

                                <button
                                    className={`${styles.payment_index_actionButton} ${styles.payment_index_pdfButton}`}
                                    onClick={() => exportAll(() => exportTableToPdf("main-table", "Table Export"))}
                                >
                                    <span>PDF</span>
                                    <span
                                        className={
                                            styles.payment_index_buttonArrow
                                        }
                                    >
                                        →
                                    </span>
                                </button>
                            </div>
                        </div>

                        {/* LOCKED MONTHS NOTICE (outside the table so it is not exported) */}
                        {lockedMonths.length > 0 && (
                            <p
                                style={{
                                    margin: "0 0 12px",
                                    fontSize: "0.85rem",
                                    opacity: 0.8,
                                }}
                            >
                                Locked for your account:{" "}
                                {SCHOOL_MONTHS.filter((m) =>
                                    lockedMonths.includes(m),
                                )
                                    .map((m) => MONTH_NAMES[m])
                                    .join(", ")}
                                . Payments in these months can't be changed.
                            </p>
                        )}

                        <div
                            className={styles.payment_index_tableWrapper}
                            ref={tableWrapperRef}
                            onScroll={handleTableScroll}
                        >
                            <table
                                className={styles.payment_index_table}
                                id="main-table"
                            >
                                <thead className={styles.payment_index_thead}>
                                    <tr>
                                        <th>Name</th>
                                        <th>LastName</th>
                                        <th>Date</th>
                                        <th>State</th>
                                        <th>Action</th>
                                    </tr>
                                </thead>

                                <tbody className={styles.payment_index_tbody}>
                                    {loading ? (
                                        <TableSkeleton
                                            rows={6}
                                            rowClassName={
                                                styles.payment_index_studentRow
                                            }
                                            widths={[
                                                "60%",
                                                "60%",
                                                "70%",
                                                "60px",
                                                "140px",
                                            ]}
                                        />
                                    ) : (
                                        visibleStudents.map((s) => {
                                            if (
                                                !studentMatchesSearch(
                                                    s,
                                                    search,
                                                ) ||
                                                !studentStateFilter(
                                                    s,
                                                    stateFilter,
                                                    monthFilter,
                                                ) ||
                                                !studentClassFilter(
                                                    s,
                                                    matiereFilter,
                                                ) ||
                                                !studentNiveauFilter(
                                                    s,
                                                    levelFilter,
                                                )
                                            ) {
                                                return null;
                                            } else {
                                                // Is the month selected for this student locked?
                                                const selectedLocked = isLocked(
                                                    canceledMonth[s.student_id],
                                                );
                                                // Does this student have payments in locked months?
                                                const deleteLocked =
                                                    studentHasLockedMonths(s);

                                                return (
                                                    <React.Fragment
                                                        key={s.student_id}
                                                    >
                                                        <tr
                                                            id={`student-row-${s.student_id}`}
                                                            onClick={() =>
                                                                setToggleRows(
                                                                    (prev) => ({
                                                                        ...prev,
                                                                        [s.student_id]:
                                                                            !prev[
                                                                                s
                                                                                    .student_id
                                                                            ],
                                                                    }),
                                                                )
                                                            }
                                                            className={
                                                                styles.payment_index_studentRow
                                                            }
                                                        >
                                                            <td>
                                                                {s.student_name}
                                                            </td>
                                                            <td>
                                                                {
                                                                    s.student_lastname
                                                                }
                                                            </td>
                                                            <td>
                                                                {s.payment_date}
                                                            </td>

                                                            <td>
                                                                <div
                                                                    className={`${styles.payment_index_monthStatus} ${
                                                                        resolveMonthStatus(
                                                                            s.payments,
                                                                            monthFilter,
                                                                        ).color
                                                                    }`}
                                                                >
                                                                    {
                                                                        resolveMonthStatus(
                                                                            s.payments,
                                                                            monthFilter,
                                                                        ).status
                                                                    }
                                                                </div>
                                                            </td>

                                                            <td>
                                                                <div
                                                                    className={
                                                                        styles.payment_index_rowActions
                                                                    }
                                                                >
                                                                    <button
                                                                        className={`${styles.payment_index_smallButton} ${styles.payment_index_updateButton}`}
                                                                        type="button"
                                                                        onClick={() =>
                                                                            navigate(
                                                                                `/student/update/${s.student_id}`,
                                                                            )
                                                                        }
                                                                    >
                                                                        Update
                                                                    </button>

                                                                    <button
                                                                        className={`${styles.payment_index_smallButton} ${styles.payment_index_deleteButton}`}
                                                                        type="button"
                                                                        style={
                                                                            deleteLocked
                                                                                ? lockedButtonStyle
                                                                                : undefined
                                                                        }
                                                                        disabled={
                                                                            deleteLocked
                                                                        }
                                                                        title={
                                                                            deleteLocked
                                                                                ? "This student has payments in locked months"
                                                                                : undefined
                                                                        }
                                                                        onClick={(
                                                                            e,
                                                                        ) =>
                                                                            Delete(
                                                                                s.student_id,
                                                                            )
                                                                        }
                                                                    >
                                                                        Delete
                                                                        {deleteLocked && (
                                                                            <LockOverlay />
                                                                        )}
                                                                    </button>
                                                                </div>
                                                            </td>
                                                        </tr>

                                                        {toggleRows[
                                                            s.student_id
                                                        ] && (
                                                            <tr
                                                                className={
                                                                    styles.payment_index_expandedRow
                                                                }
                                                            >
                                                                <td
                                                                    colSpan={5}
                                                                    className={
                                                                        styles.payment_index_expandedCell
                                                                    }
                                                                >
                                                                    <div
                                                                        className={
                                                                            styles.payment_index_expandedControls
                                                                        }
                                                                    >
                                                                        <div
                                                                            className={
                                                                                styles.payment_index_selectWrapper
                                                                            }
                                                                        >
                                                                            <select
                                                                                className={
                                                                                    styles.payment_index_monthSelect
                                                                                }
                                                                                value={
                                                                                    canceledMonth[
                                                                                        s
                                                                                            .student_id
                                                                                    ] ||
                                                                                    ""
                                                                                }
                                                                                onChange={(
                                                                                    e,
                                                                                ) =>
                                                                                    classesSelect(
                                                                                        s.student_id,
                                                                                        e
                                                                                            .target
                                                                                            .value,
                                                                                        studentClasses[
                                                                                            s
                                                                                                .student_id
                                                                                        ],
                                                                                    )
                                                                                }
                                                                            >
                                                                                <option value="">
                                                                                    Select
                                                                                    month
                                                                                </option>
                                                                                <option value="9">
                                                                                    September
                                                                                </option>
                                                                                <option value="10">
                                                                                    October
                                                                                </option>
                                                                                <option value="11">
                                                                                    November
                                                                                </option>
                                                                                <option value="12">
                                                                                    December
                                                                                </option>
                                                                                <option value="1">
                                                                                    January
                                                                                </option>
                                                                                <option value="2">
                                                                                    February
                                                                                </option>
                                                                                <option value="3">
                                                                                    March
                                                                                </option>
                                                                                <option value="4">
                                                                                    April
                                                                                </option>
                                                                                <option value="5">
                                                                                    May
                                                                                </option>
                                                                                <option value="6">
                                                                                    June
                                                                                </option>
                                                                            </select>
                                                                        </div>

                                                                        <button
                                                                            className={`${styles.payment_index_smallButton} ${styles.payment_index_cancelAllButton}`}
                                                                            style={
                                                                                selectedLocked
                                                                                    ? lockedButtonStyle
                                                                                    : undefined
                                                                            }
                                                                            disabled={
                                                                                selectedLocked
                                                                            }
                                                                            title={
                                                                                selectedLocked
                                                                                    ? "The selected month is locked for your account"
                                                                                    : undefined
                                                                            }
                                                                            onClick={(
                                                                                e,
                                                                            ) => {
                                                                                e.stopPropagation();

                                                                                if (
                                                                                    !canceledMonth[
                                                                                        s
                                                                                            .student_id
                                                                                    ]
                                                                                )
                                                                                    return openAlert(
                                                                                        "Month",
                                                                                        "required.",
                                                                                        "Select a month first!",
                                                                                        "Missing selection",
                                                                                    );

                                                                                if (
                                                                                    selectedLocked
                                                                                )
                                                                                    return;

                                                                                const ok =
                                                                                    window.confirm(
                                                                                        "Confirm cancelling months from the selected month to june for all the classes!",
                                                                                    );

                                                                                if (
                                                                                    !ok
                                                                                )
                                                                                    return;

                                                                                setStateToCanceledAll(
                                                                                    canceledMonth[
                                                                                        s
                                                                                            .student_id
                                                                                    ],
                                                                                    s.student_id,
                                                                                );
                                                                            }}
                                                                        >
                                                                            Cancel
                                                                            all
                                                                            {selectedLocked && (
                                                                                <LockOverlay />
                                                                            )}
                                                                        </button>

                                                                        <button
                                                                            style={{
                                                                                color: "white",
                                                                                ...(selectedLocked
                                                                                    ? lockedButtonStyle
                                                                                    : {}),
                                                                            }}
                                                                            disabled={
                                                                                selectedLocked
                                                                            }
                                                                            title={
                                                                                selectedLocked
                                                                                    ? "The selected month is locked for your account"
                                                                                    : undefined
                                                                            }
                                                                            className={`${styles.payment_index_smallButton} ${styles.payment_index_payAllButton}`}
                                                                            onClick={(
                                                                                e,
                                                                            ) => {
                                                                                e.stopPropagation();

                                                                                if (
                                                                                    !canceledMonth[
                                                                                        s
                                                                                            .student_id
                                                                                    ]
                                                                                )
                                                                                    return openAlert(
                                                                                        "Month",
                                                                                        "required.",
                                                                                        "Select a month first!",
                                                                                        "Missing selection",
                                                                                    );

                                                                                if (
                                                                                    selectedLocked
                                                                                )
                                                                                    return;

                                                                                const ok =
                                                                                    window.confirm(
                                                                                        "Confirm paying months from the selected month to June for all classes?",
                                                                                    );

                                                                                if (
                                                                                    !ok
                                                                                )
                                                                                    return;

                                                                                setStateToPayAll(
                                                                                    s.student_id,
                                                                                    canceledMonth[
                                                                                        s
                                                                                            .student_id
                                                                                    ],
                                                                                );
                                                                            }}
                                                                        >
                                                                            Pay
                                                                            all
                                                                            {selectedLocked && (
                                                                                <LockOverlay />
                                                                            )}
                                                                        </button>
                                                                    </div>

                                                                    <div
                                                                        className={
                                                                            styles.payment_index_classesGrid
                                                                        }
                                                                    >
                                                                        {s.payments.map(
                                                                            (
                                                                                p,
                                                                            ) => (
                                                                                <div
                                                                                    onClick={(
                                                                                        e,
                                                                                    ) => {
                                                                                        if (
                                                                                            e.target.closest(
                                                                                                "button:disabled",
                                                                                            )
                                                                                        )
                                                                                            return;
                                                                                        toggleClasses(
                                                                                            s.student_id,
                                                                                            p.class_id,
                                                                                        );
                                                                                    }}
                                                                                    key={
                                                                                        p.class_id
                                                                                    }
                                                                                    className={
                                                                                        styles.payment_index_classCard
                                                                                    }
                                                                                    style={{
                                                                                        ...(classColor[
                                                                                            p
                                                                                                .class_id
                                                                                        ] ||
                                                                                            {}),
                                                                                    }}
                                                                                >
                                                                                    <h4
                                                                                        className={
                                                                                            styles.payment_index_classTitle
                                                                                        }
                                                                                        style={{
                                                                                            ...classTextColor[
                                                                                                p
                                                                                                    .class_id
                                                                                            ],
                                                                                        }}
                                                                                    >
                                                                                        {
                                                                                            p.class_name
                                                                                        }
                                                                                    </h4>

                                                                                    {isOpen[
                                                                                        `${s.student_id}-${p.class_id}`
                                                                                    ] && (
                                                                                        <div
                                                                                            className={
                                                                                                styles.payment_index_classDetails
                                                                                            }
                                                                                        >
                                                                                            <div>
                                                                                                <button
                                                                                                    className={`${styles.payment_index_smallButton} ${styles.payment_index_cancelButton}`}
                                                                                                    style={
                                                                                                        selectedLocked
                                                                                                            ? lockedButtonStyle
                                                                                                            : undefined
                                                                                                    }
                                                                                                    disabled={
                                                                                                        selectedLocked
                                                                                                    }
                                                                                                    title={
                                                                                                        selectedLocked
                                                                                                            ? "The selected month is locked for your account"
                                                                                                            : undefined
                                                                                                    }
                                                                                                    onClick={(
                                                                                                        e,
                                                                                                    ) => {
                                                                                                        e.stopPropagation();

                                                                                                        if (
                                                                                                            !canceledMonth[
                                                                                                                s
                                                                                                                    .student_id
                                                                                                            ]
                                                                                                        )
                                                                                                            return openAlert(
                                                                                                                "Month",
                                                                                                                "required.",
                                                                                                                "Select a month first!",
                                                                                                                "Missing selection",
                                                                                                            );

                                                                                                        if (
                                                                                                            selectedLocked
                                                                                                        )
                                                                                                            return;

                                                                                                        const ok =
                                                                                                            window.confirm(
                                                                                                                `Confirm canceling months from the selected month to june!`,
                                                                                                            );

                                                                                                        if (
                                                                                                            !ok
                                                                                                        )
                                                                                                            return;

                                                                                                        setStateToCanceled(
                                                                                                            canceledMonth[
                                                                                                                s
                                                                                                                    .student_id
                                                                                                            ],
                                                                                                            s.student_id,
                                                                                                            p.class_id,
                                                                                                        );
                                                                                                    }}
                                                                                                >
                                                                                                    Cancel
                                                                                                    {selectedLocked && (
                                                                                                        <LockOverlay />
                                                                                                    )}
                                                                                                </button>
                                                                                            </div>

                                                                                            <div
                                                                                                className={
                                                                                                    styles.payment_index_monthGrid
                                                                                                }
                                                                                            >
                                                                                                {p.months.map(
                                                                                                    (
                                                                                                        m,
                                                                                                    ) => {
                                                                                                        const syMonths =
                                                                                                            {
                                                                                                                1: "January",
                                                                                                                2: "February",
                                                                                                                3: "March",
                                                                                                                4: "April",
                                                                                                                5: "May",
                                                                                                                6: "June",
                                                                                                                7: "July",
                                                                                                                8: "August",
                                                                                                                9: "September",
                                                                                                                10: "October",
                                                                                                                11: "November",
                                                                                                                12: "December",
                                                                                                            };

                                                                                                        const status =
                                                                                                            getMonthStatus(
                                                                                                                m.payment_id,
                                                                                                                m.status,
                                                                                                            );

                                                                                                        const colors =
                                                                                                            statusToColors(
                                                                                                                status,
                                                                                                            );

                                                                                                        const locked =
                                                                                                            isLocked(
                                                                                                                m.month,
                                                                                                            );

                                                                                                        return (
                                                                                                            <button
                                                                                                                key={
                                                                                                                    m.payment_id
                                                                                                                }
                                                                                                                className={
                                                                                                                    styles.payment_index_monthButton
                                                                                                                }
                                                                                                                style={{
                                                                                                                    ...colors,
                                                                                                                    ...(locked
                                                                                                                        ? lockedButtonStyle
                                                                                                                        : {}),
                                                                                                                }}
                                                                                                                title={
                                                                                                                    locked
                                                                                                                        ? `${syMonths[m.month]} is locked for your account`
                                                                                                                        : undefined
                                                                                                                }
                                                                                                                disabled={
                                                                                                                    locked
                                                                                                                }
                                                                                                                onClick={(
                                                                                                                    e,
                                                                                                                ) => {
                                                                                                                    e.stopPropagation();

                                                                                                                    if (
                                                                                                                        locked
                                                                                                                    )
                                                                                                                        return;

                                                                                                                    const ok =
                                                                                                                        window.confirm(
                                                                                                                            `Confirm payment update for ${syMonths[m.month]} ?`,
                                                                                                                        );

                                                                                                                    if (
                                                                                                                        !ok
                                                                                                                    )
                                                                                                                        return;

                                                                                                                    setStateToPayed(
                                                                                                                        m.payment_id,
                                                                                                                        p.class_id,
                                                                                                                        m.month,
                                                                                                                        s.student_id,
                                                                                                                    );
                                                                                                                }}
                                                                                                            >
                                                                                                                {
                                                                                                                    syMonths[
                                                                                                                        m
                                                                                                                            .month
                                                                                                                    ]
                                                                                                                }
                                                                                                                {locked && (
                                                                                                                    <LockOverlay />
                                                                                                                )}
                                                                                                            </button>
                                                                                                        );
                                                                                                    },
                                                                                                )}
                                                                                            </div>
                                                                                        </div>
                                                                                    )}
                                                                                </div>
                                                                            ),
                                                                        )}
                                                                    </div>
                                                                </td>
                                                            </tr>
                                                        )}
                                                    </React.Fragment>
                                                );
                                            }
                                        })
                                    )}
                                    {!loading && loadingMore && !exporting && (
                                        <TableSkeleton
                                            rows={3}
                                            rowClassName={styles.payment_index_studentRow}
                                            widths={["60%", "60%", "70%", "60px", "140px"]}
                                        />
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </section>
                </div>
            </div>

            {/* ALERT WINDOW (all errors) - X, click outside, Esc or 7s to close */}
            <AlertWindow alert={alertModal} onClose={closeAlert} />
        </div>
    );
};

export default Index;
