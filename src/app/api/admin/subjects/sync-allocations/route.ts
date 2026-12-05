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
    const entries = await prisma.timetableEntry.findMany({
      select: { subjectCode: true, vmsNo: true },
    });

    const activePairs = new Set(
      entries
        .filter((e) => e.subjectCode && e.vmsNo)
        .map((e) => `${e.subjectCode.trim().toUpperCase()}::${e.vmsNo!.trim().toUpperCase()}`)
    );

    const subjects = await prisma.subject.findMany({
      where: {
        OR: [{ vmNo: { not: null } }, { facultyName: { not: null } }],
      },
      select: { id: true, code: true, vmNo: true },
    });

    const staleIds = subjects
      .filter((s) => {
        if (!s.vmNo) return true;
        return !activePairs.has(`${s.code.trim().toUpperCase()}::${s.vmNo.trim().toUpperCase()}`);
      })
      .map((s) => s.id);

    if (staleIds.length > 0) {
      await prisma.subject.updateMany({
        where: { id: { in: staleIds } },
        data: { vmNo: null, facultyName: null },
      });
    }

    return NextResponse.json({
      success: true,
      clearedCount: staleIds.length,
      message: `Cleared ${staleIds.length} stale subject allocation(s) not present in the main timetable.`,
    });
  } catch (err: any) {
    console.error('Error syncing subject allocations:', err);
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to sync allocations.' },
      { status: 500 }
    );
  }
}
