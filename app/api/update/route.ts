import { NextResponse } from 'next/server';
import { setDashboardData } from '@/lib/dashboardStore';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

function isPlainObject(value: unknown): value is Record<string, any> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function cleanString(value: unknown, max = 4000) {
  return typeof value === 'string' ? value.slice(0, max) : '';
}

function numberOrZero(value: unknown) {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
}

function normalizeDashboardData(input: unknown) {
  if (!isPlainObject(input)) throw new Error('Invalid dashboard data.');
  const recognition = isPlainObject(input.recognition) ? input.recognition : {};
  const funnel = isPlainObject(input.funnel) ? input.funnel : {};
  const pmStatsRaw = isPlainObject(input.pmStats) ? input.pmStats : {};
  const pmStats: Record<string, any> = {};
  for (const [pm, stats] of Object.entries(pmStatsRaw).slice(0, 50)) {
    if (!isPlainObject(stats)) continue;
    const name = cleanString(pm, 80);
    if (!name) continue;
    pmStats[name] = {
      assigned: numberOrZero(stats.assigned),
      reviewed: numberOrZero(stats.reviewed),
      yes: numberOrZero(stats.yes),
      secondReviewed: numberOrZero(stats.secondReviewed),
      secondYes: numberOrZero(stats.secondYes),
    };
  }
  return {
    lastUpdated: cleanString(input.lastUpdated, 100) || new Date().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }),
    sheetLink: cleanString(input.sheetLink, 1200),
    recognition: {
      fastestFirst: cleanString(recognition.fastestFirst, 80),
      fastestSecond: cleanString(recognition.fastestSecond, 80),
    },
    funnel: {
      repositoryOutput: numberOrZero(funnel.repositoryOutput),
      firstReviewed: numberOrZero(funnel.firstReviewed),
      firstYes: numberOrZero(funnel.firstYes),
      secondReviewed: numberOrZero(funnel.secondReviewed),
      secondYes: numberOrZero(funnel.secondYes),
      finalShortlist: numberOrZero(funnel.finalShortlist),
    },
    pmStats,
  };
}

export async function POST(req: Request) {
  try {
    const contentLength = Number(req.headers.get('content-length') || 0);
    if (contentLength > 1_000_000) {
      return NextResponse.json({ ok: false, error: 'Update payload is too large.' }, { status: 413 });
    }

    const { password, data } = await req.json();
    if (!process.env.ADMIN_PASSWORD) {
      return NextResponse.json({ ok: false, error: 'Admin publishing is not configured.' }, { status: 500 });
    }
    if (password !== process.env.ADMIN_PASSWORD) {
      return NextResponse.json({ ok: false, error: 'Wrong password.' }, { status: 401 });
    }

    const cleaned = normalizeDashboardData(data);
    await setDashboardData(cleaned);
    console.info('Dashboard updated', { at: new Date().toISOString(), pmCount: Object.keys(cleaned.pmStats).length });
    return NextResponse.json({ ok: true, data: cleaned }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err: any) {
    console.error('Dashboard update failed:', err);
    return NextResponse.json({ ok: false, error: err?.message || 'Could not update dashboard.' }, { status: 500 });
  }
}
