# Instrucciones para trabajar en kaie44.org

- Sitio estático para Netlify (sin compilación). Publicación: rama `main` → kaie44.org.
- Trabajar SIEMPRE en la rama `cambios` (vista previa gratis: https://cambios--heroic-squirrel-85291f.netlify.app).
- Solo pasar a `main` cuando Ismael diga "publícalo" (cada publicación en main cuesta 15 créditos de Netlify).
- Nunca subir llaves, contraseñas ni secretos (Resend, CRON_SECRET, service_role). La llave "publishable" de Supabase sí es pública.
- Los SQL de Supabase y la función kai-mail no viven aquí; se instalan a mano en Supabase.
- Textos en español e inglés. El panel del equipo también es bilingüe (sigue el botón English/Español de arriba); los correos internos al equipo van en inglés.
- Dos chats trabajan en este repo: "KAI Website" (sitio, aplicación, eventos, panel web) y "KAI App" (app.js, app.css, sw.js, /app). Ambos usan la rama `cambios`: hacer `git pull` antes de empezar y, antes de publicar, revisar `git log github/main..cambios` y avisar si salen cambios del otro chat.
- Reglas completas y registro de cambios en el Proyecto KAI de Claude: `claude/kai-sistema-compartido.md` y `claude/kai-bitacora.md` (anotar ahí cada cambio).

## Migración a Cloudflare (en curso desde 14 dic 2026)
- kaie44.org SIGUE en Netlify hasta que se cambie el dominio. Las reglas de arriba valen mientras tanto.
- Ya está listo para Cloudflare Workers: `wrangler.jsonc` (nombre `kaie44`, sirve la raíz del repositorio), `.assetsignore` (lo que no se publica) y `src/` (worker.js, forms.js, ics.js, og.js).
- `src/ics.js` y `src/og.js` son copias de `netlify/edge-functions/`. Si cambia una tarjeta para compartir o el calendario, cambiar LOS DOS hasta que se quite `netlify/`.
- Los formularios (contact, member-update, application) los recibe `src/forms.js` y avisa a `FORM_TO` (wrangler.jsonc) con Resend; la clave `RESEND_API_KEY` vive solo en Cloudflare.
- Al terminar la migración se quitan `netlify/` y `netlify.toml` (las redirecciones de Netlify ya viven en netlify.toml; `_redirects` se quitó porque Cloudflare lo rechaza), y se actualizan estas instrucciones.
