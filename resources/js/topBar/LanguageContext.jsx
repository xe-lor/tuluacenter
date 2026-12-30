import React, { createContext, useContext, useEffect, useState } from "react";

// English text is the key. Anything missing here simply shows in English.
export const fr = {
  // Sidebar
  Classes: "Classes", Levels: "Niveaux", Teachers: "Enseignants", Assistant: "Assistants",
  Subjects: "Matières", History: "Historique", Restricted: "Accès restreint",
  "Add Student": "Ajouter un élève", "All Students": "Tous les élèves",
  "Students Cards": "Cartes des élèves", Scanner: "Scanner", "Stats Page": "Statistiques",
  "Students Page": "Élèves", Account: "Compte", admin: "Administrateur",
  assistant: "Assistant", teacher: "Enseignant", Navigation: "Navigation",
  Logout: "Déconnexion", "Dark mode": "Mode sombre", On: "Activé", Off: "Désactivé",
  "Hide sidebar": "Masquer le menu", "Show sidebar": "Afficher le menu",
  "Open navigation": "Ouvrir le menu", "Close navigation": "Fermer le menu",

  // Settings menu
  Settings: "Paramètres", Language: "Langue", Appearance: "Apparence",
  Enabled: "Activé", Disabled: "Désactivé",

  // Common buttons
  Save: "Enregistrer", Cancel: "Annuler", Edit: "Modifier", Delete: "Supprimer", New: "Nouvel",

  // Admin pages
  "Academic Administration": "Administration académique", Administration: "Administration",
  Secretaries: "Secrétaires", Secretary: "Secrétaire",
  "Manage teacher accounts and credentials.": "Gérez les comptes et les identifiants des enseignants.",
  "Manage academic levels and their average values.": "Gérez les niveaux scolaires et leurs moyennes.",
  "Manage classes, teachers, levels and pricing.": "Gérez les classes, les enseignants, les niveaux et les tarifs.",
  "Manage assistant accounts and access.": "Gérez les comptes et les accès des assistants.",
  "Manage subjects and their academic information.": "Gérez les matières et leurs informations académiques.",
  "Follow the actions done by the secretaries.": "Suivez les actions effectuées par les secrétaires.",
  "Add Teacher": "Ajouter un enseignant", "Add Level": "Ajouter un niveau",
  "Add Class": "Ajouter une classe", "Add Assistant": "Ajouter un assistant",
  "Add Subject": "Ajouter une matière", "Add History": "Ajouter à l’historique",
  ID: "ID", Name: "Nom", Password: "Mot de passe", Actions: "Actions", Average: "Moyenne",
  Subject: "Matière", Teacher: "Enseignant", Level: "Niveau", Percentage: "Pourcentage",
  Price: "Prix", Filters: "Filtres", Action: "Action", Type: "Type", Date: "Date",
  Add: "Ajout", Create: "Création", Update: "Modification",

  // Restricted page
  "Blocked months per secretary": "Mois bloqués par secrétaire",
  "Months from September up to the selected month can no longer be edited by restricted secretaries.":
    "Les mois de septembre jusqu’au mois choisi ne pourront plus être modifiés par les secrétaires restreintes.",
  Restrict: "Restreindre", "Blocked months": "Mois bloqués", "No month blocked": "Aucun mois bloqué",

  // Headers
  "STUDENT REGISTRATION": "INSCRIPTION DES ÉLÈVES", "Student Management": "Gestion des élèves",
  "STUDENT MANAGEMENT": "GESTION DES ÉLÈVES", "Student.": "élève.", All: "Tous les",
  "Students.": "élèves.", "Student Cards": "Cartes des élèves",
  "Register a student, assign their academic level and subjects, then configure individual pricing.":
    "Inscrivez un élève, choisissez son niveau et ses matières, puis définissez les tarifs.",
  "Manage students, payments and monthly enrollment status.":
    "Gérez les élèves, les paiements et les inscriptions mensuelles.",
  "Edit the student's details, monthly payments and enrolled subjects.":
    "Modifiez les informations, les paiements et les matières de l'élève.",
  "Scan a student's QR code to check their enrollment and payment status.":
    "Scannez le code QR d'un élève pour vérifier son inscription et ses paiements.",
  "Student identification cards with secure QR access.": "Cartes d'identification avec accès QR sécurisé.",

  // Forms
  "Personal Details": "Informations personnelles", "Student information": "Informations de l'élève",
  "Student Information": "Informations de l'élève", "First name": "Prénom", "Last name": "Nom",
  "Last Name": "Nom", LastName: "Nom", "Parent name": "Nom du parent", "Parent Name": "Nom du parent",
  "Student phone": "Téléphone de l'élève", "Student Phone": "Téléphone de l'élève",
  "Parent phone": "Téléphone du parent", "Parent Phone": "Téléphone du parent",
  Group: "Groupe", "Group number": "Numéro de groupe", "Enter first name": "Saisir le prénom",
  "Enter last name": "Saisir le nom", "Enter parent name": "Saisir le nom du parent",
  "Registration date": "Date d'inscription", "Payment status": "Statut du paiement",
  "Payment Status": "Statut du paiement", "Payment Date": "Date de paiement",
  "Payment Month": "Mois de paiement", "Select Month": "Choisir un mois",
  Paid: "Payé", Unpaid: "Impayé", Payed: "Payé", Canceled: "Annulé",
  "Academic Setup": "Scolarité", "Classes & pricing": "Classes et tarifs",
  "Academic level": "Niveau scolaire", "Select a level": "Choisir un niveau",
  "Select a state": "Choisir un statut",
  "Select an academic level to display its available subjects.": "Choisissez un niveau pour afficher les matières.",
  "Base price:": "Prix de base :", Reduction: "Réduction", Final: "Total",
  "FINAL PRICE": "PRIX FINAL", "Start Date": "Date de début", Enroll: "Inscrire",
  "Apply to following months": "Appliquer aux mois suivants",
  PROFILE: "PROFIL", PAYMENTS: "PAIEMENTS", ENROLLMENT: "INSCRIPTION", MONTH: "MOIS",
  "Enrolled Classes": "Classes inscrites", "Add New Subjects": "Ajouter des matières",
  "Complete the information before registering the student.": "Complétez les informations avant d'inscrire l'élève.",
  "Review the information before updating the student.": "Vérifiez les informations avant la mise à jour.",
  "Creating...": "Création...", "Updating...": "Mise à jour...", "Update Student": "Mettre à jour",

  // Duplicate window
  "Registration / Verification": "Inscription / Vérification", Possible: "Doublon", "Duplicate.": "possible.",
  "A student with matching information has been found in the records.": "Un élève avec des informations similaires existe déjà.",
  "Similarity analysis": "Analyse de similarité",
  "Based on name, last name & subjects": "Selon le prénom, le nom et les matières",
  "Existing student": "Élève existant", "Student record #": "Dossier élève n°",
  "Registered subjects": "Matières inscrites", "Confirmation required": "Confirmation requise",
  "Do you want to register this student anyway?": "Voulez-vous quand même inscrire cet élève ?",
  "Cancel registration": "Annuler l'inscription", "Confirm registration": "Confirmer l'inscription",

  // Alerts
  "Access Restricted": "Accès restreint", "is locked.": "est bloqué.",
  "Something went wrong": "Une erreur est survenue", "Something went wrong.": "Une erreur est survenue.",
  Registration: "Inscription", "failed.": "échouée.", Student: "Élève", "not deleted.": "non supprimé.",
  Month: "Mois", "required.": "requis.", "Select a month first!": "Choisissez d'abord un mois !",
  "Missing selection": "Sélection manquante", "Failed to create student.": "Impossible de créer l'élève.",
  "Error deleting student": "Erreur lors de la suppression", "Update failed": "La mise à jour a échoué",

  // Student list
  "Students Number": "Nombre d'élèves", Attention: "Attention", "Payments due": "Paiements dus",
  critical: "critiques", Hide: "Masquer", Show: "Afficher", "Search student...": "Rechercher un élève...",
  "All months": "Tous les mois", "All subjects": "Toutes les matières", "All levels": "Tous les niveaux",
  Clear: "Effacer", Under: "Moins de", "unpaid months": "mois impayés", "+ unpaid months": "+ mois impayés",
  "Click a line to open it in the table": "Cliquez sur une ligne pour l'ouvrir dans le tableau",
  "No student matches these filters.": "Aucun élève ne correspond à ces filtres.",
  "No pending payments right now.": "Aucun paiement en attente.",
  class: "classe", classes: "classes", due: "à payer", month: "mois", months: "mois", unpaid: "impayé(s)",
  "Refine the list": "Affiner la liste", "Select a Month": "Choisir un mois",
  "Select a State": "Choisir un statut", "Select a Subject": "Choisir une matière",
  "Select a Level": "Choisir un niveau", "Select month": "Choisir un mois",
  payed: "payé", unpayed: "impayé", paye: "payé", impaye: "impayé",
  canceled: "annulé", annule: "annulé", "no data": "aucune donnée", unknown: "inconnu",
  Records: "Dossiers", "Student list": "Liste des élèves", "Export Data": "Exporter les données", State: "Statut",
  "Locked for your account:": "Bloqué pour votre compte :",
  ". Payments in these months can't be changed.": ". Les paiements de ces mois ne peuvent pas être modifiés.",
  "Cancel all": "Tout annuler", "Pay all": "Tout payer",
  "Are you sure you want to delete this student?": "Voulez-vous vraiment supprimer cet élève ?",
  "Confirm cancelling months from the selected month to june for all the classes!":
    "Confirmer l'annulation jusqu'à juin pour toutes les classes ?",
  "Confirm paying months from the selected month to June for all classes?":
    "Confirmer le paiement jusqu'à juin pour toutes les classes ?",
  "Confirm canceling months from the selected month to june!": "Confirmer l'annulation jusqu'à juin ?",

  // Scanner
  "IDENTIFICATION SYSTEM": "SYSTÈME D'IDENTIFICATION", "READY TO SCAN": "PRÊT À SCANNER",
  "START SCANNER": "DÉMARRER",
  "Activate the camera and position the student's QR code inside the scanning frame.":
    "Activez la caméra et placez le code QR de l'élève dans le cadre.",
  "SCAN STUDENT IDENTIFICATION": "SCANNER LA CARTE DE L'ÉLÈVE",
  "Position the student's QR code inside the scanning frame": "Placez le code QR de l'élève dans le cadre",
  "CANCEL SCANNING": "ANNULER", "LOADING STUDENT DATA...": "CHARGEMENT...",
  "STUDENT RECORD": "DOSSIER ÉLÈVE", "GLOBAL STATUS": "STATUT GLOBAL", "NO IMAGE": "PAS D'IMAGE",
  Payments: "Paiements", "ENROLLED CLASSES": "CLASSES INSCRITES", "SCAN NEXT STUDENT": "ÉLÈVE SUIVANT",

  // Cards
  Cards: "Cartes", "Student identification": "Identification des élèves",
  "Search by name or ID": "Rechercher par nom ou ID", "Clear filters": "Effacer les filtres",
  of: "sur", students: "élèves",
  "No students match these filters. Try a different name or clear the filters.":
    "Aucun élève trouvé. Essayez un autre nom ou effacez les filtres.",
  "Enrollment date": "Date d'inscription", "Student Identification": "Carte d'élève",
  "Export PDF": "Exporter en PDF", "Exporting…": "Exportation…",
};

// "September to October", "September to November", and so on
Object.entries({
  October: "octobre", November: "novembre", December: "décembre", January: "janvier",
  February: "février", March: "mars", April: "avril", May: "mai", June: "juin", July: "juillet",
}).forEach(([en, month]) => {
  fr[`September to ${en}`] = `De septembre à ${month}`;
});

// Month names and the sentences that contain them
Object.entries({
  January: "Janvier", February: "Février", March: "Mars", April: "Avril",
  May: "Mai", June: "Juin", July: "Juillet", August: "Août",
  September: "Septembre", October: "Octobre", November: "Novembre", December: "Décembre",
}).forEach(([en, month]) => {
  const m = month.toLowerCase();
  fr[en] = month;
  fr[`Registrations in ${en} are locked for your account. Please choose another date.`] =
    `Les inscriptions de ${m} sont bloquées pour votre compte. Choisissez une autre date.`;
  fr[`Confirm payment update for ${en} ?`] = `Confirmer la mise à jour du paiement de ${m} ?`;
});

const LanguageContext = createContext(null);

export const LanguageProvider = ({ children }) => {
  const [lang, setLang] = useState(() => localStorage.getItem("lang") || "en");

  useEffect(() => {
    localStorage.setItem("lang", lang);
    document.documentElement.lang = lang;
  }, [lang]);

  const t = (text) => (lang === "fr" && fr[text]) || text;

  return (
    <LanguageContext.Provider value={{ lang, setLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => useContext(LanguageContext);