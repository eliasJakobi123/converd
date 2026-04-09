import {
  AGENT_BRANDING_DEFAULTS,
  buildWelcomePromptSubjectFromBranding,
  resolveWelcomeExamplePromptsForPreview,
  type AgentBrandingState,
} from "@/lib/agent-branding";
import { resolveAgentLogoDataUrl, type ConverdUserData } from "@/lib/user-data";

/**
 * Branding for dashboard widget previews — always derived from a `/api/user-data` snapshot
 * so we never flash another tab’s / stale session-cache `loadBranding()` before hydration.
 */
export function widgetBrandingFromUserData(d: ConverdUserData): AgentBrandingState {
  const base: AgentBrandingState = {
    ...AGENT_BRANDING_DEFAULTS,
    ...d.branding,
    logoDataUrl: resolveAgentLogoDataUrl(d),
    showNameWhenCollapsed: false,
  };
  const companyHint =
    (d.profile?.companyName ?? "").trim() ||
    (d.siteKnowledge?.companyName ?? "").trim();
  const subject = buildWelcomePromptSubjectFromBranding(base, companyHint);
  return {
    ...base,
    welcomeExamplePrompts: resolveWelcomeExamplePromptsForPreview(
      base.welcomeExamplePrompts,
      subject,
    ),
  };
}
