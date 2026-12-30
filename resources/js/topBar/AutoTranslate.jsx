import { useEffect } from "react";
import { fr, useLanguage } from "./LanguageContext";

// French translations for text that isn't already in LanguageContext
const extraFr = {
  Matiere: "Matière",
  Matieres: "Matières",
  "Add Niveau": "Ajouter un niveau",
  Avrage: "Moyenne",

  // Login page
  "Welcome back.": "Bienvenue.",
  "Sign in to continue": "Connectez-vous pour continuer",
  Username: "Nom d'utilisateur",
  Password: "Mot de passe",
  Login: "Connexion",
  "Invalid Credentials!": "Identifiants incorrects !",
  "Something went wrong. Please try again!":
    "Une erreur est survenue. Veuillez réessayer !",
};

// English translations
const en = {
  Niveaux: "Levels",
  Niveau: "Level",
  Matiere: "Subject",
  Matieres: "Subjects",
  "Add Niveau": "Add Level",
  Avrage: "Average",
  Enregistrer: "Save",
  "Mois bloqués par secrétaire": "Blocked months per secretary",
  "Les mois de septembre jusqu'au mois choisi ne pourront plus être modifiés par les secrétaires restreintes.":
    "Months from September up to the selected month can no longer be edited by restricted secretaries.",

  // Login page
  "Mot de passe oublié ?": "Forgot password?",

  // Teacher pages (written in French)
  "Une erreur est survenue. Veuillez réessayer.": "Something went wrong. Please try again.",
  "Impossible de charger votre profil.": "Could not load your profile.",
  "(optionnel)": "(optional)",
  "ESPACE ENSEIGNANT": "TEACHER AREA",
  "ESPACE ENSEIGNANT / ARCHIVES": "TEACHER AREA / ARCHIVES",

  // Account page
  "Mon compte": "My account",
  "Gérez vos identifiants, votre email et votre mot de passe.": "Manage your login details, email and password.",
  PROFIL: "PROFILE",
  "Identifiants et email": "Login details and email",
  "NOM D'UTILISATEUR ET EMAIL DE RÉCUPÉRATION": "USERNAME AND RECOVERY EMAIL",
  "Nom d'utilisateur": "Username",
  "exemple@email.com": "example@email.com",
  "Utilisé pour récupérer votre mot de passe.": "Used to recover your password.",
  "Mot de passe actuel": "Current password",
  "Requis pour changer le nom d'utilisateur ou modifier un email existant.":
    "Required to change your username or an existing email.",
  Enregistrement: "Saving",
  "SÉCURITÉ": "SECURITY",
  "Changer le mot de passe": "Change password",
  "MINIMUM 6 CARACTÈRES": "AT LEAST 6 CHARACTERS",
  "Nouveau mot de passe": "New password",
  "Confirmer le nouveau mot de passe": "Confirm new password",
  Modification: "Updating",

  // Stats page
  Statistiques: "Statistics",
  "Rapport financier de l'année scolaire.": "Financial report for the school year.",
  "Chargement des données": "Loading data",
  "Veuillez patienter...": "Please wait...",
  "APERÇU": "OVERVIEW",
  "Statistiques mensuelles": "Monthly statistics",
  "ÉVOLUTION DES REVENUS ET DES EFFECTIFS": "REVENUE AND ENROLLMENT TRENDS",
  Mois: "Month",
  "Élèves": "Students",
  Nette: "Net",
  "RÉPARTITION": "BREAKDOWN",
  "Résumé par classe": "Summary by class",
  "DÉTAIL PAR MATIÈRE ET NIVEAU": "DETAILS BY SUBJECT AND LEVEL",
  "Matière": "Subject",
  "Aucune donnée": "No data",
  "Aucune classe à afficher pour le moment.": "No classes to show yet.",
  "TOTAL NETTE": "NET TOTAL",
  Septembre: "September", Octobre: "October", Novembre: "November", "Décembre": "December",
  Janvier: "January", "Février": "February", Mars: "March", Avril: "April",
  Mai: "May", Juin: "June", Juillet: "July", "Août": "August",

  // Students page
  "Registre académique des élèves affectés.": "Academic register of assigned students.",
  "RECHERCHE & FILTRAGE": "SEARCH & FILTERS",
  "Affiner les résultats": "Refine the results",
  CLASSE: "CLASS",
  MOIS: "MONTH",
  STATUT: "STATUS",
  RECHERCHER: "SEARCH",
  Toutes: "All",
  Tous: "All",
  "Payé": "Paid",
  "Impayé": "Unpaid",
  "Annulé": "Canceled",
  "Nom ou prénom...": "First or last name...",
  "LISTE DES INSCRIPTIONS": "ENROLLMENT LIST",
  "Élèves affectés": "Assigned students",
  "ÉLÈVES": "STUDENTS",
  Nom: "Last name",
  "Prénom": "First name",
  "Téléphone": "Phone",
  Statut: "Status",
  "Aucun élève trouvé": "No students found",
  "Modifiez les filtres pour afficher des résultats.": "Change the filters to show results.",

  // Email popup
  "Ajoutez votre email": "Add your email",
  "Cet email servira à récupérer votre mot de passe en cas d'oubli. C'est facultatif, vous pouvez aussi l'ajouter plus tard depuis « Account ».":
    "This email will be used to recover your password if you forget it. It's optional, and you can also add it later from \"Account\".",
  "Entrez une adresse email ou cliquez sur « Plus tard ».": "Enter an email address or click \"Later\".",
  "Plus tard": "Later",
};

// Translation dictionaries
const dictionaries = {
  en,
  fr: { ...fr, ...extraFr },
};

// Words that need a different translation inside page titles and buttons
const titleFr = {
  Create: "Nouvel",
  Update: "Modifier",
  Student: "Cartes des",
  Cards: "élèves",
};
const buttonFr = { Update: "Modifier" };

// HTML attributes that should also be translated
// ("value" is left out on purpose: translating it breaks the filters)
const ATTRIBUTES = ["placeholder", "title", "aria-label"];

// The sidebar already translates itself
const SKIP = "#app-sidebar, [data-no-translate]";

// Remembers the original of everything changed
// so you can switch between languages correctly
const memory = new WeakMap();

const translate = (node, slot, current, dictionary) => {
  const slots = memory.get(node) || {};
  const saved = slots[slot];

  // If React wrote something new, that becomes the original
  const original =
    saved && saved.shown === current ? saved.original : current;

  const key = original.trim().replace(/\s+/g, " ");

  const found = Object.prototype.hasOwnProperty.call(dictionary, key);

  const shown = found
    ? original.replace(original.trim(), () => dictionary[key])
    : original;

  slots[slot] = { original, shown };
  memory.set(node, slots);

  return shown;
};

const AutoTranslate = () => {
  const { lang } = useLanguage();

  useEffect(() => {
    const dictionary = dictionaries[lang];

    const translateText = (node) => {
      const parent = node.parentElement;

      if (!parent || parent.closest(`${SKIP}, script, style, textarea`)) {
        return;
      }

      let words = dictionary;
      if (lang === "fr" && parent.closest("h1")) {
        words = { ...dictionary, ...titleFr };
      } else if (lang === "fr" && parent.tagName === "BUTTON") {
        words = { ...dictionary, ...buttonFr };
      }

      const next = translate(node, "text", node.nodeValue, words);

      if (next === node.nodeValue) return;

      // Keep the submitted value of option unchanged
      if (parent.tagName === "OPTION" && !parent.hasAttribute("value")) {
        parent.setAttribute("value", node.nodeValue.trim());
      }

      node.nodeValue = next;
    };

    const translateAttribute = (element, name) => {
      if (!element.hasAttribute(name) || element.closest(SKIP)) {
        return;
      }

      const current = element.getAttribute(name);
      const next = translate(element, name, current, dictionary);

      if (next !== current) {
        element.setAttribute(name, next);
      }
    };

    const walk = (node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        translateText(node);
      }

      if (node.nodeType !== Node.ELEMENT_NODE) return;

      ATTRIBUTES.forEach((name) => translateAttribute(node, name));

      node.childNodes.forEach(walk);
    };

    // Translate confirm popups too
    const originalConfirm = window.confirm;
    window.confirm = (message) => {
      const key = String(message).trim().replace(/\s+/g, " ");
      return originalConfirm.call(window, dictionary[key] || message);
    };

    // Translate existing page content
    walk(document.body);

    // Translate whatever React adds or changes later
    const observer = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        if (mutation.type === "childList") {
          mutation.addedNodes.forEach(walk);
        } else if (mutation.type === "characterData") {
          translateText(mutation.target);
        } else {
          translateAttribute(mutation.target, mutation.attributeName);
        }
      });
    });

    observer.observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ATTRIBUTES,
    });

    return () => {
      observer.disconnect();
      window.confirm = originalConfirm;
    };
  }, [lang]);

  return null;
};

export default AutoTranslate;