# Recursos para miembros

Carpeta del chat «KAI Recursos». Aquí viven los archivos que los pastores miembros descargan
(certificados, newsletters, bosquejos, guiones…) y la lista que lee el app: `catalogo.json`.

## catalogo.json
- `categories`: las 7 categorías en orden (id, icon, gold, es/en, sub_es/sub_en, by_month, note_es/note_en).
- `items`: un recurso por entrada.
  - `id` único, `cat` = id de categoría, `date` (AAAA-MM-DD) = fecha de publicación.
    **El app no muestra un recurso antes de su `date`** (así se puede dejar listo el newsletter del mes siguiente).
  - `new_until` = hasta qué día lleva la etiqueta «Nuevo» y sale en «Nuevo este mes».
  - `es`/`en` título, `desc_es`/`desc_en`, `meta_es`/`meta_en` (línea corta: formato, páginas).
  - `cover.es` / `cover.en` portada (vertical 3:4, ~600×800 JPG, en `portadas/`).
  - `files`: uno por idioma o versión: `lang`, `label_es`, `label_en`, `url`, `type` (pdf, docx, link, video), `mb`.
    `type: "link"` = enlace externo (Guías oficiales), se abre en otra pestaña.

Agregar un recurso = subir el archivo y la portada + agregar una entrada aquí. No hace falta tocar app.js.
