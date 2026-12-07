'use client';

import { Toaster as SonnerToaster } from 'sonner';

// Notifications run on sonner — the library shadcn's toast is built on — for polished stacking,
// swipe-to-dismiss, and enter/exit motion we'd otherwise hand-roll. The app keeps one import
// surface (`import { toast } from '@/app/_ui/toast'`) by re-exporting sonner's imperative API, so
// call sites (toast / toast.success / toast.error) are unchanged.
export { toast } from 'sonner';

// Styled with the site's own tokens instead of a `theme` prop: bg-background, the neutral/emerald
// ramp, and borders all flip on html.light already, so one set of classes matches both themes.
// `unstyled` drops sonner's default surface but keeps its positioning and motion; `!` on the
// per-type borders wins over the base border regardless of stylesheet order.
export function Toaster() {
  return (
    <SonnerToaster
      position="bottom-right"
      gap={8}
      offset={16}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            'w-full flex items-start gap-2.5 rounded-lg border border-neutral-700 bg-background px-3.5 py-2.5 mono text-xs text-neutral-200 shadow-[0_10px_34px_-10px_rgba(0,0,0,0.55)]',
          title: 'font-normal leading-snug',
          description: 'mono text-[11px] text-neutral-400 mt-0.5',
          icon: 'shrink-0 mt-px flex items-center',
          success: '!border-emerald-400/40',
          error: '!border-red-400/50',
          closeButton:
            'focus-ring rounded border border-neutral-700 bg-background text-neutral-400 hover:text-neutral-200 transition',
        },
      }}
    />
  );
}
