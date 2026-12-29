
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
};

// Translation dictionaries
const dictionaries = {
  en,
  fr: { ...fr, ...extraFr },
};

// HTML attributes that should also be translated
const ATTRIBUTES = [
  "placeholder",
  "title",
  "aria-label",
  "value",
];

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
    saved && saved.shown === current
      ? saved.original
      : current;

  const key = original.trim().replace(/\s+/g, " ");

  const found = Object.prototype.hasOwnProperty.call(
    dictionary,
    key
  );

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

      if (
        !parent ||
        parent.closest(`${SKIP}, script, style, textarea`)
      ) {
        return;
      }

      const next = translate(
        node,
        "text",
        node.nodeValue,
        dictionary
      );

      if (next === node.nodeValue) return;

      // Keep the submitted value of option unchanged
      if (
        parent.tagName === "OPTION" &&
        !parent.hasAttribute("value")
      ) {
        parent.setAttribute("value", node.nodeValue.trim());
      }

      node.nodeValue = next;
    };

    const translateAttribute = (element, name) => {
      if (
        !element.hasAttribute(name) ||
        element.closest(SKIP)
      ) {
        return;
      }

      const current = element.getAttribute(name);

      const next = translate(
        element,
        name,
        current,
        dictionary
      );

      if (next !== current) {
        element.setAttribute(name, next);
      }
    };

    const walk = (node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        translateText(node);
      }

      if (node.nodeType !== Node.ELEMENT_NODE) return;

      ATTRIBUTES.forEach((name) =>
        translateAttribute(node, name)
      );

      node.childNodes.forEach(walk);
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
          translateAttribute(
            mutation.target,
            mutation.attributeName
          );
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

    return () => observer.disconnect();
  }, [lang]);

  return null;
};

export default AutoTranslate;
