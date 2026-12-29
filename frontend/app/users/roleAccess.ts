export const isSuperAdmin = (name?: string) =>
  (name ?? "").trim().toLowerCase().replace(/[\s_-]+/g, "") === "superadmin";
