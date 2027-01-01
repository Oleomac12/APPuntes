// Imágenes que salen al azar en los avisos. Para añadir una: guardarla en avisos/ (480 px de alto como mucho) y poner aquí su nombre.
// La leen la app y sw.js, que las guarda para cuando no hay internet.
self.AVISOS = ['aviso.jpg', ...'duo mono-cascos manos calle mono-pensando bloques retrato chaqueta hoguera playa unicornio gris espejo humo'.split(' ').map(n => `avisos/${n}.webp`)];
