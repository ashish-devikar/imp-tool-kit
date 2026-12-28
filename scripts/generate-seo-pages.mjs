import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const distDir = path.join(root, 'dist');
const baseHtmlPath = path.join(distDir, 'index.html');

if (!fs.existsSync(baseHtmlPath)) {
  console.warn('[seo] dist/index.html not found; skipping SEO page generation.');
  process.exit(0);
}

const baseHtml = fs.readFileSync(baseHtmlPath, 'utf8');
const siteUrl = process.env.VITE_SITE_URL || 'https://imp-tool-kit.vercel.app';

// Parse tool slugs, titles, descriptions, categories directly from src/data/tools/*.ts
const toolsDir = path.join(root, 'src', 'data', 'tools');
const files = fs.readdirSync(toolsDir).filter((f) => f.endsWith('.ts') && f !== 'index.ts');

const tools = [];
const entryRegex = /slug:\s*'([^']+)'[\s\S]*?name:\s*'([^']+)'[\s\S]*?category:\s*'([^']+)'[\s\S]*?shortDescription:\s*'([^']+)'/g;

for (const file of files) {
  const content = fs.readFileSync(path.join(toolsDir, file), 'utf8');
  let m;
  while ((m = entryRegex.exec(content)) !== null) {
    tools.push({
      slug: m[1],
      name: m[2],
      category: m[3],
      description: m[4],
    });
  }
}

function esc(s) {
  return s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

for (const tool of tools) {
  const title = `${tool.name} — Free Online Local Tool | ImpToolKit`;
  const desc = `${tool.description} Runs 100% inside your browser with zero uploads and no API keys.`;
  const canonical = `${siteUrl}/tools/${tool.slug}`;
  const jsonLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: tool.name,
    url: canonical,
    applicationCategory: 'UtilitiesApplication',
    operatingSystem: 'Any (Web Browser)',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    description: desc,
  });

  let html = baseHtml
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(title)}</title>`)
    .replace(
      /<meta\s+name="description"\s+content="[^"]*"\s*\/>/,
      `<meta name="description" content="${esc(desc)}" />`
    )
    .replace(
      /<meta\s+property="og:title"\s+content="[^"]*"\s*\/>/,
      `<meta property="og:title" content="${esc(title)}" />`
    )
    .replace(
      /<meta\s+property="og:description"\s+content="[^"]*"\s*\/>/,
      `<meta property="og:description" content="${esc(desc)}" />`
    )
    .replace(
      '</head>',
      `  <link rel="canonical" href="${esc(canonical)}" />\n  <script type="application/ld+json">${jsonLd}</script>\n  </head>`
    );

  const outDir = path.join(distDir, 'tools', tool.slug);
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'index.html'), html, 'utf8');
}

const categories = ['image', 'video', 'gif', 'pdf', 'docs', 'dev', 'calculators', 'gst', 'mouse', 'ai', 'translators', 'language', 'text'];
const urls = [
  { loc: `${siteUrl}/`, priority: '1.0' },
  { loc: `${siteUrl}/batch`, priority: '0.8' },
  { loc: `${siteUrl}/privacy`, priority: '0.6' },
  ...categories.map((c) => ({ loc: `${siteUrl}/category/${c}`, priority: '0.85' })),
  ...tools.map((t) => ({ loc: `${siteUrl}/tools/${t.slug}`, priority: '0.9' })),
];

const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (u) => `  <url><loc>${esc(u.loc)}</loc><changefreq>monthly</changefreq><priority>${u.priority}</priority></url>`
  )
  .join('\n')}
</urlset>
`;
fs.writeFileSync(path.join(distDir, 'sitemap.xml'), sitemap, 'utf8');
fs.writeFileSync(
  path.join(distDir, 'robots.txt'),
  `User-agent: *\nAllow: /\nSitemap: ${siteUrl}/sitemap.xml\n`,
  'utf8'
);

console.log(`[seo] Generated ${tools.length} static SEO tool pages, sitemap.xml, and robots.txt`);
