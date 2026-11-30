import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import JSZip from 'jszip';
import { SHAPEFILE_DATASETS, SOURCE_PATHS } from '@/data/datasets';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const idParam = searchParams.get('id');
  const allParam = searchParams.get('all');

  if (allParam === '1') {
    const zip = new JSZip();
    const walk = (dir: string, zipFolder: JSZip | null) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          walk(full, zipFolder ? zipFolder.folder(entry.name) : zip.folder(entry.name));
        } else if (!entry.name.endsWith('.sr.lock')) {
          zipFolder?.file(entry.name, fs.readFileSync(full));
        }
      }
    };
    const rootShp = path.join(SOURCE_PATHS.shapefiles, 'shapefiles');
    if (!fs.existsSync(rootShp)) {
      return NextResponse.json({ error: 'Shapefiles directory not found' }, { status: 404 });
    }
    walk(rootShp, zip.folder('shapefiles'));
    const buffer = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE', compressionOptions: { level: 5 } });
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        'Content-Type': 'application/zip',
        'Content-Disposition': 'attachment; filename="Nguruman_Kajiado_Shapefiles_All.zip"',
        'Content-Length': String(buffer.length),
      },
    });
  }

  if (!idParam) {
    return NextResponse.json({ error: 'Missing id parameter' }, { status: 400 });
  }

  const item = SHAPEFILE_DATASETS.find((d) => d.id === idParam);
  if (!item) {
    return NextResponse.json({ error: 'Shapefile dataset not found' }, { status: 404 });
  }

  const dirPath = path.join(SOURCE_PATHS.shapefiles, item.relativeDir);
  if (!fs.existsSync(dirPath)) {
    return NextResponse.json({ error: `Directory missing: ${dirPath}` }, { status: 404 });
  }

  const zip = new JSZip();
  const prefix = `${item.baseName}.`;
  let added = 0;
  for (const name of fs.readdirSync(dirPath)) {
    if (name.startsWith(prefix) && !name.endsWith('.sr.lock')) {
      zip.file(name, fs.readFileSync(path.join(dirPath, name)));
      added++;
    }
  }

  if (added === 0) {
    return NextResponse.json({ error: 'No shapefile components found' }, { status: 404 });
  }

  const buffer = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE', compressionOptions: { level: 5 } });
  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      'Content-Type': 'application/zip',
      'Content-Disposition': `attachment; filename="${item.baseName}_shapefile.zip"`,
      'Content-Length': String(buffer.length),
    },
  });
}
