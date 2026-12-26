// kaie44.org en Cloudflare Workers. Hace lo que antes hacía Netlify:
// - www.kaie44.org → kaie44.org
// - formularios (POST /) → aviso por correo con Resend (src/forms.js)
// - /cal.ics → archivo de calendario (src/ics.js)
// - tarjetas para compartir en WhatsApp, etc. (src/og.js)
// - rutas de trivia y archivos internos escondidos (antes en _redirects)
// - encabezados de _headers
// Todo lo demás: el archivo del sitio, y si no existe, index.html (la app decide qué mostrar).
import { ics } from "./ics.js";
import { og, ogPath } from "./og.js";
import { form } from "./forms.js";

const HIDDEN = /^\/(readme\.md|claude\.md|\.gitignore|\.assetsignore|wrangler\.jsonc|netlify\.toml|_redirects|_headers)$|^\/(src|netlify|\.git)(\/|$)/i;
const TRIVIA = { "/trivia": "/trivia/", "/trivia/": "/trivia/", "/trivia/pantalla": "/trivia/host", "/trivia/pantalla/": "/trivia/host", "/familia": "/familia/" };

// Igual que _headers (se aplican aquí para no depender de cómo los lee Cloudflare)
function headers(p, res) {
  const h = new Headers(res.headers);
  h.set("X-Content-Type-Options", "nosniff");
  h.set("X-Frame-Options", "SAMEORIGIN");
  h.set("Referrer-Policy", "strict-origin-when-cross-origin");
  h.set("Permissions-Policy", "camera=(self), microphone=(), geolocation=()");
  if (p === "/sw.js") { h.set("Cache-Control", "no-cache"); h.set("Service-Worker-Allowed", "/"); }
  if (p === "/manifest.webmanifest") { h.set("Content-Type", "application/manifest+json"); h.set("Cache-Control", "no-cache"); }
  if (p.startsWith("/trivia") || p.startsWith("/familia") || p.startsWith("/campamento")) h.set("X-Robots-Tag", "noindex, nofollow");
  const pdf = { "/anuario/Anuario-Pastoral-KAI-2027.pdf": 1, "/anuario/KAI-Pastoral-Planner-2027.pdf": 1 };
  if (pdf[p]) {
    h.set("Content-Type", "application/pdf");
    h.set("Content-Disposition", `attachment; filename="${p.split("/").pop()}"`);
    h.set("X-Robots-Tag", "noindex");
    h.set("Cache-Control", "public, max-age=86400");
  }
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.hostname.startsWith("www.")) { url.hostname = url.hostname.slice(4); return Response.redirect(url.toString(), 301); }
    const p = url.pathname;

    if (p === "/" && request.method === "POST") return form(request, env);
    if (p === "/cal.ics") return ics(request);
    if (HIDDEN.test(p)) return new Response("Not found", { status: 404 });
    // Recursos para miembros: los archivos viven en Supabase Storage (carpeta privada «recursos»).
    // Aquí solo se publican el catálogo y las portadas; lo demás de /recursos/ no se sirve.
    if (/^\/recursos\//i.test(p) && !/^\/recursos\/(catalogo\.json|portadas\/)/i.test(p)) return new Response("Not found", { status: 404 });

    let req = request;
    if (TRIVIA[p]) { const u = new URL(url); u.pathname = TRIVIA[p]; req = new Request(u, request); }
    let res = await env.ASSETS.fetch(req);
    if ((request.method === "GET" || request.method === "HEAD") && ogPath(p)) {
      try { res = await og(request, res); } catch (_) { /* si falla, la página normal */ }
    }
    return headers(p, res);
  },
};
