import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireAdmin } from '@/lib/adminAuth';

export const dynamic = 'force-dynamic';

const DEFAULT_TIME_RANGES: Record<number, string> = {
  1: '08:05 - 08:55',
  2: '08:55 - 09:45',
  3: '10:00 - 10:50',
  4: '10:50 - 11:40',
  5: '12:20 - 01:05',
  6: '01:05 - 01:50',
  7: '02:00 - 02:45',
  8: '02:45 - 03:30',
};

interface TrainingSlotInput {
  classId: string;
  dayOrder: string;
  periods: number[];
  trainers: string;
  roomNo?: string;
}

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
  }

  try {
    const body = await request.json();
    const slots: TrainingSlotInput[] = body.slots || [];
    const academicYear: string = body.academicYear || '2026-2027';
    const semType: string = body.semType || 'EVEN';

    if (!Array.isArray(slots) || slots.length === 0) {
      return NextResponse.json(
        { success: false, error: 'No training slots provided.' },
        { status: 400 }
      );
    }

    const entriesToCreate: Array<{
      classId: string;
      dayOrder: string;
      period: number;
      academicYear: string;
      semType: string;
      subjectCode: string;
      subjectName: string;
      facultyName: string;
      vmsNo: string;
      roomNo: string;
      timeRange: string;
      category: string;
    }> = [];

    for (const slot of slots) {
      const { classId, dayOrder, periods, trainers, roomNo } = slot;
      if (!classId || !dayOrder || !Array.isArray(periods) || periods.length === 0) continue;

      for (const period of periods) {
        entriesToCreate.push({
          classId,
          dayOrder,
          period,
          academicYear,
          semType,
          subjectCode: 'PPT-01',
          subjectName: 'PPT (Training)',
          facultyName: trainers || 'Placement & Training',
          vmsNo: 'PPT-01',
          roomNo: roomNo || 'TRAINING-HALL',
          timeRange: DEFAULT_TIME_RANGES[period] || '',
          category: 'ppt',
        });
      }
    }

    if (entriesToCreate.length > 0) {
      await prisma.timetableEntry.deleteMany({
        where: {
          academicYear,
          semType,
          OR: entriesToCreate.map((e) => ({
            classId: e.classId,
            dayOrder: e.dayOrder,
            period: e.period,
          })),
        },
      });

      await prisma.timetableEntry.createMany({
        data: entriesToCreate,
      });
    }

    const createdCount = entriesToCreate.length;

    return NextResponse.json({
      success: true,
      createdCount,
      message: `Locked ${createdCount} Training (PPT) periods across ${new Set(slots.map((s) => s.classId)).size} classes.`,
    });
  } catch (err: any) {
    console.error('Error importing training timetable:', err);
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to import training timetable.' },
      { status: 500 }
    );
  }
}
