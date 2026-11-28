import QRCode from 'qrcode';
import { siteUrl } from '@/lib/site';

export async function GET(_req: Request, ctx: { params: Promise<{ code: string }> }) {
  const { code } = await ctx.params;
  const clean = code.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 40);
  const url = `${await siteUrl()}/p/${clean}`;
  const svg = await QRCode.toString(url, { type: 'svg', errorCorrectionLevel: 'M', margin: 2, width: 512 });
  return new Response(svg, {
    headers: { 'content-type': 'image/svg+xml; charset=utf-8', 'cache-control': 'no-store' },
  });
}
