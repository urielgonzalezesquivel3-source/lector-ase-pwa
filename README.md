# Lector ASE PWA · Nocturno & Campo

Aplicación Web Progresiva (PWA) offline-first optimizada para Safari (iPhone con soporte Safe Areas y pantalla completa) y escritorio.

## Espacios Principales

1. **Espacio A · Lector Nocturno**:
   - Parser completo de `PUENTE_VIVO_ASE.md` (`SECCIÓN 1` Retro, `SECCIÓN 2` Párrafos `[P01]`..`[P52]` y `Pista en tu Mente`, `SECCIÓN 3` Tarjetas Anki).
   - Subrayados de fragmentos o párrafos `[Pxx]`, notas al margen, filtro de pistas y autores, Recuerdo Libre con temporizador opcional y exportación exacta a `RECUERDOS_ASE`.
2. **Espacio B · Modo Campo y Retención (Consulta en 5 s)**:
   - Protocolo depurado en 5 fases (`F0` a `F4`).
   - Tracker de consolidación de 4 semanas (Planes Si–Entonces + racha).
   - Casillero Mental Fonético interactivo (`0–9` y `00–100`) editable con importación/exportación JSON y Markdown.
   - Captura Express Post-Interacción (18 s).

## Seguridad y Sincronización con Google Drive

- Ni la URL de Google Apps Script ni el `SECRET_TOKEN` están incluidos en el código fuente.
- Ambos se configuran únicamente en la pestaña **Ajustes** y se almacenan localmente en `localStorage`.
- El código del conector ligero para `script.google.com` se encuentra en [`/apps-script/Code.gs`](./apps-script/Code.gs).
