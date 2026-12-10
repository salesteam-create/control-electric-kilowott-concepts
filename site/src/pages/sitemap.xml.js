import { services, industries, company } from '../data/site.js';
export function GET({ site }) {
  const paths = ['/', '/about/', '/capabilities/', '/projects/', '/projects/csiro-plant-phenomics-centre/', '/industries/', '/contact/', '/whs/', '/privacy/',
    ...services.map((s) => `/capabilities/${s.slug}/`), ...industries.map((i) => `/industries/${i.slug}/`), ...company.offices.map((o) => `/locations/${o.slug}/`)];
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths.map((p) => `  <url><loc>${new URL(p, site).href}</loc></url>`).join('\n')}\n</urlset>`;
  return new Response(body, { headers: { 'content-type': 'application/xml' } });
}
