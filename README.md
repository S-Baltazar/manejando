# Manejando — Buenos Aires 3D

Simulador web de conducción libre en **Buenos Aires (CABA)** con un **Ford Taunus Coupé 2.3 GT (1983)** sobre cartografía real de **OpenStreetMap** importada con **Blosm** en Blender, calles procedurales y fachadas porteñas texturizadas. Desarrollado con **React, Three.js, React Three Fiber (R3F), Rapier Physics, Postprocessing y Tailwind CSS**.

## Características principales

- **Ciudad Autónoma de Buenos Aires (Microcentro / Obelisco / Av. 9 de Julio):** malla real de edificios y calles de OpenStreetMap (`public/models/buenos_aires_osm.glb`) con asfalto procedural PBR, veredas, cordones y fachadas/locales porteños texturizados.
- **Menú jugable en vivo:** configuración interactiva de hora del día (*Mediodía*, *Atardecer*, *Noche*), transmisión (*Automática* / *Manual*) y cámara sobre la ciudad 3D en tiempo real.
- **Celular con app Uber (`↑`):** desplegable desde la esquina inferior derecha presionando la flecha arriba (`ArrowUp`) o tocando la píldora `[↑] Celular` (*"Viajes próximamente"*).
- **Mapa expandible e interactivo (`M`):** minimapa en vivo que se expande con clic o `[M]`, con arrastre (*pan*), zoom con rueda del mouse, botón para centrar y marcadores de **Obelisco**, **YPF** (con carga de combustible) y **McDonald's**.
- **Modo horizontal para celular:** controles táctiles divididos izquierda/derecha en pantalla completa (`100dvh`), aviso para girar a horizontal y escalado compacto de HUD.
- **Colisiones exactas por raycast:** detección por raycast horizontal contra las mallas de edificios para evitar choques con espacios vacíos.

## Controles

- **Acelerar / Frenar / Reversa:** `W` `S` (o `↓` para frenar/reversa)
- **Dirección:** `A` `D` o `←` `→`
- **Freno de mano / Derrape:** `Espacio`
- **Celular (app Uber):** `↑` (Flecha arriba)
- **Expandir / Mover mapa:** `M` (arrastrar para mover, rueda del mouse para zoom, `Esc` para cerrar)
- **Cambios manuales (activando Caja Manual):** `Q` (bajar) / `E` (subir)
- **Cambiar cámara (Exterior / Interior 1P / Capó / Libre):** `C`
- **Luces delanteras (Apagadas / Bajas / Altas):** `L`
- **Reiniciar posición:** `R`

## Ejecución

```bash
npm install
npm run dev
```

- **Aplicación:** `http://localhost:5173`
- **Servidor API:** `http://localhost:3001`
- **Build de producción:** `npm run build`
