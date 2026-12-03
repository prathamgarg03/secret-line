'use client';

import { AnimatePresence, motion } from 'motion/react';
import { ArrowDown, Loader2, Search } from 'lucide-react';
import type { Message } from '@/types/Message';
import { MESSAGES_PAGE_SIZE } from '@/types/Message';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { DeleteAlert } from '@/components/DeleteAlert';
import { ease, softSpring, spring } from '@/lib/motion';

const relative = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
const fullDate = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeStyle: 'short' });

function timeAgo(date: Date) {
    const seconds = Math.round((date.getTime() - Date.now()) / 1000);
    const units: [Intl.RelativeTimeFormatUnit, number][] = [
        ['year', 31536000],
        ['month', 2592000],
        ['week', 604800],
        ['day', 86400],
        ['hour', 3600],
        ['minute', 60],
    ];
    for (const [unit, size] of units) {
        if (Math.abs(seconds) >= size) return relative.format(Math.round(seconds / size), unit);
    }
    return 'Just now';
}

type MessageListProps = {
    /** The pages loaded so far, already filtered and sorted by the server. */
    messages: Message[];
    /** Messages in the whole inbox; null until the first page arrives. */
    total: number | null;
    /** A fresh first page is loading (initial load, search, sort or refresh). */
    isLoading: boolean;
    hasMore: boolean;
    isLoadingMore: boolean;
    onLoadMore: () => void;
    query: string;
    onQueryChange: (query: string) => void;
    newestFirst: boolean;
    onToggleOrder: () => void;
    onMessageDelete: (messageId: string) => void;
    emptyState: React.ReactNode;
};

export function MessageList({
    messages,
    total,
    isLoading,
    hasMore,
    isLoadingMore,
    onLoadMore,
    query,
    onQueryChange,
    newestFirst,
    onToggleOrder,
    onMessageDelete,
    emptyState,
}: MessageListProps) {
    if (total === null) {
        return (
            <div className="grid gap-3 md:grid-cols-2">
                {Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="space-y-3 rounded-2xl border bg-card p-5">
                        <Skeleton className="h-4 w-full bg-zinc-100" />
                        <Skeleton className="h-4 w-2/3 bg-zinc-100" />
                        <Skeleton className="mt-4 h-3 w-20 bg-zinc-100" />
                    </div>
                ))}
            </div>
        );
    }

    if (total === 0) return <>{emptyState}</>;

    return (
        <div>
            <div className="mb-4 flex items-center gap-2">
                <div className="relative flex-1 sm:max-w-xs">
                    <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-zinc-400" />
                    <Input
                        type="search"
                        placeholder="Search notes"
                        aria-label="Search notes"
                        value={query}
                        onChange={(e) => onQueryChange(e.target.value)}
                        className="h-10 pl-10 text-sm"
                    />
                </div>
                <Button
                    variant="ghost"
                    onClick={onToggleOrder}
                    className="ml-auto"
                    aria-label={newestFirst ? 'Sorted newest first. Switch to oldest first' : 'Sorted oldest first. Switch to newest first'}
                >
                    <motion.span animate={{ rotate: newestFirst ? 0 : 180 }} transition={spring} className="flex">
                        <ArrowDown />
                    </motion.span>
                    <span className="hidden sm:inline">{newestFirst ? 'Newest' : 'Oldest'}</span>
                </Button>
            </div>

            <AnimatePresence mode="wait" initial={false}>
                {messages.length === 0 && !isLoading && query.trim() ? (
                    <motion.p
                        key="no-results"
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        className="py-16 text-center text-sm text-muted-foreground"
                    >
                        Nothing matches “{query}”.
                    </motion.p>
                ) : (
                    <motion.ul
                        key="list"
                        className="grid gap-3 transition-opacity duration-200 md:grid-cols-2"
                        style={{ opacity: isLoading ? 0.55 : 1 }}
                        aria-busy={isLoading}
                        initial={false}
                    >
                        <AnimatePresence initial={false} mode="popLayout">
                            {messages.map((message, i) => {
                                const created = new Date(message.createdAt);
                                return (
                                    <motion.li
                                        key={String(message._id)}
                                        layout
                                        // Entrance runs in CSS (starts at first paint, even before
                                        // hydration); motion keeps layout, hover and exit.
                                        style={{
                                            '--enter-y': '10px',
                                            '--enter-delay': `${Math.min(i % MESSAGES_PAGE_SIZE, 8) * 0.04}s`,
                                        } as React.CSSProperties}
                                        exit={{
                                            opacity: 0,
                                            scale: 0.94,
                                            filter: 'blur(6px)',
                                            transition: { duration: 0.25, ease },
                                        }}
                                        transition={softSpring}
                                        whileHover={{ y: -2 }}
                                        className="animate-enter group flex flex-col justify-between gap-5 rounded-2xl border bg-card p-5 shadow-[var(--shadow-hairline)] transition-shadow duration-300 hover:shadow-[var(--shadow-soft)]"
                                    >
                                        <p className="text-[15px] leading-relaxed break-words whitespace-pre-wrap">
                                            {message.content}
                                        </p>
                                        <div className="flex h-7 items-center justify-between">
                                            <Tooltip>
                                                <TooltipTrigger asChild>
                                                    <time
                                                        dateTime={created.toISOString()}
                                                        // Relative time can tick over between server render and hydration.
                                                        suppressHydrationWarning
                                                        tabIndex={0}
                                                        className="rounded text-xs text-muted-foreground focus-visible:outline-hidden focus-visible:ring-4 focus-visible:ring-iris/15"
                                                    >
                                                        {timeAgo(created)}
                                                    </time>
                                                </TooltipTrigger>
                                                <TooltipContent>{fullDate.format(created)}</TooltipContent>
                                            </Tooltip>
                                            <div className="-mr-1.5 transition-opacity duration-200 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                                                <DeleteAlert message={message} onMessageDelete={onMessageDelete} />
                                            </div>
                                        </div>
                                    </motion.li>
                                );
                            })}
                        </AnimatePresence>
                    </motion.ul>
                )}
            </AnimatePresence>

            {hasMore && (
                <div className="mt-8 flex justify-center">
                    <Button variant="outline" onClick={onLoadMore} disabled={isLoadingMore || isLoading} aria-busy={isLoadingMore}>
                        {isLoadingMore && <Loader2 className="animate-spin" />}
                        {isLoadingMore ? 'Loading' : 'Load more'}
                    </Button>
                </div>
            )}
        </div>
    );
}
