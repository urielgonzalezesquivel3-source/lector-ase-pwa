import type { PhoneticPeg, ProtocolPhase, WeekPlanConfig } from '../types/ase';

export const PHONETIC_RULES: Array<{ digit: string; letters: string; mnemonic: string }> = [
  { digit: '1', letters: 'T, D', mnemonic: '1 trazo vertical (T)' },
  { digit: '2', letters: 'N, Ñ', mnemonic: '2 patas (N)' },
  { digit: '3', letters: 'M', mnemonic: '3 patas (M)' },
  { digit: '4', letters: 'C, K, Q', mnemonic: 'Cuatro → sonido K' },
  { digit: '5', letters: 'L', mnemonic: 'L romana (50) / mano en L (5)' },
  { digit: '6', letters: 'S, Z', mnemonic: 'Seis → silbido S/Z' },
  { digit: '7', letters: 'F', mnemonic: 'F invertida parece 7' },
  { digit: '8', letters: 'CH, J, G', mnemonic: 'Ocho → sonido CH/J/G' },
  { digit: '9', letters: 'V, B, P', mnemonic: 'P/b espejea al 9' },
  { digit: '0', letters: 'R', mnemonic: 'Cero → sonido R/RR' },
];

export const PROTOCOL_PHASES: ProtocolPhase[] = [
  {
    id: 'F0',
    code: 'F0',
    title: 'Pre-contacto',
    window: 'Antes de entrar / acercarte',
    focoMental: 'Foco 100 % externo · Curiosidad limpia (cero monitoreo interno)',
    conductaClave: [
      '2–3 suspiros cíclicos (doble inhalación nasal + exhalación larga y lenta).',
      'Reetiquetar la activación fisiológica (nervio) como entusiasmo y energía lista.',
      'Dirigir la atención 100 % al entorno real (colores, postura y ritmo del lugar).',
    ],
    senalDePaso: 'Hombros sueltos, mandíbula destensada y mirada panorámica sin prisa.',
    errorAEvitar: 'Ensayar guiones en la cabeza o quedarte rumiando esperando el «momento perfecto».',
  },
  {
    id: 'F1',
    code: 'F1',
    title: 'Primer impacto',
    window: '0 – 10 segundos',
    focoMental: 'Calidez primero + Prestigio abierto (Efecto de Primacía)',
    conductaClave: [
      'Postura de prestigio abierto: pecho abierto, cabeza nivelada y sonrisa simétrica genuina.',
      'Distancia cómoda (~120–135 cm) entrando en ligero ángulo, nunca de frente invasivo.',
      'Contacto visual limpio ~3 s al saludar + voz tranquila con rango melódico nítido.',
    ],
    senalDePaso: 'Micro-sonrisa de vuelta, cejas relajadas o giro leve del torso hacia ti.',
    errorAEvitar: 'Entrar rígido/serio para «imponer» o invadir el espacio frontal de golpe.',
  },
  {
    id: 'F2',
    code: 'F2',
    title: 'Apertura y encuadre',
    window: '10 – 60 segundos',
    focoMental: 'Anclar en lo real + Identidad sobria con puente',
    conductaClave: [
      'Observación situacional genuina del entorno compartido o cumplido específico (no genérico).',
      'Identidad sobria en 1 sola línea clara cuando pregunten por ti.',
      'Tender puente rápido a terreno común con pregunta abierta ligera.',
    ],
    senalDePaso: 'Responde con más de una frase, suelta el teléfono o devuelve una pregunta.',
    errorAEvitar: 'Sobre-explicar tu currículum, hacer humblebragging o interrogar en seco.',
  },
  {
    id: 'F3',
    code: 'F3',
    title: 'Motor de conexión',
    window: '1 – 5+ minutos',
    focoMental: 'Fluidez ágil + Escucha de alta calidad',
    conductaClave: [
      'Turnos ágiles (<300 ms de enganche natural; sin silencios forzados >2 s con desconocidos).',
      'Preguntas de seguimiento sobre lo que ella acaba de revelar + escucha de alta calidad.',
      'Respuesta activo-constructiva ante lo positivo + reciprocidad por turnos + humor afiliativo.',
    ],
    senalDePaso: 'Espejeo postural espontáneo, risas compartidas e inversión recíproca de preguntas.',
    errorAEvitar: 'Forzar «silencios misteriosos» artificiales, monologar o usar humor sarcástico/agresivo.',
  },
  {
    id: 'F4',
    code: 'F4',
    title: 'Cierre Pico-Fin',
    window: 'Últimos 30 segundos',
    focoMental: 'Salir en el punto alto dejando huella nítida',
    conductaClave: [
      'Retirarse en el pico de energía antes de que la conversación decaiga.',
      'Expresar agrado claro y específico («Me cayó muy bien tu energía / platicar contigo»).',
      'Nombrar 1 detalle distintivo de la charla + proponer puente concreto de baja fricción.',
    ],
    senalDePaso: 'Acepta el puente (contacto / plan breve) con sonrisa cálida y facilidad.',
    errorAEvitar: 'Alargar la charla hasta que se apague o despedirse con promesas vagas («luego nos vemos»).',
  },
];

export const FOUR_WEEK_PLANS: WeekPlanConfig[] = [
  {
    week: 1,
    phases: 'F0 + F1',
    title: 'Semana 1 · Regulación y Primer Impacto',
    ifCondition: 'Si estoy a punto de entrar a un lugar o cruzar mirada con alguien nuevo',
    thenAction:
      'hago 2 suspiros cíclicos, pongo foco 100 % externo y saludo a ~125 cm en ángulo con sonrisa simétrica y voz melódica.',
    dailyGoal: 'Ejecutar F0 + F1 al menos 2 veces hoy sin juzgar el resultado.',
  },
  {
    week: 2,
    phases: 'F2',
    title: 'Semana 2 · Apertura Situacional y Encuadre Sobrio',
    ifCondition: 'Si ya saludé o comparto fila/espacio con alguien durante más de 5 segundos',
    thenAction:
      'abro con 1 observación situacional genuina, doy mi identidad en 1 línea sobria y lanzo puente a terreno común.',
    dailyGoal: 'Abrir 1–2 micro-interacciones situacionales limpias (cero sobre-explicar).',
  },
  {
    week: 3,
    phases: 'F3',
    title: 'Semana 3 · Motor de Conexión y Turnos Ágiles',
    ifCondition: 'Si la otra persona responde y comparte un dato, gusto o logro',
    thenAction:
      'engancho en <300 ms con pregunta de seguimiento genuina, respuesta activo-constructiva y humor afiliativo.',
    dailyGoal: 'Sostener 1 conversación de 2–5 min con reciprocidad por turnos.',
  },
  {
    week: 4,
    phases: 'F4',
    title: 'Semana 4 · Cierre Pico-Fin y Puente Concreto',
    ifCondition: 'Si noto el pico de risa, fluidez o complicidad en la charla',
    thenAction:
      'cierro yo primero con agrado específico, menciono 1 detalle único de ella y propongo puente concreto de baja fricción.',
    dailyGoal: 'Ejecutar 1 cierre en punto alto + registrar Captura Express en 18 s.',
  },
];

const RAW_PEGS: Array<[string, string, string, string, string]> = [
  // Single digits 0–9
  ['0', 'R', 'Aro', 'Aro de oro incandescente flotando', 'Gira a toda velocidad soltando chispas'],
  ['1', 'T/D', 'Té', 'Taza de cristal con té negro hirviendo', 'Suelta vapor espeso con aroma intenso'],
  ['2', 'N/Ñ', 'Noé', 'Arca gigante de madera antigua', 'Abre su rampa con estruendo de olas'],
  ['3', 'M', 'Humo', 'Columna densa de humo azul eléctrico', 'Sube en espiral hasta cubrir el techo'],
  ['4', 'C/K/Q', 'Oca', 'Oca blanca enorme de pico naranja', 'Grazna fuerte y sacude las plumas'],
  ['5', 'L', 'Ola', 'Ola turquesa de tres metros', 'Rompe de golpe salpicando espuma fría'],
  ['6', 'S/Z', 'Oso', 'Oso pardo gigante erguido', 'Ruge profundo haciendo vibrar el piso'],
  ['7', 'F', 'Ufo', 'Platillo metálico pulido en el aire', 'Enciende un rayo violeta vertical'],
  ['8', 'CH/J/G', 'Ojo', 'Ojo esmeralda gigante suspendido', 'Parpadea e ilumina toda la escena'],
  ['9', 'V/B/P', 'Ave', 'Águila real dorada', 'Despliega las alas levantando viento'],

  // 00–09
  ['00', 'R-R', 'Rorro', 'Bebé envuelto en manta carmesí', 'Ríe a carcajadas moviendo sonaja'],
  ['01', 'R-T', 'Rata', 'Rata gris con cascabel metálico', 'Roe y corta una soga tensa'],
  ['02', 'R-N', 'Rana', 'Rana esmeralda brillante', 'Salta alto y salpica agua fresca'],
  ['03', 'R-M', 'Rama', 'Rama gruesa de roble seco', 'Cruje y se parte por la mitad'],
  ['04', 'R-C', 'Roca', 'Roca volcánica negra gigante', 'Rueda cuesta abajo aplastando todo'],
  ['05', 'R-L', 'Riel', 'Riel de acero brillante de tren', 'Vibra y saca chispas naranjas'],
  ['06', 'R-S', 'Rosa', 'Rosa roja aterciopelada con espinas', 'Se abre de golpe liberando perfume'],
  ['07', 'R-F', 'Rifa', 'Tómbola dorada llena de boletos', 'Gira rápido lanzando boletos al aire'],
  ['08', 'R-J', 'Reja', 'Reja pesada de hierro forjado', 'Cae de golpe cerrando el paso'],
  ['09', 'R-P', 'Ropa', 'Abrigo largo de cuero oscuro', 'Ondea con fuerza bajo el viento'],

  // 10–19
  ['10', 'T-R', 'Toro', 'Toro negro de cuernos afilados', 'Embiste levantando una nube de polvo'],
  ['11', 'T-T', 'Teta / Dado', 'Dado rojo gigante de casino', 'Rebota en la mesa marcando doble seis'],
  ['12', 'D-N', 'Duna', 'Duna dorada del desierto al sol', 'Se desliza en avalancha de arena tibia'],
  ['13', 'D-M', 'Dama', 'Dama con vestido de gala plateado', 'Levanta su abanico con gesto firme'],
  ['14', 'T-C', 'Taco', 'Taco dorado crujiente recién servido', 'Cruje al morderlo soltando salsa'],
  ['15', 'T-L', 'Tela', 'Lienzo largo de seda púrpura', 'Se rasga de arriba abajo con sonido seco'],
  ['16', 'T-Z', 'Taza', 'Taza de porcelana blanca brillante', 'Choca en la mesa derramando espresso'],
  ['17', 'T-F', 'Tufo', 'Grieta volcánica con vapor de azufre', 'Expulsa una bocanada caliente a presión'],
  ['18', 'T-CH', 'Techo', 'Techo de tejas rojas coloniales', 'Se abre dejando entrar un haz de sol'],
  ['19', 'T-B', 'Tubo', 'Tubo industrial de cobre pulido', 'Dispara un chorro de agua helada'],

  // 20–29
  ['20', 'N-R', 'Noria', 'Rueda de la fortuna iluminada', 'Gira iluminando toda la feria nocturna'],
  ['21', 'N-D', 'Nido', 'Nido tejido en lo alto con huevos azules', 'Se rompe un cascarón brillando por dentro'],
  ['22', 'N-N', 'Nene', 'Nene con gorro amarillo saltando', 'Aplaude feliz sobre un charco'],
  ['23', 'N-M', 'Nemo', 'Pez payaso naranja fosforescente', 'Nada en zigzag soltando burbujas'],
  ['24', 'N-C', 'Nuca', 'Nuca con tatuaje geométrico dorado', 'Gira rápido al escuchar un chasquido'],
  ['25', 'N-L', 'Nilo', 'Río Nilo dorado entre pirámides', 'Arrastra una barca real a toda vela'],
  ['26', 'N-Z', 'Nuez', 'Nuez gigante de cáscara dura', 'Estalla al partirse con cascanueces'],
  ['27', 'N-F', 'Naife', 'Cuchillo canario de hoja espejo', 'Corta una fruta al vuelo limpiamente'],
  ['28', 'N-CH', 'Noche', 'Cielo nocturno estrellado profundo', 'Cruza un meteoro dejando estela blanca'],
  ['29', 'N-B', 'Nube', 'Nube eléctrica gris oscura', 'Lanza un relámpago directo al suelo'],

  // 30–39
  ['30', 'M-R', 'Muro', 'Muro macizo de ladrillo rojo', 'Se agrieta y cae derribado de un golpe'],
  ['31', 'M-T', 'Moto', 'Motocicleta negra deportiva', 'Acelera rugiendo y quema llanta'],
  ['32', 'M-N', 'Mano', 'Mano abierta bañada en pintura dorada', 'Estampa su huella sobre el cristal'],
  ['33', 'M-M', 'Momia', 'Momia envuelta en vendas antiguas', 'Despierta y estira los brazos despacio'],
  ['34', 'M-C', 'Hamaca', 'Hamaca tejida colgada entre palmeras', 'Se mece de lado a lado con fuerza'],
  ['35', 'M-L', 'Miel', 'Tarro rebosante de miel ámbar espesa', 'Cae en hilo dorado pegajoso y lento'],
  ['36', 'M-S', 'Mesa', 'Mesa larga de roble macizo', 'Retumba con un golpe seco de palma'],
  ['37', 'M-F', 'Mafia', 'Sombrero fedora negro y gabardina', 'Abre un maletín metálico con clic'],
  ['38', 'M-CH', 'Mecha', 'Mecha encendida chisporroteando', 'Avanza veloz quemando la cuerda'],
  ['39', 'M-P', 'Mapa', 'Mapa antiguo de pergamino enrollado', 'Se despliega solo mostrando una X roja'],

  // 40–49
  ['40', 'C-R', 'Carro', 'Deportivo rojo clásico reluciente', 'Derrapa en curva encendiendo faros'],
  ['41', 'C-D', 'Codo', 'Codo con codera metálica articulada', 'Rompe un panel de hielo de un golpe'],
  ['42', 'C-N', 'Cuna', 'Cuna de madera tallada mecedora', 'Se balancea sola con campanillas'],
  ['43', 'C-M', 'Cama', 'Cama imperial con dosel blanco', 'Hunde su colchón lanzando plumas'],
  ['44', 'C-C', 'Coco', 'Coco tropical peludo recién abierto', 'Derrama agua fresca sobre hielo'],
  ['45', 'C-L', 'Cola', 'Cola larga y esponjosa de pavorreal', 'Se abre en abanico multicolor'],
  ['46', 'C-S', 'Casa', 'Casa iluminada con puerta amarilla', 'Abre sus puertas de par en par'],
  ['47', 'C-F', 'Café', 'Cafetera italiana hirviendo al fuego', 'Borbotones oscuros llenan el aire de aroma'],
  ['48', 'C-CH', 'Coche', 'Coche negro blindado con luces LED', 'Abre puertas tipo ala de gaviota'],
  ['49', 'C-P', 'Copa', 'Copa alta de cristal fino con vino', 'Tintinea fuerte como campana clara'],

  // 50–59
  ['50', 'L-R', 'Loro', 'Loro verde y rojo en el hombro', 'Repite una palabra a todo volumen'],
  ['51', 'L-T', 'Lata', 'Lata plateada fría con gotas', 'Se destapa con siseo de gas a presión'],
  ['52', 'L-N', 'Luna', 'Luna llena gigante color plata', 'Ilumina toda la calle desde cerca'],
  ['53', 'L-M', 'Lima', 'Lima verde recién cortada a la mitad', 'Exprime gotas ácidas que brillan'],
  ['54', 'L-C', 'Laca', 'Aerosol dorado de laca brillante', 'Rocía una nube fina que congela el peinado'],
  ['55', 'L-L', 'Lila', 'Ramo frondoso de flores lilas', 'Sacude pétalos violetas perfumados'],
  ['56', 'L-Z', 'Lazo', 'Lazo vaquero girando en el aire', 'Atrapa un poste tensándose de golpe'],
  ['57', 'L-F', 'Elfo', 'Elfo arquero de capa verde', 'Dispara una flecha luminosa certera'],
  ['58', 'L-CH', 'Leche', 'Jarra de vidrio vertiendo leche blanca', 'Salpica una corona blanca en cámara lenta'],
  ['59', 'L-B', 'Lobo', 'Lobo plateado de ojos ámbar', 'Aúlla en la cima bajo la noche'],

  // 60–69
  ['60', 'Z-R', 'Zorro', 'Zorro rojizo ágil de cola blanca', 'Salta por encima de una cerca sin ruido'],
  ['61', 'S-T', 'Seta', 'Seta roja gigante con puntos blancos', 'Crece de golpe soltando esporas doradas'],
  ['62', 'S-N', 'Sauna', 'Cabina nórdica de cedro con piedras', 'Suelta una nube de vapor sobre las brasas'],
  ['63', 'S-M', 'Suma', 'Pizarrón negro con tiza gigante', 'Traza un signo + luminoso de un golpe'],
  ['64', 'S-C', 'Saco', 'Saco de yute repleto de monedas de oro', 'Se desata y ruedan monedas sonando'],
  ['65', 'S-L', 'Sol', 'Sol radiante naranja a ras del horizonte', 'Irradia calor tibio y destellos dorados'],
  ['66', 'S-S', 'Sosa', 'Polvo blanco efervescente en matraz', 'Burbujea y sube espuma brillante'],
  ['67', 'S-F', 'Sofá', 'Sofá Chester de cuero coñac', 'Te recibe hundiéndose cómodo y suave'],
  ['68', 'S-G', 'Soga', 'Soga gruesa de barco trenzada', 'Se tensa levantando un ancla pesada'],
  ['69', 'S-P', 'Sapo', 'Sapo inflando el cuello brillante', 'Croa grave y atrapa una chispa al vuelo'],

  // 70–79
  ['70', 'F-R', 'Faro', 'Faro costero blanco sobre acantilado', 'Barre la niebla con su haz giratorio'],
  ['71', 'F-T', 'Foto', 'Cámara instantánea disparando flash', 'Imprime y escupe la foto revelándose'],
  ['72', 'F-N', 'Fauno', 'Fauno tocando flauta de madera', 'Hace bailar las hojas alrededor'],
  ['73', 'F-M', 'Fama', 'Alfombra roja rodeada de flashes', 'Ilumina el paso con aplausos'],
  ['74', 'F-C', 'Foca', 'Foca negra brillante en el hielo', 'Aplaude con las aletas equilibrando balón'],
  ['75', 'F-L', 'Fila', 'Fila perfecta de fichas de dominó', 'Caen en cadena una tras otra sin parar'],
  ['76', 'F-S', 'Fosa', 'Fosa profunda iluminada con antorchas', 'Resuena con eco grave desde el fondo'],
  ['77', 'F-F', 'Fofo', 'Sillón inflable gigante amarillo', 'Rebota lanzándote hacia arriba'],
  ['78', 'F-CH', 'Ficha', 'Ficha pesada de casino dorada y negra', 'Gira de canto sobre el tapete verde'],
  ['79', 'F-B', 'Fobia', 'Sombra gigante proyectada en la pared', 'Se encoge hasta volverse diminuta'],

  // 80–89
  ['80', 'J-R', 'Jarra', 'Jarra helada de cobre escarchado', 'Sirve agua cristalina con hielos sonando'],
  ['81', 'G-T', 'Gato', 'Gato negro elegante de ojos verdes', 'Cae de pie silencioso desde la barra'],
  ['82', 'G-N', 'Genio', 'Genio azul saliendo de lámpara dorada', 'Chasquea los dedos creando chispas'],
  ['83', 'G-M', 'Goma', 'Banda elástica gruesa estirada al máximo', 'Se suelta con latigazo sonoro'],
  ['84', 'CH-Q', 'Cheque', 'Cheque bancario gigante firmado en oro', 'Se sella con golpe firme en el escritorio'],
  ['85', 'J-L', 'Jaula', 'Jaula dorada suspendida en el aire', 'Se abre la puerta y sale luz libre'],
  ['86', 'CH-Z', 'Choza', 'Choza de bambú junto a la playa', 'Humea su fogata cálida frente al mar'],
  ['87', 'J-F', 'Jefe', 'Silla ejecutiva alta frente a ventanal', 'Gira revelando vista panorámica nocturna'],
  ['88', 'G-J', 'Aguja', 'Aguja plateada larga con hilo rojo', 'Cose y une dos piezas de un tirón'],
  ['89', 'CH-P', 'Chapa', 'Cerradura dorada antigua', 'Gira la llave con clic metálico exacto'],

  // 90–100
  ['90', 'P-R', 'Pera', 'Pera verde jugosa recién partida', 'Gotea néctar dulce sobre un plato'],
  ['91', 'P-T', 'Pato', 'Pato de pico amarillo en estanque', 'Sacude el agua de sus plumas brillando'],
  ['92', 'P-N', 'Pino', 'Pino alto nevado con aroma fresco', 'Sacude nieve al paso de la brisa'],
  ['93', 'P-M', 'Puma', 'Puma ágil color arena sobre roca', 'Salta con precisión felina sin esfuerzo'],
  ['94', 'V-C', 'Vaca', 'Vaca manchas negras con cencerro', 'Hace sonar el cencerro en el campo'],
  ['95', 'V-L', 'Vela', 'Vela gruesa de cera con llama cálida', 'Ilumina en silencio la mesa oscura'],
  ['96', 'V-S', 'Vaso', 'Vaso corto con hielo tallado', 'Choca en brindis nítido y cristalino'],
  ['97', 'B-F', 'Bufé', 'Mesa larga con campanas plateadas', 'Se levantan las tapas soltando aroma'],
  ['98', 'P-CH', 'Pecho', 'Armadura de pecho bruñida al sol', 'Refleja la luz como espejo firme'],
  ['99', 'B-B', 'Bebé', 'Bebé sonriente con gorrito tejido', 'Estira la mano agarrando tu dedo'],
  ['100', 'T-R-R', 'Torero', 'Capote carmesí y oro en el centro', 'Traza un giro limpio y lento en la arena'],
];

export function createDefaultCasilleroPegs(): Record<string, PhoneticPeg> {
  const map: Record<string, PhoneticPeg> = {};
  RAW_PEGS.forEach(([num, consonants, word, image, action]) => {
    map[num] = { num, consonants, word, image, action };
  });
  return map;
}

export const QUICK_SIGNAL_CHIPS: string[] = [
  'Giro corporal hacia mí',
  'Dejó el celular',
  'Devolvió preguntas',
  'Espejeo postural',
  'Risa genuina',
  'Contacto visual sostenido',
  'Puente aceptado fácil',
];

export const WELCOME_SAMPLE_PUENTE = `# PUENTE_VIVO_ASE · LECTURA DE BIENVENIDA: ASE-L000

## SECCIÓN 1 · RETROALIMENTACIÓN DE TU SESIÓN ANTERIOR (MODO DEMO LOCAL)

[R01] Tu Lector ASE PWA está listo y funciona 100 % sin conexión. Conecta tu Google Apps Script en la pestaña Ajustes para traer tu PUENTE_VIVO_ASE real y tus subrayados históricos desde LECTOR_ASE, o pega/importa cualquier archivo Markdown directamente.

-----

## SECCIÓN 2 · LECTURA PROFUNDA DEL DÍA: ASE-L000

ID: ASE-L000
Título: Guía rápida del Lector Nocturno y Retención Activa Tiempo estimado de lectura: 3 minutos · Párrafos: [P01] a [P04]
Fecha: Modo Offline Local

### ESTACIÓN 1 · CÓMO SUBRAYAR Y ANOTAR SIN FATIGA

[P01] Toca el código de cualquier párrafo en el margen izquierdo (por ejemplo P01) para subrayar el párrafo completo o abrir al instante el cajón de anotación al margen. También puedes seleccionar cualquier frase exacta con el dedo o el cursor para resaltar fragmentos puntuales (Solomon E. Asch 1946 — ancla 46 Casa).

[P02] Todo lo que subrayes, anotes o escribas en Recuerdo Libre se guarda en tiempo real en el almacenamiento local de tu iPhone o escritorio, incluso en modo avión (Endel Tulving 1973 — principio de especificidad de codificación).

> **Pista en tu Mente · Estación 1 (Escritorio Nocturno):**
> - Casa iluminada (46): Primero presencia serena y calidez abierta; después matiz humano.
> - Faro en la costa (70): Tu foco 100 % externo barre el entorno real antes de hablar.

[P03] Cuando pases a la pestaña Recuerdo Libre, tus subrayados estarán ocultos por defecto para que entrenes recuperación pura sin pistas. Al terminar, podrás exportar o enviar a Drive el reporte exacto RECUERDOS_ASE para Gemini (Willis & Todorov 2006).

[P04] En la barra principal puedes alternar en cualquier momento al Espacio B (Modo Campo): consulta en 5 segundos el Protocolo F0–F4, marca tu plan Si–Entonces de la semana, busca cualquier número del 00 al 100 en tu Casillero Fonético o registra una Captura Express en 18 segundos.

## SECCIÓN 3 · TARJETAS DE REPASO ACTIVO

TARJETA 1
Frente: ¿Cuál es la secuencia exacta de F0 (Pre-contacto) antes de iniciar cualquier interacción?
Reverso: 2–3 suspiros cíclicos (exhalación larga) + reetiquetar nervio como entusiasmo + foco 100 % externo.

TARJETA 2
Frente: ¿Qué consonantes corresponden a los dígitos 4, 6, 8 y 9 en tu Casillero Mental Fonético?
Reverso: 4 = C, K, Q · 6 = S, Z · 8 = CH, J, G · 9 = V, B, P (0 = R, 1 = T/D, 2 = N/Ñ, 3 = M, 5 = L, 7 = F).
`;
