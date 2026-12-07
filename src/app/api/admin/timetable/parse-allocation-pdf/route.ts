import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/adminAuth';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
  }

  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    if (!file) {
      return NextResponse.json({ success: false, error: 'No PDF file uploaded.' }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const pdfParse = (await import('pdf-parse')).default;
    const data = await pdfParse(buffer);
    const lines = (data.text || '')
      .split(/\r?\n/)
      .map((l: string) => l.trim())
      .filter(Boolean);

    // Split each line by 2+ spaces or tabs into columns for the section-matrix parser
    const rows: string[][] = lines.map((line: string) =>
      line.split(/\t|\s{2,}/).map((cell: string) => cell.trim())
    );

    return NextResponse.json({ success: true, rows });
  } catch (err: any) {
    console.error('Error parsing allocation PDF:', err);
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to parse PDF.' },
      { status: 500 }
    );
  }
}
