import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { registerSW } from "./lib/registerSW";
import { watchForNewBuild } from "./lib/appUpdate";
import { captureReminderLink } from "./lib/reminderLink";
import { captureBriefLink } from "./lib/briefLink";
import { supabase } from "./integrations/supabase/client";
import { installPreviewGuard } from "./lib/previewGuard";

// After a new publish, an older cached page may ask for a file that no longer exists.
// Reload once so the freshly cached page and files are used.
window.addEventListener('vite:preloadError', (event) => {
  try {
    if (sessionStorage.getItem('perritt-reloaded-for-update')) return;
    sessionStorage.setItem('perritt-reloaded-for-update', '1');
  } catch { /* ignore */ }
  event.preventDefault();
  window.location.reload();
});
window.addEventListener('load', () => { setTimeout(() => { try { sessionStorage.removeItem('perritt-reloaded-for-update'); } catch { /* ignore */ } }, 10_000); });

captureReminderLink();
captureBriefLink();
installPreviewGuard(supabase);
createRoot(document.getElementById("root")!).render(<App />);
registerSW();
if (import.meta.env.PROD) watchForNewBuild();
