# Conectar Eventos con el calendario y la cantina · datos para Claude Code

Este documento es para darle contexto a otra sesión de Claude Code que tenga que conectar el sistema de
**Eventos de Aldea de Valle** con el **calendario** y la **cantina de eventos**. Dice dónde vive cada dato,
en qué formato está y qué falta saber del lado de la cantina.

Repo: `faustorizzi28-art/aldea-sistema`, rama `claude/charming-turing-p8a0h7`, carpeta `eventos/`.

---

## 1. Qué existe hoy

| Pieza | Dónde | Qué hace |
|---|---|---|
| Web de eventos (cliente) | `eventos/Index.html` + `eventos/Code.gs` (Google Apps Script, app web) | Cotiza, muestra días libres por sector, reserva con seña del 30% y agenda citas |
| Herramienta del staff | `eventos/staff.html` (página estática) | Cotizador interno, respuestas rápidas, carta de bebidas |
| Agenda de eventos (fuente de verdad) | Google Sheet **AGENDA EVENTOS ALDEA 2026-2027**, id `1JzNLM271zleWM4QjUM4tVAdwIOG7GqwjiGhLXU94Lg8`, primera pestaña | Un evento por fila, con sector y estado. La comparten Aldea, Aldea India y administración |
| Planilla vieja de Milagros | Sheet id `1Ktc4mNAiNJhatjpQ7Ojp9oEQHKhWk0hcsLqcsTFhOJs`, pestaña `CONFIRMADOS` | Respaldo: solo cuenta para días que no están en la agenda |
| Reservas hechas por la web | Planilla del Apps Script, pestaña `Reservas` | Una fila por reserva online |
| Calendario de eventos | Google Calendar **"Aldea · Eventos"** (cuenta dueña del Apps Script) | Un evento por reserva + bloqueos manuales |
| Calendario de citas | Google Calendar **"Aldea · Citas"** | Visitas para conocer el lugar |

## 2. La agenda (Google Sheet)

Fila 1 = encabezados. Columnas, en este orden:

| Columna | Formato | Ejemplo |
|---|---|---|
| FECHA | `dd/mm/aaaa` | `13/12/2026` |
| DIA | texto | `Domingo` |
| HORA | `H a H`, `H:MM a H:MM`, acepta `am/pm`, `sunset`, `mediodía` | `20 a 1:30` (cruza medianoche) |
| SECTOR | `quincho`, `patio`, `salon`, `deck`, `predio` (todo), o varios separados por coma | `salon, quincho` |
| MOTIVO | texto | `Cumple infantil` |
| NOMBRE | texto | `Valentín` |
| CONTACTO | teléfono (sin formato fijo) | `3515 15-4598` |
| PERSONAS | número o texto | `30`, `35 niños` |
| MONTO | número sin puntos, a veces texto | `545000` |
| SEÑA | número | `163500` |
| SALDO | número | `381500` |
| VENDE | `Aldea` o `Aldea India` | |
| OBSERVACIONES | texto libre (acá hoy va el voucher/crédito de barra) | `Voucher de $800.000 en vaso de litro` |
| ESTADO | `Confirmado`, `A confirmar`, `Realizado`, `Cancelado`, `Reprogramado` | |

El lector está en `Code.gs`: `leerConfirmados_`, `parsearConfirmados_`, `rangoHora_`, `sectoresConfirmado_`.

## 3. El calendario "Aldea · Eventos"

Lo escribe `enviarReserva` en `Code.gs` y lo actualiza el cambio de Estado en la pestaña `Reservas`.

- **Título**: `<estado> · <tipo> <agasajado> · <personas> p. · <sector>`
  Estados: `⏳ A CONFIRMAR`, `✅ CONFIRMADO`, `🎉 REALIZADO`, `❌ CANCELADO`.
- **Descripción** (una línea por dato):
  ```
  ID: <id de la reserva>
  SECTOR: patio
  Contacto: <nombre> · WhatsApp: <número> · <email>
  Personas: 30
  Modalidad: Pack barra
  <líneas del presupuesto>
  Total: $545.000 · Seña: $163.500 · Saldo: $381.500
  Decoración: - · Comida: -
  Comentarios: -
  ```
- **Bloqueos manuales**: evento de todo el día con `BLOQUEADO` en el título (o `BLOQUEADO salon`).
- Los eventos de la **agenda** (sección 2) hoy **no** se pasan al calendario: la web los lee directo del Sheet.

## 4. Datos de cantina que ya están en el sistema

- **Modalidades** (`CONFIG.modalidades` y `cotizar()` en `Code.gs`):
  - `alquiler`: solo espacio, la bebida se compra en la cantina.
  - `barra`, el **Pack barra**: espacio $200.000 + **crédito de barra** de $10.000 por persona (mínimo $300.000), con barman.
  - La barra libre se sacó (no era rentable): ya no se ofrece en la web.
- **Reglas del crédito o voucher**: solo bebidas (no comida ni kiosco), se consume durante el horario del evento
  y lo que sobra no se devuelve.
- **Aldea India**: cuando ellas venden, el alquiler sube 15% y ese 15% es de ellas. El 15% es solo sobre el alquiler: **no se aplica a la bebida** (barra libre, voucher o pack).
- **Precios de venta de bebida** usados en presupuestos: vaso individual $7.000 y vaso de litro $20.000. La carta completa está en `staff.html`, pestaña Datos.
- **Dónde queda el crédito de cada evento**:
  - Reserva web: en la columna `Detalle del presupuesto` y en `Detalle completo (JSON)` de `Reservas`.
  - Agenda: solo como texto en OBSERVACIONES.
  - Hoy **no hay una columna** con el monto del crédito.

## 5. Lo que falta saber de la cantina (completar antes de pedirle a Code que lo conecte)

1. **¿Qué sistema usa la cantina?** Puede ser un Google Sheet, una app de caja o POS (¿cuál?), un Apps Script propio u otra web.
   Si existe: link o id, y quién es el dueño de la cuenta.
2. **¿Qué calendario es "el que tengo"?** ¿Es "Aldea · Eventos" o otro? Si es otro: nombre, de qué cuenta de Google es y quién lo ve.
3. **¿Qué tiene que ver la cantina de cada evento?** Por ejemplo: fecha, hora, sector, personas, modalidad,
   **crédito de barra**, cantidad de vasos, barman, encargado y responsable de cobrar.
4. **¿Cómo se descuenta el crédito durante el evento?** ¿Con una planilla por evento, con la caja, o con tickets o pulseras?
   ¿Quién lo carga?
5. **¿Qué tiene que volver al sistema de eventos?** Por ejemplo: crédito usado, consumo extra cobrado en cantina,
   total vendido por evento, o reposición de stock.
6. **¿Hace falta pedir stock antes de cada evento?** Por ejemplo, calcular cuánta bebida comprar según personas y modalidad.

## 6. Propuesta de conexión (para discutir)

1. Sumar a la agenda las columnas **MODALIDAD**, **CRÉDITO BARRA** y **CRÉDITO USADO**.
2. Un Apps Script que, cada vez que cambia la agenda, cree o actualice el evento en el calendario con la misma
   descripción de la sección 3 (incluida la línea `SECTOR:` y una línea `CRÉDITO BARRA: $300.000`).
   Así el calendario muestra todo y la web sigue funcionando igual.
3. Una pestaña o planilla **CANTINA** con una fila por evento del día y su crédito. El barman o la cantina
   va descontando; al cerrar, se completa CRÉDITO USADO y el consumo extra.
4. Un mail o WhatsApp diario a la cantina con los eventos de mañana: horario, sector, personas, modalidad y crédito.
   El aviso diario de las 8 ya existe en `Code.gs` y se puede extender.

## 7. Cosas a tener en cuenta

- Horario máximo de los eventos: 2 a.m. Entre dos eventos del mismo sector se deja 1 h de margen.
- El salón está ocupado de lunes a viernes de 17 a 23 por clases.
- `CONFIG.planillaConfirmados`, los mails y los nombres de calendarios **no** se mandan a la página pública
  (`configPublica_` y `herramientas/sincronizar.js` los borran). Mantenerlo así.
- Después de tocar `cotizar()` hay que correr `node eventos/herramientas/sincronizar.js`.
- Para publicar cambios del Apps Script: pegar `Code.gs`, después **Implementar → Gestionar implementaciones → ✏️ → Nueva versión**.
