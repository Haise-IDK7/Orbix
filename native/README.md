# Orbix Native para Windows x64

Esta edición portátil se centra en la música. Usa Rust, Win32, Direct2D y DirectWrite. Funciona en paralelo con la edición clásica del repositorio. Puedes cerrar la clásica para usar solo el proceso nativo. No requiere WebView2, Bun, cuentas de Orbix ni permisos de administrador.

## Probar la sala

La isla y Ajustes → Música abren la interfaz clásica personalizable con el motor de búsqueda y sincronización de Rust. Consulta [los controles de la aplicación completa](../SETTINGS.md#full-screen-music-mode). Para usar la vista independiente descrita aquí, ejecuta el portátil o inicia `orbix.exe --orbix-native-room`.

Abre el ejecutable en Windows 10 versión 1809 o posterior, o Windows 11. Reproduce una canción en una aplicación que publique su sesión multimedia en Windows. Mueve el ratón para mostrar los controles. La ventana ocupa el monitor principal. Pulsa **M** para convertirla en una pequeña barra superior siempre visible. Pulsa **Esc** para salir.

Para probar sin reproductor, pulsa **D**. La demo visual de 29 segundos tiene marcas por palabra y traducción española integrada. No reproduce audio. Pulsa **T** y cambia de vista con **1** a **4**.

| Control | Función |
| --- | --- |
| 1 | Karaoke con portada y barrido progresivo en cada palabra |
| 2 | Enfoque con acercamiento y palabras anteriores en profundidad |
| 3 | Constelación con trazado progresivo, retícula y etiquetas |
| 4 | Impulso con desplazamiento lateral, escala y estela |
| T | Traducir, cancelar u ocultar. La traducción queda en memoria para volver a mostrarla |
| L | Cambiar destino entre español, inglés, portugués, francés, italiano y alemán. Pulsa T para traducir |
| + o − | Adelantar o retrasar las letras en pasos de 100 ms, hasta 10 segundos |
| Espacio | Reproducir o pausar |
| Flechas izquierda y derecha | Cambiar de pista. En la demo cambian la vista |
| Clic en la barra de progreso | Saltar a esa posición si el reproductor lo admite |
| R | Reducir movimiento y frecuencia de dibujo |
| E | Activar o desactivar la luz del borde |
| P | Mostrar FPS de dibujo y memoria residente del proceso en pantalla completa |
| D, M, Esc | Demo, modo compacto, salir |

## Letra y privacidad

El programa lee la sesión multimedia actual mediante GSMTC. La precisión depende de la posición publicada por el reproductor. La sala consulta título, artista y duración en [Better Lyrics](https://docs.betterlyrics.org/docs/providers), [Unison](https://docs.betterlyrics.org/unison), QQ mediante Better Lyrics y [LRCLIB](https://lrclib.net). Se prioriza una coincidencia con tiempos por palabra de TTML o QRC. Se usa LRC por línea cuando faltan marcas detalladas. Estos servicios pueden variar en cobertura y disponibilidad.

Se toma la portada inicial de Windows. Para navegadores, metadatos de vídeo o portadas pequeñas se consulta Deezer con título y artista, y se contrasta la duración. Si la búsqueda falla, la sala intenta identificar la grabación solo por título cuando conoce la duración. Una portada ambigua puede seguir siendo la del navegador. No se envía audio. Los datos de la canción se conservan en memoria durante la sesión.

Arrastra un archivo .lrc en UTF-8 de hasta 512 KB para reemplazar la letra de la pista actual. Sin sesión activa se abre una vista previa silenciosa. Los tiempos entre corchetes fijan el inicio de cada línea. Las etiquetas entre signos angulares fijan las palabras, como en [demo.lrc](demo.lrc). Cuando solo hay marcas por línea, Orbix distribuye el intervalo según la longitud de cada palabra y muestra «Ritmo estimado». Las pausas largas y las interpretaciones en vivo pueden necesitar un LRC mejor alineado.

Para traducir una canción real, Orbix pide confirmación antes de enviar la letra a [MyMemory](https://mymemory.translated.net/). El servicio tiene cuotas. Las líneas repetidas se envían una sola vez por traducción. Cambiar de canción o de idioma invalida los resultados pendientes. Una petición que ya salió puede terminar. La traducción acompaña la línea, el barrido sigue el idioma original.

## Compilar y probar

Con Rust estable y las herramientas de compilación de Windows instaladas, desde la raíz del repositorio ejecuta

```powershell
cd native
cargo test --locked
cargo clippy --locked --all-targets -- -D warnings
cargo build --release --locked
.\target\release\orbix-native.exe --demo
```

El icono se toma de la edición clásica si se dispone del compilador de recursos. Para compilar desde Linux se usó el destino x86_64-pc-windows-gnu con MinGW-w64 y windres.

## Comprobar el rendimiento

El dibujo usa plazos absolutos de 16,667 ms con objetivo de 60 FPS en reproducción, 33 ms con movimiento reducido, 100 ms en modo compacto y 1 s en pausa. Los eventos pueden provocar actualizaciones adicionales. Se omite el dibujo al minimizar. El motor conserva hasta 1600 × 1600 píxeles de la portada, usa una textura aparte de 48 × 48 para el desenfoque fluido y limita la caché de diseños de texto a 384 entradas por peso. La red y la lectura de Windows se ejecutan en hilos separados.

Para comparar versiones, usa el mismo reproductor, pista, resolución y monitor durante al menos un minuto después del calentamiento. Mide cada versión por separado. En la edición clásica incluye los procesos WebView asociados. **P** cuenta los fotogramas dibujados por Orbix y muestra el conjunto de trabajo del proceso en MiB. No mide la memoria de la GPU ni confirma la frecuencia efectiva del monitor. Registra también cambios de pista, pausas, búsqueda, cierre y reapertura.

La sala nativa por sí sola no modifica la barra de tareas. El indicador P mide solo el proceso de la sala, incluso al abrirla desde la edición completa. El dock general, bloqueo, widgets, ajustes del escritorio, traducción mediante Azure y otras utilidades siguen en la edición clásica. Esta versión usa la sesión actual del sistema, sin iniciar sesión en Spotify. Las preferencias de esta vista duran hasta cerrarla.
