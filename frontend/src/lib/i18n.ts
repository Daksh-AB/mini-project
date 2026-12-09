export type Lang = "en" | "hi" | "es";

export const LANG_LABELS: Record<Lang, string> = {
  en: "English",
  hi: "हिन्दी (Hindi)",
  es: "Español",
};

export const NAV_TRANSLATIONS: Record<Lang, Record<string, string>> = {
  en: {
    "/dashboard": "Dashboard",
    "/employees": "Employees",
    "/tasks": "Tasks",
    "/allocation": "Allocation",
    "/reallocation": "Reallocation",
    "/disturbances": "Disturbances",
    "/predictions": "ML Predictions",
    "/reports": "Reports",
    "/analytics": "Analytics",
    "/users": "Users & Audit",
  },
  hi: {
    "/dashboard": "डैशबोर्ड",
    "/employees": "कर्मचारी",
    "/tasks": "कार्य",
    "/allocation": "आवंटन",
    "/reallocation": "पुनः आवंटन",
    "/disturbances": "व्यवधान",
    "/predictions": "ML पूर्वानुमान",
    "/reports": "रिपोर्ट",
    "/analytics": "विश्लेषण",
    "/users": "उपयोगकर्ता और ऑडिट",
  },
  es: {
    "/dashboard": "Panel",
    "/employees": "Empleados",
    "/tasks": "Tareas",
    "/allocation": "Asignación",
    "/reallocation": "Reasignación",
    "/disturbances": "Incidencias",
    "/predictions": "Predicciones ML",
    "/reports": "Reportes",
    "/analytics": "Analítica",
    "/users": "Usuarios y Auditoría",
  },
};
