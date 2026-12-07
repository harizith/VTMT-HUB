import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireAdmin } from '@/lib/adminAuth';

export const dynamic = 'force-dynamic';

export async function POST() {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
  }

  try {
    const users = await prisma.user.findMany({
      where: { vmNo: { not: null } },
      select: { vmNo: true },
    });
    const validVmNos = new Set(
      users.map((u) => (u.vmNo || '').trim().toUpperCase()).filter(Boolean)
    );

    const entries = await prisma.timetableEntry.findMany({
      where: { vmsNo: { not: null } },
      select: { id: true, vmsNo: true, category: true },
    });

    const staleIds = entries
      .filter((e) => {
        if (!e.vmsNo || e.category === 'sports' || e.category === 'ppt') return false;
        const parts = e.vmsNo.split(/[/|]+/).map((s) => s.trim().toUpperCase()).filter(Boolean);
        return parts.length > 0 && parts.every((p) => !validVmNos.has(p));
      })
      .map((e) => e.id);

    if (staleIds.length > 0) {
      await prisma.timetableEntry.deleteMany({
        where: { id: { in: staleIds } },
      });
    }

    return NextResponse.json({
      success: true,
      clearedCount: staleIds.length,
      message: `Cleared ${staleIds.length} stale timetable allocation(s) whose vmNo is not in the staff directory.`,
    });
  } catch (err: any) {
    console.error('Error syncing subject allocations:', err);
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to sync allocations.' },
      { status: 500 }
    );
  }
}
