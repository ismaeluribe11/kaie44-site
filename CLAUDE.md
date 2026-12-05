# Instrucciones para trabajar en kaie44.org

- Sitio estático para Netlify (sin compilación). Publicación: rama `main` → kaie44.org.
- Trabajar SIEMPRE en la rama `cambios` (vista previa gratis: https://cambios--heroic-squirrel-85291f.netlify.app).
- Solo pasar a `main` cuando Ismael diga "publícalo" (cada publicación en main cuesta 15 créditos de Netlify).
- Nunca subir llaves, contraseñas ni secretos (Resend, CRON_SECRET, service_role). La llave "publishable" de Supabase sí es pública.
- Los SQL de Supabase y la función kai-mail no viven aquí; se instalan a mano en Supabase.
- Textos en español e inglés. El panel del equipo también es bilingüe (sigue el botón English/Español de arriba); los correos internos al equipo van en inglés.
- Dos chats trabajan en este repo: "KAI Website" (sitio, aplicación, eventos, panel web) y "KAI App" (app.js, app.css, sw.js, /app). Ambos usan la rama `cambios`: hacer `git pull` antes de empezar y, antes de publicar, revisar `git log github/main..cambios` y avisar si salen cambios del otro chat.
- Reglas completas y registro de cambios en el Proyecto KAI de Claude: `claude/kai-sistema-compartido.md` y `claude/kai-bitacora.md` (anotar ahí cada cambio).
