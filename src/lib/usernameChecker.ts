// Framework-free core of the live "is this username free?" line, so its timing can be
// exercised outside React. The hook in src/hooks/useUsernameAvailability.ts wraps it.

export type UsernameState = { checking: boolean; message: string; available: boolean };

type CheckResult = { available: boolean; message: string };

type Options = {
    /** Asks the server. Must reject (e.g. AbortError) when `signal` aborts. */
    check: (username: string, signal: AbortSignal) => Promise<CheckResult>;
    /** Same rules the server applies; returns an error message or null if valid. */
    validate: (username: string) => string | null;
    onChange: (state: UsernameState) => void;
    /** Pause after the last keystroke before asking the server. */
    debounceMs?: number;
    /** How long a server answer is reused for the same name. */
    cacheMs?: number;
    /** The signed-in user's own name, answered locally (profile page). */
    ownUsername?: string;
};

export const IDLE: UsernameState = { checking: false, message: '', available: false };

export function createUsernameChecker({
    check,
    validate,
    onChange,
    debounceMs = 200,
    cacheMs = 30_000,
    ownUsername,
}: Options) {
    const cache = new Map<string, { result: CheckResult; at: number }>();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let inflight: AbortController | undefined;
    let latest = '';

    const settle = (username: string, result: CheckResult) => {
        if (username === latest) onChange({ checking: false, ...result });
    };

    async function ask(username: string) {
        inflight?.abort();
        const controller = (inflight = new AbortController());
        onChange({ ...IDLE, checking: true });
        try {
            const result = await check(username, controller.signal);
            cache.set(username, { result, at: Date.now() });
            settle(username, result);
        } catch (error) {
            if (controller.signal.aborted) return; // superseded by newer input
            settle(username, { available: false, message: (error as Error).message || 'Couldn’t check that username. Try again.' });
        }
    }

    return {
        input(value: string) {
            const username = value;
            latest = username;
            clearTimeout(timer);
            inflight?.abort();

            if (!username) return onChange(IDLE);
            if (ownUsername && username === ownUsername) {
                return onChange({ checking: false, available: false, message: 'That’s already your username' });
            }
            // Invalid names never reach the server; answer instantly with the same message.
            const invalid = validate(username);
            if (invalid) return onChange({ checking: false, available: false, message: invalid });

            const hit = cache.get(username);
            if (hit && Date.now() - hit.at < cacheMs) return settle(username, hit.result);

            onChange(IDLE);
            timer = setTimeout(() => ask(username), debounceMs);
        },
        dispose() {
            clearTimeout(timer);
            inflight?.abort();
        },
    };
}
