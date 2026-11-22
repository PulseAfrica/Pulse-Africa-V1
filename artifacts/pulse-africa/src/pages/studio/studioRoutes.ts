export const STUDIO_ROLES = [
  "Administrateur",
  "Éditeur",
  "Journaliste",
  "Modérateur",
] as const;

export type StudioRole = (typeof STUDIO_ROLES)[number];

type StudioSection = {
  key: string;
  label: string;
  path: string;
  roles: readonly StudioRole[];
};

export const STUDIO_SECTIONS = [
  {
    key: "dashboard",
    label: "Tableau de bord",
    path: "/",
    roles: STUDIO_ROLES,
  },
  {
    key: "articles",
    label: "Articles",
    path: "/articles",
    roles: ["Administrateur", "Éditeur", "Journaliste"],
  },
  {
    key: "videos",
    label: "Vidéos",
    path: "/videos",
    roles: ["Administrateur", "Éditeur", "Journaliste"],
  },
  {
    key: "live",
    label: "Live",
    path: "/live",
    roles: ["Administrateur", "Éditeur"],
  },
  {
    key: "shows",
    label: "Émissions",
    path: "/emissions",
    roles: ["Administrateur", "Éditeur"],
  },
  {
    key: "users",
    label: "Utilisateurs",
    path: "/utilisateurs",
    roles: ["Administrateur"],
  },
  {
    key: "comments",
    label: "Commentaires",
    path: "/commentaires",
    roles: ["Administrateur", "Modérateur"],
  },
  {
    key: "moderation",
    label: "Modération",
    path: "/moderation",
    roles: ["Administrateur", "Modérateur"],
  },
  {
    key: "analytics",
    label: "Analytics",
    path: "/analytics",
    roles: ["Administrateur", "Éditeur"],
  },
  {
    key: "monetization",
    label: "Monétisation",
    path: "/monetisation",
    roles: ["Administrateur"],
  },
  {
    key: "settings",
    label: "Paramètres",
    path: "/parametres",
    roles: ["Administrateur"],
  },
  {
    key: "security",
    label: "Sécurité",
    path: "/securite",
    roles: ["Administrateur"],
  },
] as const satisfies readonly StudioSection[];

export type StudioSectionKey = (typeof STUDIO_SECTIONS)[number]["key"];
