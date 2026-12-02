'use client';

import { useEffect, useRef, useState } from 'react';
import { usernameValidation } from '@/schemas/signUpSchema';
import { createUsernameChecker, IDLE, type UsernameState } from '@/lib/usernameChecker';

function validate(username: string) {
    const result = usernameValidation.safeParse(username);
    return result.success ? null : result.error.issues.map((issue) => issue.message).join(', ');
}

async function check(username: string, signal: AbortSignal) {
    const response = await fetch('/api/check-username-unique', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ username }),
        signal,
    });
    const data = await response.json().catch(() => ({}));
    if (response.ok) return { available: true, message: data.message ?? 'Username is unique' };
    if (response.status === 400) return { available: false, message: data.message ?? 'Username is already taken' };
    throw new Error('Couldn’t check that username. Try again.');
}

/**
 * Live username availability. Call `onInput` from the field's onChange; render `state`
 * with <UsernameStatus />. Invalid and recently checked names answer instantly.
 */
export function useUsernameAvailability(ownUsername?: string) {
    const [state, setState] = useState<UsernameState>(IDLE);
    const checker = useRef<ReturnType<typeof createUsernameChecker> | null>(null);

    useEffect(() => {
        const instance = createUsernameChecker({ check, validate, onChange: setState, ownUsername });
        checker.current = instance;
        return () => instance.dispose();
    }, [ownUsername]);

    return { state, onInput: (value: string) => checker.current?.input(value) };
}
