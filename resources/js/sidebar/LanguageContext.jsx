import React, { createContext, useContext, useEffect, useState } from "react";

// English text is the key. Anything missing here simply shows in English.
export const fr = {
  // Sidebar
  Classes: "Classes",
  Levels: "Niveaux",
  Teachers: "Enseignants",
  Assistant: "Assistants",
  Subjects: "Matières",
  History: "Historique",
  Restricted: "Accès restreint",
  "Add Student": "Ajouter un élève",
  "All Students": "Tous les élèves",
  "Students Cards": "Cartes des élèves",
  Scanner: "Scanner",
  "Stats Page": "Statistiques",
  "Students Page": "Élèves",
  Account: "Compte",
  admin: "Administrateur",
  assistant: "Assistant",
  teacher: "Enseignant",
  Navigation: "Navigation",
  Logout: "Déconnexion",
  "Dark mode": "Mode sombre",
  On: "Activé",
  Off: "Désactivé",
  "Hide sidebar": "Masquer le menu",
  "Show sidebar": "Afficher le menu",
  "Open navigation": "Ouvrir le menu",
  "Close navigation": "Fermer le menu",

  // Common buttons for your pages
  Save: "Enregistrer",
  Cancel: "Annuler",
  Edit: "Modifier",
  Delete: "Supprimer",

  // Admin pages
  "Academic Administration": "Administration académique",
  Administration: "Administration",
  Secretaries: "Secrétaires",
  Secretary: "Secrétaire",
  "Manage teacher accounts and credentials.": "Gérez les comptes et les identifiants des enseignants.",
  "Manage academic levels and their average values.": "Gérez les niveaux scolaires et leurs moyennes.",
  "Manage classes, teachers, levels and pricing.": "Gérez les classes, les enseignants, les niveaux et les tarifs.",
  "Manage assistant accounts and access.": "Gérez les comptes et les accès des assistants.",
  "Manage subjects and their academic information.": "Gérez les matières et leurs informations académiques.",
  "Follow the actions done by the secretaries.": "Suivez les actions effectuées par les secrétaires.",
  "Add Teacher": "Ajouter un enseignant",
  "Add Level": "Ajouter un niveau",
  "Add Class": "Ajouter une classe",
  "Add Assistant": "Ajouter un assistant",
  "Add Subject": "Ajouter une matière",
  "Add History": "Ajouter à l’historique",
  ID: "ID",
  Name: "Nom",
  Password: "Mot de passe",
  Actions: "Actions",
  Average: "Moyenne",
  Subject: "Matière",
  Teacher: "Enseignant",
  Level: "Niveau",
  Percentage: "Pourcentage",
  Price: "Prix",
  Filters: "Filtres",
  Action: "Action",
  Type: "Type",
  Date: "Date",
  Add: "Ajout",
  Create: "Création",
  Update: "Modification",

  // Restricted page
  "Blocked months per secretary": "Mois bloqués par secrétaire",
  "Months from September up to the selected month can no longer be edited by restricted secretaries.":
    "Les mois de septembre jusqu’au mois choisi ne pourront plus être modifiés par les secrétaires restreintes.",
  Restrict: "Restreindre",
  "Blocked months": "Mois bloqués",
  "No month blocked": "Aucun mois bloqué",
};

// "September to October", "September to November", and so on
Object.entries({
  October: "octobre",
  November: "novembre",
  December: "décembre",
  January: "janvier",
  February: "février",
  March: "mars",
  April: "avril",
  May: "mai",
  June: "juin",
  July: "juillet",
}).forEach(([en, month]) => {
  fr[`September to ${en}`] = `De septembre à ${month}`;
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