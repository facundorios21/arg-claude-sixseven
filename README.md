# six-seven

Un mod para Claude Code que anima a la mascota de la terminal: hace el gesto
"six seven" en la bienvenida, te acompaña arriba del prompt, teclea mientras
Claude trabaja, se ceba unos mates y baila.

## Cómo se ve

### Bailes y gol

<table>
  <tr>
    <td align="center"><img src="docs/nenemalo.gif" width="312" alt="La mascota baila breakdance con gafas"><br><code>/nenemalo</code></td>
    <td align="center"><img src="docs/moonwalk.gif" width="312" alt="La mascota se desliza para atrás"><br><code>/moonwalk</code></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/robot.gif" width="312" alt="La mascota baila como un robot, con ojos rojos"><br><code>/robot</code></td>
    <td align="center"><img src="docs/macarena.gif" width="312" alt="La mascota baila la macarena"><br><code>/macarena</code></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/gol.gif" width="312" alt="La mascota patea al arco y festeja el gol"><br><code>/gol</code></td>
  </tr>
</table>

### Reacciones

<table>
  <tr>
    <td align="center"><img src="docs/mate.gif" width="348" alt="La mascota se ceba un mate y lo toma"><br>Más de 2 minutos: mate</td>
    <td align="center"><img src="docs/asado.gif" width="348" alt="La mascota cocina un asado"><br>Más de 10 minutos: asado</td>
  </tr>
</table>

<table>
  <tr>
    <td align="center"><img src="docs/six-seven.gif" width="180" alt="La mascota sube y baja los brazos"><br>Six seven</td>
    <td align="center"><img src="docs/teclea.gif" width="180" alt="La mascota teclea"><br>Claude trabajando</td>
    <td align="center"><img src="docs/subagentes.gif" width="180" alt="Tres mini Claudes moviéndose"><br>Subagentes</td>
    <td align="center"><img src="docs/duerme.gif" width="180" alt="La mascota duerme"><br>Un minuto sin actividad</td>
  </tr>
  <tr>
    <td align="center"><img src="docs/voltereta.gif" width="180" alt="La mascota da una voltereta"><br>2 a 4 clics</td>
    <td align="center"><img src="docs/mareada.gif" width="180" alt="La mascota mareada, con estrellas"><br>5 a 8 clics</td>
    <td align="center"><img src="docs/enojada.gif" width="180" alt="La mascota enojada, con ojos rojos"><br>9 clics o más</td>
  </tr>
</table>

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
| Dibujos del mate y el asado | `hooks/treats.tsx`, y sus colores en `INKS` de `hooks/art.tsx` |
| Pasos de baile | `DANCES` en `hooks/dancer.tsx` |
| Reacciones, comandos y sonido | `hooks/register.tsx` |
