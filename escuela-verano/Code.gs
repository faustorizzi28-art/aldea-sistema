/**
 * Escuela de Verano — Aldea de Valle
 * ------------------------------------------------------------
 * Una sola app web (Google Apps Script pegado en una planilla) con tres puertas:
 *
 *   · FAMILIAS   (link normal)          → eligen sede, ven temáticas, precios,
 *     arman el presupuesto, inscriben a sus hijos y después entran con su mail
 *     (les llega un código) para ver fotos del día, asistencia, cronograma,
 *     saldo y renovar.
 *   · PROFES     (link + ?p=profes)     → entran con su mail, marcan entrada y
 *     salida por GPS en la sede donde están, toman asistencia, registran quién
 *     retira a cada chico, suben fotos y ven el cronograma y sus horas.
 *   · ADMINISTRACIÓN (link + ?p=admin)  → PIN por sede (o general). Tablero,
 *     inscripciones, cobros y deudas, profes y sus pagos, temáticas, cronograma,
 *     mails a las familias y ubicación de cada sede.
 *
 * Todo queda en esta planilla, con una columna "sede" en cada hoja, así cada
 * administración trabaja con lo suyo (filtrá por sede) y la general ve todo.
 *
 * Automático (correr configurarInicial() una vez):
 *   · todos los días a las 8: a la familia que se le termina la inscripción le
 *     llega un mail para renovar (con descuento), a la que debe le llega un
 *     recordatorio, y a cada administración un resumen con botones de WhatsApp.
 *   · domingos a las 18: mail con la temática de la semana que viene a las
 *     familias que tienen días esa semana.
 * ------------------------------------------------------------
 */

const TZ = 'America/Argentina/Buenos_Aires';

// ======== CONFIGURACIÓN (editá acá precios, fechas y datos de cada sede) ========
// ⚠️ Los precios son de EJEMPLO: poné los tuyos antes de publicar.
const CONFIG = {
  marca: 'Escuela de Verano',
  temporada: '2026-2027',
  edadMin: 2,
  edadMax: 13,
  horaAvisoDiario: 8,
  diasAvisoRenovacion: 2,       // cuántos días antes de que termine se le ofrece renovar
  diasEntreRecordatoriosDeuda: 3,
  horasTurnoMax: 14,            // entrada sin salida más vieja que esto = olvidada
  avisarRetiroFamilia: false,   // true = mail a la familia cuando el profe registra quién retiró al chico
  aprobarFotos: true,           // true = las fotos de los profes las aprueba el coordinador antes de que las vean las familias
  minutosTolerancia: 10,        // pasados estos minutos del inicio del turno sin marcar, el coordinador lo ve como "no marcó"
  fotoParaCerrarTurno: ['profe', 'auxiliar'],   // estos roles tienen que subir al menos una foto o video del día para marcar la salida
  maxVideoMB: 300,
  // Documentación del equipo que pide la municipalidad. roles: a quién se le pide (vacío = a todos).
  // Documentación del equipo que pide la Municipalidad (Ord. 11.852 — habilitación de colonias de vacaciones)
  // Link lindo (sin el cartel de Google) que se usa en mails y avisos. Vacío = el link de Apps Script.
  urlPublica: 'https://aldeadevalle.github.io',
  topeDescuentoAdministrativoPct: 15,   // el perfil Administrativo puede hacer descuentos de hasta este % sin la dirección
  docsEquipo: [
    { id: 'dni',         nombre: 'DNI (frente y dorso)',                     ayuda: 'Una foto de cada lado, o un PDF.' },
    { id: 'ficha',       nombre: 'Ficha médica (formulario de la muni)',      ayuda: 'Descargá el formulario, completalo y hacelo firmar y sellar por un médico.', link: 'https://drive.google.com/file/d/1FYv9cYpQaBb5ZvLL1C-KfnY-_lF2scCY/view' },
    { id: 'rcp',         nombre: 'Certificado de RCP y primeros auxilios',   ayuda: 'Vale 2 años. Indicá la fecha del curso.', dato: 'Fecha del curso' },
    { id: 'titulo',      nombre: 'Título y analítico',                        ayuda: 'Del profesorado o carrera (frente y dorso + analítico). Indicá tu título.', dato: 'Título (ej.: Prof. de Educación Física)', roles: ['profe', 'coordinador'] },
    { id: 'guardavidas', nombre: 'Carnet municipal de guardavidas',           ayuda: 'Vigente (vale 2 años). Indicá la fecha de emisión.', dato: 'Fecha de emisión', roles: ['guardavidas'] }
  ],
  // Pagos online: cada sede conecta su cuenta de Mercado Pago desde Administración → Ajustes (el token queda guardado aparte, no en el código)
  mercadoPagoRecargoPct: 0,     // % extra SOLO para Mercado Pago, además del recargo por transferencia
  // Efectivo: los precios cargados son los de EFECTIVO. Transferencia y Mercado Pago pagan este % más.
  // (se cambia también desde Administración → Ajustes)
  recargoTransferenciaPct: 10,  // ⚠️ de ejemplo: confirmar
  recargoDesde: '2026-12-01',    // las transferencias hechas ANTES de esta fecha no llevan recargo (aunque se aprueben después)
  mailFotosDelDia: true,        // a las 19 h, mail a las familias de los chicos que fueron con el link a las fotos del día
  efectivoDesde: '',                       // vacío = se acepta efectivo desde ya. Con una fecha (AAAA-MM-DD), antes de esa fecha se cobra solo por transferencia y sin recargo
  transferenciaSinRecargoHasta: '',        // vacío = el recargo por transferencia rige desde ya (el % se pone en Administración → Ajustes)
  salidaTemprana: { '2026-12-24': '14:00', '2026-12-31': '14:00' },   // reglamento: esos días la salida es hasta las 14 h
  toleranciaRetiroMin: 15,      // reglamento: pasados 15 minutos de la salida se cobra la post-hora
  cobrarRetiroTarde: true,
  diasAvisoApto: 7,             // recordar el apto físico a las familias que empiezan en los próximos 7 días
  // Reglamento 2026-27 (se muestra al inscribirse y en la app; la familia lo acepta al completar el formulario)
  reglamento: [
    { n: 1, titulo: 'Datos generales', destacado: 'De lunes a viernes, del 14/12/2026 al 19/02/2027, para chicos y chicas de 2 a 13 años.', items: [
      'Opcionales: pre-hora de 8 a 9 h y post-hora de 13 a 14 h.', 'No hay actividad los feriados: 25/12, 1/1 y Carnaval (8 y 9/2).',
      'Los 24 y 31 de diciembre la salida es hasta las 14 h.', 'Grupos por edad, cada uno con sus profes.', 'Sala de 2 y 3 años con seños de jardín, de mañana o de tarde. Mañana: de 9 a 12 h, mismo valor que el turno mañana ($100.000 la semana), con post-hora opcional de 12 a 13 h ($25.000 por semana). Tarde (solo para chicos de 3 años): de 13:30 a 17 h, mismo valor que el turno tarde ($90.000 la semana). Si todavía está dejando los pañales, lo acompañamos: mandá pañales y una muda de ropa.'] },
    { n: 2, titulo: 'Inscripción y reserva', destacado: 'El lugar queda reservado con el formulario completo, la inscripción y la seña del 50%.', items: [
      'Completá el formulario de inscripción: uno por cada chico.', 'Pagá la inscripción: $35.000 pagando la seña hasta el 30/11 y $50.000 desde el 1/12. Se paga una vez por temporada.',
      'Pagá la seña del 50% del paquete elegido.', 'Aboná el saldo antes de empezar la primera semana reservada.',
      'La seña congela el precio de lo señado. Si después sumás semanas, se pagan al valor vigente.', 'La inscripción y la seña no se devuelven si la familia cancela.'] },
    { n: 3, titulo: 'Valores y descuentos', destacado: 'Los descuentos son solo sobre la cuota (semanal, quincenal o de temporada).', items: [
      'Inscripción, almuerzo ($10.000 por día), pre y post-hora, campamentos y salidas especiales no tienen descuento.',
      'Las promociones (por ejemplo, la inscripción bonificada) valen pagando la seña dentro de la fecha. Si no, se pasa al valor vigente.',
      'Los campamentos, salidas y actividades extras no están incluidos en la cuota: se pagan por separado.',
      'Hermanos: 20% en la cuota del 2.º hermano y 30% desde el 3.º. No se suma a otros descuentos: se aplica el mayor.',
      'Forma de pago: en efectivo en la sede (precio más conveniente) o por transferencia y Mercado Pago, con el recargo vigente.',
      'Cada pago lleva su comprobante. Lo señado mantiene su precio.'] },
    { n: 4, titulo: 'Asistencia, faltas y cambios', destacado: 'Las semanas pagadas son fijas: las faltas no se recuperan ni se descuentan.', items: [
      'Esto vale también para las faltas por enfermedad o viaje.', 'Cambios de turno o de semana: por WhatsApp a la administración, con 48 h de anticipación y según cupo.',
      'Avisá por WhatsApp a la administración (o desde la app) cuando el chico no va a venir.'] },
    { n: 5, titulo: 'Salud', destacado: 'Ningún chico puede empezar sin el apto físico entregado.', items: [
      'Completá en el formulario obra social, alergias, medicación y un contacto de emergencia.', 'Solo damos medicación con receta médica y autorización firmada.',
      'Con fiebre, vómitos o una enfermedad contagiosa, el chico se queda en casa.', 'Ante un accidente o malestar, actuamos con el servicio de emergencias y avisamos enseguida a la familia.'] },
    { n: 6, titulo: 'Pileta y seguridad', destacado: 'A la pileta se entra solo con guardavidas presentes y con su grupo.', items: [
      'Natación todos los días, por grupo de edad, con profe de natación en el agua. A la mañana hay dos guardavidas y a la tarde uno.',
      'Los que todavía no nadan empiezan en la pileta chica hasta que toman confianza. Aprenden sin bracitos ni chalecos, con su propio cuerpo.',
      'Entran y salen de la pileta siempre acompañados por su seño o profe.',
      'Prohibido correr alrededor de la pileta o entrar sin autorización del profe.'] },
    { n: 7, titulo: 'Ingreso y retiro', destacado: 'Solo retiran los adultos autorizados en el formulario, con DNI.', items: [
      'Respetá los horarios: después de 15 minutos de tolerancia se cobra la post-hora.', 'Si lo retira otra persona, avisá antes por WhatsApp a la administración (o desde la app) con nombre y DNI.'] },
    { n: 8, titulo: 'Mochila y convivencia', destacado: 'Todo con nombre, por favor.', items: [
      'Mochila: malla, toalla, ojotas, gorra, protector solar (puesto desde casa), botella de agua y ropa de cambio.',
      'Merienda: cada chico trae la suya. El almuerzo es opcional para jornada completa y pack 8 a 14.',
      'No traer celulares, juguetes ni objetos de valor: no nos hacemos responsables por pérdidas.',
      'Respeto entre chicos, profes y familias. Las conductas que pongan en riesgo a otros se hablan con la familia y pueden llevar a suspender la asistencia.',
      'Fotos y videos: se publican en las redes de Aldea y GLORIN solo si la familia lo autorizó en el formulario.'] },
    { n: 9, titulo: 'Aceptación', destacado: 'Al completar el formulario de inscripción, la familia acepta este reglamento.', items: [] }
  ],   // en preventa vale lo mismo en efectivo o transferencia (folleto)
  glorin: { nombre: 'GLORIN Animaciones', detalle: 'Animación de cumpleaños y eventos',
            url: 'https://script.google.com/macros/s/AKfycbzOiwz0lWWgExbIeJ7nF7bwWm2GSPg7NRR3C3zZRh81RhQ6NHVqX9u8sN8eJKOlxd1N/exec' },
  grupos: [
    { id: 'sala23',       nombre: 'Sala de 2 y 3', emoji: '🌱', edadMin: 2,  edadMax: 3 },
    { id: 'pollitos',     nombre: 'Pollitos',     emoji: '🐣', edadMin: 4,  edadMax: 4 },
    { id: 'exploradores', nombre: 'Exploradores', emoji: '🧭', edadMin: 5,  edadMax: 6 },
    { id: 'aventureros',  nombre: 'Aventureros',  emoji: '🏕️', edadMin: 7,  edadMax: 9 },
    { id: 'leyendas',     nombre: 'Leyendas',     emoji: '⚡', edadMin: 10, edadMax: 13 }
  ],
  sedes: {
    aldea: {
      id: 'aldea',
      nombre: 'Aldea de Valle',
      color: '#1E7BC8', acento: '#F2CA11',   // azul pileta y amarillo de la campaña 2026-27
      direccion: 'República de China 1890, Valle Escondido, Córdoba',
      whatsapp: '5493515308489', telefono: '+54 9 3515 30-8489',   // administración de Aldea: dudas y consultas
      lat: -31.364971, lng: -64.278477, radio: 150,
      inicio: '2026-12-14', fin: '2027-02-19',        // 10 semanas, de lunes 14/12 a viernes 19/2
      feriados: ['2026-12-25', '2027-01-01', '2027-02-08', '2027-02-09'],   // Navidad, Año Nuevo y Carnaval
      cupoPorGrupo: 30,   // si se pasa, la inscripción entra igual y se avisa para abrir otro grupo
      bajada: 'Un verano en Aldea · Aldea de Valle × GLORIN Animaciones',
      conGlorin: true,
      actividades: ['Natación y pileta', 'Karate', 'Patín', 'Gimnasia', 'Fútbol', 'Arte', 'Música', 'Naturaleza'],
      destacado: ['Viernes', 'Día temático con show de GLORIN'],
      ficha: [
        ['Edades', 'De 2 a 13 años, grupos por edad. Sala de 2 y 3 con seños de jardín: mañana de 9 a 12 h (post-hora opcional hasta las 13 h) o tarde de 13:30 a 17 h (solo 3 años)'],
        ['Horarios', 'Mañana 9 a 13 h · Tarde 13:30 a 17 h · Completa 9 a 17 h · Pack 8 a 14 h'],
        ['Opcionales', 'Pre-hora 8 a 9 h · Post-hora 13 a 14 h · Almuerzo $10.000/día (jornada completa y pack 8 a 14)'],
        ['Comidas', 'Desayuno y merienda: los traen o los compran en Aldea · Almuerzo $10.000 por día'],
        ['Menú', 'Lun: fideos coditos con crema y queso · Mar: milanesitas de pollo al horno con puré · Mié: nuggets de pollo con arroz · Jue: tiritas de pollo con tortilla de papa · Vie: bondiola a la plancha con tortilla de verduras'],
        ['Lluvia', 'No se suspende: si llueve hay actividad igual'],
        ['Viernes', 'Día temático con show de GLORIN']
      ],
      pago: { alias: 'Aldeadvalle', banco: 'Personal Pay', titular: 'Evelyn Ayalen Caviglia', cbu: '' },
      precios: {
        // Valores POR CHICO en EFECTIVO (folleto Escuela de Verano 2026-27). Preventa = -15% hasta el 15/11.
        // Las semanas sueltas se arman con quincenas + semanas y nunca superan el valor de la temporada.
        etapas: [
          { id: 'preventa', nombre: 'Preventa', hasta: '2026-11-15', inscripcion: 35000, badge: '15% OFF', leyenda: 'Precios con el 15% OFF ya aplicado',
            turnos: { manana:   { semana: 89000,  quincena: 170000, temporada: 714000,  dia: 27000 },
                      tarde:    { semana: 80000,  quincena: 153000, temporada: 643000,  dia: 24000 },
                      completa: { semana: 161000, quincena: 305000, temporada: 1285000, dia: 48000 },
                      pack:     { semana: 119000, quincena: 221000, temporada: 926000,  dia: 32000 } } },
          // Valores nuevos desde el 17/11/2026 (pensados para competir: ver difusion/comparativa). Promo: inscripción $35.000 si señan hasta el 30/11.
          { id: 'promo', nombre: 'Promo inscripción', hasta: '2026-11-30', inscripcion: 35000, badge: 'INSCRIPCIÓN $35.000', leyenda: 'Inscripción a $35.000 pagando la seña',
            turnos: { manana:   { semana: 100000, quincena: 190000, temporada: 800000,  dia: 30000 },
                      tarde:    { semana: 90000,  quincena: 170000, temporada: 715000,  dia: 27000 },
                      completa: { semana: 180000, quincena: 340000, temporada: 1430000, dia: 54000 },
                      pack:     { semana: 140000, quincena: 260000, temporada: 1090000, dia: 38000 } } },
          { id: 'regular', nombre: 'Precio regular', inscripcion: 50000,
            turnos: { manana:   { semana: 100000, quincena: 190000, temporada: 800000,  dia: 30000 },
                      tarde:    { semana: 90000,  quincena: 170000, temporada: 715000,  dia: 27000 },
                      completa: { semana: 180000, quincena: 340000, temporada: 1430000, dia: 54000 },
                      pack:     { semana: 140000, quincena: 260000, temporada: 1090000, dia: 38000 } } }
        ],
        turnos: [
          { id: 'manana',   nombre: 'Mañana',   horario: '9 a 13 h',     fin: '13:00', color: '#FFA21F' },
          { id: 'tarde',    nombre: 'Tarde',    horario: '13:30 a 17 h', fin: '17:00', color: '#F25FA8' },
          { id: 'completa', nombre: 'Completa', horario: '9 a 17 h',     fin: '17:00', color: '#6CC23A' },
          { id: 'pack',     nombre: 'Pack 8 a 14', horario: '8 a 14 h',   fin: '14:00', color: '#1E7BC8' }   // mañana + pre-hora + post-hora a precio cerrado
        ],
        extras: [
          { id: 'prehora',  nombre: 'Pre-hora (8 a 9 h)',   precioSemana: 25000, precioDia: 5000, turnos: ['manana', 'completa'], detalle: '$25.000 por semana' },
          { id: 'posthora', nombre: 'Post-hora (13 a 14 h)', precioSemana: 25000, precioDia: 5000, turnos: ['manana'], detalle: '$25.000 por semana · no para la Sala de 2 y 3' },
          { id: 'posthora23', nombre: 'Post-hora Sala de 2 y 3 (12 a 13 h)', precioSemana: 25000, precioDia: 5000, turnos: ['manana'], soloSala23: true, detalle: '$25.000 por semana · solo Sala de 2 y 3' },
          { id: 'almuerzo', nombre: 'Almuerzo', precioDia: 10000, turnos: ['completa', 'pack'], detalle: '$10.000 por día · jornada completa y pack 8 a 14. Menú: lun fideos con crema · mar milanesitas con puré · mié nuggets con arroz · jue tiritas de pollo con tortilla de papa · vie bondiola con tortilla de verduras' }
        ],
        descuentoHermanos: [0, 20, 30],   // % por hijo: el 2.º 20%, del 3.º en adelante 30%
        descuentoRenovacion: 0,
        senaPct: 50                       // seña = inscripción + 50%; congela el precio de preventa
      }
    }
  }
};

const HOJAS = {
  Familias:      ['id', 'creado', 'email', 'adulto', 'dni', 'whatsapp', 'direccion', 'emergenciaNombre', 'emergenciaTel', 'autorizadosRetiro', 'comoNosConocio', 'sede', 'notas', 'emailsExtra'],
  Chicos:        ['id', 'familiaId', 'nombre', 'nacimiento', 'dni', 'sede', 'grupo', 'obraSocial', 'alergias', 'medicacion', 'condiciones', 'sabeNadar', 'autorizaFotos', 'notas', 'creado',
                  'controlEsfinteres', 'aptoFisico', 'aptoArchivo', 'aptoFecha', 'avisoApto'],
  Inscripciones: ['id', 'creado', 'familiaId', 'chicoId', 'chico', 'sede', 'grupo', 'modalidad', 'turno', 'extras', 'dias', 'cantDias', 'fechaInicio', 'fechaFin',
                  'subtotal', 'descuento', 'total', 'pagado', 'saldo', 'estado', 'avisoRenovacion', 'avisoDeuda', 'origen', 'notas',
                  'matricula', 'sena', 'etapa', 'totalRegular', 'senaRegular'],
  Pagos:         ['id', 'fecha', 'inscripcionId', 'familiaId', 'chico', 'sede', 'monto', 'medio', 'nota', 'cargadoPor', 'acredita', 'controlado'],
  CierresCaja:   ['id', 'fecha', 'sede', 'esperado', 'contado', 'diferencia', 'guarda', 'quien', 'cerrado', 'nota'],
  ControlOk:     ['clave', 'fecha', 'quien', 'nota'],
  Eventos:       ['id', 'creado', 'sede', 'nombre', 'emoji', 'fecha', 'desde', 'hasta', 'lugar', 'descripcion', 'precioChico', 'conAdultos', 'precioAdulto', 'cupo', 'grupos', 'cierre', 'estado'],
  Profes:        ['id', 'nombre', 'email', 'whatsapp', 'sede', 'grupos', 'formaPago', 'valor', 'activo', 'notas', 'creado', 'rol'],
  Turnos:        ['id', 'sede', 'personaId', 'nombre', 'dias', 'desde', 'hasta', 'tarea'],
  HorasAprobadas: ['id', 'personaId', 'nombre', 'dia', 'quien', 'nota'],
  AvisosFamilia: ['id', 'creado', 'fecha', 'sede', 'grupo', 'chicoId', 'chico', 'familiaId', 'tipo', 'detalle', 'estado'],
  Marcajes:      ['id', 'profeId', 'nombre', 'sede', 'tipo', 'fechaHora', 'lat', 'lng', 'distancia', 'precision', 'origen'],
  Asistencia:    ['id', 'fecha', 'sede', 'grupo', 'chicoId', 'chico', 'estado', 'horaLlegada', 'retiradoPor', 'horaRetiro', 'nota', 'profe', 'actualizado'],
  Publicaciones: ['id', 'fecha', 'sede', 'grupo', 'profe', 'texto', 'fotos', 'visible', 'profeId', 'videos'],
  Tematicas:     ['id', 'sede', 'semana', 'titulo', 'descripcion', 'emoji'],
  Cronograma:    ['id', 'sede', 'semana', 'dia', 'hora', 'grupo', 'actividad', 'lugar', 'profe'],
  PagosProfes:   ['id', 'fecha', 'profeId', 'nombre', 'sede', 'monto', 'concepto', 'periodo'],
  Grupos:        ['id', 'sede', 'nombre', 'emoji', 'base', 'creado'],
  Interesados:   ['fecha', 'email', 'nombre', 'whatsapp', 'sede', 'origen'],
  Avisos:        ['fecha', 'tipo', 'sede', 'destino', 'referencia', 'detalle'],
  DocsEquipo:    ['id', 'fecha', 'profeId', 'nombre', 'sede', 'tipo', 'archivo', 'dato', 'estado', 'revisadoPor', 'nota'],
  Comprobantes:  ['id', 'fecha', 'inscripcionId', 'familiaId', 'chico', 'sede', 'monto', 'archivo', 'estado', 'revisadoPor', 'nota'],
  Config:        ['clave', 'valor', 'descripcion']
};
// Columnas que tienen que quedar como texto (si no, Sheets convierte fechas y teléfonos)
const COLS_TEXTO = {
  Familias: ['dni', 'whatsapp', 'emergenciaTel'], Chicos: ['nacimiento', 'dni'], Profes: ['whatsapp'],
  Inscripciones: ['dias', 'fechaInicio', 'fechaFin'], Asistencia: ['fecha', 'horaLlegada', 'horaRetiro'],
  Publicaciones: ['fecha'], Tematicas: ['semana'], Cronograma: ['semana', 'hora'], Config: ['valor'],
  Turnos: ['dias', 'desde', 'hasta'], HorasAprobadas: ['dia'], CierresCaja: ['fecha'], AvisosFamilia: ['fecha'], Eventos: ['fecha', 'desde', 'hasta', 'cierre']
};
const ESTADOS = ['Pendiente', 'Señada', 'Pagada', 'Cancelada'];
const FORMAS_PAGO = { quincena: 'Fijo por quincena', dia: 'Por día (se pagan los feriados)', hora: 'Por hora' };
const DIAS_SEM = ['lun', 'mar', 'mie', 'jue', 'vie'];
// Equipo: todos entran con su mail a ?p=profes. Lo que ve cada uno depende de su rol.
const ROLES = {
  profe:       { nombre: 'Profe',          emoji: '🧑‍🏫', permisos: ['asistencia', 'asistenciaTodos', 'fotos'] },
  auxiliar:    { nombre: 'Auxiliar de área', emoji: '🙋', permisos: ['asistencia', 'asistenciaTodos', 'fotos'] },
  guardavidas: { nombre: 'Guardavidas',    emoji: '🛟', permisos: ['pileta'] },
  coordinador: { nombre: 'Coordinador/a',  emoji: '📋', permisos: ['asistencia', 'asistenciaTodos', 'fotos', 'aprobarFotos', 'equipo', 'cronograma', 'grupos', 'salud', 'pileta'] },
  administrativo: { nombre: 'Administrativo/a', emoji: '🗂️', permisos: ['asistencia', 'asistenciaTodos', 'fotos', 'aprobarFotos', 'equipo', 'cronograma', 'grupos', 'salud', 'pileta', 'plata'], panel: 'administrativo' },
  contador:    { nombre: 'Contador/a',     emoji: '📊', permisos: [], panel: 'contador' },
  admin:       { nombre: 'Dirección (dueño)', emoji: '👑', permisos: ['asistencia', 'asistenciaTodos', 'fotos', 'aprobarFotos', 'equipo', 'cronograma', 'grupos', 'salud', 'pileta', 'plata'], panel: 'dueno' }
};
// Qué puede hacer cada perfil del panel de administración (además del dueño, que puede todo)
const SOLO_DUENO = ['codigoEquipo', 'pagarProfe', 'guardarAjustes', 'guardarMP', 'subirLogo', 'guardarCarpeta', 'fijarUbicacion', 'marcajeManual', 'guardarIA'];
const CONTADOR_PUEDE = ['tablero', 'asistenteAdmin', 'control', 'controlarPagos'];
const ROLES_PANEL = ['admin', 'administrativo', 'contador'];
const TIPOS_AVISO = ['No va', 'Llega tarde', 'Se va temprano', 'Lo retira otra persona'];

// ======== SERVIR LA PÁGINA ========
function doGet(e) {
  const p = String((e && e.parameter && e.parameter.p) || '');
  const titulos = { profes: 'Profes · Escuela de Verano', admin: 'Administración · Escuela de Verano' };
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle(titulos[p] || 'Escuela de Verano · Aldea de Valle')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/** Avisos de Mercado Pago (webhook). La URL se arma sola al crear cada pago. */
function doPost(e) {
  try {
    const prm = (e && e.parameter) || {};
    let body = {};
    try { body = JSON.parse((e.postData && e.postData.contents) || '{}'); } catch (x) { body = {}; }
    const tipo = prm.type || prm.topic || body.type || body.topic || '';
    const id = prm['data.id'] || (body.data && body.data.id) || (tipo === 'payment' ? prm.id : '');
    if (prm.mp && id && /payment/.test(tipo || 'payment')) registrarPagoMP_(prm.sede, String(id));
  } catch (err) { Logger.log(err); }
  return ContentService.createTextOutput('ok');
}

/** Única puerta de entrada desde la página (google.script.run.api). */
function api(accion, datos, token) {
  try {
    const def = ACCIONES[accion];
    if (!def) throw new Error('Acción desconocida.');
    let sesion = null;
    if (def[0] !== 'publico') {
      sesion = leerToken_(token);
      if (!sesion || sesion.r !== def[0]) return { ok: false, auth: true, error: 'Tu sesión venció. Volvé a entrar.' };
      if (def[0] === 'admin') {
        sesion.n = nivelPanel_(sesion);
        if (!sesion.n) return { ok: false, auth: true, error: 'Tu usuario ya no tiene acceso a la administración.' };
        if (sesion.n === 'contador' && CONTADOR_PUEDE.indexOf(accion) < 0) throw new Error('Tu perfil es solo de consulta.');
        if (sesion.n === 'administrativo' && SOLO_DUENO.indexOf(accion) >= 0) throw new Error('Eso lo hace la dirección.');
      }
    }
    // JSON ida y vuelta: las fechas pasan a texto. google.script.run no puede devolver objetos Date
    // y, si hay uno, la respuesta llega vacía y la app muestra "Algo falló" aunque la acción se hizo.
    const data = def[1](datos || {}, sesion);
    return { ok: true, data: data === undefined ? null : JSON.parse(JSON.stringify(data)) };
  } catch (err) {
    return { ok: false, error: String((err && err.message) || err) };
  }
}

const ACCIONES = {
  publico:         ['publico', accPublico_],
  inscribir:       ['publico', accInscribir_],
  interesado:      ['publico', accInteresado_],
  pedirCodigo:     ['publico', accPedirCodigo_],
  verificarCodigo: ['publico', accVerificarCodigo_],
  solicitarAlta:   ['publico', accSolicitarAlta_],
  adminLogin:      ['publico', accAdminLogin_],
  // pagos: con el link de pago del mail (sin entrar) o desde Mi cuenta
  pagos:           ['publico', accPagos_],
  pagarMP:         ['publico', accPagarMP_],
  confirmarMP:     ['publico', d => registrarPagoMP_(d.sede, String(d.payment_id || ''))],
  subirComprobante: ['publico', accSubirComprobante_],
  subirApto:       ['familia', accSubirApto_],
  // familias
  miCuenta:        ['familia', accMiCuenta_],
  renovar:         ['familia', accRenovar_],
  guardarChico:    ['familia', accGuardarChicoFamilia_],
  avisar:          ['familia', accAvisar_],
  anotarEvento:    ['familia', accAnotarEvento_],
  anularAviso:     ['familia', accAnularAviso_],
  // profes
  profeInicio:     ['profe', accProfeInicio_],
  asistenteProfe:  ['profe', accAsistenteProfe_],
  marcar:          ['profe', accMarcar_],
  lista:           ['profe', accLista_],
  guardarAsistencia: ['profe', accGuardarAsistencia_],
  publicar:        ['profe', accPublicar_],
  iniciarSubida:   ['profe', accIniciarSubida_],
  subirParte:      ['profe', accSubirParte_],
  misDocs:         ['profe', (d, sesion) => docsDe_(profeDe_(sesion))],
  subirDocEquipo:  ['profe', accSubirDocEquipo_],
  coordCrearGrupo: ['profe', staffCon_('grupos', (d, p, ss) => accCrearGrupo_(d, ss))],
  fichas:          ['profe', accFichas_],
  equipoHoy:       ['profe', staffCon_('equipo', (d, p, ss) => equipoHoy_(ss.s, d.sede))],
  guardarTurno:    ['profe', staffCon_('equipo', (d, p, ss) => accGuardarTurno_(d, ss))],
  borrarTurno:     ['profe', staffCon_('equipo', (d, p, ss) => borrarFila_('Turnos', d.id, ss))],
  marcajeEquipo:   ['profe', staffCon_('equipo', (d, p, ss) => accMarcajeManual_(d, ss))],
  fotosPendientes: ['profe', staffCon_('aprobarFotos', (d, p, ss) => fotosPendientes_(ss.s))],
  aprobarFoto:     ['profe', staffCon_('aprobarFotos', (d, p, ss) => accOcultarPublicacion_(d, ss))],
  coordTematica:   ['profe', staffCon_('cronograma', (d, p, ss) => accGuardarTematica_(d, ss))],
  coordCrono:      ['profe', staffCon_('cronograma', (d, p, ss) => accGuardarCrono_(d, ss))],
  coordBorrarCrono: ['profe', staffCon_('cronograma', (d, p, ss) => borrarFila_('Cronograma', d.id, ss))],
  coordCopiarCrono: ['profe', staffCon_('cronograma', (d, p, ss) => accCopiarCrono_(d, ss))],
  coordContenido:  ['profe', staffCon_('cronograma', (d, p, ss) => contenidoSede_(ss.s))],
  coordGrupo:      ['profe', staffCon_('grupos', (d, p, ss) => accAsignarGrupo_(d, ss))],
  // administración
  tablero:         ['admin', accTablero_],
  asistenteAdmin:  ['admin', accAsistenteAdmin_],
  estadoIA:        ['admin', () => ({ conectado: !!claveIA_(), modelo: modeloIA_() })],
  guardarIA:       ['admin', accGuardarIA_],
  registrarPago:   ['admin', accRegistrarPago_],
  control:         ['admin', accControl_],
  controlarPagos:  ['admin', accControlarPagos_],
  cerrarCaja:      ['admin', accCerrarCaja_],
  controlOk:       ['admin', accControlOk_],
  recalcularInsc:  ['admin', accRecalcularInsc_],
  anularPago:      ['admin', accAnularPago_],
  cambiarEstado:   ['admin', accCambiarEstado_],
  eliminarInsc:    ['admin', accEliminarInsc_],
  editarPlanInsc:  ['admin', accEditarPlanInsc_],
  asignarGrupo:    ['admin', accAsignarGrupo_],
  recordar:        ['admin', accRecordar_],
  guardarProfe:    ['admin', accGuardarProfe_],
  revisarComprobante: ['admin', accRevisarComprobante_],
  subirLogo:       ['admin', accSubirLogo_],
  guardarMP:       ['admin', accGuardarMP_],
  crearGrupo:      ['admin', accCrearGrupo_],
  guardarEvento:   ['admin', accGuardarEvento_],
  avisarEvento:    ['admin', accAvisarEvento_],
  guardarCarpeta:  ['admin', accGuardarCarpeta_],
  aptoEstado:      ['admin', accAptoEstado_],
  docsEquipo:      ['admin', accDocsEquipo_],
  revisarDocEquipo: ['admin', accRevisarDocEquipo_],
  equipoHoyAdmin:  ['admin', (d, s) => equipoHoy_(s.s, d.sede)],
  guardarTurnoAdmin: ['admin', accGuardarTurno_],
  borrarTurnoAdmin: ['admin', (d, s) => borrarFila_('Turnos', d.id, s)],
  pagarProfe:      ['admin', accPagarProfe_],
  codigoEquipo:    ['admin', accCodigoEquipo_],
  aprobarHoras:    ['admin', accAprobarHoras_],
  marcajeManual:   ['admin', accMarcajeManual_],
  guardarTematica: ['admin', accGuardarTematica_],
  borrarTematica:  ['admin', (d, s) => borrarFila_('Tematicas', d.id, s)],
  guardarCrono:    ['admin', accGuardarCrono_],
  borrarCrono:     ['admin', (d, s) => borrarFila_('Cronograma', d.id, s)],
  copiarCrono:     ['admin', accCopiarCrono_],
  ocultarPublicacion: ['admin', accOcultarPublicacion_],
  mailMasivo:      ['admin', accMailMasivo_],
  fijarUbicacion:  ['admin', accFijarUbicacion_],
  guardarAjustes:  ['admin', accGuardarAjustes_]
};

// ======== INSTALACIÓN (correr UNA vez a mano) ========
function configurarInicial() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  ss.setSpreadsheetTimeZone(TZ);
  Object.keys(HOJAS).forEach(hoja_);
  const cfg = hoja_('Config');
  if (cfg.getLastRow() === 1) {
    const filas = [
      ['pinGeneral', '2026', 'PIN de la administración general (ve las dos sedes).'],
      ['emailGeneral', Session.getEffectiveUser().getEmail(), 'Mail que recibe el resumen diario de las dos sedes.']
    ];
    Object.keys(CONFIG.sedes).forEach((id, i) => {
      filas.push(['pin_' + id, String(1111 * (i + 1) + 1000), 'PIN de la administración de ' + CONFIG.sedes[id].nombre + ' (solo ve su sede).']);
      filas.push(['email_' + id, '', 'Mail de la administración de ' + CONFIG.sedes[id].nombre + ' (resumen diario y avisos de inscripción).']);
    });
    cfg.getRange(2, 1, filas.length, 3).setValues(filas);
  }
  if (!filas_('Tematicas').length) cargarTematicasEjemplo_();

  ScriptApp.getProjectTriggers().forEach(t => {
    if (['tareaDiaria', 'tareaSemanal', 'tareaFotosDelDia'].indexOf(t.getHandlerFunction()) >= 0) ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('tareaDiaria').timeBased().everyDays(1).atHour(CONFIG.horaAvisoDiario).create();
  ScriptApp.newTrigger('tareaSemanal').timeBased().onWeekDay(ScriptApp.WeekDay.SUNDAY).atHour(18).create();
  ScriptApp.newTrigger('tareaFotosDelDia').timeBased().everyDays(1).atHour(19).create();
  carpetaFotos_();
  ss.toast('Listo. Los PIN de administración están en la hoja Config.', 'Escuela de Verano', 8);
}

function cargarTematicasEjemplo_() {
  const ideas = [
    ['🏴‍☠️', 'Piratas y tesoros', 'Búsqueda del tesoro, mapas y barcos de cartón.'],
    ['🚀', 'Viaje al espacio', 'Planetas, cohetes y astronautas por un día.'],
    ['🦖', 'Dinosaurios', 'Excavaciones, huellas y el museo de la colonia.'],
    ['🌎', 'Vuelta al mundo', 'Cada día un país: comidas, juegos y bailes.'],
    ['🏕️', 'Campamento', 'Fogón, carpas y noche de campamento (a confirmar).'],
    ['🎪', 'Circo', 'Malabares, equilibrio y la gran función.'],
    ['🌊', 'Fondo del mar', 'Juegos de agua y criaturas marinas.'],
    ['🦸', 'Superhéroes', 'Circuitos, misiones y la capa propia.'],
    ['🎭', 'Carnaval', 'Disfraces, murga y espuma.'],
    ['🏆', 'Olimpíadas', 'Equipos, medallas y la gran final de despedida.']
  ];
  Object.keys(CONFIG.sedes).forEach(id => {
    semanas_(id).forEach((s, i) => {
      const t = ideas[i % ideas.length];
      agregar_('Tematicas', { id: uid_(), sede: id, semana: s.id, emoji: t[0], titulo: t[1], descripcion: t[2] });
    });
  });
}

function onOpen() {
  SpreadsheetApp.getUi().createMenu('☀️ Escuela de Verano')
    .addItem('🔗 Ver los links de la app', 'menuLinks')
    .addItem('📬 Correr el aviso diario ahora', 'tareaDiaria')
    .addItem('🧮 Recalcular saldos', 'recalcularTodo')
    .addItem('🧹 Anular inscripciones duplicadas', 'limpiarDuplicados')
    .addToUi();
}

function menuLinks() {
  const u = ScriptApp.getService().getUrl() && urlApp_();
  const html = '<div style="font:14px Arial">' + (u ? [['Familias', u], ['Profes', u + '?p=profes'], ['Administración', u + '?p=admin']].map(x =>
    '<p><b>' + x[0] + '</b><br><a href="' + x[1] + '" target="_blank">' + x[1] + '</a></p>').join('') :
    '<p>Todavía no está publicada. Implementar → Nueva implementación → Aplicación web.</p>') + '</div>';
  SpreadsheetApp.getUi().showModalDialog(HtmlService.createHtmlOutput(html).setWidth(520).setHeight(260), 'Links de la Escuela de Verano');
}

// ======== DATOS PÚBLICOS ========
function accPublico_() {
  const tem = filas_('Tematicas');
  const sedes = Object.keys(CONFIG.sedes).map(id => {
    const s = CONFIG.sedes[id];
    const temSede = {};
    tem.filter(t => t.sede === id).forEach(t => { temSede[iso_(t.semana)] = { titulo: t.titulo, descripcion: t.descripcion, emoji: t.emoji }; });
    return {
      id, nombre: s.nombre, color: s.color, acento: s.acento, direccion: s.direccion, whatsapp: s.whatsapp, telefono: s.telefono || '',
      bajada: s.bajada, ficha: s.ficha, inicio: s.inicio, fin: s.fin, precios: s.precios, cupoPorGrupo: s.cupoPorGrupo,
      pago: s.pago,
      semanas: semanas_(id).map(w => Object.assign(w, { tematica: temSede[w.id] || null })),
      tieneUbicacion: !!geo_(id).lat, actividades: s.actividades || [], destacado: s.destacado || null, conGlorin: !!s.conGlorin, logo: logoSede_(id), mercadoPago: !!tokenMP_(id), recargoMP: CONFIG.mercadoPagoRecargoPct
    };
  });
  return {
    marca: CONFIG.marca, temporada: CONFIG.temporada, glorin: CONFIG.glorin, reglamento: CONFIG.reglamento, salidaTemprana: CONFIG.salidaTemprana, recargo: recargoPct_(), soloTransf: soloTransferencia_(), efectivoDesde: CONFIG.efectivoDesde || '', recargoMP: CONFIG.mercadoPagoRecargoPct || 0, edadMin: CONFIG.edadMin, edadMax: CONFIG.edadMax,
    grupos: todosGrupos_(), sedes, hoy: hoy_(), url: ScriptApp.getService().getUrl(), periodos: periodosTemporada_(), periodoActual: periodoActual_(),
    cotizar: cotizarPuro_.toString(), formasPago: FORMAS_PAGO, estados: ESTADOS, ia: !!claveIA_()
  };
}

/** Semanas de la temporada (lunes a viernes, sin feriados). */
function semanas_(sedeId) {
  const s = sedeCfg_(sedeId);
  const out = [];
  let lunes = lunes_(s.inicio);
  while (lunes <= s.fin) {
    const dias = [];
    for (let i = 0; i < 5; i++) {
      const d = sumarDias_(lunes, i);
      if (d >= s.inicio && d <= s.fin && s.feriados.indexOf(d) < 0) dias.push(d);
    }
    if (dias.length) out.push({ id: lunes, desde: dias[0], hasta: dias[dias.length - 1], dias });
    lunes = sumarDias_(lunes, 7);
  }
  return out;
}

/**
 * Presupuesto. Es una función pura: el servidor la usa para cobrar y la página
 * la recibe como texto para mostrar el precio al instante (mismo cálculo en los dos lados).
 */
function cotizarPuro_(sede, plan, cantChicos, ctx) {
  var P = sede.precios, hoy = ctx.hoy, errores = [];
  // Etapa de precio vigente (preventa → regular) según el día de inscripción; ctx.etapaId la fuerza
  var E = P.etapas[P.etapas.length - 1], iE = P.etapas.length - 1;
  for (var k = 0; k < P.etapas.length; k++) {
    if (ctx.etapaId ? P.etapas[k].id === ctx.etapaId : (!P.etapas[k].hasta || hoy <= P.etapas[k].hasta)) { E = P.etapas[k]; iE = k; break; }
  }
  var r100 = function (n) { return Math.round(n / 100) * 100; };
  var buscar = function (lista, id) { for (var i = 0; i < lista.length; i++) if (lista[i].id === id) return lista[i]; return null; };
  var turno = buscar(P.turnos, plan.turno) || P.turnos[0];
  var V = E.turnos[turno.id];
  var semanaDe = {}, dias = [], semanasSel = [], diasSueltos = [];
  sede.semanas.forEach(function (s) { s.dias.forEach(function (d) { semanaDe[d] = s.id; }); });
  if (plan.modalidad === 'semanas') {
    sede.semanas.forEach(function (s) {
      if ((plan.semanas || []).indexOf(s.id) < 0) return;
      if (s.dias[0] < hoy && !ctx.etapaId) { errores.push('La semana del ' + s.desde + ' ya empezó: elegí días sueltos.'); return; }
      semanasSel.push(s.id); dias = dias.concat(s.dias);
    });
    // combinado: además de semanas completas, días sueltos de otras semanas
    (plan.dias || []).forEach(function (d) { if (semanaDe[d] && semanasSel.indexOf(semanaDe[d]) < 0 && (d >= hoy || ctx.etapaId) && diasSueltos.indexOf(d) < 0) diasSueltos.push(d); });
    dias = dias.concat(diasSueltos);
  } else {
    (plan.dias || []).forEach(function (d) { if (semanaDe[d] && (d >= hoy || ctx.etapaId) && dias.indexOf(d) < 0) dias.push(d); });
  }
  dias.sort();
  var base = 0, detalleBase = '';
  if (plan.modalidad === 'semanas') {
    var n = semanasSel.length;
    // quincenas + semana suelta; la temporada completa (o si conviene) sale el valor de temporada
    base = n >= sede.semanas.length ? V.temporada : Math.min(V.temporada, Math.floor(n / 2) * V.quincena + (n % 2) * V.semana);
    detalleBase = n >= sede.semanas.length ? 'Temporada completa' : n ? n + (n === 1 ? ' semana' : ' semanas') : '';
    if (diasSueltos.length) {
      var porSem = {};
      diasSueltos.forEach(function (d) { porSem[semanaDe[d]] = (porSem[semanaDe[d]] || 0) + 1; });
      Object.keys(porSem).forEach(function (k) { base += Math.min(porSem[k] * V.dia, V.semana); });
      detalleBase += (detalleBase ? ' + ' : '') + diasSueltos.length + (diasSueltos.length === 1 ? ' día suelto' : ' días sueltos');
    }
  } else {
    // días sueltos: nunca más caro que la semana completa
    var porSemana = {};
    dias.forEach(function (d) { porSemana[semanaDe[d]] = (porSemana[semanaDe[d]] || 0) + 1; });
    Object.keys(porSemana).forEach(function (k) { base += Math.min(porSemana[k] * V.dia, V.semana); });
    detalleBase = dias.length + (dias.length === 1 ? ' día' : ' días');
  }
  var extras = (plan.extras || []).map(function (id) { return buscar(P.extras, id); })
    .filter(function (e) { return e && (!e.turnos || e.turnos.indexOf(turno.id) >= 0); })
    .map(function (e) { return { id: e.id, nombre: e.nombre, monto: plan.modalidad === 'semanas' && e.precioSemana ? e.precioSemana * semanasSel.length + e.precioDia * diasSueltos.length : e.precioDia * dias.length }; });
  var extrasTotal = extras.reduce(function (a, e) { return a + e.monto; }, 0);
  var H = P.descuentoHermanos || [];
  if (typeof H === 'number') H = [0, H];
  var porChico = [], subtotal = 0, descuento = 0, matriculas = 0, sena = 0;
  for (var i = 0; i < Math.max(1, cantChicos); i++) {
    // Reglamento: el descuento es solo sobre la cuota (no inscripción, almuerzo ni pre/post-hora) y no se suman: va el mayor
    var sub = base + extrasTotal, pct = 0, motivos = [];
    var nH = i + (ctx.hermanosPrevios || 0), ph = H.length ? H[Math.min(nH, H.length - 1)] : 0, pr = ctx.renovacion ? (P.descuentoRenovacion || 0) : 0;
    if (ph && ph >= pr) { pct = ph; motivos.push((nH + 1) + '.º hermano ' + ph + '% sobre la cuota'); }
    else if (pr) { pct = pr; motivos.push('renovación ' + pr + '% sobre la cuota'); }
    var desc = r100(base * pct / 100);
    var mat = ctx.sinMatricula && ctx.sinMatricula[i] ? 0 : (E.inscripcion || 0);
    var senaChico = mat + r100((sub - desc) * P.senaPct / 100);
    porChico.push({ subtotal: sub, descuento: desc, matricula: mat, total: sub - desc + mat, sena: senaChico, motivos: motivos });
    subtotal += sub; descuento += desc; matriculas += mat; sena += senaChico;
  }
  if (!dias.length) errores.push(plan.modalidad === 'semanas' ? 'Elegí al menos una semana o algún día.' : 'Elegí al menos un día.');
  var total = subtotal - descuento + matriculas;
  return {
    dias: dias, cantDias: dias.length, semanas: semanasSel, turno: turno, extras: extras, base: base, detalleBase: detalleBase,
    porChico: porChico, subtotal: subtotal, descuento: descuento, matricula: matriculas, total: total,
    sena: sena, senaPct: P.senaPct, errores: errores, etapaId: E.id,
    etapa: { nombre: E.nombre, hasta: E.hasta || '', inscripcion: E.inscripcion || 0 },
    proxima: P.etapas[iE + 1] ? { nombre: P.etapas[iE + 1].nombre, inscripcion: P.etapas[iE + 1].inscripcion || 0 } : null
  };
}

function cotizarServidor_(sedeId, plan, cant, renovacion, extra) {
  const pub = accPublico_().sedes.filter(s => s.id === sedeId)[0];
  if (!pub) throw new Error('Elegí una sede.');
  return cotizarPuro_(pub, plan || {}, cant, Object.assign({ hoy: hoy_(), renovacion: !!renovacion }, extra || {}));
}
/** La inscripción ($35.000 / $50.000) se cobra una vez por chico en la temporada. */
function yaTieneMatricula_(chicoId) {
  return !!chicoId && filas_('Inscripciones').some(i => i.chicoId === chicoId && i.estado !== 'Cancelada' && !esEvento_(i));
}

// ======== INSCRIPCIÓN ========
function accInscribir_(d) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sede = sedeCfg_(d.sede);
    const a = d.adulto || {};
    const email = normEmail_(a.email);
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('Revisá el mail: ahí te llegan los avisos y el código para entrar.');
    if (!limpio_(a.nombre)) throw new Error('Falta el nombre del adulto responsable.');
    if (String(a.whatsapp || '').replace(/\D/g, '').length < 8) throw new Error('Falta un WhatsApp de contacto.');
    if (!limpio_(a.emergenciaNombre) || !limpio_(a.emergenciaTel)) throw new Error('Falta el contacto de emergencia.');
    if (!d.acepta) throw new Error('Tenés que aceptar el reglamento para inscribir.');
    const chicos = (d.chicos || []).filter(c => limpio_(c.nombre));
    if (!chicos.length) throw new Error('Cargá al menos un chico.');

    let fam = famPorEmail_(email);
    // Validar fechas, edades y cupos ANTES de escribir nada en la planilla
    const q = cotizarServidor_(sede.id, d.plan, chicos.length, false);
    if (q.errores.length) throw new Error(q.errores[0]);
    asignarGrupos_(sede.id, chicos.map(c => {
      const ex = fam && filas_('Chicos').filter(x => x.familiaId === fam.id && normNombre_(x.nombre) === normNombre_(c.nombre))[0];
      validarChico_(c, sede); chequearSala23_([c], d.plan || {}, sede);
      return { id: ex ? ex.id : '', nombre: c.nombre, nacimiento: c.nacimiento, grupo: ex ? ex.grupo : '' };
    }), q.dias);
    const datosFam = {
      email, adulto: limpio_(a.nombre), dni: limpio_(a.dni), whatsapp: limpio_(a.whatsapp), direccion: limpio_(a.direccion),
      emergenciaNombre: limpio_(a.emergenciaNombre), emergenciaTel: limpio_(a.emergenciaTel),
      autorizadosRetiro: limpio_(a.autorizadosRetiro), comoNosConocio: limpio_(a.comoNosConocio)
    };
    if (fam) {
      actualizar_('Familias', fam._fila, datosFam);
      fam = Object.assign(fam, datosFam);
    } else {
      fam = Object.assign({ id: 'F' + uid_(), creado: new Date(), sede: sede.id }, datosFam);
      agregar_('Familias', fam);
    }
    const filasChicos = chicos.map(c => guardarChico_(fam, c, sede.id));
    const res = crearInscripciones_(fam, filasChicos, sede.id, d.plan, 'web', false);
    mailInscripcion_(fam, res, sede);
    avisarAdmin_(sede.id, (res.sobrecupo.length ? '⚠️ Sobrecupo · ' : '🆕 Nueva inscripción · ') + res.items.map(i => i.chico).join(', '), mailAdminInscripcion_(fam, res, sede));
    return res;
  } finally { lock.releaseLock(); }
}

/** Sala de 2 y 3: turno mañana (9 a 12 h, único opcional la post-hora de 12 a 13 h) o turno tarde (13:30 a 17 h, sin opcionales, solo para chicos de 3 años). Mismo valor que esos turnos. */
function chequearSala23_(chicos, plan, sede) {
  const ex = plan.extras || [];
  chicos.forEach(c => {
    const edad = c.nacimiento ? edadEn_(iso_(c.nacimiento), sede.inicio) : 99, sala = edad <= 3;
    if (sala && plan.turno === 'tarde' && edad < 3)
      throw new Error('A la tarde la sala es solo para chicos de 3 años. Para ' + c.nombre + ' (2 años) elegí el turno Mañana, de 9 a 12 h.');
    if (sala && !((plan.turno === 'manana' && ex.every(e => e === 'posthora23')) || (plan.turno === 'tarde' && !ex.length)))
      throw new Error('La Sala de 2 y 3 va de mañana (9 a 12 h, con post-hora opcional de 12 a 13 h) o de tarde (13:30 a 17 h). Para ' + c.nombre + ' elegí el turno Mañana o Tarde. Si un hermano va en otro horario u otros opcionales, inscribilo aparte con el mismo mail (el descuento de hermanos se mantiene).');
    if (!sala && ex.indexOf('posthora23') >= 0)
      throw new Error('La post-hora de 12 a 13 h es solo para la Sala de 2 y 3. Para ' + c.nombre + ' elegí la post-hora de 13 a 14 h.');
  });
}
function validarChico_(c, sede) {
  if (!limpio_(c.nacimiento) || !/^\d{4}-\d{2}-\d{2}$/.test(c.nacimiento)) throw new Error('Falta la fecha de nacimiento de ' + c.nombre + '.');
  const edad = edadEn_(c.nacimiento, sede.inicio);
  if (edad < CONFIG.edadMin) throw new Error(c.nombre + ' tiene que tener al menos ' + CONFIG.edadMin + ' años al empezar la temporada.');
  if (edad > CONFIG.edadMax + 1) throw new Error('La escuela es hasta los ' + CONFIG.edadMax + ' años. Escribile a la administración por WhatsApp para ver si hay lugar para ' + c.nombre + '.');
}

function guardarChico_(fam, c, sedeId) {
  const sede = sedeCfg_(sedeId);
  validarChico_(c, sede);
  const datos = {
    nombre: limpio_(c.nombre), nacimiento: c.nacimiento, dni: limpio_(c.dni), obraSocial: limpio_(c.obraSocial),
    alergias: limpio_(c.alergias), medicacion: limpio_(c.medicacion), condiciones: limpio_(c.condiciones),
    sabeNadar: limpio_(c.sabeNadar), autorizaFotos: c.autorizaFotos === false || c.autorizaFotos === 'No' ? 'No' : 'Sí', notas: limpio_(c.notas),
    controlEsfinteres: esSi_(c.controlEsfinteres) ? 'Sí' : ''
  };
  const existente = filas_('Chicos').filter(x => x.familiaId === fam.id && normNombre_(x.nombre) === normNombre_(datos.nombre))[0];
  if (existente) {
    actualizar_('Chicos', existente._fila, datos);
    return Object.assign(existente, datos);
  }
  const nuevo = Object.assign({ id: 'C' + uid_(), familiaId: fam.id, sede: sedeId, grupo: grupoPorEdad_(c.nacimiento, sede.inicio).id, creado: new Date() }, datos);
  agregar_('Chicos', nuevo);
  return nuevo;
}

/** Texto del resumen que la familia le manda por WhatsApp a la administración al terminar de inscribir. */
function resumenWhatsApp_(fam, chicos, items, q, sede) {
  const L = ['¡Hola! Acabo de inscribir en la escuela de verano de ' + sede.nombre + ' ☀️', ''];
  items.forEach((it, k) => {
    const c = chicos[k] || {};
    L.push('👧 ' + it.chico + ' · ' + nombreGrupo_(it.grupo) + (c.nacimiento ? ' · nació el ' + iso_(c.nacimiento).split('-').reverse().join('/') : ''));
    const salud = [c.alergias && 'alergias: ' + c.alergias, c.medicacion && 'medicación: ' + c.medicacion, c.condiciones].filter(Boolean).join(' · ');
    if (salud) L.push('   ⚕️ ' + salud);
  });
  L.push('', '📅 ' + q.detalleBase + ' · ' + q.turno.nombre + ' (del ' + fechaCorta_(q.dias[0]) + ' al ' + fechaCorta_(q.dias[q.dias.length - 1]) + ')');
  L.push('💲 Total ' + pesos_(q.total) + ' · seña para reservar ' + pesos_(q.sena));
  L.push('', '👤 ' + fam.adulto + (fam.whatsapp ? ' · ' + fam.whatsapp : '') + (fam.email ? ' · ' + fam.email : ''));
  L.push('N.º de inscripción: ' + items.map(i => i.id).join(', '));
  return L.join('\n');
}
function crearInscripciones_(fam, chicos, sedeId, plan, origen, renovacion) {
  chequearSala23_(chicos, plan || {}, sedeCfg_(sedeId));
  const sinMatricula = chicos.map(c => yaTieneMatricula_(c.id));
  // Hermanos ya inscriptos antes (con otras fechas): cuentan para el descuento de hermanos
  const ids = chicos.map(c => c.id), previos = {};
  filas_('Inscripciones').forEach(i => { if (i.familiaId === fam.id && i.chicoId && ids.indexOf(i.chicoId) < 0 && i.estado !== 'Cancelada' && !esEvento_(i)) previos[i.chicoId] = 1; });
  const hermanosPrevios = Object.keys(previos).length;
  const q = cotizarServidor_(sedeId, plan, chicos.length, renovacion, { sinMatricula, hermanosPrevios });
  // Precio regular del mismo paquete: si no señan antes de que termine la preventa, pasa a este valor
  const etapas = CONFIG.sedes[sedeId].precios.etapas;
  const qr = q.etapaId !== etapas[etapas.length - 1].id ? cotizarServidor_(sedeId, plan, chicos.length, renovacion, { sinMatricula, hermanosPrevios, etapaId: etapas[etapas.length - 1].id }) : q;
  if (q.errores.length) throw new Error(q.errores[0]);
  const sede = sedeCfg_(sedeId);
  const asign = asignarGrupos_(sedeId, chicos.map(c => ({ id: c.id, nombre: c.nombre, nacimiento: iso_(c.nacimiento), grupo: c.grupo })), q.dias);
  const items = chicos.map((c, i) => {
    const p = q.porChico[i];
    if (asign[i].grupo !== c.grupo) { const fc = filas_('Chicos').filter(x => x.id === c.id)[0]; if (fc) actualizar_('Chicos', fc._fila, { grupo: asign[i].grupo }); c.grupo = asign[i].grupo; }
    const fila = {
      id: 'I' + uid_(), creado: new Date(), familiaId: fam.id, chicoId: c.id, chico: c.nombre, sede: sedeId,
      grupo: c.grupo, modalidad: plan.modalidad === 'semanas' ? 'Semanas' : 'Días sueltos', turno: q.turno.nombre,
      extras: q.extras.map(e => e.nombre).join(', '), dias: q.dias.join(','), cantDias: q.cantDias,
      fechaInicio: q.dias[0], fechaFin: q.dias[q.dias.length - 1], subtotal: p.subtotal, descuento: p.descuento, total: p.total,
      pagado: 0, saldo: p.total, estado: 'Pendiente', avisoRenovacion: '', avisoDeuda: '', origen,
      notas: p.motivos.length ? 'Descuentos: ' + p.motivos.join(', ') : '',
      matricula: p.matricula, sena: p.sena, etapa: q.etapa.nombre, totalRegular: qr.porChico[i].total, senaRegular: qr.porChico[i].sena
    };
    agregar_('Inscripciones', fila);
    return fila;
  });
  return {
    items, total: q.total, sena: q.sena, detalle: q.detalleBase + ' · ' + q.turno.nombre + ' · ' + q.etapa.nombre, sobrecupo: asign.filter(a => a.sobrecupo), desde: q.dias[0], hasta: q.dias[q.dias.length - 1],
    pago: sede.pago, sede: sede.nombre, whatsapp: sede.whatsapp,
    tokenPago: tokenPago_(items.map(i => i.id)),
    waComprobante: linkWhatsApp_(sede.whatsapp, '¡Hola! Te mando el comprobante de la escuela de verano de ' + items.map(i => i.chico).join(' y ') + ' (' + items.map(i => i.id).join(', ') + ').'),
    waResumen: linkWhatsApp_(sede.whatsapp, resumenWhatsApp_(fam, chicos, items, q, sede))
  };
}

/**
 * Elige el grupo de cada chico: el de su edad o, si está lleno, un grupo extra de la misma edad con lugar.
 * Si todos están llenos, entra igual (sobrecupo) y la administración recibe el aviso para abrir otro grupo.
 * chicos: [{ id (vacío si es nuevo), nombre, nacimiento, grupo (actual, si ya tiene) }]
 */
function asignarGrupos_(sedeId, chicos, dias) {
  const sede = sedeCfg_(sedeId), ocupados = ocupacion_(sedeId), suma = {};
  const gs = gruposSede_(sedeId);
  return chicos.map(c => {
    const repetidos = c.id ? dias.filter(dia => ocupados['chico|' + c.id + '|' + dia]) : [];
    if (repetidos.length) throw new Error(c.nombre + ' ya está inscripto el ' + repetidos.map(fechaCorta_).join(', ') + '.');
    const base = grupoPorEdad_(c.nacimiento, sede.inicio).id;
    const actual = gs.filter(g => g.id === c.grupo)[0];
    const familia = gs.filter(g => (g.base || g.id) === base);
    // Si la administración ya lo movió a un grupo, se respeta
    const candidatos = actual && (actual.base || actual.id) !== base ? [actual] : (actual ? [actual].concat(familia.filter(g => g.id !== actual.id)) : familia);
    const lleno = g => dias.some(dia => (ocupados[g.id + '|' + dia] || 0) + (suma[g.id + '|' + dia] || 0) >= sede.cupoPorGrupo);
    const elegido = candidatos.filter(g => !lleno(g))[0] || candidatos[0];
    const sobrecupo = lleno(elegido);
    dias.forEach(dia => { suma[elegido.id + '|' + dia] = (suma[elegido.id + '|' + dia] || 0) + 1; });
    return { grupo: elegido.id, sobrecupo, nombre: c.nombre };
  });
}

/** Grupos de una sede: los fijos por edad más los que se abrieron por sobrecupo. */
function gruposSede_(sedeId) {
  return CONFIG.grupos.concat(filas_('Grupos').filter(g => g.sede === sedeId).map(grupoExtra_));
}
function todosGrupos_() { return CONFIG.grupos.concat(filas_('Grupos').map(grupoExtra_)); }
function grupoExtra_(g) {
  const b = CONFIG.grupos.filter(x => x.id === g.base)[0] || CONFIG.grupos[0];
  return { id: g.id, nombre: g.nombre, emoji: g.emoji || b.emoji, edadMin: b.edadMin, edadMax: b.edadMax, base: b.id, sede: g.sede };
}
function accCrearGrupo_(d, sesion) {
  const sede = sesion.s === 'todas' ? d.sede : sesion.s;
  sedeCfg_(sede);
  const b = CONFIG.grupos.filter(x => x.id === d.base)[0];
  if (!b) throw new Error('Elegí de qué edad es el grupo nuevo.');
  const existentes = filas_('Grupos').filter(g => g.sede === sede && g.base === b.id).length;
  const letra = 'BCDEFGH'.charAt(existentes);
  const g = { id: b.id + '-' + sede + '-' + letra.toLowerCase(), sede, nombre: limpio_(d.nombre) || b.nombre + ' ' + letra, emoji: b.emoji, base: b.id, creado: new Date() };
  agregar_('Grupos', g);
  return grupoExtra_(g);
}

/** Días próximos en que algún grupo pasa el cupo. */
function sobrecupos_(scope) {
  const hoy = hoy_(), out = {};
  Object.keys(CONFIG.sedes).filter(id => enSede_(scope, id)).forEach(id => {
    const oc = ocupacion_(id), cupo = CONFIG.sedes[id].cupoPorGrupo;
    Object.keys(oc).forEach(k => {
      if (k.indexOf('chico|') === 0) return;
      const partes = k.split('|'), g = partes[0], dia = partes[1];
      if (dia < hoy || oc[k] <= cupo) return;
      const key = id + '|' + g;
      out[key] = out[key] || { sede: id, grupo: g, dias: [], max: 0 };
      out[key].dias.push(dia);
      out[key].max = Math.max(out[key].max, oc[k]);
    });
  });
  return Object.keys(out).map(k => Object.assign(out[k], { dias: out[k].dias.sort() }));
}

function ocupacion_(sedeId) {
  const out = {};
  filas_('Inscripciones').forEach(i => {
    if (i.sede !== sedeId || i.estado === 'Cancelada' || esEvento_(i)) return;
    diasInsc_(i).filter(Boolean).forEach(dia => {
      out[i.grupo + '|' + dia] = (out[i.grupo + '|' + dia] || 0) + 1;
      out['chico|' + i.chicoId + '|' + dia] = 1;
    });
  });
  return out;
}

function accInteresado_(d) {
  const email = normEmail_(d.email);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('Revisá el mail.');
  const ya = filas_('Interesados').some(x => normEmail_(x.email) === email && x.sede === d.sede);
  if (!ya) agregar_('Interesados', { fecha: new Date(), email, nombre: limpio_(d.nombre), whatsapp: limpio_(d.whatsapp), sede: sedeCfg_(d.sede).id, origen: 'web' });
  return { ok: true };
}

// ======== INGRESO CON MAIL (código de 6 números) ========
function accPedirCodigo_(d) {
  const email = normEmail_(d.email), rol = d.rol === 'profe' ? 'profe' : 'familia';
  if (!email) throw new Error('Escribí tu mail.');
  const existe = rol === 'profe'
    ? filas_('Profes').some(p => normEmail_(p.email) === email && esSi_(p.activo))
    : !!famPorEmail_(email);
  if (!existe) throw new Error(rol === 'profe'
    ? 'Ese mail no está en el equipo todavía. Si sos nuevo, tocá "Pedir mi alta" abajo.'
    : 'No encontramos inscripciones con ese mail. Si es tu primera vez, inscribite primero.');
  const cache = CacheService.getScriptCache(), clave = 'otp:' + rol + ':' + email;
  const previo = JSON.parse(cache.get(clave) || 'null');
  if (previo && Date.now() - previo.t < 45000) return { enviado: true, repetido: true };
  if (previo && previo.a && Date.now() - previo.t < 30 * 60000) return { enviado: true, repetido: true };   // ya tiene un código que le pasó la dirección por WhatsApp
  const codigo = String(Math.floor(100000 + Math.random() * 900000));
  cache.put(clave, JSON.stringify({ c: codigo, t: Date.now(), n: 0 }), 600);
  MailApp.sendEmail({
    to: email, name: CONFIG.marca, subject: codigo + ' es tu código para entrar · ' + CONFIG.marca,
    htmlBody: marcoMail_('', '<p>Tu código para entrar es:</p><p style="font-size:34px;letter-spacing:8px;font-weight:bold;margin:8px 0">' + codigo +
      '</p><p style="color:#777">Vence en 10 minutos. Si no lo pediste, ignorá este mail.</p>'),
    body: 'Tu código para entrar es ' + codigo + ' (vence en 10 minutos).'
  });
  return { enviado: true };
}

/** Si el mail con el código no le llega a alguien del equipo, la dirección le genera uno y se lo pasa por WhatsApp (dura 30 minutos). */
function accCodigoEquipo_(d, sesion) {
  const p = filas_('Profes').filter(x => x.id === d.id)[0];
  if (!p || (sesion.s !== 'todas' && p.sede !== sesion.s && p.sede !== 'ambas')) throw new Error('No encuentro a esa persona.');
  if (!esSi_(p.activo)) throw new Error('Primero activala (Editar → Activo).');
  const email = normEmail_(p.email);
  if (!email) throw new Error('No tiene mail cargado. Cargáselo en Editar.');
  const codigo = String(Math.floor(100000 + Math.random() * 900000));
  CacheService.getScriptCache().put('otp:profe:' + email, JSON.stringify({ c: codigo, t: Date.now(), n: 0, a: 1 }), 1800);
  return { codigo, email, nombre: p.nombre, whatsapp: p.whatsapp };
}
function accVerificarCodigo_(d) {
  const email = normEmail_(d.email), rol = d.rol === 'profe' ? 'profe' : 'familia';
  const cache = CacheService.getScriptCache(), clave = 'otp:' + rol + ':' + email;
  const reg = JSON.parse(cache.get(clave) || 'null');
  if (!reg) throw new Error('El código venció. Pedí uno nuevo.');
  if (reg.n >= 5) { cache.remove(clave); throw new Error('Demasiados intentos. Pedí un código nuevo.'); }
  if (String(d.codigo || '').replace(/\D/g, '') !== reg.c) {
    reg.n++; cache.put(clave, JSON.stringify(reg), 600);
    throw new Error('Código incorrecto. Revisá el último mail que te llegó.');
  }
  cache.remove(clave);
  const out = { token: firmar_({ r: rol, e: email, x: Date.now() + 150 * 86400000 }), rol, email };
  if (rol === 'profe') {
    const p = filas_('Profes').filter(x => normEmail_(x.email) === email && esSi_(x.activo))[0];
    if (p && ROLES[rolDe_(p)].panel) {
      out.tokenAdmin = firmar_({ r: 'admin', e: email, s: p.sede === 'ambas' || !p.sede ? 'todas' : p.sede, x: Date.now() + 14 * 3600000 });
      out.panel = ROLES[rolDe_(p)].panel;
    }
  }
  return out;
}

function accAdminLogin_(d) {
  const pin = String(d.pin || '').trim(), cfg = config_();
  const cache = CacheService.getScriptCache(), fallas = Number(cache.get('pinFallas') || 0);
  // Bloqueo: después de 8 PIN incorrectos, 15 minutos sin poder probar (y aviso por mail)
  if (fallas >= 8) throw new Error('Demasiados intentos. Probá de nuevo en 15 minutos.');
  let sede = null;
  if (pin && pin === String(cfg.pinGeneral)) sede = 'todas';
  Object.keys(CONFIG.sedes).forEach(id => { if (pin && pin === String(cfg['pin_' + id])) sede = id; });
  if (!sede) {
    cache.put('pinFallas', String(fallas + 1), 900);
    if (fallas + 1 === 8) try { avisarAdmin_('aldea', '⚠️ Muchos intentos de PIN en la administración', '<p>Alguien probó 8 PIN incorrectos para entrar a la administración. Quedó bloqueado 15 minutos.</p><p>Si no fuiste vos, cambiá el PIN en la planilla (hoja Config → pinGeneral) por uno largo.</p>'); } catch (e) { Logger.log(e); }
    Utilities.sleep(1500); throw new Error('PIN incorrecto.');
  }
  cache.remove('pinFallas');
  return { token: firmar_({ r: 'admin', n: 'dueno', s: sede, x: Date.now() + 14 * 3600000 }), sede, panel: 'dueno' };
}

/** Perfil del panel: dueño (PIN o rol Dirección), administrativo o contador. Si entró con su mail, se revisa que siga activo y con ese rol. */
function nivelPanel_(sesion) {
  if (!sesion.e) return sesion.n || 'dueno';   // PIN
  const p = filas_('Profes').filter(x => normEmail_(x.email) === sesion.e && esSi_(x.activo))[0];
  return p && ROLES[rolDe_(p)].panel || '';
}
function firmar_(obj) {
  const p = Utilities.base64EncodeWebSafe(JSON.stringify(obj));
  return p + '.' + Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(p, secreto_()));
}
function leerToken_(t) {
  const partes = String(t || '').split('.');
  if (partes.length !== 2) return null;
  const firma = Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(partes[0], secreto_()));
  if (firma !== partes[1]) return null;
  const obj = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(partes[0])).getDataAsString());
  return obj.x > Date.now() ? obj : null;
}
function secreto_() {
  const props = PropertiesService.getScriptProperties();
  let s = props.getProperty('SECRETO');
  if (!s) { s = Utilities.getUuid() + Utilities.getUuid(); props.setProperty('SECRETO', s); }
  return s;
}

// ======== FAMILIAS: MI CUENTA ========
// Una familia puede tener más de un mail con acceso (p. ej. padres separados): el principal + los de "emailsExtra".
function emailsFam_(f) {
  return [f.email].concat(String(f.emailsExtra || '').split(/[\s,;]+/)).map(normEmail_).filter(Boolean);
}
function famPorEmail_(email) {
  email = normEmail_(email);
  if (!email) return null;
  const fams = filas_('Familias');
  return fams.filter(f => normEmail_(f.email) === email)[0] || fams.filter(f => emailsFam_(f).indexOf(email) >= 0)[0] || null;
}
function familiaDe_(sesion) {
  const fam = famPorEmail_(sesion.e);
  if (!fam) throw new Error('No encontramos tu familia.');
  return fam;
}

function accMiCuenta_(d, sesion) {
  const fam = familiaDe_(sesion), hoy = hoy_();
  const chicos = filas_('Chicos').filter(c => c.familiaId === fam.id);
  const ids = chicos.map(c => c.id);
  const insc = filas_('Inscripciones').filter(i => i.familiaId === fam.id).map(inscPublica_);
  const sedes = {}, grupos = {};
  insc.forEach(i => { if (i.estado !== 'Cancelada') { sedes[i.sede] = 1; grupos[i.sede + '|' + i.grupo] = 1; } });
  const pubs = filas_('Publicaciones').filter(p => esSi_(p.visible) && sedes[p.sede] && (p.grupo === 'todos' || grupos[p.sede + '|' + p.grupo]))
    .map(pubPublica_).sort((a, b) => b.ts - a.ts).slice(0, 60);
  const asis = filas_('Asistencia').filter(a => ids.indexOf(a.chicoId) >= 0)
    .map(a => ({ fecha: iso_(a.fecha), chicoId: a.chicoId, chico: a.chico, estado: a.estado, llegada: a.horaLlegada, retiradoPor: a.retiradoPor, retiro: a.horaRetiro, nota: a.nota }))
    .sort((a, b) => a.fecha < b.fecha ? 1 : -1).slice(0, 120);
  const lunes = lunes_(hoy), proximo = sumarDias_(lunes, 7);
  const crono = filas_('Cronograma').filter(c => sedes[c.sede] && (iso_(c.semana) === lunes || iso_(c.semana) === proximo) && (c.grupo === 'todos' || grupos[c.sede + '|' + c.grupo]))
    .map(cronoPublico_);
  const pagos = filas_('Pagos').filter(p => p.familiaId === fam.id).map(p => ({ fecha: iso_(p.fecha), chico: p.chico, monto: Number(p.monto), medio: p.medio }));
  return {
    familia: { adulto: fam.adulto, email: fam.email, emailsExtra: emailsFam_(fam).slice(1), esPrincipal: normEmail_(fam.email) === sesion.e, whatsapp: fam.whatsapp, autorizadosRetiro: fam.autorizadosRetiro, emergenciaNombre: fam.emergenciaNombre, emergenciaTel: fam.emergenciaTel },
    chicos: chicos.map(c => ({ id: c.id, nombre: c.nombre, nacimiento: iso_(c.nacimiento), sede: c.sede, grupo: c.grupo, obraSocial: c.obraSocial,
      alergias: c.alergias, medicacion: c.medicacion, condiciones: c.condiciones, sabeNadar: c.sabeNadar, autorizaFotos: c.autorizaFotos,
      apto: c.aptoFisico || '', aptoArchivo: !!c.aptoArchivo })),
    inscripciones: insc, publicaciones: pubs, asistencia: asis, cronograma: crono, pagos, hoy, tiposAviso: TIPOS_AVISO,
    eventos: eventosFamilia_(chicos, insc, hoy),
    avisos: filas_('AvisosFamilia').filter(a => a.familiaId === fam.id && a.estado !== 'anulado' && iso_(a.fecha) >= hoy)
      .map(a => ({ id: a.id, fecha: iso_(a.fecha), chicoId: a.chicoId, chico: a.chico, tipo: a.tipo, detalle: a.detalle })).sort((a, b) => a.fecha < b.fecha ? -1 : 1)
  };
}

function accRenovar_(d, sesion) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const fam = familiaDe_(sesion);
    const sede = sedeCfg_(d.sede);
    const chicos = filas_('Chicos').filter(c => c.familiaId === fam.id && (d.chicoIds || []).indexOf(c.id) >= 0);
    if (!chicos.length) throw new Error('Elegí a quién inscribís.');
    chicos.forEach(c => { if (c.sede !== sede.id) { actualizar_('Chicos', c._fila, { sede: sede.id }); c.sede = sede.id; } });
    // Es renovación si el chico ya tiene una inscripción vigente o recién terminada
    const hoy = hoy_();
    const renov = filas_('Inscripciones').some(i => chicos.some(c => c.id === i.chicoId) && i.estado !== 'Cancelada' && !esEvento_(i) && iso_(i.fechaFin) >= sumarDias_(hoy, -7));
    const res = crearInscripciones_(fam, chicos, sede.id, d.plan, 'renovación', renov);
    mailInscripcion_(fam, res, sede);
    avisarAdmin_(sede.id, '🔁 ' + (renov ? 'Renovación' : 'Nueva inscripción') + ' · ' + res.items.map(i => i.chico).join(', '), mailAdminInscripcion_(fam, res, sede));
    return res;
  } finally { lock.releaseLock(); }
}

function accGuardarChicoFamilia_(d, sesion) {
  const fam = familiaDe_(sesion);
  const c = filas_('Chicos').filter(x => x.id === d.id && x.familiaId === fam.id)[0];
  if (!c) throw new Error('No encontramos a ese chico.');
  const patch = {};
  ['obraSocial', 'alergias', 'medicacion', 'condiciones', 'sabeNadar', 'notas'].forEach(k => { if (d[k] !== undefined) patch[k] = limpio_(d[k]); });
  if (d.autorizaFotos !== undefined) patch.autorizaFotos = d.autorizaFotos === 'No' ? 'No' : 'Sí';
  actualizar_('Chicos', c._fila, patch);
  if (d.autorizadosRetiro !== undefined) actualizar_('Familias', fam._fila, { autorizadosRetiro: limpio_(d.autorizadosRetiro) });
  if (d.emailsExtra !== undefined) {
    if (normEmail_(fam.email) !== sesion.e) throw new Error('Los mails con acceso los cambia quien hizo la inscripción.');
    const extras = String(d.emailsExtra).split(/[\s,;]+/).map(normEmail_).filter(Boolean)
      .filter((e, i, a) => a.indexOf(e) === i && e !== normEmail_(fam.email));
    extras.forEach(e => {
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) throw new Error('Revisá el mail: ' + e);
      const otra = famPorEmail_(e);
      if (otra && otra.id !== fam.id) throw new Error(e + ' ya tiene su propia cuenta. Escribinos y lo unimos.');
    });
    actualizar_('Familias', fam._fila, { emailsExtra: extras.join(', ') });
  }
  return { ok: true };
}

function inscPublica_(i) {
  const total = Number(i.total) || 0, pagado = Number(i.pagado) || 0;
  const dias = diasInsc_(i).filter(Boolean), hoy = hoy_();
  return {
    id: i.id, familiaId: i.familiaId, chicoId: i.chicoId, chico: i.chico, sede: i.sede, grupo: i.grupo, modalidad: i.modalidad, turno: i.turno, extras: i.extras,
    dias, desde: iso_(i.fechaInicio), hasta: iso_(i.fechaFin), total, pagado, saldo: total - pagado, estado: i.estado,
    descuento: Number(i.descuento) || 0, matricula: Number(i.matricula) || 0,
    restantes: dias.filter(x => x >= hoy).length, notas: i.notas, creado: i.creado instanceof Date ? i.creado.getTime() : 0,
    ...cobertura_(dias, total, pagado, Number(i.matricula) || 0, hoy)
  };
}
/**
 * Hasta qué día le alcanza lo que pagó. Lo pagado cubre primero la inscripción (matrícula) y después los días en orden.
 * vence: primer día que no está cubierto ('' si está todo pago). exigible: lo que debe de días que ya pasaron (incluido hoy).
 */
function cobertura_(dias, total, pagado, matricula, hoy) {
  const ds = dias.slice().sort(), n = ds.length;
  if (total - pagado <= 0 || !n) return { cubreHasta: n ? ds[n - 1] : '', vence: '', exigible: 0 };
  const porDia = (total - matricula) / n, fondos = pagado - matricula;
  const cubiertos = fondos < 0 ? 0 : porDia > 0 ? Math.min(n, Math.floor((fondos + 1) / porDia)) : n;
  const usados = ds.filter(d => d <= hoy).length;
  const exigible = usados ? Math.max(0, Math.round(matricula + porDia * usados - pagado)) : 0;
  return { cubreHasta: cubiertos ? ds[cubiertos - 1] : '', vence: cubiertos < n ? ds[cubiertos] : '', exigible };
}
function pubPublica_(p) {
  const f = p.fecha instanceof Date ? p.fecha : new Date(p.fecha);
  return { id: p.id, ts: f.getTime(), fecha: Utilities.formatDate(f, TZ, 'yyyy-MM-dd HH:mm'), sede: p.sede, grupo: p.grupo, profe: p.profe, texto: p.texto,
    fotos: String(p.fotos || '').split(',').filter(Boolean), videos: String(p.videos || '').split(',').filter(Boolean), visible: esSi_(p.visible), pendiente: p.visible === 'Pendiente',
    carpeta: esSi_(p.visible) ? urlCarpetaDia_(p.sede, diaDe_(f)) : '' };
}
function cronoPublico_(c) {
  return { id: c.id, sede: c.sede, semana: iso_(c.semana), dia: c.dia, hora: horaTxt_(c.hora), grupo: c.grupo, actividad: c.actividad, lugar: c.lugar, profe: c.profe };
}

// ======== PROFES ========
function profeDe_(sesion) {
  const p = filas_('Profes').filter(x => normEmail_(x.email) === sesion.e && esSi_(x.activo))[0];
  if (!p) throw new Error('Tu usuario no está activo. Hablá con la administración.');
  return p;
}
function sedesDeProfe_(p) { return p.sede === 'ambas' || !p.sede ? Object.keys(CONFIG.sedes) : [p.sede]; }
function rolDe_(p) { return ROLES[p.rol] ? p.rol : 'profe'; }
function puede_(p, permiso) { return ROLES[rolDe_(p)].permisos.indexOf(permiso) >= 0; }
function gruposDe_(p) { return String(p.grupos || '').split(',').map(x => x.trim()).filter(Boolean); }
/** Envuelve una acción del equipo: verifica el permiso y le pasa una "sesión" con la sede de esa persona. */
function staffCon_(permiso, fn) {
  return (d, sesion) => {
    const p = profeDe_(sesion);
    if (permiso && !puede_(p, permiso)) throw new Error('Tu rol no tiene acceso a esto.');
    return fn(d, p, { s: p.sede === 'ambas' || !p.sede ? 'todas' : p.sede, quien: p.nombre });
  };
}
function diaSemana_(iso) { const dow = fechaDe_(iso).getDay(); return dow >= 1 && dow <= 5 ? DIAS_SEM[dow - 1] : ''; }
function turnosDePersona_(personaId, iso) {
  const dia = diaSemana_(iso);
  return filas_('Turnos').filter(t => t.personaId === personaId && String(t.dias || '').split(',').indexOf(dia) >= 0)
    .map(t => ({ id: t.id, sede: t.sede, desde: horaTxt_(t.desde), hasta: horaTxt_(t.hasta), tarea: t.tarea }))
    .sort((a, b) => a.desde < b.desde ? -1 : 1);
}

function accProfeInicio_(d, sesion) {
  const p = profeDe_(sesion), hoy = hoy_(), lunes = lunes_(hoy);
  const sedes = sedesDeProfe_(p);
  const marc = marcajes_().filter(m => m.profeId === p.id);
  const abierto = turnoAbierto_(marc);
  const hoyMarc = marc.filter(m => diaDe_(m.fechaHora) === hoy).map(m => ({ tipo: m.tipo, hora: Utilities.formatDate(m.fechaHora, TZ, 'HH:mm'), sede: m.sede }));
  const liq = liquidarProfe_(p, d.periodo || periodoActual_(), marc);
  const crono = filas_('Cronograma').filter(c => sedes.indexOf(c.sede) >= 0 && [lunes, sumarDias_(lunes, 7)].indexOf(iso_(c.semana)) >= 0).map(cronoPublico_);
  const pubs = filas_('Publicaciones').filter(x => sedes.indexOf(x.sede) >= 0 && x.profe === p.nombre).map(pubPublica_).sort((a, b) => b.ts - a.ts).slice(0, 20);
  return {
    profe: { id: p.id, nombre: p.nombre, sede: p.sede, sedes, grupos: gruposDe_(p), rol: rolDe_(p), rolNombre: ROLES[rolDe_(p)].nombre,
      emoji: ROLES[rolDe_(p)].emoji, permisos: ROLES[rolDe_(p)].permisos },
    turnosHoy: turnosDePersona_(p.id, hoy),
    fotoObligatoria: CONFIG.fotoParaCerrarTurno.indexOf(rolDe_(p)) >= 0, subioHoy: subioHoy_(p), maxVideoMB: CONFIG.maxVideoMB,
    pendientesFotos: puede_(p, 'aprobarFotos') ? filas_('Publicaciones').filter(x => x.visible === 'Pendiente' && sedes.indexOf(x.sede) >= 0).length : 0,
    abierto: abierto ? { sede: abierto.sede, desde: Utilities.formatDate(abierto.fechaHora, TZ, 'HH:mm') } : null,
    docsFaltan: docsDe_(p).faltan,
    hoyMarc, liq, cronograma: crono, publicaciones: pubs,
    ubicaciones: sedes.map(id => Object.assign({ id, nombre: CONFIG.sedes[id].nombre }, geo_(id))), hoy
  };
}

function accMarcar_(d, sesion) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const p = profeDe_(sesion);
    const lat = Number(d.lat), lng = Number(d.lng);
    if (!isFinite(lat) || !isFinite(lng) || (lat === 0 && lng === 0)) throw new Error('No llegó tu ubicación. Activá el GPS y probá de nuevo.');
    let mejor = null;
    sedesDeProfe_(p).forEach(id => {
      const g = geo_(id);
      if (!g.lat) return;
      const dist = Math.round(distanciaM_(lat, lng, g.lat, g.lng));
      if (!mejor || dist < mejor.dist) mejor = { id, dist, radio: g.radio };
    });
    if (!mejor) throw new Error('Todavía no se cargó la ubicación de tu sede. Avisale a la administración.');
    const marc = marcajes_().filter(m => m.profeId === p.id);
    const abierto = turnoAbierto_(marc);
    const tipo = abierto ? 'SALIDA' : 'ENTRADA';
    if (d.esperado && d.esperado !== tipo) return { refrescar: true, mensaje: 'Tu estado cambió (¿marcaste desde otro celular?). Revisá y volvé a tocar.' };
    if (mejor.dist > mejor.radio) {
      throw new Error('Estás a ' + formatoDist_(mejor.dist) + ' de ' + CONFIG.sedes[mejor.id].nombre + '. Para marcar tenés que estar a menos de ' + mejor.radio + ' m.');
    }
    if (tipo === 'SALIDA' && CONFIG.fotoParaCerrarTurno.indexOf(rolDe_(p)) >= 0 && !subioHoy_(p)) {
      return { faltaFoto: true, mensaje: 'Para cerrar tu turno, primero subí al menos una foto o video de los chicos y las actividades de hoy.' };
    }
    const sedeMarca = tipo === 'SALIDA' ? abierto.sede : mejor.id;
    agregar_('Marcajes', { id: uid_(), profeId: p.id, nombre: p.nombre, sede: sedeMarca, tipo, fechaHora: new Date(), lat, lng, distancia: mejor.dist,
      precision: Math.round(Number(d.precision) || 0), origen: 'gps' });
    return { tipo, sede: CONFIG.sedes[sedeMarca].nombre, distancia: mejor.dist, hora: Utilities.formatDate(new Date(), TZ, 'HH:mm') };
  } finally { lock.releaseLock(); }
}

function subioHoy_(p) {
  const hoy = hoy_();
  return filas_('Publicaciones').some(x => (x.profeId === p.id || (!x.profeId && x.profe === p.nombre)) && x.fecha instanceof Date && diaDe_(x.fecha) === hoy &&
    (String(x.fotos || '') !== '' || String(x.videos || '') !== ''));
}

function marcajes_() {
  return filas_('Marcajes').map(m => Object.assign(m, { fechaHora: m.fechaHora instanceof Date ? m.fechaHora : new Date(m.fechaHora) }))
    .sort((a, b) => a.fechaHora - b.fechaHora);
}
function turnoAbierto_(marcProfe) {
  const ult = marcProfe[marcProfe.length - 1];
  if (!ult || ult.tipo !== 'ENTRADA') return null;
  return (Date.now() - ult.fechaHora) / 3600000 > CONFIG.horasTurnoMax ? null : ult;
}
function turnos_(marcProfe) {
  const out = [];
  let abierta = null;
  marcProfe.forEach(m => {
    if (m.tipo === 'ENTRADA') abierta = m;
    else if (m.tipo === 'SALIDA' && abierta) {
      const h = (m.fechaHora - abierta.fechaHora) / 3600000;
      if (h > 0 && h <= CONFIG.horasTurnoMax) out.push({ dia: diaDe_(abierta.fechaHora), sede: abierta.sede, horas: h,
        entrada: Utilities.formatDate(abierta.fechaHora, TZ, 'HH:mm'), salida: Utilities.formatDate(m.fechaHora, TZ, 'HH:mm') });
      abierta = null;
    }
  });
  return out;
}
// ---- Quincenas: clave 'AAAA-MM-1' (del 1 al 15) o 'AAAA-MM-2' (del 16 a fin de mes) ----
function periodo_(clave) {
  const m = /^(\d{4})-(\d{2})-([12])$/.exec(String(clave || ''));
  if (!m) return periodo_(periodoActual_());
  const ultimo = new Date(Number(m[1]), Number(m[2]), 0).getDate();
  const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  return { clave, desde: m[1] + '-' + m[2] + (m[3] === '1' ? '-01' : '-16'), hasta: m[1] + '-' + m[2] + '-' + (m[3] === '1' ? '15' : String(ultimo)),
    nombre: (m[3] === '1' ? '1ª' : '2ª') + ' quincena de ' + meses[Number(m[2]) - 1] };
}
function claveQuincena_(iso) { return iso.slice(0, 7) + (Number(iso.slice(8, 10)) <= 15 ? '-1' : '-2'); }
function periodoActual_() {
  const ini = Object.keys(CONFIG.sedes).map(k => CONFIG.sedes[k].inicio).sort()[0];
  const hoy = hoy_();
  return claveQuincena_(hoy < ini ? ini : hoy);
}
function periodosTemporada_() {
  const ids = Object.keys(CONFIG.sedes);
  const ini = ids.map(k => CONFIG.sedes[k].inicio).sort()[0], fin = ids.map(k => CONFIG.sedes[k].fin).sort().pop();
  const out = [];
  let d = ini;
  while (d <= fin) { const c = claveQuincena_(d); if (out.indexOf(c) < 0) out.push(c); d = sumarDias_(d, 1); }
  return out.map(c => ({ id: c, nombre: periodo_(c).nombre }));
}
/** Días hábiles (lun a vie) de un rango que caen dentro de la temporada de alguna de las sedes. */
function diasHabiles_(desde, hasta, sedes) {
  const out = [];
  for (let d = desde; d <= hasta; d = sumarDias_(d, 1)) {
    if (!diaSemana_(d)) continue;
    if (sedes.some(id => d >= CONFIG.sedes[id].inicio && d <= CONFIG.sedes[id].fin)) out.push(d);
  }
  return out;
}

/** Se pagan solo las horas dentro del horario cargado en Turnos (si llegó antes o se fue después, eso no suma).
 *  Si ese día no tiene horario cargado, se pagan las horas marcadas. */
function recortarAlHorario_(personaId, ts) {
  const min = h => { const x = String(h || '').split(':').map(Number); return x.length === 2 && !isNaN(x[0]) && !isNaN(x[1]) ? x[0] * 60 + x[1] : null; };
  const todos = filas_('Turnos').filter(t => t.personaId === personaId);
  const aprobados = {};
  filas_('HorasAprobadas').filter(x => x.personaId === personaId).forEach(x => { aprobados[iso_(x.dia)] = x.nota || 'Aprobado'; });
  return ts.map(t => {
    if (aprobados[t.dia]) return Object.assign({}, t, { marcadas: t.horas, aprobado: aprobados[t.dia] });
    const dia = diaSemana_(t.dia);
    const ventanas = todos.filter(x => String(x.dias || '').split(',').indexOf(dia) >= 0)
      .map(x => [min(horaTxt_(x.desde)), min(horaTxt_(x.hasta))]).filter(v => v[0] !== null && v[1] !== null && v[1] > v[0]);
    const e = min(t.entrada), s = min(t.salida);
    if (!ventanas.length || e === null || s === null || s <= e) return Object.assign({}, t, { marcadas: t.horas, sinHorario: !ventanas.length });
    // Une las ventanas que se pisan para no contar dos veces
    ventanas.sort((a, b) => a[0] - b[0]);
    const unidas = [];
    ventanas.forEach(v => { const u = unidas[unidas.length - 1]; if (u && v[0] <= u[1]) u[1] = Math.max(u[1], v[1]); else unidas.push(v.slice()); });
    const dentro = unidas.reduce((a, v) => a + Math.max(0, Math.min(s, v[1]) - Math.max(e, v[0])), 0) / 60;
    return Object.assign({}, t, { horas: Math.min(t.horas, dentro), marcadas: t.horas,
      horario: unidas.map(v => [v[0], v[1]].map(m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0')).join('–')).join(', ') });
  });
}

/** Dirección aprueba pagar todo lo marcado un día (cubrió a alguien, se quedó por un pedido). */
function accAprobarHoras_(d, sesion) {
  const p = filas_('Profes').filter(x => x.id === d.personaId)[0];
  if (!p) throw new Error('No encuentro a esa persona.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.dia || '')) throw new Error('Falta el día.');
  const ex = filas_('HorasAprobadas').filter(x => x.personaId === p.id && iso_(x.dia) === d.dia)[0];
  if (d.quitar) { if (ex) hoja_('HorasAprobadas').deleteRow(ex._fila); return { ok: true }; }
  if (!ex) agregar_('HorasAprobadas', { id: uid_(), personaId: p.id, nombre: p.nombre, dia: d.dia, quien: sesion.quien || 'Dirección', nota: limpio_(d.nota) || 'Aprobado' });
  return { ok: true };
}

function liquidarProfe_(p, clave, marcProfe) {
  const per = periodo_(clave), hoy = hoy_();
  const ts = recortarAlHorario_(p.id, turnos_(marcProfe || marcajes_().filter(m => m.profeId === p.id)).filter(t => t.dia >= per.desde && t.dia <= per.hasta));
  const horas = ts.reduce((a, t) => a + t.horas, 0);
  const dias = {}; ts.forEach(t => { dias[t.dia] = 1; });
  const sedes = sedesDeProfe_(p);
  // Días que le tocaba trabajar: los de sus turnos (si no tiene turnos cargados, lunes a viernes)
  const susDias = {};
  filas_('Turnos').filter(t => t.personaId === p.id).forEach(t => String(t.dias || '').split(',').forEach(x => { susDias[x] = 1; }));
  const leToca = d => !Object.keys(susDias).length || susDias[diaSemana_(d)];
  const feriadosSede = {}; sedes.forEach(id => CONFIG.sedes[id].feriados.forEach(f => { feriadosSede[f] = 1; }));
  const habiles = diasHabiles_(per.desde, per.hasta, sedes);
  const feriados = habiles.filter(d => feriadosSede[d] && leToca(d) && !dias[d]);
  const faltas = habiles.filter(d => d < hoy && !feriadosSede[d] && leToca(d) && !dias[d]);
  // Quincena con temporada parcial (primera y última): se paga la parte proporcional de días hábiles
  let habilesQuincena = 0;
  for (let d = per.desde; d <= per.hasta; d = sumarDias_(d, 1)) if (diaSemana_(d)) habilesQuincena++;
  const proporcion = habilesQuincena ? habiles.length / habilesQuincena : 0;
  const valor = Number(p.valor) || 0;
  const forma = FORMAS_PAGO[p.formaPago] ? p.formaPago : 'quincena';
  const devengado = Math.round({
    hora: horas * valor,
    dia: (Object.keys(dias).length + feriados.length) * valor,
    quincena: valor * proporcion
  }[forma] || 0);
  const pagado = filas_('PagosProfes').filter(x => x.profeId === p.id && (x.periodo ? x.periodo === per.clave : iso_(x.fecha) >= per.desde && iso_(x.fecha) <= per.hasta))
    .reduce((a, x) => a + (Number(x.monto) || 0), 0);
  return { periodo: per.clave, nombrePeriodo: per.nombre, horas: Math.round(horas * 100) / 100, dias: Object.keys(dias).length, feriados: feriados.length,
    faltas: faltas.length, diasFaltas: faltas, proporcion: Math.round(proporcion * 100), turnos: ts, devengado, pagado, saldo: devengado - pagado,
    formaPago: FORMAS_PAGO[forma], forma, valor };
}

function accLista_(d, sesion) {
  const p = profeDe_(sesion);
  if (!puede_(p, 'asistencia') && !puede_(p, 'fotos')) throw new Error('Tu rol no toma asistencia.');
  const sede = d.sede || sedesDeProfe_(p)[0];
  if (sedesDeProfe_(p).indexOf(sede) < 0) throw new Error('No tenés acceso a esa sede.');
  let grupo = d.grupo || 'todos';
  const mios = gruposDe_(p);
  if (!puede_(p, 'asistenciaTodos') && mios.length) {
    if (grupo === 'todos') grupo = mios;
    else if (mios.indexOf(grupo) < 0) throw new Error('Ese grupo no está a tu cargo. El coordinador ve todos.');
  }
  const r = listaDelDia_(sede, d.fecha || hoy_(), grupo);
  r.chicos.forEach(c => { c.debe = !!c.venceEl && c.venceEl <= r.fecha; delete c.venceEl; if (!puede_(p, 'plata')) delete c.saldo; });   // los profes ven que debe, no cuánto
  r.gruposPermitidos = puede_(p, 'asistenciaTodos') || !mios.length ? gruposSede_(sede).map(g => g.id) : mios;
  return r;
}

function avisosDelDia_(sede, fecha) {
  const out = {};
  filas_('AvisosFamilia').forEach(a => {
    if (a.estado === 'anulado' || iso_(a.fecha) !== fecha || (sede && a.sede !== sede)) return;
    (out[a.chicoId] = out[a.chicoId] || []).push({ id: a.id, tipo: a.tipo, detalle: a.detalle });
  });
  return out;
}

function listaDelDia_(sede, fecha, grupo) {
  const avisos = avisosDelDia_(sede, fecha);
  const chicos = {}; filas_('Chicos').forEach(c => { chicos[c.id] = c; });
  const fams = {}; filas_('Familias').forEach(f => { fams[f.id] = f; });
  const asis = {}; filas_('Asistencia').forEach(a => { if (iso_(a.fecha) === fecha && a.sede === sede) asis[a.chicoId] = a; });
  const vistos = {}, out = [];
  filas_('Inscripciones').forEach(i => {
    if (i.sede !== sede || i.estado === 'Cancelada' || vistos[i.chicoId] || esEvento_(i)) return;
    if (diasInsc_(i).indexOf(fecha) < 0) return;
    if (grupo !== 'todos' && (Array.isArray(grupo) ? grupo.indexOf(i.grupo) < 0 : i.grupo !== grupo)) return;
    vistos[i.chicoId] = 1;
    const c = chicos[i.chicoId] || {}, f = fams[i.familiaId] || {}, a = asis[i.chicoId] || {};
    out.push({
      chicoId: i.chicoId, nombre: i.chico, grupo: i.grupo, turno: i.turno, extras: i.extras, edad: c.nacimiento ? edadEn_(iso_(c.nacimiento), fecha) : '',
      alergias: c.alergias || '', medicacion: c.medicacion || '', condiciones: c.condiciones || '', sabeNadar: c.sabeNadar || '', autorizaFotos: c.autorizaFotos || 'Sí',
      obraSocial: c.obraSocial || '', adulto: f.adulto || '', whatsapp: f.whatsapp || '', autorizados: f.autorizadosRetiro || '', apto: c.aptoFisico || '',
      emergencia: (f.emergenciaNombre || '') + ' ' + (f.emergenciaTel || ''), saldo: (Number(i.total) || 0) - (Number(i.pagado) || 0),
      venceEl: cobertura_(diasInsc_(i), Number(i.total) || 0, Number(i.pagado) || 0, Number(i.matricula) || 0, fecha).vence,
      estado: a.estado || '', llegada: horaTxt_(a.horaLlegada), retiradoPor: a.retiradoPor || '', retiro: horaTxt_(a.horaRetiro), nota: a.nota || '',
      avisos: avisos[i.chicoId] || []
    });
  });
  out.sort((a, b) => a.nombre.localeCompare(b.nombre));
  return { sede, fecha, grupo: Array.isArray(grupo) ? 'todos' : grupo, chicos: out };
}

function accGuardarAsistencia_(d, sesion) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const p = profeDe_(sesion);
    if (!puede_(p, 'asistencia')) throw new Error('Tu rol no toma asistencia.');
    if (sedesDeProfe_(p).indexOf(d.sede) < 0) throw new Error('No tenés acceso a esa sede.');
    const fecha = d.fecha || hoy_();
    const previos = {}; filas_('Asistencia').forEach(a => { if (iso_(a.fecha) === fecha && a.sede === d.sede) previos[a.chicoId] = a; });
    const permitidos = {}; listaDelDia_(d.sede, fecha, 'todos').chicos.forEach(c => { permitidos[c.chicoId] = c; });
    let n = 0;
    (d.items || []).forEach(it => {
      const c = permitidos[it.chicoId];
      if (!c) return;
      const datos = { fecha, sede: d.sede, grupo: c.grupo, chicoId: it.chicoId, chico: c.nombre, estado: limpio_(it.estado), horaLlegada: limpio_(it.llegada),
        retiradoPor: limpio_(it.retiradoPor), horaRetiro: limpio_(it.retiro), nota: limpio_(it.nota), profe: p.nombre, actualizado: new Date() };
      const prev = previos[it.chicoId];
      if (prev) actualizar_('Asistencia', prev._fila, datos); else agregar_('Asistencia', Object.assign({ id: uid_() }, datos));
      n++;
      if (CONFIG.avisarRetiroFamilia && datos.retiradoPor && (!prev || !prev.retiradoPor)) avisarRetiro_(it.chicoId, datos);
      if (datos.horaRetiro && (!prev || !horaTxt_(prev.horaRetiro))) cargoRetiroTarde_(d.sede, fecha, it.chicoId, datos.horaRetiro);
    });
    return { guardados: n };
  } finally { lock.releaseLock(); }
}

function avisarRetiro_(chicoId, a) {
  const c = filas_('Chicos').filter(x => x.id === chicoId)[0];
  const f = c && filas_('Familias').filter(x => x.id === c.familiaId)[0];
  if (!f || !f.email) return;
  MailApp.sendEmail({ to: f.email, name: CONFIG.marca, subject: '👋 ' + a.chico + ' ya salió de la escuela',
    htmlBody: marcoMail_(a.sede, '<p>' + esc_(a.chico) + ' fue retirado/a por <b>' + esc_(a.retiradoPor) + '</b> a las ' + esc_(a.horaRetiro) + ' h.</p>') });
}

function accPublicar_(d, sesion) {
  const p = profeDe_(sesion);
  if (!puede_(p, 'fotos')) throw new Error('Tu rol no sube fotos.');
  if (sedesDeProfe_(p).indexOf(d.sede) < 0) throw new Error('No tenés acceso a esa sede.');
  const fotos = (d.fotos || []).slice(0, 10);
  const videos = (d.videos || []).filter(v => /^[\w-]{10,}$/.test(v)).slice(0, 5);
  if (!fotos.length && !videos.length && !limpio_(d.texto)) throw new Error('Escribí algo o sumá una foto.');
  const carpeta = carpetaFotos_(d.sede, hoy_(), false);
  const ids = fotos.map((f, i) => {
    const blob = Utilities.newBlob(Utilities.base64Decode(f.b64), f.tipo || 'image/jpeg', Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd_HHmm') + '_' + (i + 1) + '.jpg');
    const file = carpeta.createFile(blob);
    try { file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) { /* cuentas de dominio pueden no permitirlo */ }
    return file.getId();
  });
  const pub = { id: 'P' + uid_(), fecha: new Date(), sede: d.sede, grupo: d.grupo || 'todos', profe: p.nombre, texto: limpio_(d.texto), fotos: ids.join(','),
    visible: CONFIG.aprobarFotos && !puede_(p, 'aprobarFotos') ? 'Pendiente' : 'Sí', profeId: p.id, videos: videos.join(',') };
  agregar_('Publicaciones', pub);
  if (pub.visible === 'Sí') moverArchivos_(pub, true);
  return { fotos: ids.length, videos: videos.length, pendiente: CONFIG.aprobarFotos && !puede_(p, 'aprobarFotos') };
}

// ---- Videos: subida en partes directo a Drive (subida reanudable), así no hay límite de tamaño del celular ----
const PARTE_VIDEO = 4 * 1024 * 1024;   // múltiplo de 256 KB, como pide Drive
function accIniciarSubida_(d, sesion) {
  const p = profeDe_(sesion);
  if (!puede_(p, 'fotos')) throw new Error('Tu rol no sube fotos ni videos.');
  if (sedesDeProfe_(p).indexOf(d.sede) < 0) throw new Error('No tenés acceso a esa sede.');
  const total = Number(d.tamano) || 0, tipo = String(d.tipo || '');
  if (!/^video\//.test(tipo)) throw new Error('Ese archivo no es un video.');
  if (!total || total > CONFIG.maxVideoMB * 1024 * 1024) throw new Error('El video pesa más de ' + CONFIG.maxVideoMB + ' MB. Cortalo o mandalo en partes.');
  const carpeta = carpetaFotos_(d.sede, hoy_(), false);
  const ext = (String(d.nombre || '').match(/\.\w{2,4}$/) || ['.mp4'])[0];
  const nombre = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd_HHmm') + '_' + p.nombre.split(' ')[0] + ext;
  const r = UrlFetchApp.fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&supportsAllDrives=true', {
    method: 'post', contentType: 'application/json; charset=UTF-8', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), 'X-Upload-Content-Type': tipo, 'X-Upload-Content-Length': String(total) },
    payload: JSON.stringify({ name: nombre, parents: [carpeta.getId()], mimeType: tipo })
  });
  const url = r.getHeaders().Location || r.getHeaders().location;
  if (r.getResponseCode() !== 200 || !url) throw new Error('Drive no aceptó el video (' + r.getResponseCode() + '). Probá de nuevo.');
  const id = uid_();
  CacheService.getScriptCache().put('subida:' + id, JSON.stringify({ url, total, tipo, profeId: p.id }), 21600);
  return { id, parte: PARTE_VIDEO };
}
function accSubirParte_(d, sesion) {
  const p = profeDe_(sesion);
  const reg = JSON.parse(CacheService.getScriptCache().get('subida:' + d.id) || 'null');
  if (!reg || reg.profeId !== p.id) throw new Error('La subida venció. Volvé a elegir el video.');
  const bytes = Utilities.base64Decode(d.b64), desde = Number(d.desde) || 0, hasta = desde + bytes.length - 1;
  const r = UrlFetchApp.fetch(reg.url, { method: 'put', contentType: reg.tipo, payload: bytes, muteHttpExceptions: true,
    headers: { 'Content-Range': 'bytes ' + desde + '-' + hasta + '/' + reg.total } });
  const code = r.getResponseCode();
  if (code === 308) return { listo: false, recibido: hasta + 1 };
  if (code !== 200 && code !== 201) throw new Error('Se cortó la subida del video (' + code + '). Probá de nuevo.');
  const fileId = JSON.parse(r.getContentText()).id;
  try { DriveApp.getFileById(fileId).setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) { /* dominio */ }
  CacheService.getScriptCache().remove('subida:' + d.id);
  return { listo: true, id: fileId };
}

/**
 * Drive de fotos de cada sede:
 *   <carpeta de la sede>/Material del equipo/<día>   → todo lo que sube el equipo (privado)
 *   <carpeta de la sede>/Para las familias/<día>     → lo aprobado, compartido con link para las familias
 * Sin sede devuelve la carpeta general (logos).
 */
function carpetaFotos_(sede, dia, familias) {
  const props = PropertiesService.getScriptProperties();
  if (!sede) {
    let raiz;
    try { raiz = props.getProperty('CARPETA_FOTOS') && DriveApp.getFolderById(props.getProperty('CARPETA_FOTOS')); } catch (e) { raiz = null; }
    if (!raiz) { raiz = DriveApp.createFolder('Escuela de Verano — General'); props.setProperty('CARPETA_FOTOS', raiz.getId()); }
    return raiz;
  }
  const base = subcarpeta_(carpetaRaizSede_(sede), familias ? 'Para las familias' : 'Material del equipo');
  if (!dia) return base;
  const clave = 'FAMDIA_' + sede + '_' + dia;
  const f = subcarpeta_(base, dia);
  if (familias && !props.getProperty(clave)) {
    try { f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) { /* dominio */ }
    props.setProperty(clave, f.getId());
  }
  return f;
}
function carpetaRaizSede_(sede) {
  const props = PropertiesService.getScriptProperties();
  const propia = config_()['carpetaFotos_' + sede];   // carpeta elegida por la sede (puede ser de su propio Drive, compartida con la cuenta dueña)
  if (propia) { try { return DriveApp.getFolderById(propia); } catch (e) { /* sin acceso: usa la automática */ } }
  let raiz;
  try { raiz = props.getProperty('CARPETA_FOTOS_' + sede) && DriveApp.getFolderById(props.getProperty('CARPETA_FOTOS_' + sede)); } catch (e) { raiz = null; }
  if (!raiz) { raiz = DriveApp.createFolder('Fotos ' + CONFIG.sedes[sede].nombre + ' — Escuela de Verano'); props.setProperty('CARPETA_FOTOS_' + sede, raiz.getId()); }
  return raiz;
}
function subcarpeta_(padre, nombre) { const it = padre.getFoldersByName(nombre); return it.hasNext() ? it.next() : padre.createFolder(nombre); }
/** Mueve las fotos y videos de una publicación a la carpeta de las familias (al aprobar) o a la del equipo (al ocultar). */
function moverArchivos_(p, familias) {
  const dia = diaDe_(p.fecha instanceof Date ? p.fecha : new Date(p.fecha));
  const destino = carpetaFotos_(p.sede, dia, familias);
  String(p.fotos || '').split(',').concat(String(p.videos || '').split(',')).filter(id => id && id.indexOf(':') < 0).forEach(id => {
    try { DriveApp.getFileById(id).moveTo(destino); } catch (e) { Logger.log(e); }
  });
}
function urlCarpetaDia_(sede, dia) {
  const id = PropertiesService.getScriptProperties().getProperty('FAMDIA_' + sede + '_' + dia);
  return id ? 'https://drive.google.com/drive/folders/' + id : '';
}
function accGuardarCarpeta_(d, sesion) {
  const sede = sesion.s === 'todas' ? d.sede : sesion.s;
  sedeCfg_(sede);
  const link = String(d.link || '').trim();
  if (!link) { guardarConfig_('carpetaFotos_' + sede, ''); return { carpeta: carpetaRaizSede_(sede).getUrl() }; }
  const id = (/folders\/([\w-]{10,})/.exec(link) || /^([\w-]{10,})$/.exec(link) || [])[1];
  if (!id) throw new Error('Pegá el link de una carpeta de Google Drive.');
  try { DriveApp.getFolderById(id).getName(); } catch (e) { throw new Error('No puedo entrar a esa carpeta. Compartila como "Editor" con ' + Session.getEffectiveUser().getEmail() + '.'); }
  guardarConfig_('carpetaFotos_' + sede, id, 'Carpeta de Drive de las fotos de ' + CONFIG.sedes[sede].nombre);
  return { carpeta: DriveApp.getFolderById(id).getUrl() };
}

// ======== EQUIPO: coordinación, turnos, salud y pileta ========
function accFichas_(d, sesion) {
  const p = profeDe_(sesion);
  const salud = puede_(p, 'salud'), pileta = puede_(p, 'pileta');
  if (!salud && !pileta) throw new Error('Tu rol no ve las fichas.');
  const sede = d.sede || sedesDeProfe_(p)[0];
  if (sedesDeProfe_(p).indexOf(sede) < 0) throw new Error('No tenés acceso a esa sede.');
  const l = listaDelDia_(sede, d.fecha || hoy_(), 'todos');
  return { sede, fecha: l.fecha, completa: salud, chicos: l.chicos.map(c => salud
    ? { chicoId: c.chicoId, nombre: c.nombre, grupo: c.grupo, edad: c.edad, turno: c.turno, alergias: c.alergias, medicacion: c.medicacion, condiciones: c.condiciones,
        obraSocial: c.obraSocial, sabeNadar: c.sabeNadar, adulto: c.adulto, whatsapp: c.whatsapp, emergencia: c.emergencia, estado: c.estado, avisos: c.avisos }
    : { chicoId: c.chicoId, nombre: c.nombre, grupo: c.grupo, edad: c.edad, turno: c.turno, sabeNadar: c.sabeNadar, condiciones: c.condiciones, estado: c.estado, avisos: c.avisos }) };
}

/** Quién del equipo tenía que venir hoy, quién marcó y quién no. scope = sede de quien pregunta o 'todas'. */
function equipoHoy_(scope, filtro) {
  const hoy = hoy_(), ahora = Utilities.formatDate(new Date(), TZ, 'HH:mm');
  const sedes = scope === 'todas' ? (filtro && CONFIG.sedes[filtro] ? [filtro] : Object.keys(CONFIG.sedes)) : [scope];
  const tol = CONFIG.minutosTolerancia;
  const masMin = (h, m) => { const x = String(h || '00:00').split(':').map(Number); const t = x[0] * 60 + x[1] + m; return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); };
  const marc = marcajes_();
  const turnosTodos = filas_('Turnos').filter(t => sedes.indexOf(t.sede) >= 0);
  const personas = filas_('Profes').filter(p => esSi_(p.activo) && (p.sede === 'ambas' || !p.sede || sedes.indexOf(p.sede) >= 0)).map(p => {
    const mp = marc.filter(m => m.profeId === p.id);
    const ab = turnoAbierto_(mp);
    const hoyM = mp.filter(m => diaDe_(m.fechaHora) === hoy).map(m => ({ tipo: m.tipo, hora: Utilities.formatDate(m.fechaHora, TZ, 'HH:mm'), sede: m.sede, origen: m.origen }));
    const turnos = turnosDePersona_(p.id, hoy).filter(t => sedes.indexOf(t.sede) >= 0);
    const entrada = hoyM.filter(m => m.tipo === 'ENTRADA')[0];
    let estado = 'libre';
    if (ab) estado = 'adentro';
    else if (hoyM.length) estado = 'salio';
    else if (turnos.length) estado = masMin(turnos[0].desde, tol) < ahora ? 'falta' : 'mas tarde';
    const tarde = !!(entrada && turnos.length && entrada.hora > masMin(turnos[0].desde, tol));
    return { id: p.id, nombre: p.nombre, rol: rolDe_(p), rolNombre: ROLES[rolDe_(p)].nombre, emoji: ROLES[rolDe_(p)].emoji, whatsapp: p.whatsapp, sede: p.sede,
      grupos: gruposDe_(p), estado, tarde, desde: ab ? Utilities.formatDate(ab.fechaHora, TZ, 'HH:mm') : '', marcajes: hoyM, turnos,
      turnosSemana: turnosTodos.filter(t => t.personaId === p.id).map(t => ({ id: t.id, sede: t.sede, dias: String(t.dias || '').split(',').filter(Boolean), desde: horaTxt_(t.desde), hasta: horaTxt_(t.hasta), tarea: t.tarea })) };
  });
  const orden = { falta: 0, adentro: 1, 'mas tarde': 2, salio: 3, libre: 4 };
  personas.sort((a, b) => (orden[a.estado] - orden[b.estado]) || a.nombre.localeCompare(b.nombre));
  return { hoy, ahora, sedes, personas, roles: Object.keys(ROLES).map(k => ({ id: k, nombre: ROLES[k].nombre, emoji: ROLES[k].emoji })) };
}

function accGuardarTurno_(d, sesion) {
  const p = filas_('Profes').filter(x => x.id === d.personaId)[0];
  if (!p) throw new Error('No encuentro a esa persona.');
  const sede = sesion.s === 'todas' ? d.sede : sesion.s;
  sedeCfg_(sede);
  if (p.sede !== 'ambas' && p.sede && p.sede !== sede) throw new Error(p.nombre + ' es de la otra sede.');
  const dias = (d.dias || []).filter(x => DIAS_SEM.indexOf(x) >= 0);
  if (!dias.length) throw new Error('Elegí al menos un día.');
  if (!/^\d{2}:\d{2}$/.test(d.desde || '') || !/^\d{2}:\d{2}$/.test(d.hasta || '') || d.hasta <= d.desde) throw new Error('Revisá el horario.');
  const datos = { sede, personaId: p.id, nombre: p.nombre, dias: dias.join(','), desde: d.desde, hasta: d.hasta, tarea: limpio_(d.tarea) };
  const ex = d.id && filas_('Turnos').filter(t => t.id === d.id)[0];
  if (ex) actualizar_('Turnos', ex._fila, datos); else agregar_('Turnos', Object.assign({ id: uid_() }, datos));
  return { ok: true };
}

function fotosPendientes_(scope) {
  return filas_('Publicaciones').filter(x => x.visible === 'Pendiente' && enSede_(scope, x.sede)).map(pubPublica_).sort((a, b) => b.ts - a.ts);
}

function contenidoSede_(scope) {
  return {
    tematicas: filas_('Tematicas').filter(t => enSede_(scope, t.sede)).map(t => ({ id: t.id, sede: t.sede, semana: iso_(t.semana), titulo: t.titulo, descripcion: t.descripcion, emoji: t.emoji })),
    cronograma: filas_('Cronograma').filter(c => enSede_(scope, c.sede)).map(cronoPublico_)
  };
}

// ======== FAMILIAS: avisos ("hoy no va", "llega tarde"…) ========
function accAvisar_(d, sesion) {
  const fam = familiaDe_(sesion), hoy = hoy_();
  const c = filas_('Chicos').filter(x => x.id === d.chicoId && x.familiaId === fam.id)[0];
  if (!c) throw new Error('No encontramos a ese chico.');
  if (TIPOS_AVISO.indexOf(d.tipo) < 0) throw new Error('Elegí qué querés avisar.');
  const fecha = iso_(d.fecha);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || fecha < hoy) throw new Error('Elegí un día de hoy en adelante.');
  const insc = filas_('Inscripciones').filter(i => i.chicoId === c.id && i.estado !== 'Cancelada' && diasInsc_(i).indexOf(fecha) >= 0)[0];
  if (!insc) throw new Error(c.nombre + ' no tiene escuela ese día.');
  if (d.tipo !== 'No va' && !limpio_(d.detalle)) throw new Error(d.tipo === 'Lo retira otra persona' ? 'Escribí nombre y DNI de quien lo retira.' : 'Escribí la hora.');
  const datos = { creado: new Date(), fecha, sede: insc.sede, grupo: insc.grupo, chicoId: c.id, chico: c.nombre, familiaId: fam.id, tipo: d.tipo, detalle: limpio_(d.detalle), estado: 'activo' };
  const ex = filas_('AvisosFamilia').filter(a => a.chicoId === c.id && iso_(a.fecha) === fecha && a.tipo === d.tipo && a.estado !== 'anulado')[0];
  if (ex) actualizar_('AvisosFamilia', ex._fila, datos); else agregar_('AvisosFamilia', Object.assign({ id: uid_() }, datos));
  return { ok: true };
}

function accAnularAviso_(d, sesion) {
  const fam = familiaDe_(sesion);
  const a = filas_('AvisosFamilia').filter(x => x.id === d.id && x.familiaId === fam.id)[0];
  if (!a) throw new Error('No encontramos ese aviso.');
  actualizar_('AvisosFamilia', a._fila, { estado: 'anulado' });
  return { ok: true };
}

// ======== ADMINISTRACIÓN ========
function sedeAdmin_(d, sesion) {
  if (sesion.s !== 'todas') return sesion.s;
  return d.sede && CONFIG.sedes[d.sede] ? d.sede : 'todas';
}
function enSede_(sede, x) { return sede === 'todas' || x === sede || x === 'ambas'; }

function accTablero_(d, sesion) {
  const sede = sedeAdmin_(d, sesion), hoy = hoy_();
  const insc = filas_('Inscripciones').filter(i => enSede_(sede, i.sede)).map(inscPublica_);
  const fams = {}; filas_('Familias').forEach(f => { fams[f.id] = f; });
  const chicos = {}; filas_('Chicos').forEach(c => { chicos[c.id] = c; });
  insc.forEach(i => {
    const f = fams[i.familiaId] || {};
    i.adulto = f.adulto || ''; i.email = f.email || ''; i.whatsapp = f.whatsapp || '';
  });
  const activas = insc.filter(i => i.estado !== 'Cancelada');
  const escolares = activas.filter(i => !esEvento_(i));
  // Próximo día de inscripción por chico, para saber si ya renovó
  const ultimoDia = {};
  escolares.forEach(i => { if (!ultimoDia[i.chicoId] || i.hasta > ultimoDia[i.chicoId]) ultimoDia[i.chicoId] = i.hasta; });
  const limite = sumarDias_(hoy, CONFIG.diasAvisoRenovacion + 2);
  const vencen = escolares.filter(i => i.hasta >= hoy && i.hasta <= limite && ultimoDia[i.chicoId] === i.hasta)
    .map(i => Object.assign({}, i, { wa: linkWhatsApp_(i.whatsapp, mensajeRenovacion_(i)) }));
  const deudas = activas.filter(i => i.saldo > 0).sort((a, b) => a.desde < b.desde ? -1 : 1)
    .map(i => Object.assign({}, i, { vencida: i.desde <= hoy, wa: linkWhatsApp_(i.whatsapp, mensajeDeuda_(i)) }));
  const hoyEsperados = {}, hoyPresentes = {};
  escolares.forEach(i => { if (i.dias.indexOf(hoy) >= 0) hoyEsperados[i.sede] = (hoyEsperados[i.sede] || 0) + 1; });
  filas_('Asistencia').forEach(a => { if (iso_(a.fecha) === hoy && enSede_(sede, a.sede) && (a.estado === 'presente' || a.estado === 'tarde')) hoyPresentes[a.sede] = (hoyPresentes[a.sede] || 0) + 1; });
  const pagos = filas_('Pagos').filter(p => enSede_(sede, p.sede)).map(p => ({ id: p.id, fecha: iso_(p.fecha), chico: p.chico, sede: p.sede, monto: Number(p.monto) || 0, medio: p.medio, nota: p.nota, inscripcionId: p.inscripcionId }))
    .sort((a, b) => a.fecha < b.fecha ? 1 : -1);
  const mes = d.periodo || periodoActual_();
  const marc = marcajes_();
  const docsTodos = filas_('DocsEquipo');
  const profes = filas_('Profes').filter(p => enSede_(sede, p.sede) || sede === 'todas').map(p => {
    const mp = marc.filter(m => m.profeId === p.id);
    const ab = turnoAbierto_(mp);
    return { id: p.id, nombre: p.nombre, email: p.email, whatsapp: p.whatsapp, sede: p.sede, grupos: p.grupos, rol: rolDe_(p), formaPago: p.formaPago, valor: Number(p.valor) || 0,
      activo: esSi_(p.activo), pendiente: String(p.activo) === 'Pendiente', notas: p.notas, adentro: ab ? CONFIG.sedes[ab.sede] ? CONFIG.sedes[ab.sede].nombre + ' desde ' + Utilities.formatDate(ab.fechaHora, TZ, 'HH:mm') : 'sí' : '',
      liq: liquidarProfe_(p, mes, mp), docs: resumenDocs_(p, docsTodos) };
  });
  const porGrupo = {};
  const semana = semanaActual_(sede === 'todas' ? 'aldea' : sede, hoy);
  escolares.forEach(i => {
    if (!semana || !i.dias.some(x => semana.dias.indexOf(x) >= 0)) return;
    const k = i.sede + '|' + i.grupo; porGrupo[k] = (porGrupo[k] || 0) + 1;
  });
  const sum = (arr, k) => arr.reduce((a, x) => a + (Number(x[k]) || 0), 0);
  return filtrarTablero_(sesion, {
    sede, sesionSede: sesion.s, nivel: sesion.n || 'dueno', topeDescuentoPct: CONFIG.topeDescuentoAdministrativoPct || 0, hoy, mes,
    kpis: {
      chicos: Object.keys(activas.reduce((a, i) => (a[i.chicoId] = 1, a), {})).length,
      inscripciones: activas.length, facturado: sum(activas, 'total'), cobrado: sum(activas, 'pagado'), pendiente: sum(activas, 'saldo'),
      hoyEsperados, hoyPresentes, interesados: filas_('Interesados').filter(x => enSede_(sede, x.sede)).length,
      cuotaMail: MailApp.getRemainingDailyQuota(), comprobantes: filas_('Comprobantes').filter(c => c.estado === 'Pendiente' && enSede_(sede, c.sede)).length
    },
    porGrupo, vencen, deudas, pagos: pagos.slice(0, 300), profes, sobrecupos: sobrecupos_(sede), carpetaFotos: '',
    inscripciones: insc.sort((a, b) => b.creado - a.creado),
    familias: Object.keys(fams).map(k => fams[k]).filter(f => insc.some(i => i.familiaId === f.id)).map(f => ({ id: f.id, adulto: f.adulto, email: f.email, whatsapp: f.whatsapp,
      emergencia: (f.emergenciaNombre || '') + ' ' + (f.emergenciaTel || ''), autorizados: f.autorizadosRetiro, comoNosConocio: f.comoNosConocio })),
    chicos: Object.keys(chicos).map(k => chicos[k]).filter(c => enSede_(sede, c.sede)).map(c => ({ id: c.id, familiaId: c.familiaId, nombre: c.nombre, nacimiento: iso_(c.nacimiento),
      sede: c.sede, grupo: c.grupo, alergias: c.alergias, medicacion: c.medicacion, condiciones: c.condiciones, obraSocial: c.obraSocial, sabeNadar: c.sabeNadar, autorizaFotos: c.autorizaFotos,
      apto: c.aptoFisico || '', aptoArchivo: c.aptoArchivo || '' })),
    sinApto: sinApto_(sede, hoy),
    tematicas: filas_('Tematicas').filter(t => enSede_(sede, t.sede)).map(t => ({ id: t.id, sede: t.sede, semana: iso_(t.semana), titulo: t.titulo, descripcion: t.descripcion, emoji: t.emoji })),
    cronograma: filas_('Cronograma').filter(c => enSede_(sede, c.sede)).map(cronoPublico_),
    publicaciones: filas_('Publicaciones').filter(p => enSede_(sede, p.sede)).map(pubPublica_).sort((a, b) => b.ts - a.ts).slice(0, 40),
    ubicaciones: Object.keys(CONFIG.sedes).filter(id => enSede_(sede, id)).map(id => Object.assign({ id, nombre: CONFIG.sedes[id].nombre }, geo_(id))),
    ajustes: ajustesPublicos_(sesion.s),
    comprobantes: filas_('Comprobantes').filter(c => enSede_(sede, c.sede)).map(c => ({ id: c.id, fecha: c.fecha instanceof Date ? Utilities.formatDate(c.fecha, TZ, 'yyyy-MM-dd HH:mm') : String(c.fecha),
      inscripcionId: c.inscripcionId, chico: c.chico, sede: c.sede, monto: Number(c.monto) || 0, archivo: c.archivo, estado: c.estado, nota: c.nota })).sort((a, b) => a.fecha < b.fecha ? 1 : -1).slice(0, 100),
    marcas: Object.keys(CONFIG.sedes).filter(id => enSede_(sede, id)).map(id => ({ id, nombre: CONFIG.sedes[id].nombre, logo: logoSede_(id), mercadoPago: !!tokenMP_(id),
      carpeta: carpetaRaizSede_(id).getUrl(), carpetaPropia: !!config_()['carpetaFotos_' + id] })),
    eventos: filas_('Eventos').filter(e => enSede_(sede, e.sede)).map(e => eventoPublico_(e, true)).sort((a, b) => a.fecha < b.fecha ? -1 : 1),
    roles: Object.keys(ROLES).map(k => ({ id: k, nombre: ROLES[k].nombre, emoji: ROLES[k].emoji })),
    control: control_(sede, hoy),
    avisosHoy: filas_('AvisosFamilia').filter(a => a.estado !== 'anulado' && iso_(a.fecha) === hoy && enSede_(sede, a.sede)).length,
    url: ScriptApp.getService().getUrl(), planilla: SpreadsheetApp.getActiveSpreadsheet().getUrl()
  });
}
/**
 * Cada perfil ve lo suyo:
 *  · Administrativo: todo lo del día a día, pero NO los totales del negocio ni lo que cobra el equipo.
 *  · Contador: solo números (cobros, saldos, pagos al equipo); sin fichas ni datos de salud de los chicos.
 */
function filtrarTablero_(sesion, t) {
  const n = sesion.n || 'dueno';
  if (n === 'dueno') return t;
  if (n === 'administrativo') {
    t.kpis.facturado = t.kpis.cobrado = t.kpis.pendiente = null;
    t.profes.forEach(p => { delete p.valor; delete p.formaPago; delete p.liq; });
    t.planilla = '';   // la planilla tiene la hoja de pagos al equipo
    return t;
  }
  // contador
  t.chicos = []; t.sinApto = []; t.vencen = []; t.tematicas = []; t.cronograma = []; t.eventos = []; t.sobrecupos = []; t.comprobantes = [];
  t.familias = t.familias.map(f => ({ id: f.id, adulto: f.adulto }));
  t.inscripciones.forEach(i => { delete i.email; delete i.whatsapp; delete i.notas; });
  t.deudas.forEach(i => { delete i.email; delete i.whatsapp; delete i.wa; });
  [t.control.deudores, t.control.proximos, t.control.sinPagarDia].forEach(l => l.forEach(x => { delete x.whatsapp; delete x.wa; }));
  t.profes = t.profes.filter(p => p.activo).map(p => ({ id: p.id, nombre: p.nombre, rol: p.rol, sede: p.sede, formaPago: p.formaPago, valor: p.valor, liq: p.liq, activo: true, grupos: '' }));
  t.planilla = ''; t.ajustes = {}; t.marcas = []; t.ubicaciones = [];
  return t;
}

function semanaActual_(sedeId, hoy) {
  const ss = semanas_(sedeId);
  return ss.filter(s => s.id === lunes_(hoy))[0] || ss.filter(s => s.desde >= hoy)[0] || null;
}

function filaInsc_(id, sesion) {
  const i = filas_('Inscripciones').filter(x => x.id === id)[0];
  if (!i) throw new Error('No encuentro la inscripción ' + id + '.');
  if (sesion.s !== 'todas' && i.sede !== sesion.s) throw new Error('Esa inscripción es de la otra sede.');
  return i;
}

function accRegistrarPago_(d, sesion) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const i = filaInsc_(d.inscripcionId, sesion);
    const monto = Math.round(Number(String(d.monto).replace(/[^\d,-]/g, '').replace(',', '.')));
    if (!monto) throw new Error('Poné el monto.');
    const medio = limpio_(d.medio) || (soloTransferencia_() ? 'Transferencia' : 'Efectivo');
    agregar_('Pagos', { id: uid_(), fecha: d.fecha || hoy_(), inscripcionId: i.id, familiaId: i.familiaId, chico: i.chico, sede: i.sede, monto,
      medio, nota: limpio_(d.nota), cargadoPor: sesion.s, acredita: acreditaDe_(monto, medio, (Number(i.total) || 0) - (Number(i.pagado) || 0), d.fecha || hoy_()) });
    if (String(d.fecha || '') && String(d.fecha).slice(0, 10) <= '2026-11-30' && i.etapa === 'Precio regular') respetarPromoPagadaATiempo(true);   // pagó dentro de la promo
    const r = recalcularInsc_(i.id);
    if (d.avisar) avisoPagoFamilia_(i, monto, r);
    return r;
  } finally { lock.releaseLock(); }
}

/** Anula un pago cargado por error (queda en la planilla como "Anulado", con el motivo, y deja de contar). */
function accAnularPago_(d, sesion) {
  const p = filas_('Pagos').filter(x => x.id === d.pagoId)[0];
  if (!p || (sesion.s !== 'todas' && p.sede !== sesion.s)) throw new Error('No encuentro ese pago.');
  if (/^Anulado/.test(String(p.medio))) throw new Error('Ese pago ya estaba anulado.');
  const dueno = (sesion.n || 'dueno') === 'dueno', motivo = limpio_(d.motivo);
  if (!dueno && !motivo) throw new Error('Escribí por qué se anula el pago.');
  const quien = dueno ? '' : ' por ' + (sesion.e || 'administración');
  actualizar_('Pagos', p._fila, { acredita: 0, medio: 'Anulado (' + p.medio + ')',
    nota: 'ANULADO el ' + fechaCorta_(hoy_()) + quien + (motivo ? ': ' + motivo : '') + (p.nota ? ' · ' + p.nota : '') });
  const r = recalcularInsc_(p.inscripcionId);
  if (!dueno) try { avisarAdmin_(p.sede, '↩️ Pago anulado · ' + p.chico, '<p>' + esc_(sesion.e || 'Administración') + ' anuló un pago de <b>' + esc_(p.chico) + '</b>: ' + pesos_(Number(p.monto) || 0) + ' (' + esc_(p.medio) + ', ' + esc_(fechaCorta_(p.fecha)) + ').</p><p>Motivo: ' + esc_(motivo) + '</p><p>Saldo de la inscripción ahora: ' + pesos_(r.saldo) + '.</p>'); } catch (e) { Logger.log(e); }
  return r;
}
function recalcularInsc_(id) {
  const i = filas_('Inscripciones').filter(x => x.id === id)[0];
  // "pagado" se cuenta en pesos de efectivo: una transferencia cubre su monto menos el recargo
  const pagado = filas_('Pagos').filter(p => p.inscripcionId === id && !/^Anulado/.test(String(p.medio))).reduce((a, p) => a + ((p.acredita !== '' && p.acredita !== undefined ? Number(p.acredita) : Number(p.monto)) || 0), 0);
  const total = Number(i.total) || 0;
  const estado = i.estado === 'Cancelada' ? 'Cancelada' : pagado >= total ? 'Pagada' : pagado > 0 ? 'Señada' : 'Pendiente';
  actualizar_('Inscripciones', i._fila, { pagado, saldo: total - pagado, estado });
  return { pagado, saldo: total - pagado, estado };
}

function recalcularTodo() { filas_('Inscripciones').forEach(i => recalcularInsc_(i.id)); }

/** Días de una inscripción como ['2026-12-14', ...]. Si es de un solo día, la planilla lo guarda como fecha: se pasa a texto. */
function diasInsc_(i) {
  const d = i && i.dias;
  if (d instanceof Date) return [iso_(d)];
  return String(d || '').split(',').map(x => x.trim()).filter(Boolean);
}

/**
 * Anula las inscripciones repetidas: mismo chico con días que se pisan.
 * Se queda con la que tiene pagos (o, si ninguna tiene, con la primera que se cargó) y cancela las otras sin pagos.
 * Si dos repetidas tienen pagos, no toca nada y la deja en el informe para revisarla a mano.
 */
function limpiarDuplicados() {
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  const anuladas = [], revisar = [];
  try {
    const pagos = {}; filas_('Pagos').forEach(p => { if (!/^Anulado/.test(String(p.medio))) pagos[p.inscripcionId] = (pagos[p.inscripcionId] || 0) + (Number(p.monto) || 0); });
    const porChico = {};
    filas_('Inscripciones').forEach(i => {
      if (i.estado === 'Cancelada' || esEvento_(i) || !i.chicoId) return;
      (porChico[i.chicoId] = porChico[i.chicoId] || []).push(i);
    });
    Object.keys(porChico).forEach(cid => {
      const lista = porChico[cid].sort((a, b) => (pagos[b.id] ? 1 : 0) - (pagos[a.id] ? 1 : 0) || new Date(a.creado) - new Date(b.creado));
      const quedan = [];
      lista.forEach(i => {
        const dias = diasInsc_(i);
        const pisa = quedan.filter(k => diasInsc_(k).some(x => dias.indexOf(x) >= 0))[0];
        if (!pisa) { quedan.push(i); return; }
        if (pagos[i.id]) { revisar.push(i.chico + ' (' + i.id + ' y ' + pisa.id + ')'); quedan.push(i); return; }
        actualizar_('Inscripciones', i._fila, { estado: 'Cancelada', saldo: 0,
          notas: 'Duplicada de ' + pisa.id + ', anulada el ' + fechaCorta_(hoy_()) + (i.notas ? ' · ' + i.notas : '') });
        anuladas.push(i.chico + ' · ' + i.id + ' (' + pesos_(Number(i.total) || 0) + '), queda ' + pisa.id);
      });
    });
  } finally { lock.releaseLock(); }
  const txt = (anuladas.length ? 'Anuladas ' + anuladas.length + ':\n' + anuladas.join('\n') : 'No había inscripciones duplicadas.') +
    (revisar.length ? '\n\nRepetidas con pagos en las dos (revisar a mano):\n' + revisar.join('\n') : '');
  try { SpreadsheetApp.getUi().alert('Limpiar duplicados', txt, SpreadsheetApp.getUi().ButtonSet.OK); } catch (e) { Logger.log(txt); }
  return { anuladas, revisar };
}

// ======== CONTROL DE CUENTAS (que no se escape un peso) ========
/**
 * Junta todo lo que puede hacer perder plata y lo devuelve como alertas:
 *  deudores que ya empezaron, chicos que vinieron un día que no está pagado ni anotado, comprobantes sin revisar,
 *  transferencias que nadie confirmó en el banco, días con efectivo sin cerrar la caja y números que no cierran.
 */
function control_(sede, hoy) {
  const fams = {}; filas_('Familias').forEach(f => { fams[f.id] = f; });
  const todasInsc = filas_('Inscripciones'), existe = {};
  todasInsc.forEach(f => { existe[f.id] = true; });
  const insc = todasInsc.filter(f => enSede_(sede, f.sede)).map(f => {
    const i = inscPublica_(f), fa = fams[i.familiaId] || {};
    i.adulto = fa.adulto || ''; i.whatsapp = fa.whatsapp || ''; i.raw = f; return i;
  });
  const activas = insc.filter(i => i.estado !== 'Cancelada');
  const okSet = {}; filas_('ControlOk').forEach(o => { okSet[String(o.clave)] = o; });
  const visto = k => !!okSet[k];
  const anulado = p => /^Anulado/.test(String(p.medio));
  const pagosT = filas_('Pagos').filter(p => enSede_(sede, p.sede));
  const pagos = pagosT.filter(p => !anulado(p));
  const acr = p => (p.acredita !== '' && p.acredita !== undefined ? Number(p.acredita) : Number(p.monto)) || 0;
  const desde60 = sumarDias_(hoy, -60);
  // Asistencia real (presente o tarde) por chico
  const vino = {};
  filas_('Asistencia').forEach(a => {
    if (!a.chicoId || !enSede_(sede, a.sede) || (a.estado !== 'presente' && a.estado !== 'tarde')) return;
    const f = iso_(a.fecha); if (!f || f > hoy || f < desde60) return;
    (vino[a.chicoId] = vino[a.chicoId] || { chico: a.chico, sede: a.sede, fechas: {} }).fechas[f] = a.grupo || true;
  });
  const out = { hoy, deudores: [], proximos: [], sinPagarDia: [], comprobantes: [], transferencias: [], caja: [], cierres: [], inconsistencias: [], revisados: 0 };

  // 1) Deben plata
  activas.filter(i => i.saldo > 0).forEach(i => {
    const fueron = vino[i.chicoId] ? i.dias.filter(d => vino[i.chicoId].fechas[d]).length : 0;
    const x = { id: i.id, chico: i.chico, adulto: i.adulto, sede: i.sede, saldo: i.saldo, total: i.total, pagado: i.pagado, desde: i.desde, hasta: i.hasta,
      vino: fueron, diasPasados: i.dias.filter(d => d <= hoy).length, atrasado: i.exigible, vence: i.vence, cubreHasta: i.cubreHasta, evento: esEvento_(i.raw) ? (i.turno || 'Evento') : '', whatsapp: i.whatsapp,
      wa: i.whatsapp ? linkWhatsApp_(i.whatsapp, mensajeDeuda_(i)) : '' };
    // Solo es deuda cuando se le terminó lo pagado. Si tiene días pagos por delante, pasa a "se les vence pronto".
    if (i.vence && i.vence <= hoy) out.deudores.push(x);
    else if (i.vence && i.vence <= sumarDias_(hoy, 7)) out.proximos.push(x);
  });
  out.deudores.sort((a, b) => (b.atrasado - a.atrasado) || (b.vino - a.vino) || (b.saldo - a.saldo));
  out.proximos.sort((a, b) => a.vence < b.vence ? -1 : 1);

  // 2) Vino un día que no tiene inscripción activa (no lo cobramos)
  const cubre = {};
  activas.filter(i => !esEvento_(i.raw)).forEach(i => { i.dias.forEach(d => { cubre[i.chicoId + '|' + d] = true; }); });
  Object.keys(vino).forEach(cid => {
    const v = vino[cid];
    const fechas = Object.keys(v.fechas).filter(f => !cubre[cid + '|' + f] && !visto('dia|' + cid + '|' + f)).sort();
    if (!fechas.length) return;
    const fa = fams[(filas_('Chicos').filter(c => c.id === cid)[0] || {}).familiaId] || {};
    out.sinPagarDia.push({ chicoId: cid, chico: v.chico, sede: v.sede, fechas, adulto: fa.adulto || '', whatsapp: fa.whatsapp || '',
      wa: fa.whatsapp ? linkWhatsApp_(fa.whatsapp, '¡Hola ' + primerNombre_(fa.adulto || '') + '! Te escribimos de la escuela de verano. ' + v.chico + ' vino ' +
        (fechas.length > 1 ? 'los días ' : 'el día ') + fechas.map(fechaCorta_).join(', ') + ' y no lo tenemos registrado como pago. ¿Lo pasamos para que lo abones? ¡Gracias!') : '' });
  });

  // 3) Comprobantes de transferencia sin revisar
  filas_('Comprobantes').filter(c => c.estado === 'Pendiente' && enSede_(sede, c.sede)).forEach(c => {
    const t = c.fecha instanceof Date ? c.fecha : new Date(c.fecha), m = Number(c.monto) || 0;
    // mira toda la familia: muchas veces se pagó por los hermanos juntos y se cargó a mano en el otro chico
    const ya = pagos.filter(p => (p.inscripcionId === c.inscripcionId || (c.familiaId && p.familiaId === c.familiaId)) && !/^Anulado/.test(String(p.medio)))
      .map(p => ({ fecha: iso_(p.fecha), monto: Number(p.monto) || 0, medio: p.medio + (p.inscripcionId !== c.inscripcionId ? ' (' + p.chico + ')' : '') }));
    const ic = filas_('Inscripciones').filter(x => x.id === c.inscripcionId)[0];
    const yaPagada = ic ? (Number(ic.total) || 0) - (Number(ic.pagado) || 0) <= 0 : false;
    out.comprobantes.push({ id: c.id, chico: c.chico, sede: c.sede, monto: m, archivo: c.archivo, nota: c.nota, yaCargados: ya, yaPagada, posibleDuplicado: yaPagada || ya.some(p => Math.abs(p.monto - m) <= 1000),
      fecha: isNaN(t) ? String(c.fecha) : Utilities.formatDate(t, TZ, 'yyyy-MM-dd HH:mm'), horas: isNaN(t) ? 0 : Math.floor((Date.now() - t.getTime()) / 3600000) });
  });

  // 4) Transferencias (y "Otro") que nadie confirmó que estén en la cuenta
  pagos.filter(p => /transfer|otro/i.test(String(p.medio)) && !p.controlado).forEach(p => {
    out.transferencias.push({ id: p.id, fecha: iso_(p.fecha), chico: p.chico, sede: p.sede, monto: Number(p.monto) || 0, medio: p.medio, nota: p.nota, inscripcionId: p.inscripcionId });
  });
  out.transferencias.sort((a, b) => a.fecha < b.fecha ? -1 : 1);

  // 5) Caja de efectivo: cada día con cobros en efectivo tiene que cerrarse contando la plata
  const efect = {};
  pagos.filter(p => /efectivo/i.test(String(p.medio))).forEach(p => {
    const f = iso_(p.fecha); if (!f || f > hoy) return;
    const k = f + '|' + p.sede;
    (efect[k] = efect[k] || { fecha: f, sede: p.sede, esperado: 0, pagos: [] });
    efect[k].esperado += Number(p.monto) || 0;
    efect[k].pagos.push({ chico: p.chico, monto: Number(p.monto) || 0, cargadoPor: p.cargadoPor || '' });
  });
  const ultimoCierre = {};
  filas_('CierresCaja').filter(c => enSede_(sede, c.sede)).forEach(c => { ultimoCierre[iso_(c.fecha) + '|' + c.sede] = c; });
  Object.keys(efect).forEach(k => {
    const e = efect[k], c = ultimoCierre[k];
    if (!c) out.caja.push(Object.assign({ estado: 'sinCerrar' }, e));
    else if (Math.abs((Number(c.esperado) || 0) - e.esperado) >= 1) out.caja.push(Object.assign({ estado: 'cambio', cerradoCon: Number(c.esperado) || 0 }, e));
  });
  Object.keys(ultimoCierre).forEach(k => {   // se cerró con plata y después anularon los pagos de ese día
    if (!efect[k] && (Number(ultimoCierre[k].esperado) || 0) > 0) { const c = ultimoCierre[k]; out.caja.push({ estado: 'cambio', fecha: iso_(c.fecha), sede: c.sede, esperado: 0, cerradoCon: Number(c.esperado) || 0, pagos: [] }); }
  });
  out.caja.sort((a, b) => a.fecha < b.fecha ? -1 : 1);
  out.cierres = Object.keys(ultimoCierre).map(k => ultimoCierre[k]).sort((a, b) => iso_(a.fecha) < iso_(b.fecha) ? 1 : -1).slice(0, 20)
    .map(c => ({ fecha: iso_(c.fecha), sede: c.sede, esperado: Number(c.esperado) || 0, contado: Number(c.contado) || 0, diferencia: Number(c.diferencia) || 0, guarda: c.guarda, quien: c.quien, nota: c.nota }));

  // 6) Números que no cierran
  const inc = (tipo, clave, texto, extra) => { if (clave && visto(clave)) { out.revisados++; return; } out.inconsistencias.push(Object.assign({ tipo, clave, texto }, extra || {})); };
  const sumaPorInsc = {};
  const pagosDe = id => pagos.filter(p => p.inscripcionId === id).sort((x, y) => iso_(x.fecha) < iso_(y.fecha) ? -1 : 1)
    .map(p => ({ id: p.id, fecha: iso_(p.fecha), monto: Number(p.monto) || 0, medio: p.medio, nota: p.nota || '' }));
  pagosT.forEach(p => { sumaPorInsc[p.inscripcionId] = (sumaPorInsc[p.inscripcionId] || 0) + acr(p); });
  insc.forEach(i => {
    const r = i.raw, suma = sumaPorInsc[i.id] || 0, total = Number(r.total) || 0;
    const estadoOk = r.estado === 'Cancelada' ? 'Cancelada' : suma >= total ? 'Pagada' : suma > 0 ? 'Señada' : 'Pendiente';
    if (Math.abs((Number(r.pagado) || 0) - suma) >= 1 || Math.abs((Number(r.saldo) || 0) - (total - suma)) >= 1 || String(r.estado) !== estadoOk)
      inc('desfasada', '', i.chico + ': la inscripción dice pagado ' + pesos_(Number(r.pagado) || 0) + ' / ' + (r.estado || 'sin estado') + ', pero los pagos suman ' + pesos_(suma) + '.', { id: i.id, recalcular: true });
    if (r.estado !== 'Cancelada' && total - suma < 0) {
      const hs = activas.filter(h => h.familiaId === i.familiaId && h.id !== i.id && h.saldo > 0);
      inc('aFavor', 'aFavor|' + i.id, i.chico + ': tiene ' + pesos_(suma - total) + ' cargados de más (total ' + pesos_(total) + ', pagos ' + pesos_(suma) + '). ' +
        (hs.length ? '¿El pago era de ' + hs.map(h => h.chico.split(' ')[0] + ' (debe ' + pesos_(h.saldo) + ')').join(' o ') + '? Anulalo acá y cargalo en el hermano.' : 'Puede ser un pago cargado dos veces: fijate en el banco. Si de verdad pagó de más, devolverlo o dejarlo a favor.'), { id: i.id, pagos: pagosDe(i.id) });
    }
    if (r.estado === 'Cancelada' && suma > 0)
      inc('cancelada', 'cancelada|' + i.id, i.chico + ': inscripción cancelada con ' + pesos_(suma) + ' cobrados. ¿Se devolvió o se pasó a otra inscripción?', { id: i.id, pagos: pagosDe(i.id) });
    if (r.estado !== 'Cancelada' && !esEvento_(r) && total <= 0)
      inc('cero', 'cero|' + i.id, i.chico + ': inscripción en $0. ¿Es una beca o falta poner el precio?', { id: i.id });
    const sub = Number(r.subtotal) || 0, desc = Number(r.descuento) || 0;
    if (r.estado !== 'Cancelada' && sub > 0 && desc > sub * 0.3)
      inc('descuento', 'descuento|' + i.id, i.chico + ': descuento de ' + pesos_(desc) + ' (' + Math.round(100 * desc / sub) + '% del precio). ¿Está autorizado?', { id: i.id });
  });
  const dup = {};
  pagos.forEach(p => {
    if (!existe[p.inscripcionId]) inc('huerfano', 'huerfano|' + p.id, 'Pago de ' + pesos_(Number(p.monto) || 0) + ' (' + p.chico + ', ' + fechaCorta_(iso_(p.fecha)) + ') sin inscripción: no descuenta de ningún saldo.', { pagoId: p.id });
    if (iso_(p.fecha) > hoy) inc('futuro', 'futuro|' + p.id, 'Pago de ' + p.chico + ' con fecha ' + fechaCorta_(iso_(p.fecha)) + ' (todavía no llegó ese día). ¿Fecha mal cargada?', { id: p.inscripcionId, pagoId: p.id });
    const k = p.inscripcionId + '|' + Math.round(Number(p.monto) || 0) + '|' + iso_(p.fecha);
    (dup[k] = dup[k] || []).push(p);
  });
  Object.keys(dup).forEach(k => {
    const ps = dup[k]; if (ps.length < 2) return;
    inc('duplicado', 'duplicado|' + ps.map(p => p.id).join(','), ps[0].chico + ': ' + ps.length + ' pagos iguales de ' + pesos_(Number(ps[0].monto) || 0) + ' el ' + fechaCorta_(iso_(ps[0].fecha)) + ' (' + ps.map(p => p.medio).join(', ') + '). ¿Se cargó dos veces?', { id: ps[0].inscripcionId, pagos: pagosDe(ps[0].inscripcionId) });
  });

  out.totales = {
    deuda: out.deudores.reduce((a, x) => a + x.saldo, 0), transferencias: out.transferencias.reduce((a, x) => a + x.monto, 0),
    comprobantes: out.comprobantes.reduce((a, x) => a + x.monto, 0), cajaSinCerrar: out.caja.reduce((a, x) => a + x.esperado, 0),
    diasSinPagar: out.sinPagarDia.reduce((a, x) => a + x.fechas.length, 0)
  };
  out.alertas = out.deudores.length + out.sinPagarDia.length + out.comprobantes.length + out.transferencias.length + out.caja.length + out.inconsistencias.length;
  return out;
}
function quienControl_(sesion) { return sesion.e || ('PIN ' + (sesion.s === 'todas' ? 'general' : (CONFIG.sedes[sesion.s] || {}).nombre || sesion.s)); }
function accControl_(d, sesion) {
  const c = control_(sedeAdmin_(d, sesion), hoy_());
  if ((sesion.n || 'dueno') === 'contador') [c.deudores, c.proximos, c.sinPagarDia].forEach(l => l.forEach(x => { delete x.whatsapp; delete x.wa; }));
  return c;
}
/** "Ya está en la cuenta": marca transferencias como confirmadas contra el banco. */
function accControlarPagos_(d, sesion) {
  const ids = [].concat(d.ids || []).map(String), marca = hoy_() + ' · ' + quienControl_(sesion);
  if (!ids.length) throw new Error('No elegiste ningún pago.');
  const lock = LockService.getScriptLock(); lock.waitLock(15000);
  try {
    filas_('Pagos').filter(p => ids.indexOf(String(p.id)) >= 0 && (sesion.s === 'todas' || p.sede === sesion.s) && !p.controlado).forEach(p => actualizar_('Pagos', p._fila, { controlado: marca }));
  } finally { lock.releaseLock(); }
  return accControl_(d, sesion);
}
/** Cierre de caja: se cuenta la plata del día y queda registrado quién la tiene. Si no coincide, hay que explicar por qué. */
function accCerrarCaja_(d, sesion) {
  const fecha = String(d.fecha || '').slice(0, 10), sede = sesion.s !== 'todas' ? sesion.s : d.sedeCaja;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || fecha > hoy_()) throw new Error('Elegí el día que estás cerrando.');
  if (!CONFIG.sedes[sede]) throw new Error('Elegí la sede.');
  if (d.contado === '' || d.contado === undefined || !isFinite(Number(d.contado))) throw new Error('Poné cuánta plata contaste (si no hay nada, poné 0).');
  const contado = Math.round(Number(d.contado)), guarda = limpio_(d.guarda), nota = limpio_(d.nota);
  if (!guarda) throw new Error('Poné quién se queda con la plata.');
  const esperado = filas_('Pagos').filter(p => p.sede === sede && iso_(p.fecha) === fecha && /efectivo/i.test(String(p.medio)) && !/^Anulado/.test(String(p.medio)))
    .reduce((a, p) => a + (Number(p.monto) || 0), 0);
  const diferencia = contado - esperado;
  if (diferencia !== 0 && !nota) throw new Error((diferencia < 0 ? 'Faltan ' : 'Sobran ') + pesos_(Math.abs(diferencia)) + ' (el sistema espera ' + pesos_(esperado) + '). ' +
    (diferencia > 0 ? 'Seguro falta cargar un pago: cargalo y volvé a cerrar, o explicá en la nota.' : 'Revisá y explicá en la nota qué pasó.'));
  agregar_('CierresCaja', { id: uid_(), fecha, sede, esperado, contado, diferencia, guarda, quien: quienControl_(sesion), cerrado: new Date(), nota });
  if (diferencia !== 0) try { avisarAdmin_(sede, '⚠️ Caja del ' + fechaCorta_(fecha) + ' con diferencia · ' + pesos_(diferencia), '<p>' + esc_(quienControl_(sesion)) + ' cerró la caja del ' + esc_(fechaCorta_(fecha)) +
    ': esperado ' + pesos_(esperado) + ', contado ' + pesos_(contado) + ' (<b>' + (diferencia < 0 ? 'faltan ' : 'sobran ') + pesos_(Math.abs(diferencia)) + '</b>).</p><p>Nota: ' + esc_(nota) + '</p><p>La plata la tiene: ' + esc_(guarda) + '.</p>'); } catch (e) { Logger.log(e); }
  return accControl_(d, sesion);
}
/** "Lo revisé, está bien": saca una alerta de la lista dejando escrito por qué. */
function accControlOk_(d, sesion) {
  const claves = [].concat(d.claves || d.clave || []).map(String), nota = limpio_(d.nota);
  if (!claves.length || claves.some(k => !/^(dia|aFavor|cancelada|cero|descuento|huerfano|futuro|duplicado)\|/.test(k))) throw new Error('Esa alerta no se puede dar por revisada: hay que resolverla.');
  if (!nota) throw new Error('Escribí por qué está bien (queda registrado).');
  claves.forEach(clave => agregar_('ControlOk', { clave, fecha: new Date(), quien: quienControl_(sesion), nota }));
  return accControl_(d, sesion);
}
function accRecalcularInsc_(d, sesion) {
  const i = filaInsc_(d.inscripcionId, sesion);
  recalcularInsc_(i.id);
  return accControl_(d, sesion);
}

/** Borra una inscripción de la planilla (para duplicadas o cargadas por error). Si tiene pagos vigentes, hay que anularlos o moverlos antes. */
function accEliminarInsc_(d, sesion) {
  const i = filaInsc_(d.inscripcionId, sesion);
  const pagos = filas_('Pagos').filter(p => p.inscripcionId === i.id && !/^Anulado/.test(String(p.medio)));
  if (pagos.length) throw new Error(i.chico + ' tiene ' + pagos.length + ' pago' + (pagos.length > 1 ? 's' : '') + ' cargado' + (pagos.length > 1 ? 's' : '') + ' en esta inscripción. Anulalo o pasalo a otra inscripción antes de eliminarla.');
  borrarFila_('Inscripciones', i.id, sesion);
  if ((sesion.n || 'dueno') !== 'dueno') try { avisarAdmin_(i.sede, '🗑️ Inscripción eliminada · ' + i.chico, '<p>' + esc_(sesion.e || 'Administración') + ' eliminó la inscripción ' + esc_(i.id) + ' de <b>' + esc_(i.chico) + '</b> (' + pesos_(Number(i.total) || 0) + ', ' + esc_(i.turno || '') + ').</p>'); } catch (e) { Logger.log(e); }
  return { ok: true };
}
function accCambiarEstado_(d, sesion) {
  const i = filaInsc_(d.inscripcionId, sesion);
  if (d.estado === 'Cancelada') { actualizar_('Inscripciones', i._fila, { estado: 'Cancelada' }); return { estado: 'Cancelada' }; }
  actualizar_('Inscripciones', i._fila, { estado: 'Pendiente' });
  if (d.total !== undefined && d.total !== '' && Math.round(Number(d.total)) !== Number(i.total)) {
    if (sesion.n !== 'dueno') throw new Error('Para cambiar el precio usá "Cambiar turno, opcionales o descuento". Los ajustes a mano los hace la dirección.');
    actualizar_('Inscripciones', i._fila, { total: Math.round(Number(d.total)) || 0 });
  }
  if (d.notas !== undefined) actualizar_('Inscripciones', i._fila, { notas: limpio_(d.notas) });
  return recalcularInsc_(i.id);
}

/**
 * Administración: cambiar turno, opcionales (pre/post-hora, almuerzo…) y descuento de una inscripción ya hecha.
 * Mantiene los mismos días, el precio de su etapa (lo señado queda congelado) y la inscripción que ya tenía.
 * Con d.soloCalcular devuelve la cuenta sin guardar.
 */
function accEditarPlanInsc_(d, sesion) {
  const i = filaInsc_(d.inscripcionId, sesion);
  if (esEvento_(i)) throw new Error('Los eventos y cargos no se editan así.');
  const pub = accPublico_().sedes.filter(x => x.id === i.sede)[0];
  if (!pub) throw new Error('No encuentro la sede.');
  const P = pub.precios;
  if (!P.turnos.some(t => t.id === d.turno)) throw new Error('Elegí un turno.');
  const actuales = diasInsc_(i).filter(Boolean);
  // La administración puede cambiar los días (sumar o sacar semanas y días sueltos)
  const validos = {}; pub.semanas.forEach(w => w.dias.forEach(x => { validos[x] = 1; }));
  const cambiaDias = Array.isArray(d.dias);
  const dias = cambiaDias ? d.dias.filter((x, k, a) => validos[x] && a.indexOf(x) === k).sort() : actuales;
  if (cambiaDias && !dias.length) throw new Error('Elegí al menos un día.');
  if (cambiaDias) {
    const otras = {}; filas_('Inscripciones').forEach(x => { if (x.id !== i.id && x.chicoId === i.chicoId && x.estado !== 'Cancelada' && !esEvento_(x)) diasInsc_(x).forEach(y => { otras[y] = 1; }); });
    const rep = dias.filter(x => otras[x]);
    if (rep.length) throw new Error(i.chico + ' ya está inscripto en otra inscripción el ' + rep.map(fechaCorta_).join(', ') + '.');
  }
  const etapa = P.etapas.filter(e => e.nombre === i.etapa || e.id === i.etapa)[0] || P.etapas[P.etapas.length - 1];
  const plan = { turno: d.turno, extras: Array.isArray(d.extras) ? d.extras : [] };
  // Las semanas completas se cobran como semana (o quincena); el resto, como días sueltos
  const completas = pub.semanas.filter(w => w.dias.length && w.dias.every(x => dias.indexOf(x) >= 0));
  const enSem = {}; completas.forEach(w => w.dias.forEach(x => { enSem[x] = 1; }));
  if (completas.length && (cambiaDias || String(i.modalidad) === 'Semanas')) Object.assign(plan, { modalidad: 'semanas', semanas: completas.map(w => w.id), dias: dias.filter(x => !enSem[x]) });
  else Object.assign(plan, { modalidad: 'dias', dias });
  const q = cotizarPuro_(pub, plan, 1, { hoy: hoy_(), etapaId: etapa.id, sinMatricula: [true] });
  if (!q.cantDias) throw new Error('No pude recalcular: la inscripción no tiene días.');
  let descuento = Math.max(0, Math.round(Number(d.descuento) || 0));
  // Descuento de hermanos: si la inscripción lo tenía y no se tocó a mano, se recalcula sobre la cuota nueva
  // (si no, al sumar días quedaba fijo el monto viejo y los días nuevos iban sin descuento)
  const pctH = pctHermanoInsc_(i, P);
  const autoH = !!pctH && /hermano/i.test(String(i.notas || '')) && descuento === (Number(i.descuento) || 0);
  if (autoH) descuento = Math.round(q.base * pctH / 100 / 100) * 100;
  const tope = Math.round(q.base * (CONFIG.topeDescuentoAdministrativoPct || 0) / 100);
  if (sesion.n !== 'dueno' && !autoH && descuento > tope && descuento !== (Number(i.descuento) || 0))
    throw new Error('Descuentos de más de ' + pesos_(tope) + ' (' + CONFIG.topeDescuentoAdministrativoPct + '%) los aprueba la dirección.');
  const matricula = Number(i.matricula) || 0;
  const total = Math.max(0, q.subtotal - descuento + matricula);
  const pagado = Number(i.pagado) || 0;
  const res = { turno: q.turno.nombre, extras: q.extras, cuota: q.base, detalle: q.detalleBase, subtotal: q.subtotal, descuento, matricula, total, pagado, saldo: total - pagado, etapa: etapa.nombre, cantDias: q.cantDias };
  if (d.soloCalcular) return res;
  const motivo = limpio_(d.motivo);
  const notas = motivo && String(i.notas || '').indexOf(motivo) < 0 ? [limpio_(i.notas), motivo].filter(Boolean).join(' · ') : limpio_(i.notas);
  const cambios = { turno: q.turno.nombre, extras: q.extras.map(e => e.nombre).join(', '), subtotal: q.subtotal, descuento, total, notas };
  if (cambiaDias) Object.assign(cambios, { dias: q.dias.join(','), cantDias: q.cantDias, fechaInicio: q.dias[0], fechaFin: q.dias[q.dias.length - 1], modalidad: plan.modalidad === 'semanas' ? 'Semanas' : 'Días sueltos' });
  actualizar_('Inscripciones', i._fila, cambios);
  return Object.assign(res, recalcularInsc_(i.id));
}

/** % de descuento de hermano que le toca a esta inscripción: cuenta los hermanos inscriptos antes que él. */
function pctHermanoInsc_(i, P) {
  let H = P.descuentoHermanos || [];
  if (typeof H === 'number') H = [0, H];
  if (!H.length) return 0;
  const mio = new Date(i.creado).getTime() || 0, antes = {};
  filas_('Inscripciones').forEach(x => {
    if (x.familiaId !== i.familiaId || !x.chicoId || x.chicoId === i.chicoId || x.estado === 'Cancelada' || esEvento_(x)) return;
    if ((new Date(x.creado).getTime() || 0) <= mio) antes[x.chicoId] = 1;
  });
  return H[Math.min(Object.keys(antes).length, H.length - 1)] || 0;
}

function accAsignarGrupo_(d, sesion) {
  if (!todosGrupos_().some(g => g.id === d.grupo)) throw new Error('Grupo inválido.');
  const c = filas_('Chicos').filter(x => x.id === d.chicoId)[0];
  if (!c) throw new Error('No encuentro al chico.');
  actualizar_('Chicos', c._fila, { grupo: d.grupo });
  const hoy = hoy_();
  filas_('Inscripciones').forEach(i => {
    if (i.chicoId === c.id && iso_(i.fechaFin) >= hoy && (sesion.s === 'todas' || i.sede === sesion.s)) actualizar_('Inscripciones', i._fila, { grupo: d.grupo });
  });
  return { ok: true };
}

function accRecordar_(d, sesion) {
  const i = filaInsc_(d.inscripcionId, sesion);
  const f = filas_('Familias').filter(x => x.id === i.familiaId)[0];
  if (!f || !f.email) throw new Error('Esa familia no tiene mail.');
  const pub = inscPublica_(i);
  if (d.tipo === 'renovacion') { mailRenovacion_(f, pub); actualizar_('Inscripciones', i._fila, { avisoRenovacion: new Date() }); }
  else { mailDeuda_(f, pub); actualizar_('Inscripciones', i._fila, { avisoDeuda: new Date() }); }
  return { ok: true };
}

function accGuardarProfe_(d, sesion) {
  const sede = sesion.s === 'todas' ? (d.sede || 'ambas') : sesion.s;
  const email = normEmail_(d.email);
  if (!limpio_(d.nombre)) throw new Error('Falta el nombre.');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('Falta un mail válido: con ese mail entra a la app.');
  const datos = { nombre: limpio_(d.nombre), email, whatsapp: limpio_(d.whatsapp), sede, grupos: Array.isArray(d.grupos) ? d.grupos.join(',') : limpio_(d.grupos),
    formaPago: FORMAS_PAGO[d.formaPago] ? d.formaPago : (d.rol === 'guardavidas' ? 'hora' : 'quincena'), valor: Math.round(Number(d.valor)) || 0, activo: d.activo === false ? 'No' : 'Sí', notas: limpio_(d.notas),
    rol: ROLES[d.rol] ? d.rol : 'profe' };
  if (datos.rol === 'admin' && sesion.s !== 'todas') throw new Error('Solo la administración general puede dar rol de administración.');
  const todos = filas_('Profes');
  if (sesion.n !== 'dueno') {
    const previo = d.id && todos.filter(p => p.id === d.id)[0];
    if (ROLES_PANEL.indexOf(datos.rol) >= 0 || (previo && ROLES_PANEL.indexOf(rolDe_(previo)) >= 0)) throw new Error('Los roles de administración y contador los asigna la dirección.');
    // Lo que cobra cada uno lo define la dirección
    datos.formaPago = previo ? previo.formaPago : 'hora'; datos.valor = previo ? Number(previo.valor) || 0 : 0;
  }
  if (todos.some(p => normEmail_(p.email) === email && p.id !== d.id)) throw new Error('Ya hay alguien del equipo con ese mail.');
  const ex = d.id && todos.filter(p => p.id === d.id)[0];
  if (ex) {
    if (sesion.s !== 'todas' && ex.sede !== sesion.s && ex.sede !== 'ambas') throw new Error('Ese profe es de la otra sede.');
    if (String(ex.activo) === 'Pendiente' && datos.activo === 'No') datos.activo = 'Rechazado';
    actualizar_('Profes', ex._fila, datos);
    if (String(ex.activo) === 'Pendiente' && datos.activo === 'Sí') invitarProfe_(datos);   // aceptó la solicitud de alta
    return { id: ex.id };
  }
  const id = 'T' + uid_();
  agregar_('Profes', Object.assign({ id, creado: new Date() }, datos));
  if (d.invitar !== false) invitarProfe_(datos);
  return { id };
}
/** Mail de bienvenida con el acceso a la app del equipo. */
function invitarProfe_(datos) {
  const sede = datos.sede, email = datos.email;
  {
    const queHace = {
      profe: 'marcás entrada y salida, tomás asistencia de tus grupos, subís fotos y ves el cronograma',
      guardavidas: 'marcás entrada y salida y ves la lista de la pileta (quién sabe nadar)',
      auxiliar: 'marcás entrada y salida, tomás asistencia de tus grupos y subís fotos del día',
      coordinador: 'marcás entrada y salida, controlás la asistencia de todos los grupos, al equipo y sus turnos, aprobás las fotos y armás el cronograma',
      admin: 'tenés todo lo del coordinador y además el panel de administración'
    }[datos.rol];
    MailApp.sendEmail({ to: email, name: CONFIG.marca, subject: '☀️ Tu acceso al equipo · ' + CONFIG.marca,
      htmlBody: marcoMail_(sede === 'ambas' ? '' : sede, '<p>¡Hola ' + esc_(primerNombre_(datos.nombre)) + '! Ya tenés tu acceso como <b>' + esc_(ROLES[datos.rol].nombre) + '</b> en la app de la escuela de verano.</p>' +
        '<p>Entrás con este mail (te llega un código). Desde ahí ' + queHace + '.</p>' +
        boton_(urlApp_() + '?p=profes', 'Abrir la app del equipo', '#2F4A38') +
        '<p style="color:#777">Tip: abrilo en el celular y agregalo a la pantalla de inicio.</p>') });
  }
}
/** Alta pedida por la misma persona desde la app del equipo: queda "Pendiente" hasta que la administración la acepta. */
function accSolicitarAlta_(d) {
  const email = normEmail_(d.email), nombre = limpio_(d.nombre);
  if (!nombre || nombre.split(' ').length < 2) throw new Error('Escribí tu nombre y apellido.');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('Escribí un mail válido: con ese vas a entrar.');
  if (String(d.whatsapp || '').replace(/\D/g, '').length < 8) throw new Error('Escribí tu WhatsApp.');
  const rol = ['profe', 'auxiliar', 'guardavidas', 'coordinador'].indexOf(d.rol) >= 0 ? d.rol : 'profe';
  const sede = CONFIG.sedes[d.sede] ? d.sede : Object.keys(CONFIG.sedes)[0];
  const cache = CacheService.getScriptCache();
  if (cache.get('alta:' + email)) throw new Error('Ya mandaste la solicitud. Te avisamos por mail cuando te acepten.');
  const ex = filas_('Profes').filter(p => normEmail_(p.email) === email)[0];
  if (ex) throw new Error(esSi_(ex.activo) ? 'Ya estás en el equipo: entrá con tu mail.' : String(ex.activo) === 'Pendiente'
    ? 'Tu solicitud ya está enviada. Te avisamos por mail cuando te acepten.' : 'Ese mail ya está cargado. Hablá con la administración.');
  agregar_('Profes', { id: 'T' + uid_(), creado: new Date(), nombre, email, whatsapp: limpio_(d.whatsapp), sede, grupos: '', rol,
    formaPago: 'hora', valor: 0, activo: 'Pendiente', notas: 'Pidió el alta desde la app' });
  cache.put('alta:' + email, '1', 21600);
  avisarAdmin_(sede, '🙋 Pedido de alta en el equipo · ' + nombre, '<p><b>' + esc_(nombre) + '</b> (' + esc_(ROLES[rol].nombre) + ') pidió entrar a la app del equipo.</p>' +
    '<p>Mail: ' + esc_(email) + ' · WhatsApp: ' + esc_(d.whatsapp) + '</p><p>Aceptalo desde Administración → Equipo → Solicitudes de alta (ahí le ponés grupos y valor).</p>');
  return { ok: true };
}

function accPagarProfe_(d, sesion) {
  const p = filas_('Profes').filter(x => x.id === d.profeId)[0];
  if (!p) throw new Error('No encuentro al profe.');
  const monto = Math.round(Number(d.monto));
  if (!monto) throw new Error('Poné el monto.');
  agregar_('PagosProfes', { id: uid_(), fecha: d.fecha || hoy_(), profeId: p.id, nombre: p.nombre, sede: sesion.s === 'todas' ? p.sede : sesion.s, monto, concepto: limpio_(d.concepto),
    periodo: periodo_(d.periodo).clave });
  return { ok: true };
}

function accMarcajeManual_(d, sesion) {
  const p = filas_('Profes').filter(x => x.id === d.profeId)[0];
  if (!p) throw new Error('No encuentro a esa persona.');
  if (sesion.s !== 'todas' && p.sede && p.sede !== 'ambas' && p.sede !== sesion.s) throw new Error(p.nombre + ' es de la otra sede.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.fecha || '') || !/^\d{2}:\d{2}$/.test(d.hora || '')) throw new Error('Revisá día y hora.');
  const f = parseLocal_(d.fecha, d.hora);
  const sedeM = sesion.s !== 'todas' ? sesion.s : (CONFIG.sedes[d.sede] ? d.sede : (p.sede === 'ambas' || !p.sede ? Object.keys(CONFIG.sedes)[0] : p.sede));
  agregar_('Marcajes', { id: uid_(), profeId: p.id, nombre: p.nombre, sede: sedeM, tipo: d.tipo === 'SALIDA' ? 'SALIDA' : 'ENTRADA',
    fechaHora: f, lat: '', lng: '', distancia: '', precision: '', origen: 'manual (' + (sesion.quien || sesion.s) + ')' });
  return { ok: true };
}

function accGuardarTematica_(d, sesion) {
  const sede = sesion.s === 'todas' ? d.sede : sesion.s;
  sedeCfg_(sede);
  const datos = { sede, semana: lunes_(d.semana), titulo: limpio_(d.titulo), descripcion: limpio_(d.descripcion), emoji: limpio_(d.emoji) };
  const ex = filas_('Tematicas').filter(t => t.id === d.id || (t.sede === sede && iso_(t.semana) === datos.semana))[0];
  if (ex) actualizar_('Tematicas', ex._fila, datos); else agregar_('Tematicas', Object.assign({ id: uid_() }, datos));
  return { ok: true };
}

function accGuardarCrono_(d, sesion) {
  const sede = sesion.s === 'todas' ? d.sede : sesion.s;
  sedeCfg_(sede);
  if (!limpio_(d.actividad)) throw new Error('Escribí la actividad.');
  const datos = { sede, semana: lunes_(d.semana), dia: DIAS_SEM.concat(['todos']).indexOf(d.dia) >= 0 ? d.dia : 'todos', hora: limpio_(d.hora),
    grupo: d.grupo || 'todos', actividad: limpio_(d.actividad), lugar: limpio_(d.lugar), profe: limpio_(d.profe) };
  const ex = d.id && filas_('Cronograma').filter(c => c.id === d.id)[0];
  if (ex) actualizar_('Cronograma', ex._fila, datos); else agregar_('Cronograma', Object.assign({ id: uid_() }, datos));
  return { ok: true };
}

function accCopiarCrono_(d, sesion) {
  const sede = sesion.s === 'todas' ? d.sede : sesion.s;
  const desde = lunes_(d.desde), hasta = lunes_(d.hasta);
  if (desde === hasta) throw new Error('Elegí otra semana de destino.');
  const filas = filas_('Cronograma').filter(c => c.sede === sede && iso_(c.semana) === desde);
  filas.forEach(c => agregar_('Cronograma', { id: uid_(), sede, semana: hasta, dia: c.dia, hora: horaTxt_(c.hora), grupo: c.grupo, actividad: c.actividad, lugar: c.lugar, profe: c.profe }));
  return { copiados: filas.length };
}

function accOcultarPublicacion_(d, sesion) {
  const p = filas_('Publicaciones').filter(x => x.id === d.id)[0];
  if (!p || (sesion.s !== 'todas' && p.sede !== sesion.s)) throw new Error('No encuentro la publicación.');
  const antes = esSi_(p.visible);
  actualizar_('Publicaciones', p._fila, { visible: d.visible ? 'Sí' : 'No' });
  if (!!d.visible !== antes) moverArchivos_(p, !!d.visible);   // lo aprobado pasa al Drive de las familias
  return { ok: true };
}

function borrarFila_(hoja, id, sesion) {
  const f = filas_(hoja).filter(x => x.id === id)[0];
  if (!f) throw new Error('Ya no existe.');
  if (sesion.s !== 'todas' && f.sede !== sesion.s) throw new Error('Es de la otra sede.');
  hoja_(hoja).deleteRow(f._fila);
  delete MEMO_[hoja];
  return { ok: true };
}

function accMailMasivo_(d, sesion) {
  const sede = sesion.s === 'todas' ? (d.sede || 'todas') : sesion.s;
  const asunto = limpio_(d.asunto), texto = String(d.mensaje || '').trim();
  if (!asunto || !texto) throw new Error('Completá asunto y mensaje.');
  const hoy = hoy_();
  const destinos = {};
  const fams = {}; filas_('Familias').forEach(f => { fams[f.id] = f; });
  if (d.a === 'interesados' || d.a === 'todos') filas_('Interesados').forEach(x => { if (enSede_(sede, x.sede)) destinos[normEmail_(x.email)] = x.nombre || ''; });
  if (d.a !== 'interesados') {
    filas_('Inscripciones').forEach(i => {
      if (!enSede_(sede, i.sede) || i.estado === 'Cancelada') return;
      if (d.a === 'activas' && iso_(i.fechaFin) < hoy) return;
      if (d.a === 'deudores') { const ip = inscPublica_(i); if (!ip.vence || ip.vence > sumarDias_(hoy, 2)) return; }   // solo a los que se les terminó lo pagado
      if (d.grupo && d.grupo !== 'todos' && i.grupo !== d.grupo) return;
      const f = fams[i.familiaId];
      if (f && f.email) destinos[normEmail_(f.email)] = f.adulto || '';
    });
  }
  const lista = Object.keys(destinos).filter(Boolean);
  if (!lista.length) throw new Error('No hay destinatarios con ese filtro.');
  if (d.prueba) lista.splice(0, lista.length, Session.getEffectiveUser().getEmail());
  const cuota = MailApp.getRemainingDailyQuota();
  if (lista.length > cuota) throw new Error('Hoy solo se pueden mandar ' + cuota + ' mails más (límite de Google). Son ' + lista.length + '.');
  const cuerpo = esc_(texto).replace(/\n/g, '<br>');
  lista.forEach(email => {
    const nombre = primerNombre_(destinos[email]);
    MailApp.sendEmail({ to: email, name: CONFIG.marca, subject: asunto,
      htmlBody: marcoMail_(sede === 'todas' ? '' : sede, (nombre ? '<p>¡Hola ' + esc_(nombre) + '!</p>' : '') + '<p>' + cuerpo + '</p>' + boton_(urlCuenta_(), 'Entrar a la escuela de verano', colorSede_(sede))) });
  });
  agregar_('Avisos', { fecha: new Date(), tipo: 'masivo' + (d.prueba ? ' (prueba)' : ''), sede, destino: lista.length + ' familias', referencia: d.a, detalle: asunto });
  return { enviados: lista.length };
}

function accFijarUbicacion_(d, sesion) {
  const sede = sesion.s === 'todas' ? d.sede : sesion.s;
  sedeCfg_(sede);
  const lat = Number(d.lat), lng = Number(d.lng), radio = Math.max(30, Math.min(2000, Number(d.radio) || 150));
  if (!isFinite(lat) || !isFinite(lng)) throw new Error('Ubicación inválida.');
  guardarConfig_('lat_' + sede, lat, 'Centro de ' + CONFIG.sedes[sede].nombre);
  guardarConfig_('lng_' + sede, lng, '');
  guardarConfig_('radio_' + sede, radio, 'Metros para poder marcar');
  return geo_(sede);
}

function accGuardarAjustes_(d, sesion) {
  const permitidas = sesion.s === 'todas' ? null : ['pin_' + sesion.s, 'email_' + sesion.s];
  Object.keys(d.valores || {}).forEach(k => {
    if (k === 'recargoTransferenciaPct') {
      if (permitidas) return;
      const n = Number(d.valores[k]);
      if (!(n >= 0 && n <= 50)) throw new Error('El recargo por transferencia tiene que ser un número entre 0 y 50.');
      return guardarConfig_(k, n, '% más que pagan transferencia y Mercado Pago (los precios cargados son de efectivo)');
    }
    if (!/^(pin|email)_|^(pinGeneral|emailGeneral)$/.test(k)) return;
    if (permitidas && permitidas.indexOf(k) < 0) return;
    const v = limpio_(d.valores[k]);
    if (/^pin/.test(k) && !/^\d{4,8}$/.test(v)) throw new Error('Los PIN tienen que ser de 4 a 8 números.');
    guardarConfig_(k, v);
  });
  return ajustesPublicos_(sesion.s);
}
function ajustesPublicos_(s) {
  const cfg = config_(), out = {};
  Object.keys(cfg).forEach(k => { const sk = (/^(?:pin|email)_(.+)$/.exec(k) || [])[1]; if (/^(pin|email)/.test(k) && (!sk || CONFIG.sedes[sk]) && (s === 'todas' || k.slice(-s.length - 1) === '_' + s)) out[k] = cfg[k]; });   // sin sedes dadas de baja
  if (s === 'todas') out.recargoTransferenciaPct = recargoPct_();
  return out;
}

// ======== PAGOS: link de pago, Mercado Pago y comprobantes ========
function tokenMP_(sede) { return PropertiesService.getScriptProperties().getProperty('MP_TOKEN_' + sede) || ''; }

/** Qué inscripciones puede pagar quien tiene este token (link de pago del mail o sesión de la familia). */
function inscripcionesDeToken_(t) {
  const ses = leerToken_(t);
  if (!ses) throw new Error('El link de pago venció. Entrá a Mi cuenta con tu mail para pagar.');
  if (ses.r === 'pago') return filas_('Inscripciones').filter(i => (ses.i || []).indexOf(i.id) >= 0);
  if (ses.r === 'familia') { const fam = familiaDe_(ses); return filas_('Inscripciones').filter(i => i.familiaId === fam.id); }
  throw new Error('No tenés acceso a estos pagos.');
}
function montoAPagar_(i, que) {
  const total = Number(i.total) || 0, pagado = Number(i.pagado) || 0, saldo = total - pagado;
  const sena = esEvento_(i) ? saldo : (Number(i.sena) || Math.round(total * CONFIG.sedes[i.sede].precios.senaPct / 100 / 100) * 100);
  return que === 'sena' ? Math.max(0, Math.min(saldo, sena - pagado)) : saldo;
}
function accPagos_(d) {
  const lista = inscripcionesDeToken_(d.t).filter(i => i.estado !== 'Cancelada');
  const ids = lista.map(i => i.id);
  const comp = filas_('Comprobantes').filter(c => ids.indexOf(c.inscripcionId) >= 0);
  return {
    items: lista.map(i => ({ id: i.id, chico: i.chico, sede: i.sede, desde: iso_(i.fechaInicio), hasta: iso_(i.fechaFin), turno: i.turno,
      total: Number(i.total) || 0, pagado: Number(i.pagado) || 0, saldo: (Number(i.total) || 0) - (Number(i.pagado) || 0),
      sena: montoAPagar_(i, 'sena'), estado: i.estado, evento: esEvento_(i) ? (i.modalidad === 'Cargo' ? '⏰ ' : '🎉 ') + i.turno : '' })),
    recargo: recargoPct_(), soloTransf: soloTransferencia_(), efectivoDesde: CONFIG.efectivoDesde || '', recargoMP: CONFIG.mercadoPagoRecargoPct || 0,
    comprobantes: comp.map(c => ({ id: c.id, inscripcionId: c.inscripcionId, monto: Number(c.monto) || 0, estado: c.estado, fecha: c.fecha instanceof Date ? diaDe_(c.fecha) : String(c.fecha).slice(0, 10) })),
    sedes: Object.keys(CONFIG.sedes).map(id => ({ id, mercadoPago: !!tokenMP_(id), pago: CONFIG.sedes[id].pago, whatsapp: CONFIG.sedes[id].whatsapp }))
  };
}
function accPagarMP_(d) {
  const i = inscripcionesDeToken_(d.t).filter(x => x.id === d.inscripcionId)[0];
  if (!i) throw new Error('No encontramos esa inscripción.');
  const token = tokenMP_(i.sede);
  if (!token) throw new Error('Esta sede todavía no tiene Mercado Pago. Pagá por transferencia.');
  let monto = montoAPagar_(i, d.que === 'sena' ? 'sena' : 'saldo');
  if (monto <= 0) throw new Error('No hay nada para pagar en esta inscripción.');
  const precioMP = conRecargo_(monto, true);
  const url = ScriptApp.getService().getUrl(), sede = CONFIG.sedes[i.sede];
  const vuelta = urlApp_() + '?p=pagar&sede=' + i.sede + '&t=' + encodeURIComponent(d.t);
  const f = filas_('Familias').filter(x => x.id === i.familiaId)[0] || {};
  const r = UrlFetchApp.fetch('https://api.mercadopago.com/checkout/preferences', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + token },
    payload: JSON.stringify({
      items: [{ title: 'Escuela de verano ' + sede.nombre + ' · ' + i.chico + (d.que === 'sena' ? ' (seña)' : ''), quantity: 1, currency_id: 'ARS', unit_price: precioMP }],
      external_reference: i.id + '|' + monto, payer: f.email ? { email: f.email } : undefined,
      notification_url: url + '?mp=1&sede=' + i.sede,
      back_urls: { success: vuelta + '&mp=ok', pending: vuelta + '&mp=pendiente', failure: vuelta + '&mp=error' }, auto_return: 'approved'
    })
  });
  if (r.getResponseCode() >= 300) throw new Error('Mercado Pago no respondió (' + r.getResponseCode() + '). Probá de nuevo o pagá por transferencia.');
  const pref = JSON.parse(r.getContentText());
  return { url: pref.init_point, monto: precioMP };
}
/** Consulta el pago en Mercado Pago y, si está aprobado, lo registra (una sola vez aunque llegue repetido). */
function registrarPagoMP_(sedeId, paymentId) {
  if (!/^\d+$/.test(paymentId) || !CONFIG.sedes[sedeId]) return { estado: 'desconocido' };
  const token = tokenMP_(sedeId);
  if (!token) return { estado: 'sin-mp' };
  const r = UrlFetchApp.fetch('https://api.mercadopago.com/v1/payments/' + paymentId, { headers: { Authorization: 'Bearer ' + token }, muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) return { estado: 'desconocido' };
  const pay = JSON.parse(r.getContentText());
  if (pay.status !== 'approved') return { estado: pay.status };
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    if (filas_('Pagos').some(x => String(x.nota) === 'MP ' + paymentId)) return { estado: 'approved', yaRegistrado: true };
    const ref = String(pay.external_reference || '').split('|');
    const i = filas_('Inscripciones').filter(x => x.id === ref[0])[0];
    if (!i || i.sede !== sedeId) return { estado: 'desconocido' };
    const monto = Math.round(Number(pay.transaction_amount) || 0), efectivo = Number(ref[1]) || 0;
    // Si pagó el precio de Mercado Pago completo, cubre exactamente lo que se quiso pagar en pesos de efectivo
    const acredita = efectivo && monto >= conRecargo_(efectivo, true) - 1 ? efectivo : acreditaDe_(monto, 'Mercado Pago', (Number(i.total) || 0) - (Number(i.pagado) || 0));
    agregar_('Pagos', { id: uid_(), fecha: hoy_(), inscripcionId: i.id, familiaId: i.familiaId, chico: i.chico, sede: i.sede, monto,
      medio: 'Mercado Pago', nota: 'MP ' + paymentId, cargadoPor: 'Mercado Pago', acredita });
    const res = recalcularInsc_(i.id);
    avisoPagoFamilia_(i, monto, res);
    avisarAdmin_(i.sede, '💳 Pago con Mercado Pago · ' + i.chico + ' · ' + pesos_(monto), '<p>Entró un pago de <b>' + pesos_(monto) + '</b> de ' + esc_(i.chico) + ' por Mercado Pago. Ya quedó registrado.</p>');
    return { estado: 'approved', monto, saldo: res.saldo };
  } finally { lock.releaseLock(); }
}
function avisoPagoFamilia_(i, monto, r) {
  const f = filas_('Familias').filter(x => x.id === i.familiaId)[0];
  if (!f || !f.email) return;
  try {
    const sena = Number(i.sena) || 0, antes = Number(i.pagado) || 0;
    const confirma = !esEvento_(i) && sena > 0 && antes < sena && r.pagado >= sena;
    enviarMail_(f.email, (confirma ? '🎉 Inscripción confirmada · ' : '✅ Recibimos tu pago · ') + i.chico, '<p>¡Hola ' + esc_(primerNombre_(f.adulto)) + '! Registramos tu pago de <b>' + pesos_(monto) + '</b> para ' + esc_(i.chico) + '.</p>' +
      (confirma ? '<p><b>¡La inscripción quedó confirmada y el lugar de ' + esc_(i.chico) + ' está reservado!</b> 🎉</p>' : '') +
      '<p>' + (r.saldo > 0 ? 'Te queda un saldo de <b>' + pesos_(r.saldo) + '</b>.' : '¡Está todo pago! 🎉') + '</p>' + boton_(urlCuenta_(), 'Ver mi cuenta', colorSede_(i.sede)), i.sede);
  } catch (e) { Logger.log(e); }
}
function accSubirComprobante_(d) {
  const i = inscripcionesDeToken_(d.t).filter(x => x.id === d.inscripcionId)[0];
  if (!i) throw new Error('No encontramos esa inscripción.');
  const monto = Math.round(Number(String(d.monto || '').replace(/[^\d]/g, '')));
  if (!monto) throw new Error('Poné cuánto transferiste.');
  if (!d.b64) throw new Error('Adjuntá la foto o el PDF del comprobante.');
  if (String(d.b64).length > 14 * 1024 * 1024) throw new Error('El archivo es muy pesado. Mandá una captura de pantalla.');
  const tipo = /pdf/.test(d.tipo || '') ? 'application/pdf' : 'image/jpeg';
  const carpeta = carpetaComprobantes_(i.sede);
  const file = carpeta.createFile(Utilities.newBlob(Utilities.base64Decode(d.b64), tipo, diaDe_(new Date()) + '_' + i.chico + '_' + monto + (tipo === 'application/pdf' ? '.pdf' : '.jpg')));
  const id = uid_();
  agregar_('Comprobantes', { id, fecha: new Date(), inscripcionId: i.id, familiaId: i.familiaId, chico: i.chico, sede: i.sede, monto, archivo: file.getUrl(), estado: 'Pendiente', revisadoPor: '', nota: limpio_(d.nota) });
  avisarAdmin_(i.sede, '🧾 Comprobante para revisar · ' + i.chico + ' · ' + pesos_(monto),
    '<p>' + esc_(i.chico) + ' mandó un comprobante de transferencia por <b>' + pesos_(monto) + '</b>.</p>' + boton_(file.getUrl(), 'Ver comprobante', '#2F4A38') +
    '<p>Aprobalo desde Administración → Cobros para que se registre el pago.</p>');
  return { id, estado: 'Pendiente' };
}
function carpetaComprobantes_(sede) {
  const props = PropertiesService.getScriptProperties();
  let raiz;
  try { raiz = props.getProperty('CARPETA_COMPROBANTES') && DriveApp.getFolderById(props.getProperty('CARPETA_COMPROBANTES')); } catch (e) { raiz = null; }
  if (!raiz) { raiz = DriveApp.createFolder('Escuela de Verano — Comprobantes'); props.setProperty('CARPETA_COMPROBANTES', raiz.getId()); }
  const it = raiz.getFoldersByName(CONFIG.sedes[sede].nombre);
  return it.hasNext() ? it.next() : raiz.createFolder(CONFIG.sedes[sede].nombre);
}
function accRevisarComprobante_(d, sesion) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const c = filas_('Comprobantes').filter(x => x.id === d.id)[0];
    if (!c || (sesion.s !== 'todas' && c.sede !== sesion.s)) throw new Error('No encuentro ese comprobante.');
    if (c.estado !== 'Pendiente') throw new Error('Ese comprobante ya se revisó.');
    if (!d.aprobar) { actualizar_('Comprobantes', c._fila, { estado: 'Rechazado', revisadoPor: sesion.s, nota: limpio_(d.nota) }); return { estado: 'Rechazado' }; }
    const monto = Math.round(Number(d.monto) || Number(c.monto));
    const i = filas_('Inscripciones').filter(x => x.id === c.inscripcionId)[0];
    if (!d.forzar) {
      // Lo que más plata nos hizo perder: aprobar el comprobante de un pago que ya estaba cargado a mano
      const ya = filas_('Pagos').filter(p => (p.inscripcionId === i.id || p.familiaId === i.familiaId) && !/^Anulado/.test(String(p.medio)) && Math.abs((Number(p.monto) || 0) - monto) <= 1000);
      if (ya.length) throw new Error('Ojo: ' + ya[0].chico + ' ya tiene cargado un pago de ' + pesos_(Number(ya[0].monto) || 0) + ' del ' + fechaCorta_(ya[0].fecha) + '. Si es el mismo, tocá “Ya estaba cargado”. Si de verdad es otro pago, aprobalo desde Control con “Aprobar igual”.');
      if ((Number(i.total) || 0) - (Number(i.pagado) || 0) <= 0) throw new Error(i.chico + ' ya tiene la inscripción pagada completa. Revisá si este comprobante ya estaba cargado antes de aprobarlo (desde Control, “Aprobar igual”).');
    }
    agregar_('Pagos', { id: uid_(), fecha: hoy_(), inscripcionId: i.id, familiaId: i.familiaId, chico: i.chico, sede: i.sede, monto,
      medio: 'Transferencia', nota: 'Comprobante ' + c.id, cargadoPor: sesion.s, acredita: acreditaDe_(monto, 'Transferencia', (Number(i.total) || 0) - (Number(i.pagado) || 0), iso_(c.fecha)) });
    actualizar_('Comprobantes', c._fila, { estado: 'Aprobado', revisadoPor: sesion.s, monto });
    if (iso_(c.fecha) <= '2026-11-30' && i.etapa === 'Precio regular') respetarPromoPagadaATiempo(true);   // lo subió dentro de la promo
    const r = recalcularInsc_(i.id);
    avisoPagoFamilia_(i, monto, r);
    return { estado: 'Aprobado', saldo: r.saldo };
  } finally { lock.releaseLock(); }
}

/** ¿La familia subió un comprobante (no rechazado) o tiene un pago registrado hasta esa fecha? */
function comprobanteATiempo_(inscId, hasta) {
  return filas_('Comprobantes').some(c => c.inscripcionId === inscId && c.estado !== 'Rechazado' && iso_(c.fecha) <= hasta) ||
    filas_('Pagos').some(p => p.inscripcionId === inscId && iso_(p.fecha) <= hasta && (Number(p.acredita) || Number(p.monto)) > 0);
}

/**
 * Corrección del 1/12/2026: a las familias que pagaron o subieron el comprobante hasta el 30/11 y pasaron igual
 * a precio regular, les vuelve el precio de la promo (inscripción $35.000) y sus transferencias de antes del 1/12
 * se acreditan sin recargo. Corre sola una vez en el aviso diario; también se puede correr desde el editor.
 */
function respetarPromoPagadaATiempo(silencioso) {
  const hasta = '2026-11-30', cambios = [];
  const etapas = CONFIG.sedes.aldea.precios.etapas, promo = etapas.filter(e => e.id === 'promo')[0], reg = etapas[etapas.length - 1];
  const dif = (reg.inscripcion || 0) - (promo.inscripcion || 0);
  // 1) transferencias anteriores al recargo que se acreditaron con descuento
  const comp = {}; filas_('Comprobantes').forEach(c => { comp['Comprobante ' + c.id] = c; });
  filas_('Pagos').forEach(p => {
    const c = comp[String(p.nota || '').trim()], fecha = c ? iso_(c.fecha) : iso_(p.fecha);
    if (!/transfer|mercado/i.test(String(p.medio)) || fecha >= (CONFIG.recargoDesde || '9999')) return;
    if (Number(p.acredita) !== Number(p.monto)) { actualizar_('Pagos', p._fila, { acredita: Number(p.monto) }); cambios.push('Pago de ' + p.chico + ': acredita ' + pesos_(p.monto) + ' (sin recargo)'); }
  });
  // 2) inscripciones que pasaron a precio regular pese a haber pagado a tiempo
  filas_('Inscripciones').forEach(i => {
    if (i.estado === 'Cancelada' || i.etapa !== 'Precio regular' || String(i.notas || '').indexOf('Pasó a precio regular') < 0) return;
    if (!(Number(i.matricula) > 0) || !comprobanteATiempo_(i.id, hasta)) return;
    actualizar_('Inscripciones', i._fila, { total: Number(i.total) - dif, sena: Number(i.sena) - dif, etapa: promo.nombre,
      notas: String(i.notas) + ' · Se respetó la promo: pagó a tiempo' });
    cambios.push(i.chico + ': vuelve a la promo (−' + pesos_(dif) + ')');
  });
  filas_('Inscripciones').forEach(i => recalcularInsc_(i.id));
  guardarConfig_('promoRespetada', hoy_(), 'Última corrección de familias que pagaron la promo a tiempo');
  if (cambios.length && !silencioso) avisarAdmin_('aldea', '✅ Corrección de la promo · ' + cambios.length + ' cambios', '<p>' + cambios.map(esc_).join('<br>') + '</p>');
  Logger.log(cambios.join('\n'));
  return cambios;
}

/** "La seña congela tu precio": inscripciones de preventa que no señaron a tiempo pasan al precio regular. */
function pasarAPrecioRegular_(hoy) {
  const fams = {}; filas_('Familias').forEach(f => { fams[f.id] = f; });
  filas_('Inscripciones').forEach(i => {
    if (i.estado === 'Cancelada' || esEvento_(i) || !Number(i.totalRegular)) return;
    const et = (CONFIG.sedes[i.sede] ? CONFIG.sedes[i.sede].precios.etapas : []).filter(e => e.hasta && e.nombre === i.etapa)[0];
    if (!et || hoy <= et.hasta || (Number(i.pagado) || 0) >= (Number(i.sena) || 0)) return;
    if (comprobanteATiempo_(i.id, et.hasta)) return;   // subió el comprobante antes del cierre: se respeta el precio
    actualizar_('Inscripciones', i._fila, { total: Number(i.totalRegular), sena: Number(i.senaRegular), etapa: 'Precio regular',
      notas: (i.notas ? i.notas + ' · ' : '') + 'Pasó a precio regular: no señó antes del ' + fechaCorta_(et.hasta) });
    const r = recalcularInsc_(i.id), f = fams[i.familiaId];
    if (f && f.email) try {
      enviarMail_(f.email, 'Terminó la ' + et.nombre.toLowerCase() + ' · ' + i.chico, '<p>¡Hola ' + esc_(primerNombre_(f.adulto)) + '! La ' + esc_(et.nombre.toLowerCase()) + ' terminó el ' + fechaLarga_(et.hasta) +
        ' y la inscripción de ' + esc_(i.chico) + ' no tenía la seña, así que pasó al precio regular: <b>' + pesos_(i.totalRegular) + '</b>.</p>' +
        boton_(urlPago_(tokenPago_([i.id])), '💳 Pagar la seña', colorSede_(i.sede)), i.sede);
    } catch (e) { Logger.log(e); }
  });
}

/**
 * Valores nuevos (17/11/2026): recalcula las inscripciones activas con los precios de la promo y,
 * si el precio nuevo es MENOR, se lo aplica (nunca sube un precio). Correr una vez desde el editor;
 * también corre sola una vez en el aviso diario. Con avisar = true manda un mail a cada familia.
 */
function actualizarPreciosNuevos(avisar) {
  const cfg = config_();
  const hoy = hoy_(), lista = filas_('Inscripciones').filter(i => i.estado !== 'Cancelada' && !esEvento_(i));
  const grupos = {};
  lista.forEach(i => {
    const t = i.creado instanceof Date ? Math.floor(i.creado.getTime() / 120000) : String(i.creado).slice(0, 15);
    const k = [i.familiaId, t, iso_(i.fechaInicio), i.turno, i.extras, i.dias].join('|');
    (grupos[k] = grupos[k] || []).push(i);
  });
  const fams = {}; filas_('Familias').forEach(f => { fams[f.id] = f; });
  let n = 0; const cambios = [];
  Object.keys(grupos).forEach(k => {
    const g = grupos[k].sort((a, b) => (a._fila - b._fila)), i0 = g[0], sede = CONFIG.sedes[i0.sede];
    if (!sede) return;
    const P = sede.precios, dias = diasInsc_(i0).filter(Boolean);
    const t = P.turnos.filter(x => x.nombre === i0.turno || x.id === i0.turno)[0];
    if (!t || !dias.length) return;
    const pub = accPublico_().sedes.filter(x => x.id === i0.sede)[0];
    const completas = pub.semanas.filter(w => w.dias.every(d => dias.indexOf(d) >= 0)), semanas = completas.map(w => w.id);
    const extras = P.extras.filter(e => String(i0.extras || '').indexOf(e.nombre) >= 0).map(e => e.id);
    const plan = String(i0.modalidad).toLowerCase().indexOf('sem') === 0 ? { modalidad: 'semanas', semanas, dias: dias.filter(d => !completas.some(w => w.dias.indexOf(d) >= 0)), turno: t.id, extras } : { modalidad: 'dias', dias, turno: t.id, extras };
    const sinMatricula = g.map(i => !(Number(i.matricula) > 0));
    const q = cotizarPuro_(pub, plan, g.length, { hoy, sinMatricula, etapaId: 'promo' });
    const qr = cotizarPuro_(pub, plan, g.length, { hoy, sinMatricula, etapaId: 'regular' });
    g.forEach((i, x) => {
      const nuevo = q.porChico[x], viejo = Number(i.total) || 0;
      if (!nuevo || nuevo.total >= viejo) return;
      if ((Number(i.pagado) || 0) >= (Number(i.sena) || 1)) return;   // ya señó: la seña congeló su precio (bajarlo dejaría saldo a favor)
      actualizar_('Inscripciones', i._fila, { subtotal: nuevo.subtotal, descuento: nuevo.descuento, matricula: nuevo.matricula, total: nuevo.total, sena: nuevo.sena,
        etapa: 'Promo inscripción', totalRegular: qr.porChico[x].total, senaRegular: qr.porChico[x].sena,
        notas: (i.notas ? i.notas + ' · ' : '') + 'Precio actualizado el ' + fechaCorta_(hoy) + ' (antes ' + pesos_(viejo) + ')' });
      recalcularInsc_(i.id); n++;
      cambios.push(i.chico + ': ' + pesos_(viejo) + ' → ' + pesos_(nuevo.total));
      const f = fams[i.familiaId];
      if (avisar === true && f && f.email) try {
        enviarMail_(f.email, '☀️ Buenas noticias: bajamos los valores · ' + i.chico, '<p>¡Hola ' + esc_(primerNombre_(f.adulto)) + '! Actualizamos los valores de la escuela de verano y la inscripción de ' +
          esc_(i.chico) + ' quedó en <b>' + pesos_(nuevo.total) + '</b> (antes ' + pesos_(viejo) + ').</p><p>Pagando la seña de <b>' + pesos_(nuevo.sena) + '</b> hasta el ' +
          fechaLarga_(P.etapas.filter(e => e.id === 'promo')[0].hasta) + ' mantenés la inscripción a $35.000.</p>' + boton_(urlPago_(tokenPago_([i.id])), '💳 Pagar la seña', colorSede_(i.sede)), i.sede);
      } catch (e) { Logger.log(e); }
    });
  });
  guardarConfig_('preciosActualizados', hoy, 'Día en que se aplicaron los valores nuevos a las inscripciones ya hechas');
  Logger.log(n + ' inscripciones actualizadas:\n' + cambios.join('\n'));
  return { actualizadas: n, cambios };
}
/** Para correr desde el editor: actualiza y avisa por mail a las familias. */
function actualizarPreciosNuevosConMail() { return actualizarPreciosNuevos(true); }

// ======== EFECTIVO / TRANSFERENCIA ========
/** Antes de que arranque el cobro en efectivo, solo se paga por transferencia (y sin recargo). */
function soloTransferencia_() { return !!CONFIG.efectivoDesde && hoy_() < CONFIG.efectivoDesde; }
/** Texto de un precio para mails y WhatsApp según la forma de pago vigente. */
function precioTxt_(m, cosa) {
  return soloTransferencia_() || !recargoPct_() ? pesos_(m) + (cosa || '') + (soloTransferencia_() ? ' por transferencia' : '')
    : pesos_(m) + (cosa || '') + ' en efectivo (' + pesos_(conRecargo_(m)) + ' por transferencia)';
}
function recargoPct_() {
  if (soloTransferencia_()) return 0;
  if (CONFIG.transferenciaSinRecargoHasta && hoy_() <= CONFIG.transferenciaSinRecargoHasta) return 0;
  const v = config_().recargoTransferenciaPct;
  return v !== undefined && v !== '' && isFinite(Number(v)) ? Number(v) : (CONFIG.recargoTransferenciaPct || 0);
}
/** Precio por transferencia (o por Mercado Pago si mp = true) de un monto en efectivo, redondeado a $100. */
function conRecargo_(efectivo, mp) {
  const f = (1 + recargoPct_() / 100) * (mp ? 1 + (CONFIG.mercadoPagoRecargoPct || 0) / 100 : 1);
  return Math.round(efectivo * f / 100) * 100;
}
/** Cuánto descuenta del saldo (en pesos de efectivo) un pago hecho por ese medio. */
function acreditaDe_(monto, medio, saldo, fecha) {
  if (fecha && CONFIG.recargoDesde && String(fecha).slice(0, 10) < CONFIG.recargoDesde) return Math.round(saldo > 0 && Math.abs(monto - saldo) <= 300 ? saldo : monto);
  const f = /transfer/i.test(medio) ? 1 + recargoPct_() / 100 : /mercado/i.test(medio) ? (1 + recargoPct_() / 100) * (1 + (CONFIG.mercadoPagoRecargoPct || 0) / 100) : 1;
  let base = monto / f;
  if (saldo > 0 && Math.abs(base - saldo) <= 300) base = saldo;   // redondeos: si pagó "todo", queda en cero
  return Math.round(base);
}

// ======== EVENTOS (campamento, festejo con las familias, cierre…) ========
function esEvento_(i) { return String(i.modalidad) === 'Evento' || String(i.modalidad) === 'Cargo'; }

/** Hora de salida del chico ese día según su turno (y la post-hora si la contrató); los días de salida temprana, 14 h. */
function salidaDe_(i, fecha) {
  const P = CONFIG.sedes[i.sede].precios;
  const t = P.turnos.filter(x => x.nombre === i.turno || x.id === i.turno)[0] || P.turnos[0];
  let fin = t.fin || '17:00';
  const ex = String(i.extras || '');
  if (i.grupo === 'sala23' && t.id === 'manana') fin = /post-hora/i.test(ex) ? '13:00' : '12:00';
  else if (t.id === 'manana' && /post-hora/i.test(ex)) fin = '14:00';
  const temprana = (CONFIG.salidaTemprana || {})[fecha];
  return temprana && temprana < fin ? temprana : fin;
}
/** Reglamento: pasados 15 minutos de la salida se cobra la post-hora (un cargo por chico y por día). */
function cargoRetiroTarde_(sede, fecha, chicoId, horaRetiro) {
  if (!CONFIG.cobrarRetiroTarde) return;
  const i = filas_('Inscripciones').filter(x => x.chicoId === chicoId && x.sede === sede && x.estado !== 'Cancelada' && !esEvento_(x) && diasInsc_(x).indexOf(fecha) >= 0)[0];
  if (!i) return;
  const fin = salidaDe_(i, fecha), h = String(horaRetiro).split(':').map(Number), f = fin.split(':').map(Number);
  if (h[0] * 60 + h[1] <= f[0] * 60 + f[1] + CONFIG.toleranciaRetiroMin) return;
  if (filas_('Inscripciones').some(x => x.origen === 'cargo:retiro:' + fecha && x.chicoId === chicoId)) return;
  const post = CONFIG.sedes[sede].precios.extras.filter(e => e.id === 'posthora')[0] || { precioDia: 0 };
  agregar_('Inscripciones', { id: 'K' + uid_(), creado: new Date(), familiaId: i.familiaId, chicoId, chico: i.chico, sede, grupo: i.grupo, modalidad: 'Cargo',
    turno: 'Post-hora por retiro fuera de horario', extras: '', dias: fecha, cantDias: 1, fechaInicio: fecha, fechaFin: fecha, subtotal: post.precioDia, descuento: 0,
    total: post.precioDia, pagado: 0, saldo: post.precioDia, estado: post.precioDia ? 'Pendiente' : 'Pagada', avisoRenovacion: '', avisoDeuda: '', origen: 'cargo:retiro:' + fecha,
    notas: 'Retiró ' + horaRetiro + ' h; la salida era ' + fin + ' h (+' + CONFIG.toleranciaRetiroMin + ' min de tolerancia)' });
}

// ======== APTO FÍSICO (reglamento: nadie empieza sin el apto entregado) ========
function accSubirApto_(d, sesion) {
  const fam = familiaDe_(sesion);
  const c = filas_('Chicos').filter(x => x.id === d.chicoId && x.familiaId === fam.id)[0];
  if (!c) throw new Error('No encontramos a ese chico.');
  if (!d.b64) throw new Error('Adjuntá la foto o el PDF del apto físico.');
  const tipo = /pdf/.test(d.tipo || '') ? 'application/pdf' : 'image/jpeg';
  const props = PropertiesService.getScriptProperties();
  let raiz;
  try { raiz = props.getProperty('CARPETA_APTOS') && DriveApp.getFolderById(props.getProperty('CARPETA_APTOS')); } catch (e) { raiz = null; }
  if (!raiz) { raiz = DriveApp.createFolder('Escuela de Verano — Aptos físicos'); props.setProperty('CARPETA_APTOS', raiz.getId()); }
  const file = subcarpeta_(raiz, CONFIG.sedes[c.sede] ? CONFIG.sedes[c.sede].nombre : 'Sin sede')
    .createFile(Utilities.newBlob(Utilities.base64Decode(d.b64), tipo, 'Apto ' + c.nombre + (tipo === 'application/pdf' ? '.pdf' : '.jpg')));
  actualizar_('Chicos', c._fila, { aptoFisico: 'Para revisar', aptoArchivo: file.getUrl(), aptoFecha: new Date() });
  avisarAdmin_(c.sede, '🩺 Apto físico para revisar · ' + c.nombre, '<p>La familia de ' + esc_(c.nombre) + ' subió el apto físico.</p>' + boton_(file.getUrl(), 'Ver apto', '#16306A') +
    '<p>Marcalo como entregado desde Administración → Inicio.</p>');
  return { apto: 'Para revisar' };
}
function accAptoEstado_(d, sesion) {
  const c = filas_('Chicos').filter(x => x.id === d.chicoId)[0];
  if (!c || (sesion.s !== 'todas' && c.sede !== sesion.s)) throw new Error('No encuentro a ese chico.');
  actualizar_('Chicos', c._fila, { aptoFisico: d.estado === 'Entregado' ? 'Entregado' : '', aptoFecha: new Date() });
  return { apto: d.estado === 'Entregado' ? 'Entregado' : '' };
}
/** Chicos sin apto entregado que empiezan en los próximos días (o ya empezaron). */
function sinApto_(scope, hoy) {
  const limite = sumarDias_(hoy, CONFIG.diasAvisoApto), chicos = {}, out = [];
  filas_('Chicos').forEach(c => { chicos[c.id] = c; });
  const fams = {}; filas_('Familias').forEach(f => { fams[f.id] = f; });
  const visto = {};
  filas_('Inscripciones').forEach(i => {
    if (i.estado === 'Cancelada' || esEvento_(i) || !enSede_(scope, i.sede) || visto[i.chicoId]) return;
    const dias = diasInsc_(i).filter(x => x >= hoy).sort();
    const c = chicos[i.chicoId];
    if (!dias.length || dias[0] > limite || !c || c.aptoFisico === 'Entregado') return;
    visto[i.chicoId] = 1;
    const f = fams[i.familiaId] || {};
    out.push({ chicoId: c.id, chico: c.nombre, sede: i.sede, empieza: dias[0], estado: c.aptoFisico || 'Falta', archivo: c.aptoArchivo || '', adulto: f.adulto || '',
      wa: linkWhatsApp_(f.whatsapp, '¡Hola ' + primerNombre_(f.adulto) + '! Te recordamos que para que ' + c.nombre + ' empiece la escuela de verano necesitamos el apto físico. Lo podés subir desde la app: ' + urlCuenta_()) });
  });
  return out.sort((a, b) => a.empieza < b.empieza ? -1 : 1);
}
function recordarAptos_(hoy) {
  const fams = {}; filas_('Familias').forEach(f => { fams[f.id] = f; });
  sinApto_('todas', hoy).filter(x => x.estado === 'Falta').forEach(x => {
    const c = filas_('Chicos').filter(k => k.id === x.chicoId)[0], f = c && fams[c.familiaId];
    const ult = c && c.avisoApto instanceof Date ? diaDe_(c.avisoApto) : '';
    if (!f || !f.email || (ult && ult > sumarDias_(hoy, -3))) return;
    try {
      enviarMail_(f.email, '🩺 Falta el apto físico de ' + c.nombre, '<p>¡Hola ' + esc_(primerNombre_(f.adulto)) + '! ' + esc_(c.nombre) + ' empieza el ' + fechaLarga_(x.empieza) +
        ' y todavía no tenemos su <b>apto físico</b>. Según el reglamento, ningún chico puede empezar sin el apto entregado.</p>' +
        boton_(urlCuenta_(), 'Subir el apto desde la app', colorSede_(x.sede)), x.sede);
      actualizar_('Chicos', c._fila, { avisoApto: new Date() });
    } catch (e) { Logger.log(e); }
  });
}
function anotadosEvento_(evId) { return filas_('Inscripciones').filter(i => i.origen === 'evento:' + evId && i.estado !== 'Cancelada'); }
function eventoPublico_(e, conPlata) {
  const rows = anotadosEvento_(e.id);
  const adultos = rows.reduce((a, r) => a + (parseInt(r.extras, 10) || 0), 0);
  const cupo = Number(e.cupo) || 0;
  const out = { id: e.id, sede: e.sede, nombre: e.nombre, emoji: e.emoji, fecha: iso_(e.fecha), desde: horaTxt_(e.desde), hasta: horaTxt_(e.hasta), lugar: e.lugar,
    descripcion: e.descripcion, precioChico: Number(e.precioChico) || 0, conAdultos: esSi_(e.conAdultos), precioAdulto: Number(e.precioAdulto) || 0, cupo,
    grupos: String(e.grupos || 'todos').split(',').filter(Boolean), cierre: iso_(e.cierre), estado: e.estado || 'Abierto',
    anotados: rows.length, adultos, lugares: cupo ? Math.max(0, cupo - rows.length) : null };
  if (conPlata) {
    const fams = {}; filas_('Familias').forEach(f => { fams[f.id] = f; });
    out.facturado = rows.reduce((a, r) => a + (Number(r.total) || 0), 0);
    out.cobrado = rows.reduce((a, r) => a + (Number(r.pagado) || 0), 0);
    out.pendiente = out.facturado - out.cobrado;
    out.lista = rows.map(r => { const f = fams[r.familiaId] || {}; return { id: r.id, chico: r.chico, grupo: r.grupo, adultos: parseInt(r.extras, 10) || 0, total: Number(r.total) || 0,
      pagado: Number(r.pagado) || 0, estado: r.estado, adulto: f.adulto || '', whatsapp: f.whatsapp || '' }; });
  }
  return out;
}
function accGuardarEvento_(d, sesion) {
  const sede = sesion.s === 'todas' ? d.sede : sesion.s;
  sedeCfg_(sede);
  if (!limpio_(d.nombre)) throw new Error('Poné el nombre del evento.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.fecha || '')) throw new Error('Elegí la fecha del evento.');
  const grupos = Array.isArray(d.grupos) && d.grupos.length ? d.grupos.join(',') : 'todos';
  const datos = { sede, nombre: limpio_(d.nombre), emoji: limpio_(d.emoji) || '🎉', fecha: d.fecha, desde: limpio_(d.desde), hasta: limpio_(d.hasta), lugar: limpio_(d.lugar),
    descripcion: limpio_(d.descripcion), precioChico: Math.max(0, Math.round(Number(d.precioChico) || 0)), conAdultos: d.conAdultos ? 'Sí' : 'No',
    precioAdulto: d.conAdultos ? Math.max(0, Math.round(Number(d.precioAdulto) || 0)) : 0, cupo: Math.max(0, Math.round(Number(d.cupo) || 0)), grupos,
    cierre: /^\d{4}-\d{2}-\d{2}$/.test(d.cierre || '') ? d.cierre : '', estado: ['Abierto', 'Cerrado', 'Cancelado'].indexOf(d.estado) >= 0 ? d.estado : 'Abierto' };
  const ex = d.id && filas_('Eventos').filter(e => e.id === d.id)[0];
  if (ex) {
    if (sesion.s !== 'todas' && ex.sede !== sesion.s) throw new Error('Ese evento es de la otra sede.');
    actualizar_('Eventos', ex._fila, datos);
    return { id: ex.id };
  }
  const id = 'V' + uid_();
  agregar_('Eventos', Object.assign({ id, creado: new Date() }, datos));
  return { id };
}
/** Familias de la sede con chicos de los grupos del evento. */
function familiasDelEvento_(e) {
  const grupos = String(e.grupos || 'todos').split(',');
  const fams = {};
  filas_('Inscripciones').forEach(i => {
    if (i.sede !== e.sede || i.estado === 'Cancelada' || esEvento_(i)) return;
    if (grupos.indexOf('todos') < 0 && grupos.indexOf(i.grupo) < 0) return;
    fams[i.familiaId] = 1;
  });
  return filas_('Familias').filter(f => fams[f.id]);
}
function accAvisarEvento_(d, sesion) {
  const e = filas_('Eventos').filter(x => x.id === d.id)[0];
  if (!e || (sesion.s !== 'todas' && e.sede !== sesion.s)) throw new Error('No encuentro el evento.');
  const ev = eventoPublico_(e), fams = familiasDelEvento_(e).filter(f => f.email);
  if (!fams.length) throw new Error('Todavía no hay familias inscriptas en esos grupos.');
  if (fams.length > MailApp.getRemainingDailyQuota()) throw new Error('Hoy solo se pueden mandar ' + MailApp.getRemainingDailyQuota() + ' mails más (límite de Google).');
  fams.forEach(f => {
    try {
      enviarMail_(f.email, (ev.emoji || '🎉') + ' ' + ev.nombre + ' · ' + fechaLarga_(ev.fecha),
        '<p>¡Hola ' + esc_(primerNombre_(f.adulto)) + '!</p><h2 style="margin:6px 0">' + esc_((ev.emoji || '') + ' ' + ev.nombre) + '</h2>' +
        '<p>' + esc_(fechaLarga_(ev.fecha)) + (ev.desde ? ' · ' + esc_(ev.desde) + (ev.hasta ? ' a ' + esc_(ev.hasta) : '') + ' h' : '') + (ev.lugar ? ' · ' + esc_(ev.lugar) : '') + '</p>' +
        (ev.descripcion ? '<p>' + esc_(ev.descripcion) + '</p>' : '') +
        '<p><b>' + (ev.precioChico ? precioTxt_(ev.precioChico, ' por chico') : 'Sin costo') + '</b>' +
        (ev.conAdultos ? (ev.precioAdulto ? ' · ' + pesos_(ev.precioAdulto) + ' por adulto' : ' · los adultos no pagan') : '') + '</p>' +
        (ev.cierre ? '<p style="color:#777">Anotate hasta el ' + fechaLarga_(ev.cierre) + (ev.cupo ? '. Cupos limitados.' : '.') + '</p>' : '') +
        boton_(urlCuenta_(), 'Anotarme', colorSede_(ev.sede)), ev.sede);
    } catch (err) { Logger.log(err); }
  });
  return { enviados: fams.length };
}
function eventosFamilia_(chicos, insc, hoy) {
  const out = [];
  filas_('Eventos').forEach(e => {
    const ev = eventoPublico_(e);
    if (ev.estado === 'Cancelado' || ev.fecha < hoy) return;
    const mis = anotadosEvento_(e.id).filter(r => chicos.some(c => c.id === r.chicoId));
    const elegibles = chicos.filter(c => insc.some(i => i.chicoId === c.id && i.sede === ev.sede && i.estado !== 'Cancelada' && !esEvento_(i)) &&
      (ev.grupos.indexOf('todos') >= 0 || ev.grupos.indexOf(c.grupo) >= 0)).map(c => c.id);
    if (!elegibles.length && !mis.length) return;
    ev.elegibles = elegibles;
    ev.anotadosMios = mis.map(r => ({ chicoId: r.chicoId, inscripcionId: r.id, total: Number(r.total) || 0, pagado: Number(r.pagado) || 0, adultos: parseInt(r.extras, 10) || 0 }));
    ev.abierto = ev.estado === 'Abierto' && (!ev.cierre || hoy <= ev.cierre);
    out.push(ev);
  });
  return out.sort((a, b) => a.fecha < b.fecha ? -1 : 1);
}
function accAnotarEvento_(d, sesion) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const fam = familiaDe_(sesion), hoy = hoy_();
    const e = filas_('Eventos').filter(x => x.id === d.eventoId)[0];
    if (!e) throw new Error('No encontramos ese evento.');
    const ev = eventoPublico_(e);
    if (ev.estado !== 'Abierto' || ev.fecha < hoy || (ev.cierre && hoy > ev.cierre)) throw new Error('La inscripción a este evento ya cerró.');
    const chicos = filas_('Chicos').filter(c => c.familiaId === fam.id);
    const insc = filas_('Inscripciones').filter(i => i.familiaId === fam.id).map(inscPublica_);
    const elegibles = eventosFamilia_(chicos, insc, hoy).filter(x => x.id === ev.id).map(x => x.elegibles)[0] || [];
    const ya = anotadosEvento_(ev.id).map(r => r.chicoId);
    const sel = chicos.filter(c => (d.chicoIds || []).indexOf(c.id) >= 0 && elegibles.indexOf(c.id) >= 0 && ya.indexOf(c.id) < 0);
    if (!sel.length) throw new Error('Elegí a quién anotás.');
    if (ev.cupo && ev.anotados + sel.length > ev.cupo) throw new Error(ev.lugares ? 'Quedan solo ' + ev.lugares + ' lugares.' : 'No quedan lugares.');
    const adultos = ev.conAdultos ? Math.max(0, Math.min(10, Math.round(Number(d.adultos) || 0))) : 0;
    const items = sel.map((c, k) => {
      const total = ev.precioChico + (k === 0 ? adultos * ev.precioAdulto : 0);
      const fila = { id: 'E' + uid_(), creado: new Date(), familiaId: fam.id, chicoId: c.id, chico: c.nombre, sede: ev.sede, grupo: c.grupo, modalidad: 'Evento',
        turno: ev.nombre, extras: k === 0 && adultos ? adultos + ' adultos' : '', dias: ev.fecha, cantDias: 1, fechaInicio: ev.fecha, fechaFin: ev.fecha,
        subtotal: total, descuento: 0, total, pagado: 0, saldo: total, estado: total ? 'Pendiente' : 'Pagada', avisoRenovacion: '', avisoDeuda: '', origen: 'evento:' + ev.id, notas: '' };
      agregar_('Inscripciones', fila);
      return fila;
    });
    const total = items.reduce((a, i) => a + i.total, 0), tokenPago = tokenPago_(items.map(i => i.id));
    try {
      enviarMail_(fam.email, '✅ Anotado: ' + ev.nombre, '<p>¡Hola ' + esc_(primerNombre_(fam.adulto)) + '! Quedó anotado ' + esc_(items.map(i => i.chico).join(' y ')) +
        (adultos ? ' y ' + adultos + ' adulto' + (adultos > 1 ? 's' : '') : '') + ' en <b>' + esc_(ev.nombre) + '</b> (' + fechaLarga_(ev.fecha) + ').</p>' +
        (total ? '<p>Total: <b>' + precioTxt_(total) + '</b>.</p>' + boton_(urlPago_(tokenPago), '💳 Pagar', colorSede_(ev.sede)) : ''), ev.sede);
    } catch (err) { Logger.log(err); }
    avisarAdmin_(ev.sede, '🎉 ' + ev.nombre + ' · se anotó ' + items.map(i => i.chico).join(' y '), '<p>' + esc_(fam.adulto) + ' anotó a ' + esc_(items.map(i => i.chico).join(', ')) +
      (adultos ? ' + ' + adultos + ' adultos' : '') + '. Total ' + pesos_(total) + '.</p>');
    return { total, tokenPago, items: items.map(i => ({ id: i.id, chico: i.chico, total: i.total })) };
  } finally { lock.releaseLock(); }
}

// ======== FOTOS DEL DÍA PARA LAS FAMILIAS (19 h) ========
function tareaFotosDelDia() {
  if (!CONFIG.mailFotosDelDia) return;
  const hoy = hoy_();
  Object.keys(CONFIG.sedes).forEach(sede => {
    const url = urlCarpetaDia_(sede, hoy);
    const pubs = filas_('Publicaciones').filter(p => p.sede === sede && esSi_(p.visible) && p.fecha instanceof Date && diaDe_(p.fecha) === hoy);
    if (!url || !pubs.length) return;
    const fueron = {};
    filas_('Asistencia').forEach(a => { if (a.sede === sede && iso_(a.fecha) === hoy && (a.estado === 'presente' || a.estado === 'tarde')) fueron[a.chicoId] = a.grupo || true; });
    const chicos = {}; filas_('Chicos').forEach(c => { chicos[c.id] = c; });
    const fams = {}, gruposFam = {};
    Object.keys(fueron).forEach(id => {
      if (!chicos[id]) return;
      const f = chicos[id].familiaId;
      (fams[f] = fams[f] || []).push(chicos[id].nombre);
      (gruposFam[f] = gruposFam[f] || {})[fueron[id] === true ? chicos[id].grupo : fueron[id]] = true;
    });
    // Lo que escribieron las seños y los profes de los grupos de sus chicos (en el Drive solo están las fotos)
    const textosDe = f => pubs.filter(p => String(p.texto || '').trim() && (p.grupo === 'todos' || (gruposFam[f] || {})[p.grupo])).map(p =>
      '<div style="border-left:4px solid ' + colorSede_(sede) + ';padding:6px 12px;margin:10px 0;background:#f7f7f7;border-radius:6px"><b>' + esc_(p.grupo === 'todos' ? 'Todos los grupos' : nombreGrupo_(p.grupo)) +
      '</b> <span style="color:#777">· ' + esc_(p.profe) + '</span><div style="white-space:pre-wrap;margin-top:4px">' + esc_(String(p.texto).trim()) + '</div></div>').join('');
    filas_('Familias').filter(f => fams[f.id] && f.email).forEach(f => {
      if (MailApp.getRemainingDailyQuota() < 5) return;
      try {
        enviarMail_(f.email, '📸 Las fotos de hoy en ' + CONFIG.sedes[sede].nombre,
          '<p>¡Hola ' + esc_(primerNombre_(f.adulto)) + '! Ya están las fotos y videos de hoy de ' + esc_(fams[f.id].join(' y ')) + '.</p>' + textosDe(f.id) +
          boton_(urlCuenta_(), '📸 Ver las fotos y lo que contaron los profes', colorSede_(sede)) + boton_(url, '📁 Descargar las fotos (Drive)', '#555'), sede);
      } catch (e) { Logger.log(e); }
    });
  });
}

// ======== LOGOS ========
function logoSede_(id) {
  const fid = config_()['logo_' + id];
  return fid ? 'https://drive.google.com/thumbnail?id=' + fid + '&sz=w600' : (CONFIG.sedes[id].logo || '');
}
function accSubirLogo_(d, sesion) {
  const sede = sesion.s === 'todas' ? d.sede : sesion.s;
  sedeCfg_(sede);
  if (!d.b64) throw new Error('Elegí la imagen del logo.');
  const tipo = /png/.test(d.tipo || '') ? 'image/png' : 'image/jpeg';
  const file = carpetaFotos_().createFile(Utilities.newBlob(Utilities.base64Decode(d.b64), tipo, 'Logo ' + CONFIG.sedes[sede].nombre + (tipo === 'image/png' ? '.png' : '.jpg')));
  try { file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) { /* dominio */ }
  guardarConfig_('logo_' + sede, file.getId(), 'Logo de ' + CONFIG.sedes[sede].nombre + ' (archivo de Drive)');
  return { logo: logoSede_(sede) };
}
function accGuardarMP_(d, sesion) {
  const sede = sesion.s === 'todas' ? d.sede : sesion.s;
  sedeCfg_(sede);
  const props = PropertiesService.getScriptProperties();
  const t = String(d.token || '').trim();
  if (!t) { props.deleteProperty('MP_TOKEN_' + sede); return { mercadoPago: false }; }
  if (!/^(APP_USR|TEST)-/.test(t)) throw new Error('El Access Token de Mercado Pago empieza con APP_USR- (o TEST- para pruebas).');
  props.setProperty('MP_TOKEN_' + sede, t);
  return { mercadoPago: true };
}

// ======== AVISOS AUTOMÁTICOS ========
function tareaDiaria() {
  const hoy = hoy_();
  if (!config_().preciosActualizados) try { actualizarPreciosNuevos(false); } catch (e) { Logger.log(e); }
  if (!config_().sala23) try { moverASala23(); } catch (e) { Logger.log(e); }
  try { limpiarDuplicados(); } catch (e) { Logger.log(e); }   // anula inscripciones repetidas (mismo chico, mismos días, sin pagos)
  if (hoy <= '2026-12-31') try { respetarPromoPagadaATiempo(); } catch (e) { Logger.log(e); }   // corrección de la promo: revisa todos los días de diciembre
  const fams = {}; filas_('Familias').forEach(f => { fams[f.id] = f; });
  const todas = filas_('Inscripciones').filter(i => i.estado !== 'Cancelada');
  const ultimoDia = {};
  todas.forEach(i => { if (esEvento_(i)) return; const h = iso_(i.fechaFin); if (!ultimoDia[i.chicoId] || h > ultimoDia[i.chicoId]) ultimoDia[i.chicoId] = h; });
  const porSede = {};
  Object.keys(CONFIG.sedes).forEach(id => { porSede[id] = { vencen: [], deudas: [], sinPagar: [] }; });
  const limite = sumarDias_(hoy, CONFIG.diasAvisoRenovacion);

  todas.forEach(fila => {
    const i = inscPublica_(fila), f = fams[fila.familiaId] || {};
    i.adulto = f.adulto; i.whatsapp = f.whatsapp;
    const S = porSede[i.sede];
    if (!S) return;
    // 1) Se termina y no renovó → mail a la familia ofreciendo renovar
    if (!esEvento_(fila) && i.hasta >= hoy && i.hasta <= limite && ultimoDia[i.chicoId] === i.hasta) {
      S.vencen.push(i);
      if (!fila.avisoRenovacion && f.email) {
        try { mailRenovacion_(f, i); actualizar_('Inscripciones', fila._fila, { avisoRenovacion: new Date() }); } catch (e) { Logger.log(e); }
      }
    }
    // 2) Se le termina lo pagado (ya pasó o es en 2 días) → recordatorio cada X días. Si todavía tiene días pagos o no empezó, no se le escribe.
    if (i.saldo > 0 && i.vence && i.vence <= sumarDias_(hoy, 2)) {
      S.deudas.push(i);
      const ult = fila.avisoDeuda instanceof Date ? diaDe_(fila.avisoDeuda) : '';
      if (f.email && (!ult || ult <= sumarDias_(hoy, -CONFIG.diasEntreRecordatoriosDeuda))) {
        try { mailDeuda_(f, i); actualizar_('Inscripciones', fila._fila, { avisoDeuda: new Date() }); } catch (e) { Logger.log(e); }
      }
    }
    // 3) Inscripto hace más de 48 h sin ningún pago
    if (i.pagado === 0 && i.creado && Date.now() - i.creado > 48 * 3600000) S.sinPagar.push(i);
  });

  pasarAPrecioRegular_(hoy);
  recordarAptos_(hoy);
  const cfg = config_();
  Object.keys(porSede).forEach(id => { try { porSede[id].ctrl = control_(id, hoy); } catch (e) { Logger.log(e); } });
  const partes = Object.keys(porSede).map(id => resumenSedeHtml_(id, porSede[id], hoy));
  Object.keys(porSede).forEach((id, n) => {
    const S = porSede[id];
    if (!S.vencen.length && !S.deudas.length && !S.sinPagar.length && !(S.ctrl && S.ctrl.alertas)) return;
    if (cfg['email_' + id]) enviarMail_(cfg['email_' + id], '☀️ ' + CONFIG.sedes[id].nombre + ' · resumen del ' + fechaCorta_(hoy), partes[n], id);
  });
  if (cfg.emailGeneral && Object.keys(porSede).some(id => porSede[id].vencen.length || porSede[id].deudas.length || porSede[id].sinPagar.length || (porSede[id].ctrl && porSede[id].ctrl.alertas))) {
    enviarMail_(cfg.emailGeneral, '☀️ Escuela de verano · resumen del ' + fechaCorta_(hoy), partes.join('<hr>'), '');
  }
}

function resumenSedeHtml_(id, S, hoy) {
  const fila = (i, wa, extra) => '<tr><td style="padding:6px 8px 6px 0"><b>' + esc_(i.chico) + '</b><br><span style="color:#777">' + esc_(i.adulto || '') + '</span></td>' +
    '<td style="padding:6px 8px">' + extra + '</td><td><a href="' + esc_(wa) + '" style="background:#25D366;color:#fff;padding:6px 10px;border-radius:8px;text-decoration:none">WhatsApp</a></td></tr>';
  const tabla = (titulo, lista, f) => lista.length ? '<h3 style="margin:18px 0 6px">' + titulo + ' (' + lista.length + ')</h3><table style="border-collapse:collapse;font-size:14px">' + lista.map(f).join('') + '</table>' : '';
  const C = S.ctrl, lin = (n, txt) => n ? '<li>' + txt + '</li>' : '';
  const ctrl = C && C.alertas ? '<div style="border:2px solid #C0392B;border-radius:12px;padding:10px 14px;margin:12px 0"><h3 style="margin:0 0 6px;color:#C0392B">🧾 Control de cuentas: ' + C.alertas + ' cosas sin resolver</h3><ul style="margin:0;padding-left:18px;font-size:14px">' +
    lin(C.deudores.length, '<b>' + C.deudores.length + '</b> deben días que ya pasaron (' + pesos_(C.totales.deuda) + ')') +
    lin(C.sinPagarDia.length, '<b>' + C.sinPagarDia.length + '</b> chicos vinieron días que no están pagados (' + C.totales.diasSinPagar + ' días)') +
    lin(C.comprobantes.length, '<b>' + C.comprobantes.length + '</b> comprobantes sin revisar (' + pesos_(C.totales.comprobantes) + ')') +
    lin(C.transferencias.length, '<b>' + C.transferencias.length + '</b> transferencias sin confirmar en el banco (' + pesos_(C.totales.transferencias) + ')') +
    lin(C.caja.length, '<b>' + C.caja.length + '</b> días de efectivo sin cerrar la caja (' + pesos_(C.totales.cajaSinCerrar) + ')') +
    lin(C.inconsistencias.length, '<b>' + C.inconsistencias.length + '</b> números que no cierran') +
    '</ul><p style="margin:8px 0 0">' + boton_(urlApp_() + '?p=admin', 'Abrir el control', '#C0392B') + '</p></div>' : '';
  return '<h2 style="color:' + CONFIG.sedes[id].color + ';margin:0">' + esc_(CONFIG.sedes[id].nombre) + '</h2>' + ctrl +
    tabla('🔁 Se les termina y no renovaron', S.vencen, i => fila(i, linkWhatsApp_(i.whatsapp, mensajeRenovacion_(i)), 'último día ' + fechaCorta_(i.hasta))) +
    tabla('💸 Deben', S.deudas, i => fila(i, linkWhatsApp_(i.whatsapp, mensajeDeuda_(i)), pesos_(i.saldo) + (i.desde <= hoy ? ' · ya empezó' : ' · empieza ' + fechaCorta_(i.desde)))) +
    tabla('⏳ Inscriptos hace +48 h sin seña', S.sinPagar, i => fila(i, linkWhatsApp_(i.whatsapp, mensajeDeuda_(i)), pesos_(i.total)));
}

function tareaSemanal() {
  const proximo = sumarDias_(lunes_(hoy_()), 7);
  const tem = {}; filas_('Tematicas').forEach(t => { if (iso_(t.semana) === proximo) tem[t.sede] = t; });
  const fams = {}; filas_('Familias').forEach(f => { fams[f.id] = f; });
  const envios = {};
  filas_('Inscripciones').forEach(i => {
    if (i.estado === 'Cancelada' || !tem[i.sede] || esEvento_(i)) return;
    const dias = diasInsc_(i);
    if (!dias.some(d => d >= proximo && d <= sumarDias_(proximo, 4))) return;
    const f = fams[i.familiaId];
    if (!f || !f.email) return;
    const k = f.email + '|' + i.sede;
    envios[k] = envios[k] || { f, sede: i.sede, chicos: [] };
    envios[k].chicos.push(i.chico);
  });
  Object.keys(envios).forEach(k => {
    const e = envios[k], t = tem[e.sede];
    const crono = filas_('Cronograma').filter(c => c.sede === e.sede && iso_(c.semana) === proximo).map(cronoPublico_);
    try {
      enviarMail_(e.f.email, (t.emoji || '☀️') + ' La semana que viene: ' + t.titulo,
        '<p>¡Hola ' + esc_(primerNombre_(e.f.adulto)) + '! La semana que viene ' + esc_(e.chicos.join(' y ')) + ' ' + (e.chicos.length > 1 ? 'viven' : 'vive') + ' la temática:</p>' +
        '<h2 style="margin:6px 0">' + esc_((t.emoji || '') + ' ' + t.titulo) + '</h2><p>' + esc_(t.descripcion) + '</p>' +
        (crono.length ? '<p><b>Lo que viene:</b></p><ul>' + crono.slice(0, 12).map(c => '<li>' + esc_((c.dia === 'todos' ? 'Todos los días' : c.dia) + ' ' + (c.hora || '') + ' · ' + c.actividad) + '</li>').join('') + '</ul>' : '') +
        boton_(urlCuenta_(), 'Ver cronograma y fotos', colorSede_(e.sede)), e.sede);
    } catch (err) { Logger.log(err); }
  });
}

// ======== MAILS ========
function mensajeRenovacion_(i) {
  const s = CONFIG.sedes[i.sede];
  const pct = s.precios.descuentoRenovacion;
  return '¡Hola ' + primerNombre_(i.adulto) + '! ☀️ Te escribimos de la escuela de verano de ' + s.nombre + '. A ' + i.chico +
    ' le ' + (i.restantes === 1 ? 'queda 1 día' : 'quedan ' + i.restantes + ' días') + ' (hasta el ' + fechaCorta_(i.hasta) + '). ¿Querés que siga? ' +
    (pct ? 'Renovando antes de que termine tenés ' + pct + '% de descuento. ' : '') + 'Lo podés hacer desde ' + urlCuenta_();
}
function mensajeDeuda_(i) {
  return '¡Hola ' + primerNombre_(i.adulto) + '! Te escribimos de la escuela de verano de ' + CONFIG.sedes[i.sede].nombre + '. Te recordamos que queda un saldo de ' +
    precioTxt_(i.saldo) + ' de ' + i.chico + '. ' + datosPagoTexto_(i.sede).replace(/\n/g, ' · ') + '. ¡Gracias!';
}

function mailInscripcion_(fam, res, sede) {
  const filas = res.items.map(i => '<tr><td style="padding:4px 12px 4px 0">' + esc_(i.chico) + ' <span style="color:#777">(' + esc_(nombreGrupo_(i.grupo)) + ')</span></td><td><b>' + pesos_(i.total) + '</b></td></tr>').join('');
  enviarMail_(fam.email, '☀️ Recibimos la inscripción · ' + res.items.map(i => i.chico).join(' y '),
    '<p>¡Hola ' + esc_(primerNombre_(fam.adulto)) + '! Recibimos la inscripción a la escuela de verano de <b>' + esc_(sede.nombre) + '</b>.</p>' +
    '<p>' + esc_(res.detalle) + '<br>Del ' + fechaLarga_(res.desde) + ' al ' + fechaLarga_(res.hasta) + '</p>' +
    '<table style="border-collapse:collapse;margin:10px 0">' + filas + '<tr><td style="padding-top:8px">Total' + (recargoPct_() ? ' en efectivo' : '') + '</td><td style="padding-top:8px"><b>' + pesos_(res.total) + '</b></td></tr>' +
    (recargoPct_() ? '<tr><td style="color:#777">Por transferencia o Mercado Pago</td><td style="color:#777">' + pesos_(conRecargo_(res.total)) + '</td></tr>' : '') + '</table>' +
    '<p>⏳ <b>La inscripción se confirma con la seña.</b> Para reservar el lugar necesitamos <b>' + precioTxt_(res.sena) + '</b>.' + (soloTransferencia_() ? ' Hasta el ' + fechaLarga_(sumarDias_(CONFIG.efectivoDesde, -1)) + ' cobramos solo por transferencia.' : '') + '</p>' +
    boton_(urlPago_(res.tokenPago), '💳 Pagar la seña' + (tokenMP_(sede.id) ? ' (Mercado Pago o transferencia)' : ''), sede.color) +
    '<pre style="font-family:inherit;background:#F4EFE3;padding:12px;border-radius:8px">' + esc_(datosPagoTexto_(sede.id)) + '</pre>' +
    '<p style="color:#555">Si pagás por transferencia, subí el comprobante desde el mismo link y la administración lo confirma.</p>' +
    '<p>Desde <b>Mi cuenta</b> vas a ver las fotos del día, la asistencia, el cronograma y el saldo. Entrás con este mail.</p>' +
    boton_(urlCuenta_(), 'Entrar a mi cuenta', sede.color), sede.id);
}
function mailAdminInscripcion_(fam, res, sede) {
  return (res.sobrecupo && res.sobrecupo.length ? '<p style="background:#FFF0CC;padding:10px;border-radius:8px">⚠️ <b>' + res.sobrecupo.map(a => esc_(a.nombre) + ' (' + esc_(nombreGrupo_(a.grupo)) + ')').join(', ') +
    '</b> entró con el grupo lleno (más de ' + sede.cupoPorGrupo + ' chicos). Abrí otro grupo desde Administración → Inicio.</p>' : '') + '<p><b>' + esc_(fam.adulto) + '</b> · ' + esc_(fam.whatsapp) + ' · ' + esc_(fam.email) + '</p>' +
    '<p>' + res.items.map(i => esc_(i.chico) + ' (' + esc_(nombreGrupo_(i.grupo)) + ') · ' + pesos_(i.total)).join('<br>') + '</p>' +
    '<p>' + esc_(res.detalle) + ' · ' + fechaCorta_(res.desde) + ' al ' + fechaCorta_(res.hasta) + '<br>Total ' + pesos_(res.total) + ' · Seña ' + pesos_(res.sena) + '</p>' +
    boton_(linkWhatsApp_(fam.whatsapp, '¡Hola ' + primerNombre_(fam.adulto) + '! Recibimos la inscripción de ' + res.items.map(i => i.chico).join(' y ') +
      ' a la escuela de verano de ' + sede.nombre + ' ☀️. Para reservar el lugar, la seña es de ' + pesos_(res.sena) + '. ' + datosPagoTexto_(sede.id).replace(/\n/g, ' · ')), '💬 Escribirle por WhatsApp', '#25D366');
}
function mailRenovacion_(f, i) {
  const s = CONFIG.sedes[i.sede];
  const prox = semanas_(i.sede).filter(w => w.desde > i.hasta)[0];
  const tem = prox && filas_('Tematicas').filter(t => t.sede === i.sede && iso_(t.semana) === prox.id)[0];
  enviarMail_(f.email, '⏳ A ' + i.chico + ' se le termina la escuela de verano',
    '<p>¡Hola ' + esc_(primerNombre_(f.adulto)) + '! A <b>' + esc_(i.chico) + '</b> le ' + (i.restantes === 1 ? 'queda <b>1 día</b>' : 'quedan <b>' + i.restantes + ' días</b>') +
    ' en ' + esc_(s.nombre) + ' (hasta el ' + fechaLarga_(i.hasta) + ').</p>' +
    (tem ? '<p>La semana que viene la temática es <b>' + esc_((tem.emoji || '') + ' ' + tem.titulo) + '</b>: ' + esc_(tem.descripcion) + '</p>' : '') +
    (s.precios.descuentoRenovacion ? '<p style="background:' + s.acento + ';padding:10px 12px;border-radius:8px"><b>Renovando antes de que termine tenés ' + s.precios.descuentoRenovacion + '% de descuento.</b></p>' : '') +
    boton_(urlCuenta_() + '#renovar', '🔁 Renovar en 1 minuto', s.color) +
    boton_(linkWhatsApp_(s.whatsapp, '¡Hola! Quiero renovar la escuela de verano de ' + i.chico + '.'), '💬 Consultar por WhatsApp', '#25D366'), i.sede);
}
function mailDeuda_(f, i) {
  enviarMail_(f.email, '💳 Saldo pendiente · escuela de verano de ' + i.chico,
    '<p>¡Hola ' + esc_(primerNombre_(f.adulto)) + '! Te recordamos que queda un saldo de <b>' + precioTxt_(i.saldo) + '</b> de ' + (esEvento_(i) ? esc_(i.turno) + ' · ' : 'la escuela de verano de ') + esc_(i.chico) + '.</p>' +
    boton_(urlPago_(tokenPago_([i.id])), '💳 Pagar ahora', colorSede_(i.sede)) +
    '<pre style="font-family:inherit;background:#F4EFE3;padding:12px;border-radius:8px">' + esc_(datosPagoTexto_(i.sede)) + '</pre>' +
    '<p style="color:#777">Si ya pagaste, ignorá este mail: puede tardar un día en impactar.</p>', i.sede);
}
function avisarAdmin_(sede, asunto, html) {
  const cfg = config_();
  const destinos = [cfg['email_' + sede], cfg.emailGeneral].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i);
  destinos.forEach(e => { try { enviarMail_(e, asunto, html, sede); } catch (err) { Logger.log(err); } });
}
function enviarMail_(to, asunto, html, sede) {
  MailApp.sendEmail({ to, subject: asunto, name: CONFIG.marca + (sede && CONFIG.sedes[sede] ? ' · ' + CONFIG.sedes[sede].nombre : ''), htmlBody: marcoMail_(sede, html) });
  agregar_('Avisos', { fecha: new Date(), tipo: 'mail', sede: sede || '', destino: to, referencia: '', detalle: asunto });
}
function marcoMail_(sede, cuerpo) {
  const s = CONFIG.sedes[sede];
  return '<div style="font-family:Arial,sans-serif;font-size:15px;color:#222;max-width:580px">' +
    '<div style="background:' + (s ? s.color : '#2F4A38') + ';color:#fff;padding:14px 18px;border-radius:12px 12px 0 0;font-size:18px"><b>☀️ ' + esc_(CONFIG.marca) + '</b>' +
    (s ? ' · ' + esc_(s.nombre) : '') + '</div><div style="padding:16px 18px;border:1px solid #eee;border-top:0;border-radius:0 0 12px 12px">' + cuerpo +
    (s && s.whatsapp ? '<p style="margin:18px 0 0;padding-top:12px;border-top:1px solid #eee;font-size:13px;color:#555">¿Dudas o consultas? Escribile a la <b>administración de ' + esc_(s.nombre) + '</b> por WhatsApp: ' +
      '<a href="' + esc_(linkWhatsApp_(s.whatsapp, '¡Hola! Tengo una consulta por la escuela de verano.')) + '" style="color:#128C7E;font-weight:bold">' + esc_(s.telefono || s.whatsapp) + '</a></p>' : '') + '</div></div>';
}
function boton_(url, texto, color) {
  return '<p><a href="' + esc_(url) + '" style="display:inline-block;background:' + color + ';color:#fff;text-decoration:none;padding:12px 18px;border-radius:10px;font-weight:bold">' + esc_(texto) + '</a></p>';
}
function datosPagoTexto_(sedeId) {
  const p = CONFIG.sedes[sedeId].pago;
  if (!p.alias && !p.cbu) return 'Te pasamos los datos para transferir por WhatsApp.';
  return ['Alias: ' + p.alias, p.cbu ? 'CBU/CVU: ' + p.cbu : '', p.banco ? 'Banco: ' + p.banco : '', p.titular ? 'Titular: ' + p.titular : ''].filter(Boolean).join('\n');
}
/** Link público de la app (el de github.io si está configurado). */
function urlApp_() { return CONFIG.urlPublica || ScriptApp.getService().getUrl(); }
function urlCuenta_() { return urlApp_() + '?p=cuenta'; }
function urlPago_(t) { return urlApp_() + '?p=pagar&t=' + encodeURIComponent(t); }
function tokenPago_(ids) { return firmar_({ r: 'pago', i: ids, x: Date.now() + 120 * 86400000 }); }
function colorSede_(s) { return CONFIG.sedes[s] ? CONFIG.sedes[s].color : '#2F4A38'; }
function nombreGrupo_(id) { const g = todosGrupos_().filter(x => x.id === id)[0]; return g ? g.emoji + ' ' + g.nombre : id; }

// ======== PLANILLA ========
const MEMO_ = {};
function hoja_(nombre) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(nombre);
  if (!sh) sh = ss.insertSheet(nombre);
  if (sh.getLastRow() === 0) {
    sh.appendRow(HOJAS[nombre]);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, HOJAS[nombre].length).setFontWeight('bold').setBackground('#2F4A38').setFontColor('#F4EFE3');
    (COLS_TEXTO[nombre] || []).forEach(c => sh.getRange(2, HOJAS[nombre].indexOf(c) + 1, sh.getMaxRows() - 1, 1).setNumberFormat('@'));
  } else if (!MEMO_['_ok_' + nombre]) {
    const actuales = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
    const faltan = HOJAS[nombre].filter(c => actuales.indexOf(c) < 0);
    if (faltan.length) sh.getRange(1, actuales.length + 1, 1, faltan.length).setValues([faltan]);
  }
  MEMO_['_ok_' + nombre] = true;
  return sh;
}
function encab_(sh) { return sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0]; }
function filas_(nombre) {
  if (MEMO_[nombre]) return MEMO_[nombre];
  const sh = hoja_(nombre), last = sh.getLastRow();
  if (last < 2) return (MEMO_[nombre] = []);
  const vals = sh.getRange(1, 1, last, sh.getLastColumn()).getValues(), h = vals[0];
  MEMO_[nombre] = vals.slice(1).map((r, i) => {
    const o = { _fila: i + 2 };
    h.forEach((k, j) => { o[k] = r[j]; });
    if (typeof o.id === 'number') o.id = String(o.id);   // códigos viejos que la planilla guardó como número
    return o;
  }).filter(o => o[h[0]] !== '');
  return MEMO_[nombre];
}
function agregar_(nombre, obj) {
  const sh = hoja_(nombre);
  sh.appendRow(encab_(sh).map(k => celda_(obj[k])));
  delete MEMO_[nombre];
}
function actualizar_(nombre, fila, patch) {
  const sh = hoja_(nombre), h = encab_(sh);
  Object.keys(patch).forEach(k => { const j = h.indexOf(k); if (j >= 0) sh.getRange(fila, j + 1).setValue(celda_(patch[k])); });
  delete MEMO_[nombre];
}
function celda_(v) {
  if (v === undefined || v === null) return '';
  if (typeof v === 'string' && /^(=|[+\-@](?![\d.\s]))/.test(v)) return "'" + v;   // evita fórmulas inyectadas (deja pasar números como -31.36)
  return v;
}
function config_() {
  const out = {};
  filas_('Config').forEach(r => { out[r.clave] = r.valor; });
  return out;
}
function guardarConfig_(clave, valor, desc) {
  const f = filas_('Config').filter(r => r.clave === clave)[0];
  if (f) actualizar_('Config', f._fila, { valor: String(valor) });
  else agregar_('Config', { clave, valor: String(valor), descripcion: desc || '' });
}
function geo_(id) {
  const cfg = config_(), s = CONFIG.sedes[id];
  const num = v => Number(String(v).replace(/^'/, '').replace(',', '.'));
  const lat = cfg['lat_' + id] !== undefined && cfg['lat_' + id] !== '' ? num(cfg['lat_' + id]) : s.lat;
  const lng = cfg['lng_' + id] !== undefined && cfg['lng_' + id] !== '' ? num(cfg['lng_' + id]) : s.lng;
  return { lat: lat || null, lng: lng || null, radio: Number(cfg['radio_' + id]) || s.radio || 150 };
}

/** Una sola vez: los chicos de 3 años que estaban en Pollitos pasan a la Sala de 2 y 3 (también en sus inscripciones). */
function moverASala23() {
  const mov = {};
  filas_('Chicos').forEach(c => {
    const sede = CONFIG.sedes[c.sede]; if (!sede || c.grupo !== 'pollitos' || !c.nacimiento) return;
    if (edadEn_(iso_(c.nacimiento), sede.inicio) <= 3) { actualizar_('Chicos', c._fila, { grupo: 'sala23' }); mov[c.id] = c.nombre; }
  });
  filas_('Inscripciones').forEach(i => { if (mov[i.chicoId] && i.grupo === 'pollitos') actualizar_('Inscripciones', i._fila, { grupo: 'sala23' }); });
  guardarConfig_('sala23', hoy_(), 'Día en que los chicos de 3 años pasaron de Pollitos a la Sala de 2 y 3');
  Logger.log('Pasaron a la Sala de 2 y 3: ' + Object.values(mov).join(', '));
  return Object.values(mov);
}

// ======== UTILIDADES ========
function sedeCfg_(id) { const s = CONFIG.sedes[id]; if (!s) throw new Error('Elegí una sede.'); return s; }
function grupoPorEdad_(nac, ref) {
  const e = edadEn_(nac, ref);
  return CONFIG.grupos.filter(g => e >= g.edadMin && e <= g.edadMax)[0] || (e < CONFIG.grupos[0].edadMin ? CONFIG.grupos[0] : CONFIG.grupos[CONFIG.grupos.length - 1]);
}
function edadEn_(nac, ref) {
  const n = String(nac).slice(0, 10), r = String(ref).slice(0, 10);
  let e = Number(r.slice(0, 4)) - Number(n.slice(0, 4));
  if (r.slice(5) < n.slice(5)) e--;
  return e;
}
function hoy_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }
function diaDe_(f) { return Utilities.formatDate(f, TZ, 'yyyy-MM-dd'); }
function iso_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, TZ, 'yyyy-MM-dd');
  return String(v || '').slice(0, 10);
}
function horaTxt_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, TZ, 'HH:mm');
  return String(v || '');
}
function fechaDe_(iso) { return new Date(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)), 12); }
function sumarDias_(iso, n) { const f = fechaDe_(iso); f.setDate(f.getDate() + n); return Utilities.formatDate(f, TZ, 'yyyy-MM-dd'); }
function lunes_(iso) { const f = fechaDe_(iso_(iso)); const dow = (f.getDay() + 6) % 7; return sumarDias_(iso_(iso), -dow); }
function parseLocal_(fecha, hora) {
  const h = String(hora || '09:00').split(':');
  const f = fechaDe_(fecha); f.setHours(Number(h[0]) || 0, Number(h[1]) || 0, 0, 0);
  return f;
}
function fechaCorta_(iso) { return String(iso).slice(8, 10) + '/' + String(iso).slice(5, 7); }
function fechaLarga_(iso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(iso))) return String(iso || '');
  const dias = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const f = fechaDe_(iso);
  return dias[f.getDay()] + ' ' + f.getDate() + ' de ' + meses[f.getMonth()];
}
function distanciaM_(lat1, lng1, lat2, lng2) {
  const R = 6371000, rad = x => x * Math.PI / 180;
  const a = Math.sin(rad(lat2 - lat1) / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lng2 - lng1) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}
function formatoDist_(m) { return m >= 1000 ? (m / 1000).toFixed(1).replace('.', ',') + ' km' : m + ' m'; }
function pesos_(n) { return '$' + Math.round(Number(n) || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
function uid_() {
  // Un código como 638812E5 o 10793236 la planilla lo convierte en número y después no se encuentra: se descarta
  let id;
  do { id = Utilities.getUuid().replace(/-/g, '').slice(0, 8).toUpperCase(); } while (/^[0-9]*E?[0-9]*$/.test(id));
  return id;
}
function limpio_(v) { return String(v === undefined || v === null ? '' : v).trim().slice(0, 1000); }
function normEmail_(v) { return String(v || '').trim().toLowerCase(); }
function normNombre_(v) { return String(v || '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' '); }
function primerNombre_(v) { return String(v || '').trim().split(' ')[0]; }
function esSi_(v) { return v === true || /^(s[ií]|si|true|1|x)$/i.test(String(v).trim()); }
function normalizarWhatsApp_(tel) {
  let n = String(tel || '').replace(/\D/g, '');
  if (n.indexOf('00') === 0) n = n.slice(2);
  if (n.indexOf('54') === 0) n = n.slice(2);
  if (n.indexOf('9') === 0 && n.length === 11) n = n.slice(1);
  if (n.indexOf('0') === 0) n = n.slice(1);
  if (n.length === 12) [2, 3, 4].some(a => { if (n.substr(a, 2) === '15') { n = n.slice(0, a) + n.slice(a + 2); return true; } return false; });
  return n.length === 10 ? '549' + n : String(tel || '').replace(/\D/g, '');
}
function linkWhatsApp_(tel, texto) { return 'https://wa.me/' + normalizarWhatsApp_(tel) + '?text=' + encodeURIComponent(texto || ''); }
function esc_(s) {
  return String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}


// ======== DOCUMENTACIÓN DEL EQUIPO (para la municipalidad) ========
function tiposDocs_(p) { const r = rolDe_(p); return CONFIG.docsEquipo.filter(t => !t.roles || t.roles.indexOf(r) >= 0); }
/** Estado de cada documento de una persona: Falta, Para revisar, Aprobado o Rechazado (manda el último archivo). */
function docsDe_(p, filas) {
  const mias = (filas || filas_('DocsEquipo')).filter(x => x.profeId === p.id && x.estado !== 'Borrado');
  const tipos = tiposDocs_(p).map(t => {
    const arch = mias.filter(x => x.tipo === t.id).sort((a, b) => new Date(a.fecha) - new Date(b.fecha))
      .map(x => ({ id: x.id, url: x.archivo, fecha: Utilities.formatDate(new Date(x.fecha), TZ, 'dd/MM'), estado: x.estado, nota: x.nota || '', dato: datoTxt_(x.dato) }));
    const ult = arch[arch.length - 1];
    const estado = !arch.length ? 'Falta' : arch.some(a => a.estado === 'Para revisar') ? 'Para revisar' : ult.estado;
    const conDato = arch.filter(a => a.dato && a.estado !== 'Rechazado');
    return { id: t.id, nombre: t.nombre, ayuda: t.ayuda, link: t.link || '', pideDato: t.dato || '', opcional: !!t.opcional, estado,
      dato: conDato.length ? conDato[conDato.length - 1].dato : '', nota: ult && ult.estado === 'Rechazado' ? ult.nota : '', archivos: arch };
  });
  return { tipos, faltan: tipos.filter(t => !t.opcional && (t.estado === 'Falta' || t.estado === 'Rechazado')).length };
}
/** La planilla convierte "11/12/2026" en fecha: se devuelve como texto (google.script.run no puede mandar fechas y la respuesta llega vacía). */
function datoTxt_(v) { return v instanceof Date ? Utilities.formatDate(v, TZ, 'dd/MM/yyyy') : (v == null ? '' : String(v)); }
function resumenDocs_(p, filas) {
  const d = docsDe_(p, filas), req = d.tipos.filter(t => !t.opcional);
  return { total: req.length, aprobados: req.filter(t => t.estado === 'Aprobado').length, revisar: d.tipos.filter(t => t.estado === 'Para revisar').length, faltan: d.faltan };
}
function carpetaDocsEquipo_() {
  const props = PropertiesService.getScriptProperties();
  let raiz;
  try { raiz = props.getProperty('CARPETA_DOCS_EQUIPO') && DriveApp.getFolderById(props.getProperty('CARPETA_DOCS_EQUIPO')); } catch (e) { raiz = null; }
  if (!raiz) { raiz = DriveApp.createFolder('Escuela de Verano — Documentación del equipo'); props.setProperty('CARPETA_DOCS_EQUIPO', raiz.getId()); }
  return raiz;
}
function accSubirDocEquipo_(d, sesion) {
  const p = profeDe_(sesion);
  const t = tiposDocs_(p).filter(x => x.id === d.doc)[0];
  if (!t) throw new Error('Ese documento no está en tu lista.');
  if (!d.b64) throw new Error('Elegí la foto o el PDF.');
  if (t.dato && !limpio_(d.dato) && (!d.parte || d.parte === 1)) throw new Error('Completá: ' + t.dato + '.');
  const pdf = /pdf/.test(d.tipo || '');
  const carpeta = subcarpeta_(carpetaDocsEquipo_(), limpio_(p.nombre) || p.id);
  const nombre = t.nombre.split(' (')[0] + ' - ' + p.nombre + (d.parte ? ' (' + d.parte + ')' : '') + (pdf ? '.pdf' : '.jpg');
  const file = carpeta.createFile(Utilities.newBlob(Utilities.base64Decode(d.b64), pdf ? 'application/pdf' : 'image/jpeg', nombre));
  agregar_('DocsEquipo', { id: 'D' + uid_(), fecha: new Date(), profeId: p.id, nombre: p.nombre, sede: p.sede, tipo: t.id, archivo: file.getUrl(), dato: limpio_(d.dato), estado: 'Para revisar', revisadoPor: '', nota: '' });
  if (!d.parte || d.parte === 1) avisarAdmin_(CONFIG.sedes[p.sede] ? p.sede : 'aldea', '📄 Documento del equipo · ' + p.nombre, '<p><b>' + esc_(p.nombre) + '</b> subió: ' + esc_(t.nombre) + '.</p>' +
    boton_(file.getUrl(), 'Ver documento', '#16306A') + '<p>Revisalo desde Administración → Equipo → Documentos.</p>');
  return docsDe_(p);
}
function accDocsEquipo_(d, sesion) {
  const filas = filas_('DocsEquipo');
  const lista = filas_('Profes').filter(p => esSi_(p.activo) && (sesion.s === 'todas' || enSede_(sesion.s, p.sede)) && (!d.profeId || p.id === d.profeId))
    .map(p => Object.assign({ id: p.id, nombre: p.nombre, rol: rolDe_(p), whatsapp: p.whatsapp }, docsDe_(p, filas)));
  return { personas: lista, nomina: nominaMuni_(lista, sesion), carpeta: carpetaDocsEquipo_().getUrl(), urlEquipo: urlApp_() + '?p=profes' };
}
/** Nómina del personal como la pide la muni: una fila por persona, con días y horarios concretos (sale de los turnos cargados). */
function nominaMuni_(lista, sesion) {
  const turnos = filas_('Turnos'), DN = { lun: 'Lunes', mar: 'Martes', mie: 'Miércoles', jue: 'Jueves', vie: 'Viernes' };
  const dato = (p, id) => { const t = p.tipos.filter(x => x.id === id)[0]; return t ? t.dato : ''; };
  return lista.map(p => {
    const ts = turnos.filter(t => t.personaId === p.id);
    const dias = {}; ts.forEach(t => String(t.dias || '').split(',').forEach(x => { if (DN[x.trim()]) dias[x.trim()] = 1; }));
    const horarios = ts.map(t => horaTxt_(t.desde) + ' a ' + horaTxt_(t.hasta) + ' h').filter((h, i, a) => a.indexOf(h) === i);
    const ens = ['profe', 'coordinador', 'guardavidas'].indexOf(p.rol) >= 0;
    return {
      nombre: p.nombre, titulacion: ens ? dato(p, 'titulo') || (p.rol === 'guardavidas' ? 'Guardavidas' : '') : '',
      rcp: dato(p, 'rcp'), carnetGV: p.rol === 'guardavidas' ? dato(p, 'guardavidas') : '',
      actividad: (ROLES[p.rol] || ROLES.profe).nombre, dias: DIAS_SEM.filter(x => dias[x]).map(x => DN[x]).join(', '), horarios: horarios.join(' / ')
    };
  });
}
function accRevisarDocEquipo_(d, sesion) {
  const x = filas_('DocsEquipo').filter(r => r.id === d.id)[0];
  if (!x) throw new Error('No encuentro ese documento.');
  if (sesion.s !== 'todas' && x.sede !== sesion.s && x.sede !== 'ambas') throw new Error('Es de la otra sede.');
  const estado = { Aprobado: 'Aprobado', Rechazado: 'Rechazado', Borrado: 'Borrado' }[d.estado];
  if (!estado) throw new Error('Estado inválido.');
  actualizar_('DocsEquipo', x._fila, { estado, revisadoPor: sesion.quien || 'Administración', nota: limpio_(d.nota) });
  if (estado === 'Rechazado') {
    const p = filas_('Profes').filter(r => r.id === x.profeId)[0];
    const t = CONFIG.docsEquipo.filter(r => r.id === x.tipo)[0];
    if (p && p.email) try { enviarMail_(p.email, '📄 Hay que volver a subir un documento', '<p>¡Hola ' + esc_(primerNombre_(p.nombre)) + '! Necesitamos que vuelvas a subir: <b>' + esc_(t ? t.nombre : x.tipo) + '</b>.</p>' +
      (d.nota ? '<p>Motivo: ' + esc_(d.nota) + '</p>' : '') + boton_(urlApp_() + '?p=profes', 'Abrir la app del equipo', '#2F4A38') + '<p>Lo encontrás en Más → Mis documentos.</p>', CONFIG.sedes[p.sede] ? p.sede : ''); } catch (e) { Logger.log(e); }
  }
  return { ok: true };
}


// ======== ASISTENTE (IA) ========
// Usa la API de Claude (Anthropic). La clave se guarda en las propiedades del script (Ajustes → Asistente).
// El asistente solo ve lo mismo que ve la persona que pregunta y solo consulta/redacta: no cambia nada.
const IA = { url: 'https://api.anthropic.com/v1/messages', version: '2026-10-21', modelo: 'claude-opus-5-5', maxPorDia: 60, maxCaracteresContexto: 400000 };

function claveIA_() { return PropertiesService.getScriptProperties().getProperty('ANTHROPIC_API_KEY') || ''; }
function modeloIA_() { return PropertiesService.getScriptProperties().getProperty('IA_MODELO') || IA.modelo; }

function accGuardarIA_(d) {
  const props = PropertiesService.getScriptProperties();
  const k = String(d.clave || '').trim();
  if (!k) { props.deleteProperty('ANTHROPIC_API_KEY'); return { conectado: false }; }
  if (!/^sk-ant-/.test(k)) throw new Error('La clave de Claude empieza con "sk-ant-". Copiala entera desde platform.claude.com → API keys.');
  const r = UrlFetchApp.fetch(IA.url, { method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { 'x-api-key': k, 'anthropic-version': IA.version },
    payload: JSON.stringify({ model: modeloIA_(), max_tokens: 50, output_config: { effort: 'low' }, messages: [{ role: 'user', content: 'Decí "ok".' }] }) });
  if (r.getResponseCode() !== 200) throw new Error('Claude no aceptó la clave: ' + errorIA_(r));
  props.setProperty('ANTHROPIC_API_KEY', k);
  return { conectado: true, modelo: modeloIA_() };
}

function errorIA_(r) {
  const code = r.getResponseCode();
  let msg = '';
  try { msg = (JSON.parse(r.getContentText()).error || {}).message || ''; } catch (e) { msg = ''; }
  if (code === 401) return 'la clave no es válida.';
  if (code === 429) return 'demasiadas preguntas seguidas, esperá un minuto.';
  if (code === 529 || code >= 500) return 'el servicio está saturado, probá en un rato.';
  if (/credit|balance|billing/i.test(msg)) return 'la cuenta de Claude se quedó sin saldo (cargá crédito en platform.claude.com → Billing).';
  return msg || ('error ' + code);
}

function cupoIA_(quien) {
  const cache = CacheService.getScriptCache(), key = 'ia_' + hoy_() + '_' + quien;
  const n = Number(cache.get(key) || 0);
  if (n >= IA.maxPorDia) throw new Error('Llegaste al máximo de ' + IA.maxPorDia + ' preguntas por hoy. Mañana se renueva.');
  cache.put(key, String(n + 1), 21600);
}

function preciosIA_() {
  const pub = accPublico_();
  return pub.sedes.map(s => ({ sede: s.nombre, id: s.id, direccion: s.direccion, whatsapp: s.whatsapp, inicio: s.inicio, fin: s.fin, precios: s.precios, pago: s.pago,
    semanas: s.semanas.map(w => ({ id: w.id, dias: w.dias, tematica: w.tematica ? w.tematica.titulo : '' })) }))
    .concat([{ recargoTransferenciaPct: pub.recargo, soloTransferencia: pub.soloTransf, salidaTemprana: pub.salidaTemprana, grupos: pub.grupos.map(g => ({ id: g.id, nombre: g.nombre, sede: g.sede, edades: [g.edadMin, g.edadMax] })) }]);
}

function sistemaIA_(quien, rolTxt, reglas) {
  return 'Sos el asistente interno de la Escuela de Verano "' + CONFIG.marca + '" (Córdoba, Argentina). Hablás en español rioplatense (voseo), cálido, claro y corto: como un compañero de trabajo por WhatsApp.\n' +
    'Hoy es ' + hoy_() + '. Le estás ayudando a ' + quien + ' (' + rolTxt + ').\n' +
    'Reglas:\n' +
    '- Contestá SOLO con los datos de abajo. Si algo no está en los datos, decilo ("eso no lo veo en la app") y no lo inventes. Nunca inventes precios, saldos ni nombres.\n' +
    '- Las cuentas de plata hacelas con cuidado y mostrá el detalle (ej.: 2 semanas × $130.000 = $260.000). Montos en pesos con punto de miles ($150.000).\n' +
    '- No podés cambiar nada en la app (pagos, descuentos, inscripciones): si te lo piden, explicá en qué pantalla y qué botón tocar.\n' +
    '- Cuando te pidan un mensaje para familias, escribilo listo para copiar y pegar en WhatsApp, en primera persona, sin firmar con tu nombre.\n' +
    '- Datos de salud de los chicos: usalos solo para cuidarlos; no los pongas en mensajes para otras familias.\n' +
    '- Respuestas cortas. Usá listas solo si ayudan.\n' + (reglas || '');
}

function preguntarIA_(sistema, contexto, historial) {
  const clave = claveIA_();
  if (!clave) throw new Error('El asistente todavía no está conectado. La dirección lo activa en Administración → Ajustes → Asistente.');
  let ctx = JSON.stringify(contexto);
  if (ctx.length > IA.maxCaracteresContexto) ctx = ctx.slice(0, IA.maxCaracteresContexto) + '…(datos recortados: hay más de lo que entra)';
  const msgs = (historial || []).slice(-12).filter(m => m && (m.role === 'user' || m.role === 'assistant') && String(m.content || '').trim())
    .map(m => ({ role: m.role, content: String(m.content).slice(0, 4000) }));
  if (!msgs.length || msgs[msgs.length - 1].role !== 'user') throw new Error('Escribí tu pregunta.');
  while (msgs.length && msgs[0].role !== 'user') msgs.shift();
  const body = {
    model: modeloIA_(), max_tokens: 4000, output_config: { effort: 'low' }, fallbacks: 'default',
    system: [{ type: 'text', text: sistema }, { type: 'text', text: 'DATOS DE LA APP (JSON):\n' + ctx, cache_control: { type: 'ephemeral' } }],
    messages: msgs
  };
  const r = UrlFetchApp.fetch(IA.url, { method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { 'x-api-key': clave, 'anthropic-version': IA.version, 'anthropic-beta': 'server-side-fallback-2026-07-01' }, payload: JSON.stringify(body) });
  if (r.getResponseCode() !== 200) throw new Error('El asistente no pudo contestar: ' + errorIA_(r));
  const j = JSON.parse(r.getContentText());
  if (j.stop_reason === 'refusal') return { texto: 'Eso no lo puedo responder. Probá preguntarlo de otra forma.' };
  const texto = (j.content || []).filter(b => b.type === 'text').map(b => b.text).join('\n').trim();
  return { texto: texto || 'No me salió una respuesta, probá de nuevo.' };
}

function accAsistenteAdmin_(d, sesion) {
  const n = sesion.n || 'dueno';
  cupoIA_(sesion.e || ('pin-' + sesion.s));
  const t = accTablero_({ sede: d.sede || sesion.s }, sesion);
  const ctx = { hoy: t.hoy, sede: t.sede, kpis: t.kpis, quincenaEquipo: t.mes,
    inscripciones: t.inscripciones.map(i => ({ id: i.id, chico: i.chico, grupo: i.grupo, sede: i.sede, adulto: i.adulto, whatsapp: i.whatsapp, modalidad: i.modalidad, turno: i.turno, extras: i.extras,
      desde: i.desde, hasta: i.hasta, cantDias: (i.dias || []).length, total: i.total, descuento: i.descuento, pagado: i.pagado, saldo: i.saldo, estado: i.estado, notas: i.notas })),
    pagos: t.pagos.slice(0, 150), chicos: (t.chicos || []).map(c => ({ id: c.id, nombre: c.nombre, nacimiento: c.nacimiento, alergias: c.alergias, medicacion: c.medicacion, condiciones: c.condiciones, sabeNadar: c.sabeNadar, apto: c.apto })),
    equipo: t.profes.filter(p => p.activo).map(p => Object.assign({ nombre: p.nombre, rol: p.rol, sede: p.sede, grupos: p.grupos, adentro: p.adentro }, p.liq ? { formaPago: p.formaPago, valor: p.valor, quincena: { devengado: p.liq.devengado, pagado: p.liq.pagado, saldo: p.liq.saldo, horas: p.liq.horas, dias: p.liq.dias } } : {})),
    sinApto: t.sinApto, vencenSinRenovar: (t.vencen || []).map(i => i.chico + ' (' + i.hasta + ')'), eventos: t.eventos, preciosYSedes: preciosIA_() };
  const quien = n === 'dueno' ? 'la dirección' : n === 'administrativo' ? 'la administración' : 'el contador/a';
  const reglas = n === 'administrativo' ? '- Esta persona NO puede ver sueldos ni pagos del equipo ni los totales de facturación; si pregunta, decile que eso lo ve la dirección. Descuentos: puede aplicar hasta el ' + (CONFIG.topeDescuentoAdministrativoPct || 0) + '% de la cuota; más que eso lo aprueba la dirección.\n'
    : n === 'contador' ? '- Esta persona es el contador: solo números. No tiene datos de los chicos.\n' : '';
  return preguntarIA_(sistemaIA_(quien, ROLES[{ dueno: 'admin', administrativo: 'administrativo', contador: 'contador' }[n]].nombre, reglas), ctx, d.historial);
}

function accAsistenteProfe_(d, sesion) {
  const p = profeDe_(sesion);
  cupoIA_(p.id);
  const ini = accProfeInicio_({}, sesion);
  const ctx = { hoy: ini.hoy, yo: { nombre: ini.profe.nombre, rol: ini.profe.rolNombre, sedes: ini.profe.sedes, grupos: ini.profe.grupos }, turnosHoy: ini.turnosHoy, cronograma: ini.cronograma, chicosHoy: [] };
  ini.profe.sedes.forEach(sede => {
    let l = null;
    try { l = puede_(p, 'salud') ? accFichas_({ sede }, sesion) : accLista_({ sede }, sesion); } catch (e) { l = null; }
    if (l) ctx.chicosHoy.push({ sede, fecha: l.fecha, chicos: (l.chicos || []).map(c => ({ nombre: c.nombre, grupo: c.grupo, edad: c.edad, turno: c.turno, alergias: c.alergias, medicacion: c.medicacion,
      condiciones: c.condiciones, sabeNadar: c.sabeNadar, autorizaFotos: c.autorizaFotos, estado: c.estado, avisos: c.avisos })) });
  });
  ctx.grupos = accPublico_().grupos.filter(g => ini.profe.sedes.indexOf(g.sede) >= 0 || !g.sede).map(g => ({ id: g.id, nombre: g.nombre, sede: g.sede }));
  const reglas = '- Es del equipo de profes: ayudalo con actividades, juegos, cronograma, cuidado de los chicos de sus grupos y mensajes. Para juegos pensá en edades, calor, pileta y seguridad.\n- No sabe ni tiene que saber de plata ni de sueldos de otros.\n';
  return preguntarIA_(sistemaIA_(p.nombre, ROLES[rolDe_(p)].nombre, reglas), ctx, d.historial);
}
