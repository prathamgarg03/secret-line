/**
 * Soft fade + lift on every route change (used from template.tsx files). Templates
 * remount on navigation, so the CSS animation replays each time; being CSS, it also
 * starts at first paint rather than after hydration.
 */
export function PageTransition({ children }: { children: React.ReactNode }) {
    return (
        <div
            className="animate-enter"
            style={{ '--enter-duration': '0.45s', '--enter-y': '6px', '--enter-blur': '4px' } as React.CSSProperties}
        >
            {children}
        </div>
    );
}
