# AGENTS.md

Reglas y contexto para agentes (Claude Code u otros) que trabajen en este repo.

## Reglas

1. **Un commit por cada feature.** Al terminar cada feature, fix o cambio coherente, hacer `git commit` antes de pasar a la siguiente tarea. No acumular varias features en un solo commit.
2. Agregar solo los archivos de la feature (`git add <archivos>`), nunca `git add -A` a ciegas.
3. **No commitear** `server/data.json` (lo reescribe el servidor en runtime con telemetría y highscores) ni cambios accidentales de `package-lock.json` que no vengan de una dependencia nueva.
4. Mensajes de commit en español, imperativo y cortos (ej: `Agrega pantalla de carga animada`).
5. Antes de commitear, correr `npm run build` (incluye `tsc --noEmit`) y verificar que compile.
6. Responder al usuario en el idioma en que escribe (normalmente español rioplatense).

## Contexto del proyecto

**Autovía 2 — Buenos Aires → Mar del Plata (3D)**: simulador web de conducción en primera y tercera persona sobre la Autovía Provincial 2 (404 km reales, escalados a ~100 km jugables, meta = `GOAL_KM`).

### Stack

React 19 + TypeScript, Vite 6, Three.js, React Three Fiber, drei, Rapier (física), postprocessing, Tailwind CSS v4, lucide-react. Backend mínimo en Express.

### Comandos

| Comando | Qué hace |
|---|---|
| `npm install` | Instala dependencias |
| `npm run dev` | Vite (5173) + servidor Node (3001) en paralelo; Vite proxea `/api` al 3001 |
| `npm run dev:client` | Solo el cliente |
| `npm run build` | `tsc --noEmit` + build de producción en `dist/` |
| `npm start` | Servidor Node, sirve `dist/` y la API |

### Estructura

| Ruta | Contenido |
|---|---|
| `src/App.tsx` | Raíz: carga telemetría/highscores, monta `Scene` y `HUD` |
| `src/components/Scene.tsx` | Canvas R3F, luces, cielo, física; elige modo según `gameMode` |
| `src/components/TaunusCar.tsx` / `TaunusMesh.tsx` | Auto del jugador (física, controles, modelo) |
| `src/components/ArgentineRoad.tsx` | Modo `ruta2`: ruta por chunks, árboles, montañas, playa |
| `src/components/BuenosAiresFreeRoam.tsx` | Modo `libre`: mapa OSM de Buenos Aires |
| `src/components/RoadsideStructures.tsx` | Edificios, YPF, McDonald's y otras estructuras de la ruta |
| `src/components/Traffic.tsx` | Tráfico IA |
| `src/components/HUD.tsx`, `Minimap.tsx` | Interfaz |
| `src/state/gameStore.ts` | Store global propio (`useSyncExternalStore`), `vehicleMotion`, presets de hora del día |
| `src/audio/EngineSound.ts` | Sonido del motor |
| `src/utils/textures.ts` | Texturas procedurales (asfalto, etc.) |
| `server/index.js` | API Express: `/api/telemetry`, `/api/highscores`, `/api/health`; persiste en `server/data.json` |
| `public/models/*.glb` | Modelos 3D (auto, tráfico, edificios, mapa OSM, terreno) |
| `public/textures/` | Texturas de fachadas, props y arena |
| `scripts/`, `referencias/` | Scripts de generación de assets y imágenes de referencia |

### Modo de juego

- `libre` (por defecto): recorrido libre por Buenos Aires (mapa OSM `public/models/buenos_aires_osm.glb`, compresión Draco). El modo `ruta2` se quitó del juego en el remoto; `ArgentineRoad.tsx` y `Traffic.tsx` pueden ser código residual.
- Hay menú jugable (`PlayableMenu.tsx`), teléfono Uber (`PhoneUber.tsx`, tecla ↑), mapa expandible (tecla M) y modo landscape en móvil.

### Convenciones y notas

- Los assets se cargan con `useGLTF` / `useTexture` de drei (con `preload` a nivel de módulo); eso alimenta `useProgress` (pantalla de carga).
- El juego funciona sin el servidor Node; solo se pierden highscores y telemetría.
- `mejoras_localhost.txt` tiene el backlog de mejoras de rendimiento y jugabilidad.
