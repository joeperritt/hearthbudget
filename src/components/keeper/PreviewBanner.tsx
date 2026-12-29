import { useAuth } from '@/hooks/useAuth';

/** Slim bar shown on every screen while the admin is viewing the app as someone else. */
export function PreviewBanner() {
  const { preview, stopPreview } = useAuth();
  if (!preview) return null;
  return (
    <div role="status" data-testid="preview-banner"
      className="fixed top-0 inset-x-0 z-[100] bg-foreground text-background text-xs font-medium pointer-events-auto"
      style={{ paddingTop: 'env(safe-area-inset-top)' }}>
      <div className="h-7 flex items-center justify-center gap-1.5">
        <span>Viewing as {preview.name}</span>
        <span aria-hidden>·</span>
        <button type="button" onClick={stopPreview} className="underline underline-offset-2 font-semibold px-1 -mx-1 h-7">Exit</button>
      </div>
    </div>
  );
}
