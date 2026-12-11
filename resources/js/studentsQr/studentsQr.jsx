import React, { useState, useEffect, useMemo, useRef } from "react";
import { QRCodeCanvas } from "qrcode.react";
import html2canvas from "html2canvas";
import { jsPDF } from "jspdf";
import API from "../api.js";
import styles from "../shared.module.css";
import CardSkeleton from "../CardSkeleton.jsx";

const StudentsQr = () => {
  const [students, setStudents] = useState([]);
  const [niveaux, setNiveaux] = useState([]);
  const [matieres, setMatieres] = useState([]);

  const [search, setSearch] = useState("");
  const [levelFilter, setLevelFilter] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("");
  const [exportingId, setExportingId] = useState(null);

  const [loading, setLoading] = useState(true);

  const cardRefs = useRef({});
  const fallbackImage = "/images/noImage.png";

  useEffect(() => {
    API.get("/payment/students/Qr")
      .then((res) => {
        setStudents(res.data.students);
        setNiveaux(res.data.niveaux || []);
        setMatieres(res.data.matieres || []);
      })
      .catch((err) => console.error("Failed to fetch students:", err)).finally(() => setLoading(false));
  }, []);

  // Live filtering: runs on every keystroke / filter change
  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();

    return students.filter((s) => {
      if (q) {
        const haystack = `${s.student_name} ${s.student_lastname} ${s.student_id}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      if (levelFilter && !s.niveaux.some((n) => String(n.id) === levelFilter)) return false;
      if (subjectFilter && !s.matieres.some((m) => String(m.id) === subjectFilter)) return false;
      return true;
    });
  }, [students, search, levelFilter, subjectFilter]);

  const resetFilters = () => {
    setSearch("");
    setLevelFilter("");
    setSubjectFilter("");
  };

  const exportCardPdf = async (student) => {
    const node = cardRefs.current[student.student_id];
    if (!node) return;

    try {
      setExportingId(student.student_id);

      // Wait for custom fonts: if they load after the capture starts,
      // the text is measured with the wrong font and gets clipped.
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }

      // Mark the card so the cloned copy (used only for the capture)
      // can be targeted without touching the card on screen.
      node.setAttribute("data-pdf-capture", "true");

      // Real on-screen sizes (offset* ignores hover transforms).
      // They are re-applied to the clone so the banner keeps its height and
      // the avatar that overlaps it is not pushed above the top of the card.
      const bannerNode = node.firstElementChild;
      const cardHeight = node.offsetHeight;
      const bannerHeight = bannerNode ? bannerNode.offsetHeight : 0;

      const canvas = await html2canvas(node, {
        scale: 3, // sharper QR + text
        useCORS: true, // needed for student images served from another origin
        backgroundColor: null,

        // Page scroll position must not shift the capture
        scrollX: 0,
        scrollY: -window.scrollY,

        // Everything below only changes the temporary clone, never the page.
        onclone: (clonedDoc) => {
          const style = clonedDoc.createElement("style");
          style.textContent = `
            /* No hover/transition effects while capturing
               (the mouse is on the Export button, so the hover state is active) */
            [data-pdf-capture="true"],
            [data-pdf-capture="true"] * {
              animation: none !important;
              transition: none !important;
            }

            /* The card itself: no hover transform */
            [data-pdf-capture="true"] {
              transform: none !important;
            }

            /* Text: the cut-off at the top/bottom of each line comes from tight
               line-heights and overflow:hidden / ellipsis on text elements */
            [data-pdf-capture="true"] h1,
            [data-pdf-capture="true"] h2,
            [data-pdf-capture="true"] h3,
            [data-pdf-capture="true"] h4,
            [data-pdf-capture="true"] p,
            [data-pdf-capture="true"] span,
            [data-pdf-capture="true"] strong,
            [data-pdf-capture="true"] small,
            [data-pdf-capture="true"] label {
              line-height: 1.5 !important;
              overflow: visible !important;
              text-overflow: clip !important;
              -webkit-line-clamp: unset !important;
              max-height: none !important;
            }

            /* Long names/levels wrap instead of being cut */
            [data-pdf-capture="true"] h3,
            [data-pdf-capture="true"] p {
              white-space: normal !important;
              overflow-wrap: anywhere !important;
            }
          `;
          clonedDoc.head.appendChild(style);

          const cloneCard = clonedDoc.querySelector('[data-pdf-capture="true"]');
          if (cloneCard) {
            // Never smaller than on screen, but free to grow if the text needs it
            cloneCard.style.setProperty("box-sizing", "border-box", "important");
            cloneCard.style.setProperty("height", "auto", "important");
            cloneCard.style.setProperty("min-height", `${cardHeight}px`, "important");

            // Keep the banner exactly as tall as it is on screen
            const cloneBanner = cloneCard.firstElementChild;
            if (cloneBanner && bannerHeight) {
              cloneBanner.style.setProperty("box-sizing", "border-box", "important");
              cloneBanner.style.setProperty("height", `${bannerHeight}px`, "important");
              cloneBanner.style.setProperty("min-height", `${bannerHeight}px`, "important");
              cloneBanner.style.setProperty("flex", "none", "important");
            }
          }
        },
      });

      const imgData = canvas.toDataURL("image/png");

      // PDF page sized to the card itself (in mm), so no white margins
      const widthMm = 90;
      const heightMm = (canvas.height * widthMm) / canvas.width;

      const pdf = new jsPDF({
        orientation: heightMm > widthMm ? "portrait" : "landscape",
        unit: "mm",
        format: [widthMm, heightMm],
      });

      pdf.addImage(imgData, "PNG", 0, 0, widthMm, heightMm);

      const safeName = `${student.student_name}_${student.student_lastname}`
        .replace(/[^a-z0-9]+/gi, "_")
        .toLowerCase();
      pdf.save(`student_card_${student.student_id}_${safeName}.pdf`);
    } catch (err) {
      console.error("PDF export failed:", err);
    } finally {
      node.removeAttribute("data-pdf-capture");
      setExportingId(null);
    }
  };

  return (
    <div className={styles.studentsQr_studentsQr_pageContainer}>
      <div className={styles.studentsQr_studentsQr_managementCard}>
        {/* HEADER */}
        <div className={styles.studentsQr_studentsQr_cardHeader}>
          <img
            src="/images/neonImage.png"
            alt=""
            aria-hidden="true"
            className={styles.studentsQr_studentsQr_headerBackground}
          />
          <div className={styles.studentsQr_studentsQr_headerOverlay}></div>

          <div className={styles.studentsQr_studentsQr_headerContent}>
            <span className={styles.studentsQr_studentsQr_headerLabel}>Student Management</span>
            <div>
              <h1 className={styles.studentsQr_studentsQr_headerTitle}>
                <span style={{ color: "#ffc107" }}>Student</span> Cards
              </h1>
            </div>
            <p className={styles.studentsQr_studentsQr_headerSubtitle}>
              Student identification cards with secure QR access.
            </p>
          </div>
        </div>

        {/* BODY */}
        <div className={styles.studentsQr_studentsQr_contentLayout}>
          <section className={styles.studentsQr_studentsQr_cardsSection}>
            <div className={styles.studentsQr_studentsQr_sectionHeading}>
              <span className={styles.studentsQr_studentsQr_sectionNumber}>01</span>
              <div>
                <span className={styles.studentsQr_studentsQr_sectionLabel}>Cards</span>
                <h2>Student identification</h2>
              </div>
            </div>

            {/* TOOLBAR: search + filters */}
            <div className={styles.studentsQr_studentsQr_toolbar}>
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name or ID"
                aria-label="Search students"
                className={styles.studentsQr_studentsQr_searchInput}
              />

              <select
                value={levelFilter}
                onChange={(e) => setLevelFilter(e.target.value)}
                aria-label="Filter by level"
                className={styles.studentsQr_studentsQr_filterSelect}
              >
                <option value="">All levels</option>
                {niveaux.map((n) => (
                  <option key={n.id} value={String(n.id)}>
                    {n.name}
                  </option>
                ))}
              </select>

              <select
                value={subjectFilter}
                onChange={(e) => setSubjectFilter(e.target.value)}
                aria-label="Filter by subject"
                className={styles.studentsQr_studentsQr_filterSelect}
              >
                <option value="">All subjects</option>
                {matieres.map((m) => (
                  <option key={m.id} value={String(m.id)}>
                    {m.name}
                  </option>
                ))}
              </select>

              {(search || levelFilter || subjectFilter) && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className={styles.studentsQr_studentsQr_resetButton}
                >
                  Clear filters
                </button>
              )}

              <span className={styles.studentsQr_studentsQr_resultCount}>
                {filteredStudents.length} of {students.length} students
              </span>
            </div>

            {filteredStudents.length === 0 && students.length > 0 && (
              <p className={styles.studentsQr_studentsQr_emptyState}>
                No students match these filters. Try a different name or clear the filters.
              </p>
            )}

            <div className={styles.studentsQr_studentsQr_cardsGrid}>
              {loading ? (
  <CardSkeleton
    count={8}
    cardClassName={styles.studentsQr_studentsQr_card}
  />
) : filteredStudents.map((s) => (
                <div key={s.student_id} className={styles.studentsQr_studentsQr_cardWrapper}>
                  {/* Only this node is captured in the PDF */}
                  <div
                    ref={(el) => (cardRefs.current[s.student_id] = el)}
                    className={`${styles.studentsQr_studentsQr_card} ${
                      s.payment_reduction
                        ? styles.studentsQr_studentsQr_reductionCard
                        : styles.studentsQr_studentsQr_standardCard
                    }`}
                  >
                    <div
                      className={
                        s.payment_reduction
                          ? styles.studentsQr_studentsQr_reductionBanner
                          : styles.studentsQr_studentsQr_standardBanner
                      }
                    >
                    </div>

                    <div className={styles.studentsQr_studentsQr_cardContent}>
                      <div className={styles.studentsQr_studentsQr_imageWrapper}>
                        <img
                          src={s.student_image || fallbackImage}
                          alt={s.student_name}
                          crossOrigin="anonymous"
                          className={styles.studentsQr_studentsQr_studentImage}
                        />
                      </div>

                      <p className={styles.studentsQr_studentsQr_studentId}>
                        ID: <span>{s.student_id}</span>
                      </p>

                      <h3 className={styles.studentsQr_studentsQr_studentName}>
                        {s.student_name} {s.student_lastname}
                      </h3>

                      <div className={styles.studentsQr_studentsQr_infoBlock}>
                        <p className={styles.studentsQr_studentsQr_infoLabel}>Level</p>
                        <p className={styles.studentsQr_studentsQr_infoValue}>
                          {s.niveaux.map((n) => n.name).join(", ")}
                        </p>
                      </div>

                      <div className={styles.studentsQr_studentsQr_qrWrapper}>
                        <QRCodeCanvas
                          value={JSON.stringify({ student_id: s.student_id })}
                          size={120}
                          level="H"
                          className={styles.studentsQr_studentsQr_qrCode}
                        />
                      </div>

                      <div className={styles.studentsQr_studentsQr_infoBlock}>
                        <p className={styles.studentsQr_studentsQr_infoLabel}>Enrollment date</p>
                        <p className={styles.studentsQr_studentsQr_infoValue}>{s.payment_date}</p>
                      </div>
                    </div>

                    <div className={styles.studentsQr_studentsQr_cardFooter}>
                      <span>Student Identification</span>
                      <span>TULUA CENTER</span>
                    </div>
                  </div>

                  {/* Outside the captured node so it never appears in the PDF */}
                  <button
                    type="button"
                    onClick={() => exportCardPdf(s)}
                    disabled={exportingId === s.student_id}
                    className={styles.studentsQr_studentsQr_exportButton}
                  >
                    {exportingId === s.student_id ? "Exporting…" : "Export PDF"}
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};

export default StudentsQr;