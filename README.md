# Autovía 2 — Buenos Aires → Mar del Plata (3D)

Simulador web de conducción realista en **primera y tercera persona** ambientado en el viaje por la **Autovía Provincial 2** desde Buenos Aires hasta Mar del Plata (404 km escalados a jugabilidad), desarrollado con **React, Three.js, React Three Fiber (R3F), Rapier Physics, Postprocessing y Tailwind CSS**.

## Controles

- **Acelerar / Frenar / Reversa:** `W` `S` o `↑` `↓`
- **Dirección:** `A` `D` o `←` `→`
- **Freno de mano / Derrape:** `Espacio`
- **Cambios manuales (activando Caja Manual en el HUD):** `Q` (bajar) / `E` (subir)
- **Cambiar cámara (3ra Persona / 1ra Persona / Orbital):** `C`
- **Luces delanteras:** `L`
- **Reiniciar posición:** `R`

## Modelos `.glb` externos (Sketchfab / Poly Haven)

El juego incluye un modelo procedural detallado de un **coupé clásico argentino de los años 80** y vehículos de tráfico procedurales como fallback automático.

Si querés reemplazarlos por modelos PBR descargados de Sketchfab o Poly Haven (con soporte de compresión **Draco**), colocá tus archivos exactamente en:

- `public/models/player-car.glb` — Auto del jugador
- `public/models/traffic-car.glb` — Autos del tráfico

Al existir esos archivos en `public/models/`, se cargarán automáticamente mediante `useGLTF`.

## Ejecución

```bash
npm install
npm run dev
```

- **Aplicación:** `http://localhost:5173`
- **Build de producción:** `npm run build`
