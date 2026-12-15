# Instrucciones para trabajar en kaie44.org

- Sitio estático en Cloudflare Workers (Worker `kaie44`, desde el 14 dic 2026). Publicación: rama `main` → kaie44.org (Cloudflare construye solo).
- Trabajar SIEMPRE en la rama `cambios` (vista previa: https://cambios-kaie44.ismael-a89.workers.dev).
- Solo pasar a `main` cuando Ismael diga "publícalo" (mientras Netlify siga conectado, cada subida a main le cuesta 15 créditos de Netlify).
- Nunca subir llaves, contraseñas ni secretos (Resend, CRON_SECRET, service_role). La llave "publishable" de Supabase sí es pública.
- Los SQL de Supabase y la función kai-mail no viven aquí; se instalan a mano en Supabase.
- Textos en español e inglés. El panel del equipo también es bilingüe (sigue el botón English/Español de arriba); los correos internos al equipo van en inglés.
- Dos chats trabajan en este repo: "KAI Website" (sitio, aplicación, eventos, panel web) y "KAI App" (app.js, app.css, sw.js, /app). Ambos usan la rama `cambios`: hacer `git pull` antes de empezar y, antes de publicar, revisar `git log github/main..cambios` y avisar si salen cambios del otro chat.
- Reglas completas y registro de cambios en el Proyecto KAI de Claude: `claude/kai-sistema-compartido.md` y `claude/kai-bitacora.md` (anotar ahí cada cambio).

## Cloudflare (migrado el 14 dic 2026)
- DNS de kaie44.org en Cloudflare (no en Namecheap). Netlify ya no sirve el dominio; se desconecta en unos días.
- Archivos: `wrangler.jsonc` (nombre `kaie44`, sirve la raíz del repositorio), `.assetsignore` (lo que no se publica) y `src/` (worker.js, forms.js, ics.js, og.js).
- `src/ics.js` y `src/og.js` son copias de `netlify/edge-functions/`. Si cambia una tarjeta para compartir o el calendario, cambiar LOS DOS hasta que se quite `netlify/`.
- Los formularios (contact, member-update, application) los recibe `src/forms.js` y avisa a `FORM_TO` (wrangler.jsonc) con Resend; la clave `RESEND_API_KEY` vive solo en Cloudflare.
- Al terminar la migración se quitan `netlify/` y `netlify.toml` (las redirecciones de Netlify ya viven en netlify.toml; `_redirects` se quitó porque Cloudflare lo rechaza), y se actualizan estas instrucciones.
