/**
 * Dispatched from the dashboard when the user switches or adds an organization.
 * Prefer this over `converd:branding-updated` for refetching org-scoped UI — branding
 * events also fire on every save and would overwrite unsaved work on other pages.
 */
export const CONVERD_ACTIVE_ORG_CHANGED_EVENT = "converd:active-org-changed";
