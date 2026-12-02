import { Suspense } from 'react';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { getServerSession, type User } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/options';
import dbConnect from '@/lib/dbConnect';
import { getMessagesPage } from '@/lib/messages';
import UserModel from '@/model/User';
import { Skeleton } from '@/components/ui/skeleton';
import { Dashboard } from './Dashboard';

// The session, first page of notes and settings load on the server and stream in the
// same response as the page shell. Previously the browser had to download the JS,
// fetch the session, and only then request notes and settings (three round trips).
export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <DashboardWithData />
    </Suspense>
  );
}

async function DashboardWithData() {
  const [session] = await Promise.all([getServerSession(authOptions), dbConnect()]);
  const user = session?.user as User | undefined;
  if (!user?._id || !user.username) redirect('/sign-in');

  const [page, settings, requestHeaders] = await Promise.all([
    getMessagesPage(user._id),
    UserModel.findById(user._id, { isAcceptingMessage: 1 }).lean(),
    headers(),
  ]);
  if (!settings) redirect('/sign-in');

  const host = requestHeaders.get('x-forwarded-host') ?? requestHeaders.get('host');
  const protocol = requestHeaders.get('x-forwarded-proto') ?? 'http';

  return (
    <Dashboard
      username={user.username}
      profileUrl={`${protocol}://${host}/u/${user.username}`}
      initialPage={page}
      initialAcceptMessage={settings.isAcceptingMessage}
    />
  );
}

function DashboardSkeleton() {
  return (
    <div className="container max-w-4xl pt-12 pb-16 sm:pt-16" aria-busy="true" aria-label="Loading your inbox">
      <Skeleton className="h-9 w-32 bg-zinc-100" />
      <Skeleton className="mt-2.5 h-5 w-28 bg-zinc-100" />
      <Skeleton className="mt-10 h-[146px] w-full rounded-2xl bg-zinc-100" />
      <Skeleton className="mt-14 h-6 w-24 bg-zinc-100" />
      <div className="mt-5 grid gap-3 md:grid-cols-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-32 rounded-2xl bg-zinc-100" />
        ))}
      </div>
    </div>
  );
}
