import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import JSZip from 'jszip';
import { RASTER_DATASETS, SOURCE_PATHS } from '@/data/datasets';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const fileParam = searchParams.get('file');
  const allParam = searchParams.get('all');

  if (allParam === '1') {
    const zip = new JSZip();
    const folder = zip.folder('Proccessed_Data');
    for (const item of RASTER_DATASETS) {
      if (item.sourceFolder === 'downloads') continue; // Stream 3.29 GB Stage-C mosaic individually
      const fullPath = path.join(SOURCE_PATHS.processedData, item.fileName);
      if (fs.existsSync(fullPath)) {
        folder?.file(item.fileName, fs.readFileSync(fullPath));
      }
    }
    const buffer = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE', compressionOptions: { level: 3 } });
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        'Content-Type': 'application/zip',
        'Content-Disposition': 'attachment; filename="Nguruman_Proccessed_Data_GeoTIFFs.zip"',
        'Content-Length': String(buffer.length),
      },
    });
  }

  if (!fileParam) {
    return NextResponse.json({ error: 'Missing file parameter' }, { status: 400 });
  }

  const allowed = RASTER_DATASETS.find((d) => d.fileName === fileParam || d.id === fileParam);
  if (!allowed) {
    return NextResponse.json({ error: 'Dataset not found' }, { status: 404 });
  }

  const fullPath =
    allowed.sourceFolder === 'downloads'
      ? SOURCE_PATHS.stageCMosaic
      : path.join(SOURCE_PATHS.processedData, allowed.fileName);
  if (!fs.existsSync(fullPath)) {
    return NextResponse.json({ error: `Source file missing at ${fullPath}` }, { status: 404 });
  }

  const stat = fs.statSync(fullPath);
  const stream = fs.createReadStream(fullPath);
  const webStream = new ReadableStream({
    start(controller) {
      stream.on('data', (chunk) => controller.enqueue(chunk));
      stream.on('end', () => controller.close());
      stream.on('error', (err) => controller.error(err));
    },
    cancel() {
      stream.destroy();
    },
  });

  return new NextResponse(webStream, {
    headers: {
      'Content-Type': 'image/tiff',
      'Content-Disposition': `attachment; filename="${allowed.fileName}"`,
      'Content-Length': String(stat.size),
    },
  });
}
