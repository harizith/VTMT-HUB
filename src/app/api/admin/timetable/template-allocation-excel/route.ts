import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import * as XLSX from 'xlsx';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const format = searchParams.get('format') || 'section_matrix'; // 'section_matrix' (default) or 'workload'

    const wb = XLSX.utils.book_new();

    if (format === 'workload') {
      const headers = ['FACULTY NAME', 'MTS NO', 'SUBJECT CODE', 'SUBJECT NAME', 'SEMESTER', 'SECTION', 'HOURS/WEEK'];
      const ws = XLSX.utils.aoa_to_sheet([headers]);
      ws['!cols'] = [
        { wch: 28 },
        { wch: 14 },
        { wch: 18 },
        { wch: 42 },
        { wch: 12 },
        { wch: 12 },
        { wch: 14 },
      ];
      XLSX.utils.book_append_sheet(wb, ws, 'Workload_Allocation');
    } else {
      // Template: SEM | SUBCODE | SUBJECT | CSE A | CSE B | CSE C | CSE D (headers only, 0 records)
      const headers = ['SEM', 'SUBCODE', 'SUBJECT', 'CSE A', 'CSE B', 'CSE C', 'CSE D'];
      const ws = XLSX.utils.aoa_to_sheet([headers]);

      ws['!cols'] = [
        { wch: 10 }, // SEM
        { wch: 18 }, // SUBCODE
        { wch: 42 }, // SUBJECT
        { wch: 28 }, // CSE A
        { wch: 28 }, // CSE B
        { wch: 28 }, // CSE C
        { wch: 28 }, // CSE D
      ];

      XLSX.utils.book_append_sheet(wb, ws, 'Section_Allocation');
    }

    const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

    return new Response(buffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': 'attachment; filename="Teacher_Subject_Allocation_Template.xlsx"',
      },
    });
  } catch (err: any) {
    console.error('Error generating template:', err);
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to generate template' },
      { status: 500 }
    );
  }
}
