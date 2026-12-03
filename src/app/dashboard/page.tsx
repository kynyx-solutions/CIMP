import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { verifySession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import Navbar from '@/components/Navbar';
import StageBadge from '@/components/StageBadge';
import DashboardTasks, { officeCards } from '@/components/DashboardTasks';
import TaskMenu from '@/components/TaskMenu';
import KpiCards from '@/components/KpiCards';
import DashboardHero, { type HeroAction, type HeroChip } from '@/components/DashboardHero';
import DashboardFx from '@/components/DashboardFx';
import CeoDashboard from '@/components/ceo/CeoDashboard';
import Link from 'next/link';
import {
  PIPELINE, STAGES, ROLE_ICONS, ROLE_LABELS, APPROVAL_RANK, isOfficeRole, canViewApplicants,
  stageEnteredAt, daysSince, daysLabel, progressStage, type Stage,
} from '@/lib/workflow';

async function getUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get('incubator_token')?.value;
  if (!token) return null;
  return verifySession(token);
}

export const metadata: Metadata = { title: "Dashboard", robots: { index: false } };

export default async function DashboardPage() {
  const user = await getUser();
  
  if (!user) redirect('/login');
  if (user.role === 'mentor') redirect('/mentor');

  const isCEO = user.role === 'ceo';
  // Any office role gets the office dashboard (stats, activity).
  const isManager = isOfficeRole(user.role);

  let applications: any[] = [];
  let stageCounts: Record<string, number> = {};
  let recentActivity: any[] = [];

  // Office: applications waiting on *my* stage, oldest first (PRD RBAC-3)
  let myQueue: { id: string; startupName: string; stage: string; days: number }[] = [];
  const myRank = APPROVAL_RANK[user.role];

  if (user.role === 'incubatee') {
    applications = await prisma.application.findMany({
      where: { userId: user.userId }, orderBy: { createdAt: 'desc' },
      include: { steps: { orderBy: { at: 'asc' } } },
    });
  } else if (canViewApplicants(user.role)) {
    if (myRank) {
      const myStages = (Object.keys(STAGES) as Stage[]).filter(s => STAGES[s].requiredRank === myRank);
      const waiting = await prisma.application.findMany({
        where: { stage: { in: myStages } },
        include: { steps: { orderBy: { at: 'asc' } } },
      });
      myQueue = waiting
        .map(a => ({ id: a.id, startupName: a.startupName, stage: a.stage, days: daysSince(stageEnteredAt(a)) }))
        .sort((a, b) => b.days - a.days);
    }
    const [byStage, allApps] = await Promise.all([
      prisma.application.groupBy({ by: ['stage'], _count: { _all: true } }),
      prisma.application.findMany({ orderBy: { createdAt: 'desc' }, take: 6 }),
    ]);
    for (const s of byStage) stageCounts[s.stage] = s._count._all;
    applications = allApps;

    // Recent activity
    recentActivity = await prisma.activity.findMany({
      where: { applicationId: { in: applications.map((a: any) => a.id) } },
      orderBy: { createdAt: 'desc' }, take: 8,
    });
  }

  const serialized = applications.map((a: any) => ({
    ...a, _id: a.id, createdAt: a.createdAt?.toISOString(), updatedAt: a.updatedAt?.toISOString(),
  }));
  const serializedActivity = recentActivity.map((a: any) => ({
    ...a, _id: a.id, createdAt: a.createdAt?.toISOString(),
  }));

  if (isCEO) {
    return (
      <div className="min-h-screen bg-[#F7F8F5]">
        <Navbar user={user} />
        <CeoDashboard user={user} stageCounts={stageCounts} queue={myQueue} todo={await officeCards(user)} />
      </div>
    );
  }

  // Banner figures and quick actions for this role
  const openStages = [...PIPELINE.filter(st => st !== 'ceo_approved'), 'returned'];
  const inReview = openStages.reduce((n, st) => n + (stageCounts[st] ?? 0), 0);
  const myApp = user.role === 'incubatee' ? serialized[0] : null;
  const heroChips: HeroChip[] = user.role === 'incubatee'
    ? (myApp ? [{ label: 'application stage', value: STAGES[myApp.stage as Stage]?.label ?? myApp.stage }] : [])
    : canViewApplicants(user.role)
      ? [
          { label: 'in review', value: inReview, href: '/approvals?filter=pending' },
          ...(myRank ? [{ label: 'waiting on you', value: myQueue.length, href: '/approvals?filter=queue', urgent: myQueue.length > 0 }] : []),
          { label: 'approved', value: stageCounts.ceo_approved ?? 0, href: '/approvals?filter=approved' },
        ]
      : [];
  const ROLE_ACTIONS: Record<string, HeroAction[]> = {
    incubatee: myApp
      ? [{ label: myApp.isEditable ? 'Continue my application' : 'My application', href: '/apply', primary: true }, { label: 'Progress report', href: '/qpr' }, { label: 'Find a mentor', href: '/connect' }]
      : [{ label: 'Start my application', href: '/apply', primary: true }, { label: 'How to apply', href: '/how-to-apply' }],
    accounts: [{ label: 'Finance', href: '/finance', primary: true }, { label: 'HR', href: '/hr' }],
    social_media: [{ label: 'Social media', href: '/social', primary: true }, { label: 'HR', href: '/hr' }],
    admin_it: [{ label: 'Admin', href: '/admin', primary: true }, { label: 'Applications', href: '/approvals' }, { label: 'Blog posts', href: '/posts' }],
    staff: [{ label: 'Applications', href: '/approvals', primary: true }, { label: 'Blog posts', href: '/posts' }, { label: 'Messages', href: '/messages' }],
  };
  const heroActions: HeroAction[] = ROLE_ACTIONS[user.role] ?? [{ label: 'Review applications', href: '/approvals', primary: true }, { label: 'Network', href: '/network' }, { label: 'Messages', href: '/messages' }];

  return (
    <div className="min-h-screen bg-bg">
      <Navbar user={user} />
      <DashboardFx className="relative max-w-7xl mx-auto px-6 py-8">

        {/* Banner: greeting, live figures, quick actions */}
        <div className="mb-8">
          <DashboardHero name={user.name} role={ROLE_LABELS[user.role] ?? user.role}
            note={user.role === 'incubatee' ? 'Your incubation journey at CIMP-BIIF' : 'Here is what needs you today'}
            chips={heroChips} actions={heroActions} />
        </div>

        <div className="lg:flex lg:flex-row-reverse lg:gap-6 lg:items-start">
        <div className="flex-1 min-w-0">

        {/* Founder to-dos: progress reports, mentoring, pitches */}
        <DashboardTasks user={user} />

        {/* Incubatee: where you stand */}
        {user.role === 'incubatee' && serialized[0] && (() => {
          const app = serialized[0];
          const cur = PIPELINE.indexOf(progressStage(app) as Stage);
          const def = STAGES[app.stage as Stage];
          const days = daysSince(stageEnteredAt(app));
          return (
            <div className="bg-white border border-border rounded-2xl p-6 mb-8 shadow-card">
              <h2 className="font-display text-lg font-bold text-navy mb-4">Where you stand</h2>
              {app.stage !== 'rejected' && (
                <ol className="grid grid-cols-2 md:grid-cols-5 gap-2 mb-5">
                  {PIPELINE.map((s, i) => (
                    <li key={s} className={`rounded-xl border px-3 py-2 text-xs font-body ${i < cur || app.stage === 'ceo_approved' ? 'bg-leaf-50 border-leaf-100 text-brand' : i === cur ? 'bg-amber-50 border-amber-200 text-amber-800 font-semibold' : 'bg-bg border-border text-muted'}`}>
                      <span className="font-mono">{i + 1}.</span> {s === 'ceo_approved' ? 'Approved' : STAGES[s].label}
                    </li>
                  ))}
                </ol>
              )}
              {def?.next && (
                <p className="text-sm font-body text-secondary">
                  <strong className="text-navy">Now:</strong> waiting on the {def.waitingOn} ({daysLabel(days)} so far).
                  {' '}Next: {STAGES[def.next!].label === 'Approved' ? 'final decision' : STAGES[def.next!].label}. You will be notified by email and here.
                </p>
              )}
              {app.stage === 'ceo_approved' && (
                <p className="text-sm font-body text-green-700">
                  <strong>Approved.</strong> The incubation team will contact you about onboarding, agreements and your mentor.
                  {app.isPublic ? ' Your startup is listed in the public directory.' : ''}
                </p>
              )}
              {app.stage === 'returned' && (
                <div className="text-sm font-body bg-orange-50 border border-orange-200 rounded-xl px-4 py-3 text-orange-800">
                  <p><strong>Changes requested</strong> by the reviewer:</p>
                  <p className="mt-1 whitespace-pre-line">{app.changeRequest}</p>
                  <Link href="/apply" className="mt-3 inline-flex px-4 py-2 rounded-lg bg-orange-600 text-white font-semibold hover:bg-orange-700">Edit &amp; resubmit →</Link>
                </div>
              )}
              {app.stage === 'rejected' && (
                <div className="text-sm font-body text-secondary space-y-1">
                  <p className="text-red-600"><strong>Not approved</strong> at this stage. Reason: {app.rejectionReason}</p>
                  <p>What you can do: use the reviewer&apos;s feedback, strengthen traction or team details, and reach out through Messages if you have questions. Re-application rules will be confirmed by CIMP.</p>
                </div>
              )}
              {app.steps?.length > 0 && (
                <div className="mt-5 border-t border-border pt-4">
                  <p className="text-xs font-mono text-muted uppercase tracking-wider mb-3">Review history</p>
                  <ul className="space-y-2">
                    {app.steps.map((s: any) => (
                      <li key={s.id} className="text-sm font-body text-secondary flex flex-col sm:flex-row sm:gap-2">
                        <span className="text-faint font-mono text-xs w-36 shrink-0">{new Date(s.at).toLocaleDateString('en-IN')}</span>
                        {/* Internal remarks stay with the office; only the rejection reason is shared above. */}
                        <span><strong className="text-navy">{ROLE_LABELS[s.actorRole]}</strong>: {s.action}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          );
        })()}


        {/* Stats cards */}
        {(isCEO || isManager) && (
          <KpiCards className="mb-8" items={[
            { label: 'All applications', value: String(Object.values(stageCounts).reduce((a, b) => a + b, 0)), icon: 'stack', href: '/approvals' },
            ...PIPELINE.filter(s => s !== 'ceo_approved').map((s, i) => (
              { label: STAGES[s].label, value: String(stageCounts[s] ?? 0), icon: (['inbox', 'search', 'signature', 'shield'] as const)[i] ?? 'inbox', href: `/approvals?filter=${s}` })),
            { label: 'Approved', value: String(stageCounts.ceo_approved ?? 0), icon: 'approved', href: '/approvals?filter=approved' },
            { label: 'Changes requested', value: String(stageCounts.returned ?? 0), icon: 'changes', href: '/approvals?filter=returned' },
            { label: 'Rejected', value: String(stageCounts.rejected ?? 0), icon: 'rejected', href: '/approvals?filter=rejected' },
          ]} />
        )}

        <div className={`reveal grid gap-6 ${(isCEO || isManager) ? 'lg:grid-cols-3' : 'grid-cols-1'}`}>
          {/* Applications */}
          <div className={isCEO || isManager ? 'lg:col-span-2' : ''}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-lg font-bold text-navy">
                {user.role === 'incubatee' ? 'My Application' : 'Recent Applications'}
              </h2>
              {(isCEO || isManager) && (
                <Link href="/approvals" className="text-brand text-sm font-body hover:text-navy transition-colors font-medium">View all →</Link>
              )}
            </div>

            {user.role === 'incubatee' && serialized.length === 0 ? (
              <div className="bg-white border border-border rounded-2xl p-12 text-center shadow-card">
                <div className="text-5xl mb-4">🚀</div>
                <h3 className="font-display text-xl font-bold text-navy mb-2">Ready to launch?</h3>
                <p className="text-muted font-body text-sm mb-6">Submit your startup application and get in front of our team.</p>
                <Link href="/apply" className="inline-flex items-center gap-2 px-6 py-3 text-white font-semibold rounded-xl font-body text-sm hover:opacity-90" style={{ background: '#3F7A16' }}>
                  Submit Application →
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {serialized.map((app: any, i: number) => (
                  <div key={app._id} style={{ '--d': `${i * 60}ms` } as React.CSSProperties}
                    className={`dash-rise spot relative bg-white border rounded-2xl p-5 shadow-card ${app.isFastTracked ? 'border-amber-300' : 'border-border'}`}>
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                          <h3 className="font-body font-semibold text-navy">
                            {user.role === 'incubatee' ? app.startupName
                              : <Link href={`/approvals?app=${app._id}`} className="hover:text-brand after:absolute after:inset-0">{app.startupName}</Link>}
                          </h3>
                          {app.isFastTracked && <span className="text-xs font-mono text-amber-600 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">⚡ Fast-Tracked</span>}
                          {app.pitchDeckUrl && <span className="text-xs font-mono text-leaf-700 bg-leaf-50 border border-leaf-200 px-2 py-0.5 rounded-full">📎 Deck</span>}
                        </div>
                        <p className="text-secondary text-sm font-body line-clamp-2 mb-2">{app.idea}</p>
                        <div className="flex items-center gap-3 text-xs text-muted font-mono">
                          <span>{app.applicantName}</span><span>·</span>
                          <span>{app.industry}</span><span>·</span>
                          <span>{new Date(app.createdAt).toLocaleDateString('en-IN')}</span>
                        </div>
                        {app.rejectionReason && <p className="mt-2 text-xs text-red-500 font-body bg-red-50 px-3 py-1.5 rounded-lg">Rejected: {app.rejectionReason}</p>}
                        {app.isEditable && user.role === 'incubatee' && (
                          <Link href="/apply" className="inline-flex items-center gap-1 mt-2 text-xs text-brand hover:text-navy font-body font-medium">✏️ Edit application</Link>
                        )}
                      </div>
                      <StageBadge stage={app.stage} fastTracked={app.isFastTracked} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Activity Feed */}
          {(isCEO || isManager) && (
            <div>
              <h2 className="font-display text-lg font-bold text-navy mb-4">Recent Activity</h2>
              <div className="spot bg-white border border-border rounded-2xl p-5 shadow-card">
                {serializedActivity.length === 0 ? (
                  <p className="text-muted text-sm font-body text-center py-8">No activity yet</p>
                ) : (
                  <div className="space-y-4">
                    {serializedActivity.map((act: any, i: number) => (
                      <div key={act._id} className="flex gap-3">
                        <div className="flex flex-col items-center">
                          <div className="w-7 h-7 rounded-full bg-leaf-50 border border-leaf-200 flex items-center justify-center text-xs shrink-0">
                            {ROLE_ICONS[act.actorRole] ?? '•'}
                          </div>
                          {i < serializedActivity.length - 1 && <div className="w-px flex-1 bg-border mt-1" />}
                        </div>
                        <Link href={`/approvals?app=${act.applicationId}`} title="Open this application"
                          className="pb-4 flex-1 min-w-0 block -mx-2 px-2 pt-0.5 rounded-lg hover:bg-leaf-50 focus-visible:bg-leaf-50">
                          <p className="text-sm font-body text-navy font-medium">{act.actorName}</p>
                          <p className="text-xs text-secondary font-body">{act.action}</p>
                          {act.detail && <p className="text-xs text-muted font-body mt-0.5 truncate">“{act.detail}”</p>}
                          <p className="text-[10px] text-faint font-mono mt-1">{new Date(act.createdAt).toLocaleString('en-IN')}</p>
                        </Link>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Office to-dos and the approval queue, at the end of the page */}
        {isManager && <TaskMenu items={[
          ...(myRank ? [{
            title: 'Applications waiting on you', value: myQueue.length, href: '/approvals', cta: 'Review',
            note: myQueue[0] ? `Oldest: ${daysLabel(myQueue[0].days)} in ${STAGES[myQueue[0].stage as Stage].label}` : undefined,
            urgent: (myQueue[0]?.days ?? 0) >= 7,
          }] : []),
          ...(await officeCards(user)),
        ]} />}
        </div>
        </div>
      </DashboardFx>
    </div>
  );
}
