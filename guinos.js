// Guiños de cine, series y juegos: frases que van cambiando, logros secretos y palabras secretas.
// Nada de esto añade botones. Las frases acompañan a un aviso, nunca lo sustituyen: lo que se va a borrar se dice siempre aparte.
const read = (k, d) => { try { return JSON.parse(localStorage.getItem('ap-' + k)) ?? d; } catch { return d; } };
const keep = (k, v) => { try { localStorage.setItem('ap-' + k, JSON.stringify(v)); } catch {} };

// ---- Frases ----
export const QUIPS = {
  // Al eliminar algo que va a la papelera
  bin: ['¡No puedes pasar! …¿o sí?', 'Hasta la vista, baby.', 'Le haré una oferta que no podrá rechazar.', 'Dracarys.', 'El Nota no lo aprobaría.', 'Ezequiel 25:17. Ya sabes cómo sigue.', 'Un cuaderno menos que llevar a Mordor.', 'Winston, necesito una cena para uno.', 'Este no era el cuaderno que buscabas.',
    'Como lágrimas en la lluvia…', 'El invierno se acerca para él.', 'Que le corten la cabeza, dijo la Reina de Corazones.', 'F para presentar tus respetos.', '¡Wilson! ¡Wilsooon!', 'Se va a dormir con los peces.', 'Ha perdido el juego de tronos.', 'Jack, hay sitio para los dos en la tabla.', 'Yo soy inevitable, dijo el botón.', 'El tren de las 3:10 sale hacia la papelera.', 'Tú eliges: pastilla roja o pastilla azul.',
    'Houston, tenemos un cuaderno menos.', 'Ya no estamos en Kansas.', 'Alguien ha dicho las tres palabras: fin del cuaderno.', 'Un último baile y a la papelera.'],
  // Al eliminar para siempre
  gone: ['Ni las bolas de dragón lo traerían de vuelta.', 'Al Monte del Destino, y sin águilas de vuelta.', 'Esto es el chasquido, y aquí no hay viaje en el tiempo.', 'Nunca más, dijo el cuervo.', 'Valar morghulis.', 'Aquí no hay hoguera en la que reaparecer.', 'No queda ninguna pluma de fénix.', 'Ni el DeLorean llega a tiempo después de esto.', 'Fundido a negro.', 'Game over. Sin monedas para continuar.', 'Todos esos momentos se perderán en el tiempo.', 'Los cazafantasmas no aceptan devoluciones.', 'Será como si Clementine y Joel no se hubieran conocido.', 'Nadie oirá su grito en el espacio.', 'Hola, oscuridad, vieja amiga.'],
  // Papelera
  trash: ['No todo lo que anda errante está perdido.', 'Volveré.', 'Aquí abajo todos flotan.', 'El vertedero de Toy Story, pero con salida.', 'Bienvenidos al Upside Down de los apuntes.', 'Compactador de basura de la Estrella de la Muerte, nivel 30 días.', 'Lo que está muerto no puede morir.', 'El cementerio de los libros olvidados.', 'Aquí duerme Gollum.', 'La zona negativa, con fecha de caducidad.', 'Todavía se les puede resucitar. Son 30 días, no tres.', 'El cuarto de los trastos de Monica.'],
  back: ['¡Está vivo! ¡Está vivo!', 'He vuelto. Dijo que volvería.', 'Ha pasado por el Pozo de Lázaro.', 'Gandalf el Gris cayó; ha vuelto el Blanco.', 'Cola de fénix usada con éxito.', 'La muerte no era para tanto.', 'Repatriado. Bienvenido a esta orilla.', 'Levántate, Jon Nieve.', 'Como Uma Thurman, ha salido del ataúd.', 'Jugador 1, continúa.', 'Ha encontrado el camino de vuelta a casa, como E. T.', 'Me alegra que volvamos a vernos, señor Anderson.', 'Encendiste la hoguera.', '1UP para este.'],
  // Sitios vacíos
  empty: ['En un agujero en el suelo vivía un cuaderno…', 'Hace mucho tiempo, en una carpeta muy, muy lejana…', 'El principio de una gran amistad.', 'Si lo construyes, ellos vendrán.', 'El primer paso es cruzar la puerta, Frodo.', 'Bienvenido al desierto de lo real.', 'Esto está más vacío que el Hotel Overlook en invierno.', 'Nivel 1-1. Pulsa Start.', 'Un folio en blanco y un gran poder.', 'Te has despertado en una celda. Coge una llave, o un lápiz.', 'Aquí empieza el camino del héroe.', 'Mamá siempre decía que un cuaderno es como una caja de bombones.'],
  lost: ['Estos no son los cuadernos que buscas.', 'Gracias, Mario, pero tu cuaderno está en otro castillo.', 'El mapa del merodeador tampoco lo encuentra.', 'Ni Sherlock.', 'Seguimos buscando a Nemo.', 'Ni con la brújula de Jack Sparrow.', 'El archivo está incompleto, diría Obi-Wan.', '¿Dónde está Wally?', 'La verdad está ahí fuera, pero aquí no.', 'Hay una página en blanco donde debería estar.', 'La princesa está en otro castillo y el cuaderno, también.', 'Ni el ojo de Sauron lo ve.'],
  noStar: ['Sin marcas en el mapa. Explora un poco.', 'Aún no brilla ninguna, como las luces de Gondor.', 'Ninguna estrella de siete puntas a la vista.'],
  board: ['Nieva en Fargo.', 'Como la sala blanca de Matrix, sin las armas.', 'Dales una página en blanco y moverán el mundo.', '¡A rutas salvajes!', 'Bart, tú escribes cien veces.'],
  clear: ['Un chasquido y todo en equilibrio.', 'Wingardium… ¿dónde está todo?', 'El neuralizador ha funcionado.', 'Obliviate.', '¡Mira aquí, por favor! Flash.', 'Todo limpio. El señor Lobo cobra por horas.', 'Soluciono problemas, dijo el señor Lobo.', 'Nieve sobre la pizarra, sonido de viento.', 'Como un eterno resplandor.', 'Volvemos a la casilla de salida, como en Jumanji.'],
  // Copias de seguridad
  saved: ['Partida guardada. Conexión terminada.', 'Snake, los apuntes están a salvo.', 'Has descansado en la hoguera.', 'Gringotts no los guarda mejor.', 'Guardado en carbonita.', 'Una copia para gobernarlas a todas.', 'Sala segura: suena la musiquita de la máquina de escribir.', 'Horrocrux creado, pero del bueno.', 'El arca está en el almacén, bien numerada.', 'Ni Danny Ocean entraría ahí.', 'Punto de control alcanzado.', 'Cinta entregada a Otacon.', 'Los planos ya están dentro de R2-D2.', 'Ahora tienes una vida extra.'],
  late: ['Es peligroso ir solo: lleva una copia.', 'Houston, aún no tenemos un problema.', 'El invierno se acerca.', 'Guarda antes del jefe final.', 'Tengo un mal presentimiento sobre esto.', 'Necesitaremos una copia más grande.', 'Todo guionista sabe lo que pasa si no guardas.', 'Recuerda a los de Toy Story 2: casi la borran entera.'],
  load: ['Calculando la ruta del corredor Kessel…', 'Enseñando a Groot a decir otra cosa…', 'Cargando el condensador de fluzo…', 'Alimentando a los gremlins antes de medianoche…', 'Afilando la katana de Hattori Hanzō…', 'Repostando en Los Pollos Hermanos…', 'Las pelotas de ping-pong ya están en Jumanji…', 'Esperando a que el águila llegue a Mordor…', 'Atando los paquetes a la espalda…', 'Soplando el cartucho…', 'Haciendo cola detrás de Jabba…', 'Buscando el androide correcto…', 'Ajustando las pesas de Rocky…', 'Pidiendo un cuarto de libra con queso…', 'Plegando una ciudad, como en Origen…', 'Preguntando a HAL si abre la puerta…'],
  pdf: ['Adquirido. ¿Qué compras, forastero?', 'Un nuevo fichaje para la banda.', 'Obtienes: un pergamino.', 'Bienvenido a la Resistencia.', 'Un PDF nunca llega tarde, ni pronto: llega cuando se lo propone.', 'Sube, perdedor, nos vamos a estudiar.', 'Ahora es uno de los nuestros.', 'El paquete ha llegado a su destino.', 'Le mostraré lo profunda que es la madriguera.'],
  // Cosas del día a día
  doubt: ['Solo sabes, Jon Nieve, que no sabes nada.', 'Elemental… cuando alguien te lo explique.', 'La verdad está ahí fuera.', 'Hacer preguntas es de Ravenclaw.', 'El acertijo de Gollum era más fácil.', 'Un detective como Columbo diría: una cosa más…', 'Pregúntaselo a Hermione.', 'Expediente X abierto.', 'Doctor House: nunca es lupus.', 'La respuesta es 42. Falta la pregunta.', '¡Qué rayos!, diría Jesse. Luego lo miras.'],
  doubts: ['Uno no entra sin más en el examen.', 'Conócelas como a tus enemigos, Michael.', 'El tablero con hilos rojos de un detective.', 'Atrapa a todas.', 'Este es tu muro de Zelda: resuélvelo.', 'La fuerza es intensa en quien pregunta.', 'Tu entrenamiento no ha terminado, joven padawan.'],
  ask: ['¿Por qué tan serio?', 'El juego está en marcha, Watson.', 'Enfoca y mejora la imagen.', 'Bienvenido al club de la duda. Aquí sí se habla de ella.', 'Un anillo para rodearla.'],
  star: ['Mi tesoro…', 'La elegida.', 'Una estrella ninja para esta página.', 'Objeto raro conseguido.', 'Segunda estrella a la derecha y todo recto hasta mañana.', 'Una estrella más, como en Super Mario 64.', 'Cinco estrellas en GTA, pero de las buenas.', 'Directa al salón de la fama.'],
  bare: ['Modo sigilo, Snake.', 'Capa de invisibilidad puesta.', 'Ahora me ves…', 'Kaiser Sozé: y así, sin más, desapareció.', 'La caja de cartón funciona.', 'Sin subtítulos ni palomitas.', 'El Anillo te esconde de todo.', 'Ninja desaparece.', 'Solo tú y el folio, como en un duelo de Leone.'],
  copy: ['Jutsu: multiclones de sombra.', 'El truco final, acto tercero.', 'Ataque de los clones.', 'Orphan Black de los trazos.', 'Ditto ha usado Transformación.', 'Un replicante indistinguible.'],
  style: ['El talento de Mr. Ripley.', 'Mimetizado como Mística.', 'Kirby aprende una habilidad nueva.', 'Aprendiz de T-1000.', 'Ahora sabes kung-fu.', 'Ditto estaría orgulloso.'],
  tpl: ['Hazlo tú mismo, diría Tyler Durden.', 'Receta aprendida.', 'El molde del T-800.', 'La artesanía sube de nivel.', 'Los enanos de Moria la firmarían.'],
  tpls: ['¿Qué compras, forastero?', 'El armario de Batman, pero en papel.', 'Como elegir varita: la hoja elige al alumno.'],
  scan: ['Enfoca. Gira. Mejora la imagen.', 'Ya no es un replicante: es un original.', 'De este lado del espejo, como Alicia.', 'El T-800 ha identificado la hoja.', 'Digitalizado. Bienvenido a Tron.'],
  scanning: ['Consultando a los precogs…', 'Afinando la máquina Voight-Kampff…', 'Poniendo orden como el señor Miyagi…'],
  rec: ['La conversación, toma uno.', 'Este mensaje no se autodestruirá.', 'Diane, son las 11:30 de la mañana…', 'El micro está abierto, buenos días, Vietnam.', 'Códec en la frecuencia 140.85.', 'La vida de los otros, versión clase.', 'Cinta encontrada en una cabaña del bosque.'],
  recEnd: ['¡Corten! Es buena.', 'Y el Óscar al mejor sonido…', 'Cinta a buen recaudo, agente Cooper.', 'Eso es todo, amigos.', 'Buenas noches y buena suerte.'],
  arch: ['Lo tienen los mejores. Los mejores.', 'Almacén 51, pasillo 9, caja 906753.', 'Congelada en carbonita.', 'Retirada en la Comarca.', 'Nos vemos en la próxima temporada.', 'Criogenizada hasta el año 3000, como Fry.', 'Su guardia ha terminado.'],
  unarch: ['La banda vuelve a juntarse.', 'Descongelada, como el Capitán América.', 'Me sacaron otra vez, diría Michael Corleone.', 'Regresa para una última misión.', 'Estreno de la nueva temporada.'],
  old: ['¿Carreteras? Adonde vamos no necesitamos carreteras.', '¡Gran Scott! 1,21 gigavatios.', 'No hables con tu yo del pasado.', 'La última cruzada por tus apuntes.', 'Doctor Strange ha mirado 14 000 605 versiones.', 'Lo que pasó, pasó.', 'Atrapado en el tiempo, pero a propósito.', 'Rebobina, sé amable.'],
  oldBack: ['Has vuelto a 1985, y todo sigue en su sitio.', 'Línea temporal restaurada.', 'Te esperábamos ayer, diría Tenet.', 'El condensador de fluzo ha funcionado.', 'Carga rápida, como los tramposos.', 'El giratiempo ha dado una vuelta.', 'El bucle se ha cerrado.'],
  export: ['El paquete está listo, Sam Porter Bridges.', 'Tu misión, si decides aceptarla: entregarlo.', 'Entrega a domicilio desde Los Pollos Hermanos.', 'La lechuza espera en la ventana.', 'Frank Martin: nunca se abre el paquete.', 'Planet Express: buenas noticias, gente.', 'Para: Kevin. De: los Reyes Magos.', 'Que llegue antes que Phileas Fogg.'],
  current: ['Tengo el poder.', 'Eres lo último de lo último, como el T-1000.', 'Nada nuevo en el frente.', 'Ya estás en el endgame.', 'Este es el camino.', 'Nivel máximo alcanzado.', 'Bond llevaría la misma.'],
  only: ['Solo puede quedar una.', 'El último de los mohicanos.', 'Es la leyenda.'],
  fingers: ['Un dedo es todo lo que necesitaba Pai Mei.', 'E. T., mi casa, mi folio.', 'La técnica de los cinco puntos de la palma.', 'Miguel Ángel lo habría firmado.'],
  draft: ['Mucho trabajo y poca diversión hacen de Jack un chico aburrido.', 'La libreta de Will Hunting.', 'Aquí se hacen los planes de Ocean’s Eleven.', 'Ecuaciones en la ventana, sin ventana.', 'Lo que pasa en el borrador se queda en el borrador.'],
  paste: ['Lleva el paquete hasta la página de destino.', 'Ctrl + C, diría Neo.', 'Cargado en la mochila de Dora.'],
  subject: ['Defensa contra las Artes Oscuras', 'Química con el señor White', 'Historia de Roma, por Máximo Décimo', 'Física para viajar en el tiempo', 'Arqueología del doctor Jones', 'Élfico I', 'Economía con Gordon Gekko', 'Kung-fu aplicado', 'Cocina con Remy', 'Cálculo con Will Hunting', 'Derecho con Saul Goodman', 'Biología del xenomorfo', 'Lengua klingon', 'Astronomía para pequeños príncipes', 'Ética para replicantes', 'Música con el señor Schneebly'],
  name: ['El señor de los apuntes', 'Apuntes, volumen 1', 'Derivadas sin cadenas', 'El padrino de los temas', 'El código 2.º trimestre', 'Regreso al tema 1', 'Malditos teoremas', 'La comunidad del apunte', 'Temas encadenados', 'Los odiosos ocho temas', 'El imperio contraestudia', 'Repaso en el tiempo', 'La guerra de los temarios', 'Érase una vez en clase', 'El caballero oscuro de la biblioteca', 'Lo que el tema se llevó', 'Apuntes Solid', 'El último examen', 'Pesadilla antes del parcial', 'Cuaderno Stranding'],
};
let fresh = null;
// Saca frases sin repetir hasta que se acaban todas las de ese montón.
export function quip(k) {
  const all = QUIPS[k], bag = fresh ??= read('bolsa', {}); let left = (bag[k] || []).filter(i => i < all.length);
  if (!left.length) left = all.map((_, i) => i).filter(i => all.length < 2 || i !== bag['_' + k]);
  const [i] = left.splice(Math.floor(Math.random() * left.length), 1); bag[k] = left; bag['_' + k] = i; keep('bolsa', bag); return all[i];
}
// Títulos de las versiones anteriores, por capítulos. Cada versión conserva siempre el suyo.
const CHAPTERS = ['La novia de los apuntes', 'Los cuatro de la última fila', 'El origen de un tema', 'Enfrentamiento en la biblioteca', 'El hombre de Okinawa y su lápiz', 'La tumba solitaria del tema 3', 'La cruel tutela del profesor', 'Cara a cara con el parcial', 'Una noche alemana en la cafetería', 'La venganza de los subrayados', 'El reloj de oro', 'La situación de Bonnie', 'Las dos torres de folios', 'La sombra del pasado', 'Muchos encuentros', 'El puente de Khazad-dûm', 'Un atajo para encontrar setas', 'El contraataque del temario', 'Una nueva esperanza', 'El episodio de la mosca', 'Ozymandias', 'Las lluvias de Castamere', 'El profesor que llegó del frío', 'La clase roja', 'El chico que sobrevivió al lunes', 'El largo adiós del boli azul'];
export const chapter = (t, n) => `Capítulo ${n}: ${CHAPTERS[Math.floor(t / 1000) % CHAPTERS.length]}`;

// Avisos por el nombre de un cuaderno nuevo
const NAMES = [[/death\s*note/i, 'Cuidado con los nombres que apuntas aquí.'], [/mordor/i, 'Uno no entra sin más en Mordor.'], [/necronomic/i, 'Klaatu, barada… y la última palabra, clarita.'], [/diario|riddle/i, 'Hola. Me llamo Tom Ryddle.'], [/batman|gotham/i, 'Es el cuaderno que merecemos.'], [/hogwarts|magia/i, 'Juro solemnemente que mis intenciones no son buenas.'], [/qu[ií]mica/i, 'Yo soy el que aprueba.'], [/[áa]lgebra|matem/i, 'La respuesta es 42.'], [/historia/i, 'Debería estar en un museo.'], [/f[ií]sica/i, 'Bazinga.'], [/programaci|inform[áa]tica/i, 'Hola, mundo. Despierta, Neo.'], [/biolog/i, 'La vida se abre camino.'], [/filosof/i, 'Pienso, luego el Nota existe.'], [/latin|lat[ií]n/i, 'Romani ite domum, cien veces antes del amanecer.'], [/examen|parcial/i, 'Que los juegos del hambre comiencen.'], [/m[úu]sica/i, 'No es mi tempo.'], [/derecho/i, 'Mejor llama a Saul.'], [/econom/i, 'El dinero nunca duerme.'], [/medicina|anatom/i, 'Nunca es lupus.'], [/lengua|literatura/i, '¡Oh, capitán, mi capitán!'], [/ingl[ée]s/i, 'Do you speak it?'], [/geograf/i, 'El mapa es el camino, y la cruz marca el lugar.']];
export const named = n => NAMES.find(([r]) => r.test(n))?.[1];

// Días señalados: [mes, día, frase]. Salen una vez, al abrir la app ese día.
const DAYS = [[1, 3, 'Hoy cumple años Tolkien. Brindis: ¡por el Profesor!'], [2, 2, 'Día de la Marmota. ¿Esto no lo habíamos vivido ya?'], [3, 10, 'Mar10: hoy los hongos cuentan como merienda.'], [3, 14, 'Día de pi. 3,14159… y una buena tarta.'], [3, 25, 'Hoy cayó Sauron. Un día bastante bueno para estudiar.'], [4, 26, 'LV-426: mantén la distancia con los huevos.'], [5, 4, 'Que la fuerza te acompañe.'], [5, 25, 'Día de la Toalla. No olvides la tuya.'], [8, 29, 'Hoy Skynet toma conciencia. Tú, a lo tuyo.'], [9, 1, 'El expreso de Hogwarts sale a las 11, andén 9 y ¾.'], [9, 22, 'Cumpleaños de Bilbo y Frodo. Hay pastel en la Comarca.'], [10, 3, 'Es 3 de octubre.'], [10, 21, 'Hoy llegan Marty y Doc desde 1985.'], [10, 31, 'Esto es Halloween. Dulces, truco o temario.'], [11, 5, 'Recuerda, recuerda, el cinco de noviembre.'], [12, 24, 'Yippee-ki-yay. Sí, es una peli de Navidad.']];
export function dayLine(d = new Date()) {
  const x = DAYS.find(([m, n]) => m === d.getMonth() + 1 && n === d.getDate()), id = d.toDateString(); if (!x || read('fecha', '') === id) return null;
  keep('fecha', id); return x[2];
}

// ---- Logros secretos ----
// [id, título, qué hiciste, pista mientras es secreto]
export const AWARDS = [
  ['viaje', 'Un viaje inesperado', 'Crear tu primer cuaderno.', 'Todo empieza saliendo por la puerta.'],
  ['anillo', 'Una página para gobernarlas a todas', 'Escribir 20 páginas de un mismo cuaderno.', 'Llena uno hasta el borde.'],
  ['tiburon', 'Necesitarás una estantería más grande', 'Tener 10 cuadernos.', 'La biblioteca crece.'],
  ['siete', 'Los siete magníficos', 'Tener 7 asignaturas.', 'Reúne a la cuadrilla.'],
  ['soledad', 'Cien páginas de soledad', 'Escribir 100 páginas.', 'Macondo no se escribió en un día.'],
  ['goku', '¡Son más de 9000!', 'Pasar de 9000 trazos.', '¿Qué dice el medidor de fuerza?'],
  ['noche', 'La noche es oscura y alberga exámenes', 'Escribir entre la medianoche y las cinco.', 'Algunos solo estudian con luna.'],
  ['marmota', 'Atrapado en el tiempo', 'Escribir en 7 días distintos.', 'Otra vez suena el despertador.'],
  ['tesoro', 'Mi tesoro', 'Poner un cuaderno en favoritos.', 'Uno de ellos te llama…'],
  ['cine', 'El director’s cut', 'Poner una portada de cine.', 'Luces, cámara…'],
  ['infinito', 'Hasta el infinito y más allá', 'Crear una pizarra sin límite.', 'Sin bordes ni horizonte.'],
  ['watson', 'Elemental, querido Watson', 'Marcar 5 dudas.', 'Pregunta mucho.'],
  ['caja', '¿Qué hay en la caja?', 'Tapar algo con cinta.', 'Esconde la respuesta.'],
  ['sable', 'Un arma elegante', 'Usar el puntero láser.', 'Para tiempos más civilizados.'],
  ['ripley', 'El talento de Mr. Ripley', 'Copiar el estilo de un trazo.', 'Imita a la perfección.'],
  ['bucle', 'Vivir. Morir. Repetir.', 'Deshacer 20 veces seguidas.', 'Arrepiéntete mucho, muy seguido.'],
  ['mejora', 'Mejora la imagen', 'Escanear una hoja.', 'Como en las series de policías.'],
  ['conversacion', 'La conversación', 'Grabar una clase.', 'Alguien escucha.'],
  ['grindhouse', 'Programa doble', 'Abrir dos cuadernos a la vez.', 'Dos por el precio de uno.'],
  ['tetris', 'Todo encaja', 'Añadir una tabla.', 'Piezas, filas y columnas.'],
  ['sigilo', 'Modo sigilo', 'Ocultar la interfaz.', 'Desaparece con cuatro dedos.'],
  ['chasquido', 'Perfectamente equilibrado', 'Borrar una página entera.', 'Un solo gesto y nada queda.'],
  ['hoguera', 'Hoguera encendida', 'Hacer una copia de seguridad.', 'Descansa antes del jefe.'],
  ['paquete', 'Entrega completada', 'Exportar un cuaderno.', 'Reconecta a la humanidad.'],
  ['fenix', 'Ha resucitado', 'Recuperar algo de la papelera.', 'No todo lo perdido lo está.'],
  ['delorean', 'A 88 millas por hora', 'Volver a una versión anterior.', 'Cambia el pasado.'],
  ['arca', 'El arca archivada', 'Archivar una asignatura.', 'Acaba en un almacén enorme.'],
  ['conejo', 'La madriguera del conejo', 'Descubrir un secreto.', 'El buscador entiende más de lo que dice.'],
  ['halliday', 'El huevo de Halliday', 'Descubrir 10 secretos.', 'Sigue bajando por la madriguera.'],
  ['platino', 'Has pasado el juego', 'Conseguir todos los demás.', 'Después de los créditos.']
];
const won = () => read('logros', {});
export const awards = won;
export function award(id) {
  const w = won(); if (w[id]) return false; w[id] = { t: Date.now(), new: 1 };
  if (AWARDS.every(([x]) => x === 'platino' || w[x])) w.platino ??= { t: Date.now(), new: 1 };
  keep('logros', w); return true;
}
// Los conseguidos que aún no se han enseñado.
export function newAwards() {
  const w = won(), list = AWARDS.filter(([id]) => w[id]?.new); if (list.length) { for (const [id] of list) delete w[id].new; keep('logros', w); } return list;
}
// Los que salen de lo que ya hay guardado; así cuentan también los apuntes de antes.
export function review({ folders, books, pages }) {
  const by = new Map(pages.filter(p => !p.trash).map(p => [p.id, p])), count = { page: 0, ink: 0, doubt: 0 }, yes = (id, ok) => ok && award(id); let most = 0;
  for (const b of books) { let full = 0; for (const id of b.pageIds) { const it = by.get(id)?.items; if (!it?.length) continue; full++; for (const i of it) { if (i.t === 's') count.ink++; if (i.t === 'q') count.doubt++; if (i.t === 'k') award('caja'); if (i.t === 'g') award('tetris'); } } count.page += full; most = Math.max(most, full); }
  yes('viaje', books.length); yes('anillo', most >= 20); yes('tiburon', books.length >= 10); yes('siete', folders.length >= 7); yes('soledad', count.page >= 100); yes('goku', count.ink > 9000); yes('watson', count.doubt >= 5);
  yes('tesoro', books.some(b => b.star)); yes('cine', books.some(b => b.cover?.film)); yes('infinito', books.some(b => b.board)); yes('conversacion', books.some(b => b.audio?.length)); yes('arca', folders.some(f => f.arch));
}
let lastDay = '';
export function wrote() {
  const d = new Date(), id = d.toDateString(); if (d.getHours() < 5) award('noche');
  if (lastDay === id) return; lastDay = id; const l = read('dias', []); if (!l.includes(id) && l.length < 7) { l.push(id); keep('dias', l); } if (l.length >= 7) award('marmota');
}

// ---- Palabras secretas del buscador ----
const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
// Un lienzo encima de todo que no estorba: no recibe toques y se quita solo.
let scene = null;
function stage(ms, draw) {
  scene?.(); if (calm()) return;
  const cv = Object.assign(document.createElement('canvas'), { className: 'fx', width: innerWidth, height: innerHeight }), c = cv.getContext('2d'), t0 = performance.now(); let on = true; document.body.append(cv);
  const end = scene = () => { on = false; cv.remove(); if (scene === end) scene = null; };
  const tick = now => { if (!on) return; const t = (now - t0) / 1000; if (t * 1000 > ms) return end(); cv.style.opacity = Math.min(1, t * 4, (ms / 1000 - t) * 2); draw(c, cv.width, cv.height, t); requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
}
function card(cls, ms, ...lines) {
  scene?.(); const d = document.createElement('div'); d.className = 'fx ' + cls; d.style.setProperty('--ms', ms + 'ms');
  const box = document.createElement('div'); d.append(box); for (const l of lines) { const p = document.createElement('p'); p.textContent = l; box.append(p); }
  document.body.append(d); const end = scene = () => { clearTimeout(t); d.remove(); if (scene === end) scene = null; }, t = setTimeout(() => end(), ms);
}
const turn = (sel, cls, ms) => { if (calm()) return; const l = [...document.querySelectorAll(sel)]; for (const e of l) e.classList.add(cls); setTimeout(() => { for (const e of l) e.classList.remove(cls); }, ms); };
const fall = (n, one) => { const l = Array.from({ length: n }, () => ({ x: Math.random(), y: Math.random(), v: .5 + Math.random(), a: Math.random() * 7 })); return (c, w, h, t) => { c.clearRect(0, 0, w, h); for (const p of l) one(c, p, w, h, t); }; };
const drift = (p, h, t, speed) => ((p.y + t * p.v * speed) % 1.1 - .05) * h;
export const alertMark = () => card('mark', 1100, '!');
const FX = {
  rain() { const g = '0123456789ABCDEFXYZ+=<>π∑∞ñ', s = []; stage(5000, (c, w, h, t) => { c.fillStyle = '#020a0430'; c.fillRect(0, 0, w, h); c.font = '18px Menlo,monospace'; for (let i = 0; i * 18 < w; i++) { s[i] ??= Math.random() * -40; s[i] += .45; const y = s[i] % (h / 18 + 20); c.fillStyle = Math.random() > .9 ? '#e2ffe9' : '#22c55e'; c.fillText(g[Math.floor(Math.random() * g.length)], i * 18, Math.floor(y) * 18); } }); },
  warp() { const l = Array.from({ length: 260 }, () => [Math.random() * 6.283, Math.random(), .3 + Math.random()]); stage(4200, (c, w, h, t) => { c.fillStyle = '#03040a'; c.fillRect(0, 0, w, h); c.lineWidth = 2; const R = Math.hypot(w, h) / 2; for (const [a, q, v] of l) { const k = (q + t * v * .6) % 1, r = k * k * R, len = Math.min(1, t / 2) * 160 * k + 2; c.strokeStyle = `rgba(200,225,255,${k})`; c.beginPath(); c.moveTo(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r); c.lineTo(w / 2 + Math.cos(a) * (r + len), h / 2 + Math.sin(a) * (r + len)); c.stroke(); } }); },
  snow: () => stage(6000, fall(160, (c, p, w, h, t) => { c.fillStyle = '#fff'; c.beginPath(); c.arc(p.x * w + Math.sin(t + p.a) * 24, drift(p, h, t, .18), 1.5 + p.v * 2, 0, 7); c.fill(); })),
  crystal: () => stage(5000, fall(50, (c, p, w, h, t) => { c.save(); c.translate(p.x * w, drift(p, h, t, .35)); c.rotate(p.a + t * p.v); const r = 9 + p.v * 9; c.fillStyle = '#4cc3ecdd'; c.strokeStyle = '#eafcff'; c.beginPath(); c.moveTo(0, -r); c.lineTo(r * .6, -r * .2); c.lineTo(r * .3, r); c.lineTo(-r * .5, r * .5); c.closePath(); c.fill(); c.stroke(); c.restore(); })),
  // La lluvia de Death Stranding: cae hacia arriba.
  strand: () => stage(5000, fall(170, (c, p, w, h, t) => { const y = h - drift(p, h, t, .9); c.strokeStyle = '#aebfca99'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(p.x * w, y); c.lineTo(p.x * w, y + 26 * p.v); c.stroke(); })),
  coins: () => stage(2600, fall(26, (c, p, w, h, t) => { const u = t * (1 + p.v), y = h * .95 - u * h * .75 + u * u * h * .28; c.fillStyle = '#ffd34d'; c.strokeStyle = '#a86a00'; c.lineWidth = 3; c.beginPath(); c.ellipse(p.x * w, y + p.y * 60, 13 * Math.abs(Math.cos(t * 7 + p.a)) + 1, 16, 0, 0, 7); c.fill(); c.stroke(); })),
  fire: () => stage(2800, (c, w, h, t) => { c.clearRect(0, 0, w, h); const x = Math.min(1, t / .7) * (w + 200); for (const y of [h * .68, h * .76]) for (let i = 0; i < x; i += 12) { const f = 16 + 16 * Math.sin(i * .9 + t * 21) + Math.random() * 14; c.fillStyle = ['#ff5a1fcc', '#ff9a1fcc', '#ffe07acc'][Math.floor(Math.random() * 3)]; c.beginPath(); c.moveTo(i - 8, y); c.lineTo(i, y - f); c.lineTo(i + 8, y); c.fill(); } }),
  sparks: () => stage(4500, fall(120, (c, p, w, h, t) => { c.fillStyle = ['#ff8fc0', '#ff4fa3', '#fff'][Math.floor(p.a) % 3]; c.globalAlpha = .5 + .5 * Math.sin(t * 6 + p.a); const r = 3 + p.v * 5, x = p.x * w, y = drift(p, h, t, .12); c.beginPath(); c.moveTo(x, y - r); c.lineTo(x + r / 3, y - r / 3); c.lineTo(x + r, y); c.lineTo(x + r / 3, y + r / 3); c.lineTo(x, y + r); c.lineTo(x - r / 3, y + r / 3); c.lineTo(x - r, y); c.lineTo(x - r / 3, y - r / 3); c.fill(); c.globalAlpha = 1; }))
};
export const hush = () => scene?.(); // al seguir escribiendo o borrar el texto, el efecto se quita
// Cada secreto: [id, palabras que lo abren, frase, efecto]
const SECRETS = [
  ['moria', ['mellon'], 'Habla, amigo, y entra.', () => card('door', 3600, 'mellon')],
  ['anillo', ['mi tesoro', 'my precious', 'gollum'], 'Nos lo han robado, sí, los sucios hobbits.', () => card('ring', 3400, '')],
  ['gandalf', ['no puedes pasar', 'you shall not pass'], 'Soy un servidor del Fuego Secreto.', () => turn('#home', 'quake', 900)],
  ['matrix', ['matrix', 'sigue al conejo blanco'], 'Despierta, Neo. Tienes examen.', FX.rain],
  ['galaxia', ['star wars', 'hace mucho tiempo'], null, s => card('crawl', 15000, 'Hace mucho tiempo, en una clase muy, muy lejana…', 'EPISODIO ' + s.roman, 'UNA NUEVA EVALUACIÓN', `Es un periodo de exámenes. Desde una base secreta con ${s.books} cuadernos, un estudiante resiste al malvado TEMARIO GALÁCTICO.`, s.names.length ? `Entre sus armas están ${s.names.join(', ')}, apuntes capaces de destruir un examen entero.` : 'Aún no tiene armas: su primer cuaderno está por escribir.', 'Perseguido por las fechas de entrega, afila su lápiz para devolver la libertad a los fines de semana…')],
  ['halcon', ['que la fuerza te acompañe', 'hiperespacio', 'halcón milenario', 'halcon milenario'], 'Agárrate, Chewie.', FX.warp],
  ['bill', ['kill bill', 'hattori hanzo', 'tarantino'], null, () => card('bill', 3600, 'Capítulo uno', 'La venganza del que iba a septiembre')],
  ['pulp', ['pulp fiction', 'royale con queso', 'royale with cheese'], '¿Sabes cómo llaman al suspenso en París? Suspenso con queso.', () => turn('#books .book', 'twist', 2400)],
  ['snake', ['metal gear', 'snake', 'solid snake'], '¿Qué ha sido ese ruido?', alertMark],
  ['kojima', ['kojima', 'death stranding', 'hideo kojima'], 'Un juego de Hideo Apuntes. Escrito por Hideo Apuntes.', FX.strand],
  ['heisenberg', ['heisenberg', 'breaking bad', 'say my name', 'di mi nombre'], 'Tienes toda la razón.', FX.crystal],
  ['doc', ['delorean', 'gran scott', 'regreso al futuro', '88'], '¡Gran Scott! 1,21 gigavatios.', FX.fire],
  ['norte', ['winter is coming', 'se acerca el invierno', 'jon nieve', 'john snow'], 'No sabes nada. Todavía.', FX.snow],
  ['almas', ['dark souls', 'elden ring', 'git gud'], null, () => card('souls', 4200, 'HAS ESTUDIADO')],
  ['zelda', ['zelda', 'hyrule'], 'Es peligroso ir solo. Toma este lápiz.', FX.sparks],
  ['mario', ['super mario', 'mario bros', "it's a me"], 'La princesa está en otra asignatura.', FX.coins],
  ['bart', ['bart simpson', 'los simpson', 'ay caramba'], null, () => card('chalk', 4600, ...Array(9).fill('No dibujaré en los márgenes'))],
  ['thanos', ['thanos', 'chasquido'], 'Tranquilo: es solo un efecto, están todos.', () => { document.querySelectorAll('#books .book').forEach((e, i) => { if (i % 2 === 0 && !calm()) { e.classList.add('dust'); setTimeout(() => e.classList.remove('dust'), 3600); } }); }],
  ['tonel', ['do a barrel roll', 'haz un tonel', 'star fox'], '¡Haz un tonel!', () => turn('#home', 'roll', 1300)],
  ['vecna', ['stranger things', 'vecna', 'upside down', 'demogorgon'], 'Los amigos no mienten.', () => turn('#home', 'upside', 3400)],
  ['resplandor', ['redrum', 'el resplandor', 'here’s johnny', "here's johnny"], null, () => card('type', 4600, ...Array(8).fill('No por mucho madrugar se aprueba más temprano.'))],
  ['guia', ['42', 'no es panico', 'que no cunda el pánico', "don't panic"], 'La respuesta. Ahora falta la pregunta.', () => card('forty', 2600, '42')],
  ['club', ['club de la lucha', 'tyler durden', 'fight club'], 'La primera regla es no hablar de este secreto.', () => turn('#home', 'flicker', 700)],
  ['hal', ['hal 9000', 'open the pod bay doors'], 'Lo siento, Dave. Me temo que no puedo hacer eso.', () => card('hal', 3600, '')],
  ['barbie', ['barbie', 'hola barbie'], 'Hoy es el mejor día de mi vida, y mañana también.', FX.sparks],
  ['godzilla', ['godzilla', 'jurassic park', 't-rex'], '¿Has visto temblar el vaso de agua?', () => turn('#home', 'quake', 1800)],
  ['konami', ['konami', 'arriba arriba abajo abajo'], '+30 vidas. Ninguna sirve para recuperaciones.', FX.coins]
];
const plain = s => s.trim().toLocaleLowerCase('es').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[¡!¿?.,’']/g, '');
const spells = new Map(SECRETS.flatMap(s => s[1].map(w => [plain(w), s])));
function found(id) { const l = read('secretos', []); if (!l.includes(id)) { l.push(id); keep('secretos', l); } award('conejo'); if (l.length >= 10) award('halliday'); }
// Devuelve la frase que hay que enseñar, '' si el efecto habla solo, o null si no era ninguna palabra secreta.
export function secret(text, info, ready) { const s = spells.get(plain(text)); if (!s) return null; found(s[0]); ready(); s[3](info); return s[2] || ''; }
export function lives() { found('vidas'); FX.coins(); return '1UP. Tocar siete veces el título siempre da una vida.'; }
