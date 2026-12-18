# six-seven

Un mod para Claude Code que anima a la mascota de la terminal: hace el gesto
"six seven" en la bienvenida, te acompaña arriba del prompt, teclea mientras
Claude trabaja, se ceba unos mates y baila.

## Instalación

En el prompt de una sesión de Claude Code en la terminal:

```
/plugin install six-seven --marketplace facundorios21/six-seven
```

Desde una shell:

```
claude plugin install six-seven --marketplace facundorios21/six-seven
```

En la app de escritorio: **+** junto al prompt, **Plugins**, **Add marketplace**
con `facundorios21/six-seven` y después **Add plugin**. La mascota se dibuja solo
en la terminal.

## Actualizaciones

Desde una shell:

```
claude plugin marketplace update six-seven-mods
claude plugin update six-seven@six-seven-mods
```

Después, `/reload-plugins` en las sesiones abiertas. Para que se actualice solo:
`/plugin`, pestaña **Marketplaces**, `six-seven-mods`, y activá la
actualización automática.

Para publicar una versión nueva hay que subir `version` en
`.claude-plugin/plugin.json`: sin ese cambio, nadie recibe los commits nuevos.

## Comandos

| Comando | Qué hace |
| --- | --- |
| `/mascota` | Muestra u oculta a la mascota de arriba del prompt. Se recuerda entre sesiones. |
| `/nenemalo` | Breakdance, con gafas. |
| `/moonwalk` | Se desliza para atrás de una punta a la otra. |
| `/robot` | Baila duro como un robot, bip bop. |
| `/macarena` | La macarena, con salto y giro. |
| `/gol` | La clava en el ángulo y lo festeja. Dura 6 segundos. |
| `/midia` | Lo que hizo hoy: tareas, subagentes, errores, mates, asados, bailes y goles. |

Cada baile dura 14,5 segundos. El mismo comando otra vez lo corta, y el de otro
baile lo cambia.

## A qué reacciona

- **Claude trabajando:** teclea. Si la tarea pasa de 2 minutos, se ceba un mate
  cada 20 segundos y sigue tecleando. Desde los 10 minutos, hace un asado.
- **Espera tu permiso o una respuesta:** levanta un cartel con "?".
- **Subagentes trabajando:** un mini Claude por cada uno, hasta 5, y "+N" si
  hay más. Se van cuando terminan.
- **Claude termina de responder, o escribís "67" o "six seven":** hace el gesto.
- **Falla un comando de Bash:** se agarra la cabeza.
- **Un minuto sin actividad:** se duerme. De 0 a 6 h, además bosteza.
- **Clics:** 1 hace el gesto, 2 a 4 seguidos una voltereta, 5 a 8 la marean y
  9 o más la enojan. Cada 67 clics acumulados hay fiesta.
- **Diciembre:** lleva gorro navideño.

La mascota aparece a la derecha con tu primer mensaje y necesita al menos 8 filas libres
arriba del prompt.

## Sonido

Usa `mpv` para el audio y `spd-say` (speech-dispatcher) para la voz. Está hecho
en Linux; no se probó en macOS ni en Windows.

- Al hacer clic suena el primer audio de `sounds/`. Si no hay, la voz del
  sistema dice "six seven".
- Cada baile usa la canción de `music/` que empieza con su nombre, como
  `macarena.mp3`. `/nenemalo` también acepta cualquier otro nombre. Si no hay,
  suena `base-original.wav`. `/gol` usa `gol.mp3` o la voz del sistema.

La música base (`base-original.wav`) fue generada con Claude.

## Personalización

Cloná el repositorio, editá el código y probalo con
`claude --plugin-dir <carpeta>`.

| Qué | Dónde |
| --- | --- |
| Forma, brazos y colores | `ARMS` y las constantes de `hooks/art.tsx` |
| Tiempos y cantidad de clics | Las constantes al principio de `hooks/mascot.tsx` |
| Cada cuánto toma mate | `MATE_AFTER_MS` y `MATE_EVERY_MS` en `hooks/mascot.tsx` |
| Cuándo arranca el asado | `GRILL_AFTER_MS` en `hooks/mascot.tsx` |
| Pasos de baile | `DANCES` en `hooks/dancer.tsx` |
| Reacciones, comandos y sonido | `hooks/register.tsx` |
