# six-seven

Un mod para Claude Code que anima a la mascota de la terminal: hace el gesto
"six seven" en la bienvenida, te acompaña arriba del prompt, teclea mientras
Claude trabaja y baila breakdance.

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
| `/nenemalo` | Baila 14,5 segundos con música. Otra vez, para cortarla. |

## A qué reacciona

- **Claude trabajando:** teclea.
- **Claude termina de responder, o escribís "67" o "six seven":** hace el gesto.
- **Falla un comando de Bash:** se agarra la cabeza.
- **Un minuto sin actividad:** se duerme. De 0 a 6 h, además bosteza.
- **Clics:** 1 hace el gesto, 2 a 4 seguidos una voltereta, 5 a 8 la marean y
  9 o más la enojan. Cada 67 clics acumulados hay fiesta.
- **Diciembre:** lleva gorro navideño.

La mascota aparece con tu primer mensaje y necesita al menos 8 filas libres
arriba del prompt.

## Sonido

Usa `mpv` para el audio y `spd-say` (speech-dispatcher) para la voz. Está hecho
en Linux; no se probó en macOS ni en Windows.

- Al hacer clic suena el primer audio de `sounds/`. Si no hay, la voz del
  sistema dice "six seven".
- `/nenemalo` usa el primer audio que agregues a `music/`. Si no hay, suena
  `base-original.wav`.

## Personalización

Cloná el repositorio, editá el código y probalo con
`claude --plugin-dir <carpeta>`.

| Qué | Dónde |
| --- | --- |
| Forma, brazos y colores | `ARMS` y las constantes de `hooks/art.tsx` |
| Tiempos y cantidad de clics | Las constantes al principio de `hooks/mascot.tsx` |
| Pasos de baile | `MOVES` en `hooks/dancer.tsx` |
| Reacciones, comandos y sonido | `hooks/register.tsx` |
