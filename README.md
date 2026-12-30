# six-seven

Un mod para Claude Code, en la terminal y en la app de escritorio, que anima a la
mascota: hace el gesto
"six seven" en la bienvenida, te acompaña arriba del prompt, teclea mientras
Claude trabaja, se ceba unos mates y baila.

## Cómo se ve

### Bailes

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
    <td align="center"><img src="docs/tango.gif" width="312" alt="La mascota, con sombrero, baila un tango con Claudia"><br><code>/tango</code>, con Claudia</td>
  </tr>
</table>

### `/gol`

<table>
  <tr>
    <td align="center"><img src="docs/gol-angulo.gif" width="312" alt="La mete en el ángulo y lo festeja"><br><code>angulo</code></td>
    <td align="center"><img src="docs/gol-chilena.gif" width="312" alt="Hace un gol de chilena"><br><code>chilena</code></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/gol-cano.gif" width="312" alt="El arquero salta y la pelota le pasa por abajo"><br><code>caño</code></td>
    <td align="center"><img src="docs/gol-palo.gif" width="312" alt="La pelota pega en el palo y vuelve"><br><code>palo</code></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/gol-atajada.gif" width="312" alt="El arquero ataja la pelota"><br><code>atajada</code></td>
    <td align="center"><img src="docs/gol-tribuna.gif" width="312" alt="La pelota se va por arriba del arco"><br><code>tribuna</code></td>
  </tr>
</table>

### Reacciones

<table>
  <tr>
    <td align="center"><img src="docs/teclea.gif" width="400" alt="La mascota escribe código en su notebook"><br>Claude trabajando</td>
    <td align="center"><img src="docs/falla.gif" width="400" alt="La mascota se agarra la cabeza y la pantalla se pone roja"><br>Falla un comando</td>
  </tr>
  <tr>
    <td align="center"><img src="docs/mate.gif" width="400" alt="La mascota toma mate y le ceba uno a su compañero de boina"><br>Más de 2 minutos: ronda de mate</td>
    <td align="center"><img src="docs/asado.gif" width="400" alt="La mascota cocina un asado"><br>Más de 10 minutos: asado</td>
  </tr>
</table>

<table>
  <tr>
    <td align="center"><img src="docs/six-seven.gif" width="180" alt="La mascota sube y baja los brazos"><br>Six seven</td>
    <td align="center"><img src="docs/subagentes.gif" width="180" alt="Tres mini Claudes con casco, trabajando"><br>Subagentes</td>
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
/plugin install six-seven --marketplace facundorios21/arg-claude-sixseven
```

Desde una shell:

```
claude plugin install six-seven --marketplace facundorios21/arg-claude-sixseven
```

En la app de escritorio: **+** junto al prompt, **Plugins**, **Add marketplace**
con `facundorios21/arg-claude-sixseven` y después **Add plugin**.

### En la app de escritorio

La mascota vive arriba del cuadro de mensajes de la pestaña **Code**, a la
derecha, con los mismos comandos, bailes, sonidos y clics que en la terminal.
Cambian tres cosas:

- Aparece y saluda apenas abrís la sesión, sin esperar tu primer mensaje.
- Cuando Claude espera tu permiso o una respuesta, el cartel "?" lo levanta ahí
  mismo, y no sobre la pregunta.
- La app no muestra la bienvenida de la terminal.

En VS Code y en el celular no se dibuja.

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
| `/tango` | Un tango con Claudia: caminata, corte, giro y quebrada. |
| `/gol` | Patea al arco, y a veces la erra. Para elegir la jugada: `/gol chilena`, `angulo`, `caño`, `palo`, `atajada` o `tribuna`. Dura 7 segundos, o lo que dure tu `gol.mp3`. |
| `/midia` | Lo que hizo hoy: tareas, subagentes, errores, mates, asados, bailes, goles y errados. |

Cada baile dura lo que dure su música: un clip corto o un tema entero. El mismo
comando otra vez lo corta, y el de otro baile lo cambia. Sin sonido, dura 14,5
segundos.

## A qué reacciona

- **Claude trabajando:** programa en su notebook. Si la tarea pasa de 2 minutos, arma una ronda
  de mate cada 20 segundos con su compañero de boina, y sigue programando. Cuando el
  compañero dice "gracias", se saltea una vuelta. Con menos de 60 columnas, toma solo. Desde los 10 minutos, hace un asado.
- **Espera tu permiso o una respuesta:** levanta un cartel con "?".
- **Subagentes trabajando:** un mini Claude con casco por cada uno, hasta 5, y "+N" si
  hay más. Se van cuando terminan.
- **Claude termina de responder, o escribís "67" o "six seven":** hace el gesto.
- **Falla un comando de Bash o PowerShell:** se agarra la cabeza, con la pantalla en rojo.
- **Un minuto sin actividad:** se duerme. De 0 a 6 h, además bosteza.
- **Clics:** 1 hace el gesto, 2 a 4 seguidos una voltereta, 5 a 8 la marean y
  9 o más la enojan. Cada 67 clics acumulados hay fiesta.
- **Diciembre:** lleva gorro navideño.

En la terminal, la mascota aparece a la derecha con tu primer mensaje y necesita al menos 8 filas libres
arriba del prompt.

## Sonido

Anda con lo que trae cada sistema. Si tenés `mpv` o `ffplay`, los usa primero.

| Sistema | Audio | Voz |
| --- | --- | --- |
| Linux y WSL | `pw-play`, `paplay` o `aplay` | `spd-say`, `espeak-ng` o `espeak` |
| macOS | El reproductor del sistema (`afplay`) | La del sistema (`say`) |
| Windows | PowerShell | La del sistema |

Si nada de eso está, la mascota se mueve igual, en silencio. Los `.wav` son los
más seguros; `.ogg` y `.opus` pueden necesitar `mpv`.

Poné tus audios en estas carpetas, que las actualizaciones no tocan. Si no
existen, crealas:

- Canciones: `~/.claude/six-seven/music/`
- Sonido del clic: `~/.claude/six-seven/sounds/`

En Windows, `~` es tu carpeta de usuario. Si usás `CLAUDE_CONFIG_DIR`, van en su
`six-seven/`. También sirven `music/` y `sounds/` del plugin, pero cada
actualización las reemplaza.

- Al hacer clic suena el primer audio de `sounds/`. Si no hay, la voz del
  sistema dice "six seven".
- Cada baile usa la canción de `music/` que empieza con su nombre, como
  `macarena.mp3`. `/nenemalo` también acepta cualquier otro nombre. Si no hay,
  suena `base-original.wav`. `/tango` tiene su propia base,
  `tango-original.wav`. `/gol` usa `gol.mp3` si entra, o la voz del sistema.

La música base (`base-original.wav` y `tango-original.wav`) fue generada con Claude.

## Personalización

Cloná el repositorio, editá el código y probalo con
`claude --plugin-dir <carpeta>`.

| Qué | Dónde |
| --- | --- |
| Forma, brazos y colores | `ARMS` y las constantes de `hooks/art.tsx` |
| Tiempos y cantidad de clics | Las constantes al principio de `hooks/mascot.tsx` |
| Cada cuánto toma mate | `MATE_AFTER_MS` y `MATE_EVERY_MS` en `hooks/mascot.tsx` |
| Cuándo arranca el asado | `GRILL_AFTER_MS` en `hooks/mascot.tsx` |
| Dibujos de la notebook, el mate y el asado | `hooks/treats.tsx`, y sus colores en `INKS` de `hooks/art.tsx` |
| Pasos de baile | `DANCES` en `hooks/dancer.tsx` |
| Reacciones, comandos y sonido | `hooks/register.tsx` |
