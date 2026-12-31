# 1.59.0 — corrección del alimento de los lotes 1 y 2 aplicable desde Drive con un botón

**Base:** `main` en `c86db95` (1.58.0 publicada, `versionCode 202612067`).
**Rama:** `codex/1-59-correccion-drive`.
**Sin tocar:** la tabla `ROSS_MIXTA_2022`, los horarios, la parte nativa del APK ni la
llave de firma. Todos los cambios de la app son **solo JavaScript** (`src/`).

Los datos corregidos se entregan como copia JSON (sección 3) publicada en Drive en el
archivo que Spark puede escribir, y la app la carga con «Actualizar datos desde Drive».

---

## 1. Verificación día por día: cuándo se le acabó el alimento al lote 1 y de dónde comió

Reconstruido con el motor real de la app sobre la copia del 30 dic
(`ACTUALIZADO_2026-12-30`, 98 movimientos) y las compras registradas.

- **Lote 1** (Lot-001, nace 2026-11-10, llega 2026-11-15): sus bultos **propios** de
  engorde son 40 kg del 3 dic ($99.000) y 40 kg del 10 dic ($99.000) → **80 kg**.
- Consumo de engorde del lote 1 (solo engorde, de la tabla):
  3 dic 2,380 · 4 dic 4,875 · 5 dic 5,109 · 6 dic 5,343 · 7 dic 5,538 · 8 dic 5,772 ·
  9 dic 6,006 · 10 dic 3,100 · 11 dic 6,396 · 12 dic 6,630 · 13 dic 6,825 ·
  14 dic 7,020 · 15 dic 7,176 · 16 dic 7,371 · 17 dic 7,527.
- Saldo de sus 80 kg propios: al terminar el 16 dic le quedaban **0,459 kg**. La comida
  del **17 dic a las 6 a. m.** fue de 3,763 kg: 0,459 kg propios + **3,304 kg sin
  respaldo**. → **El 17 de diciembre a las 6 a. m. se quedó sin alimento propio** (en
  esa misma ración).
- Después, del 17 dic 5 p. m. al 24 dic el lote 1 comió **63,891 kg** sin ninguna compra
  que los respalde; el 29 dic, **3,095 kg** más.
- El bulto del **17 dic** (40 kg, $98.000, comprado a nombre del **Lot-002**) se consumió
  completo: **40,000 kg exactos**. Con los cuadres ya corregidos la app carga de ese
  bulto 37,27 kg al Lot-001 y 2,73 kg al Lot-002 (la comida del 30 dic 6 a. m. que la
  app atribuyó a ese bulto). El resto lo absorben los cuadres de existencias.
- **30 dic 5 a. m.: 0 kg en pie** (pesaje físico). A las 5:30 a. m. compró 9 kg
  ($22.050 = 9 × $2.450, mitad y mitad) y a las 4 p. m. 3 bultos (120 kg, $276.000 a
  crédito); ese día comieron 15,249 kg → existencia física **113,751 kg**.

**¿El iniciación cambia la cuenta? No.** El lote 1 comió iniciación hasta el 2–3 dic
(el 3 dic ya es engorde, con una sustitución el 2–3 dic) y nunca más. Lo que quedó de
iniciación lo comió el lote 2 (su último sobrante, 27,196 kg del 25 al 29 dic, está sin
respaldo). La deuda por iniciación es aparte: el lote 2 comió 22,86 kg del bulto del
29 nov que pagó el lote 1 → **$54.292,50**.

---

## 2. Causa del descuadre (la app) y mejora en la 1.59.0

**Lo que se creía:** que el cuadre de engorde del 30 dic 5 a. m. había sumado 27,621 kg
en vez de 67,621 kg.

**Lo que de verdad pasó:** el cuadre **del 21 dic 4 p. m.** (3ff9da25) quedó desfasado.
Sus valores guardados eran saldo previo **45.340 g**, pesado **44.705 g** y diferencia
**−635 g**. Esa cuenta era la correcta cuando tenía en libros la compra duplicada de
40 kg del 16 dic ($99.000). El 26 dic la corrección automática antigua (`recover148`,
que se sacó en la 1.57) **borró la compra duplicada sin recalcular los cuadres**: el
saldo previo real del 21 dic pasó a **5.340 g** y la diferencia tenía que ser **+39.365 g**.
Como no se recalculó, la app quedó arrastrando **40 kg de menos**; el 30 dic 5 a. m., al
hacer el cuadre contra esos libros ya cortos, calculó bien su diferencia (27,621 kg) y
la existencia quedó 40 kg por debajo de la física (73,751 kg en vez de 113,751 kg).

Comprobado en el motor: con el cuadre del 21 dic recalculado, el saldo previo del 30 dic
a las 5 a. m. es −27,621 kg → la diferencia de **27,621 kg es la correcta** y la
existencia final da **113,751 kg** exactos (sin tocar el cuadre del 30 dic).

**Mejora en la 1.59.0:** en Inventario aparece un aviso **«Cuadre desfasado de
existencias»** cuando un pesaje no coincide con el saldo calculado (muestra saldo previo
guardado, el actual y la diferencia guardada frente a la que debería ser) y un botón
**«Recalcular diferencias de los cuadres»** que lo arregla sin cambiar lo pesado (queda
en el historial de correcciones). En los datos del 30 dic el aviso muestra los dos
cuadres desfasados (21 y 30 dic) y, al recalcular, deja el 21 dic en +39,365 kg, el 30
dic en 27,621 kg y la existencia en 113,751 kg.

---

## 3. Corrección de datos (antes → después)

Copia corregida a partir de la del 30 dic; cada cambio queda también en
`correctionLog` con su motivo. Lo que **no** cambia: la compra de los 9 kg (ya está a
$22.050, inventario general, se reparte por consumo) y el cuadre del 30 dic 5 a. m.

| Registro | Antes | Después |
|---|---|---|
| Cuadre de engorde del **21 dic 4 p. m.** (3ff9da25) | saldo previo 45.340 g · pesado 44.705 g · diferencia −635 g (resta) | saldo previo **5.340 g** · pesado 44.705 g · diferencia **+39.365 kg (suma)** |
| Compra **3 bultos de engorde** del 30 dic 4 p. m. (120 kg, $276.000, crédito) | «Lote que financia»: Inventario general | «Lote que financia»: **Lot-002** |
| Cuadre de engorde del 30 dic 5 a. m. (d9fdb411) | saldo previo −27.621 g · diferencia +27.621 kg | **igual** (con el del 21 dic corregido, es la diferencia correcta) |
| Compra de 9 kg del 30 dic | $22.050 · inventario general | **igual** |

Resultado con el motor de la app (copia corregida, 30 dic 19:24 Bogotá):

- Existencia de **engorde: 113,751 kg** (antes 73,751 kg); **en uso 33,751 kg** (antes
  −6,249 g, por eso la app podía dejar de auto-registrar raciones). Iniciación: 0 kg.
  Bultos cerrados: 2 × 40 kg.
- Cuadres: sin avisos de desfase.
- **Compensación entre lotes (lo que el lote 1 le debe al lote 2): $37.019,00.**
  Composición: engorde del bulto del 17 dic cargado al Lot-001 37,27 kg = **$91.311,50**
  (el bulto es del Lot-002; el resto, 2,73 kg, es del propio Lot-002) menos iniciación
  del bulto del 29 nov que comió el Lot-002, 22,86 kg = **$54.292,50**. Antes de la
  corrección la app mostraba $43.707,50 (cargaba los 40 kg completos del bulto del 17 dic
  al Lot-001).
- **Costo del lote 1 a la fecha: $654.144** (estimado): pollitos $188.000 · alimento
  $394.144 (iniciación $104.832,50 + engorde $289.311,50) · cascarilla $52.000 · flete
  $20.000. Costo medio por pollo: **$16.773** (39 aves vivas). En alimento quedan
  **85,055 kg sin valorar** (consumos de días sin compra que los respalde: es el hueco
  del 17–24 dic y parte del 30 dic); cuando se registre la compra que los respalde, ese
  costo entra.
- **Costo del lote 2 a la fecha: $404.681** (estimado): pollitos $168.000 · alimento
  $155.981 (iniciación $149.292,50 + engorde $6.688,50) · cascarilla $52.000 · insumos
  $8.700 · flete $20.000. Costo medio por pollo: **$10.376**. 38,573 kg de alimento sin
  valorar.

---

## 4. Cuánto alimento falta, qué comprar y cuándo (con la copia corregida)

Nueva tarjeta en **Inventario → Abastecimiento**: **«Cuánto falta por lote para terminar
la etapa»** (por lote: cuánto le falta, lo cubierto por el inventario, lo que habría que
comprar *de tu bolsillo* con valor aproximado y fecha de compra, el costo acumulado del
lote y el alimento consumido; y por producto: existencias, consumo previsto de los lotes
y lo que sobra o falta).

Con los datos corregidos y el inventario actual (3 bultos de engorde, $92.000 c/u):

| | Lot-001 | Lot-002 |
|---|---|---|
| Etapa | Engorde, extensión abierta (día 50; la app proyecta hasta el día 51 = 31 dic) | Engorde día 32 de 42 → termina el **09/01/2027** |
| Le falta para terminar la etapa | 8,619 kg (1 día; cada día más del lote consume 8,619 kg) | **75,855 kg** |
| Cubierto por el inventario | 8,619 kg | 75,855 kg |
| Por comprar hoy | **Nada** | **Nada** |

- **Engorde en inventario: 113,751 kg** (2 bultos cerrados + 33,751 kg abiertos).
  Consumo previsto de los dos lotes hasta su meta: 84,474 kg. **Sobra 29,277 kg**
  después de terminar las etapas previstas.
- **Al lote 2 no le falta nada por comprarle para terminar su engorde**: los 75,855 kg
  salen de los 3 bultos (que ya quedaron con «Lote que financia»: Lot-002, así que su
  costo y su deuda quedan acreditados al lote 2).
- **Cuándo comprar:** si el **lote 1 sigue en pie** (come 8,619 kg/día), los 29,277 kg
  que sobran le alcanzan ~3,4 días: sin comprar, el alimento se acabaría el **6–7 de
  enero**. Conviene **comprar 1 bulto de 40 kg ($92.000) antes del 6 de enero** si el
  lote 1 sigue, y marcarlo **«Lote que financia»: Lot-001** para que quede acreditado al
  lote 1 (1 bulto = ~4,6 días de ese lote). Si el lote 1 sale antes, no hace falta
  comprar: alcanza para el lote 2 hasta el 9 de enero y sobran 29,277 kg.
- El costo aproximado de lo que falte lo muestra la tarjeta al último precio pagado
  (engorde: $2.300/kg de los 3 bultos de $92.000).

---

## 5. Flujo «corregir desde Drive» y pasos para Juan

### Qué hace la 1.59.0

- **«Actualizar datos desde Drive»** (botón principal de la tarjeta «Sincronización con
  Drive»): lee el archivo conectado de Drive, valida que sea una copia de la finca,
  muestra una **vista previa** de lo que cambia (cada registro con antes → después,
  existencias y compensaciones entre lotes, y aviso si el archivo trae menos registros)
  y, tras confirmar, deja los datos aplicados, **confirma la copia en Drive** y guarda
  una copia para «Deshacer última restauración». Si el archivo ya coincide, lo avisa y
  no cambia nada.
- **«Elegir archivo de correcciones en Drive»**: para elegir la primera vez el archivo
  `Finca_San_Nicolas_datos.json` de la carpeta **«Finca San Nicolás»** (ahí publica
  Spark las correcciones, porque el conector de Spark solo escribe archivos que él
  creó). Si se cancela después de elegir, la app **desconecta Drive** para no reemplazar
  el archivo elegido con los datos del celular. Después ya no hay que elegir archivo:
  cada corrección nueva se aplica solo con «Actualizar datos desde Drive».
- Si el archivo es inválido (aritmética de un cuadre, registros rotos) se rechaza con
  un aviso claro y no se toca nada.
- Se conserva todo lo de la 1.58 (reenvío al abrir y al volver del segundo plano,
  «Última copia confirmada en Drive», «Reenviar copia y comprobar», «Elegir otro archivo
  de Drive», «Desconectar» con confirmación).

### Pasos de Juan (para aplicar los datos corregidos del 30 dic)

1. Instalar la 1.59.0: Configuración → «Buscar actualizaciones» → «Instalar».
2. Ir a Configuración (Respaldos) → tarjeta «Sincronización con Drive».
3. Si nunca eligió el archivo de correcciones: pulsar **«Elegir archivo de
   correcciones en Drive»** y elegir `Finca_San_Nicolas_datos.json` **dentro de la
   carpeta «Finca San Nicolás»** (no el viejo de «Mi unidad»).
4. Revisar la vista previa y pulsar **«Sí, continuar»**: quedan el cuadre del 21 dic
   corregido, el «Lote que financia» de los 3 bultos en Lot-002 y la existencia de
   engorde en 113,751 kg.
5. La próxima vez basta con **«Actualizar datos desde Drive»**.
6. (Opcional) Si prefiriera no usar Drive: en Inventario aparece el aviso «Cuadre
   desfasado de existencias» y «Recalcular diferencias de los cuadres» deja la
   existencia en 113,751 kg (no corrige el «Lote que financia» de los 3 bultos).

Spark sube la copia corregida a Drive: al archivo de correcciones que puede escribir
(`Finca_San_Nicolas_datos_copia_30dic2026.json`, id `1xFkIK_la4sOPdmPzpwsx9BBe2dV9k7nO`)
y a un `Finca_San_Nicolas_datos.json` nuevo en la carpeta «Finca San Nicolás» (el que
la app puede elegir por nombre). El archivo viejo de la sincronización
(`Finca_San_Nicolas_datos.json` de «Mi unidad», id `1Kfm-Ov4fIWR9CLAMjCP2ctKczosa9v-V`)
no se puede sobreescribir desde Spark (es de la app) y no se tocó.

---

## 6. Pruebas

### 6.1 Suites sobre los assets del APK firmado 1.59.0

| Suite | Resultado |
|---|---|
| `qa/test_humo.py` | **11/11** |
| `qa/test_extension45.py` | **65/65** |
| `qa/test_extension46.py` | **38/38** |
| `qa/test_p1_153.py` | **33/33** |
| `qa/test_p2_154.py` | **65/65** |
| `qa/test_dialogos155.py` | **47/47** |
| `qa/test_v156_qr_pdf.py` | **50/50** |
| `qa/test_v157_sin_recover148.py` | **20/20** |
| `qa/test_fix_drive_sync.py` | **32/32** (se actualizó una etiqueta de la tarjeta) |
| `qa/test_drive_corregir_159.py` (**nueva**) | **60/60** |

`qa/test_drive_corregir_159.py` (Chromium/Playwright, puente `FincaAndroid` falso y
datos sintéticos) cubre: aviso de cuadre desfasado y su recálculo; «Actualizar datos
desde Drive» con vista previa, cancelar y confirmar, confirmación en Drive y deshacer;
elegir archivo sin conexión; cancelar tras elegir (desconecta y no escribe); archivo
igual; archivo inválido; archivo con menos registros; la tarjeta «Cuánto falta por lote
para terminar la etapa» (por lote, por comprar, «Comprar antes de», lote que financia y
costo); y comprobaciones estáticas. Se añadió a `.github/workflows/ci.yml`.

### 6.2 Ciclo completo con los datos reales del 30 dic

Archivo escrito por Spark (copia corregida) → app 1.59.0 conectada lo lee → vista previa
→ confirma → quedan los datos. Verificado en Chromium con el puente simulado:

- La vista previa muestra: cuadre del 21 dic `cantidad: −635 g → +39 kg y 365 g · saldo
  previo: 45 kg y 340 g → 5 kg y 340 g`; compra de 120 kg `lote que financia:
  Inventario general → Lote que financia Lot-002`; `Engorde disponible: 73 kg y 751 g →
  113 kg y 751 g`; `Engorde en uso: −6 kg y 249 g → 33 kg y 751 g`; `Compensación entre
  lotes: Lot-001 debe a Lot-002 $ 43.708 → $ 37.019`.
- Cancelar no cambia nada; confirmar deja: cuadre del 21 dic `qty 39.365, +1, prior
  5.340`, cuadre del 30 dic igual (27.621, −27.621), 3 bultos con `originLot` Lot-002,
  `stock('engorde') = 113,751 kg`, en uso 33,751 kg, `acknowledgeDriveSync` +
  `syncDriveData` y «Última copia confirmada en Drive»; «Deshacer última restauración»
  devuelve el estado anterior.
- Inventario sin aviso de desfase tras aplicar; la tarjeta «Cuánto falta por lote» dice
  Lot-002: le faltan 75,855 kg hasta el 09/01/2027, cubierto 75,855 kg, costo acumulado
  $654.144 (Lot-001) / $404.681 (Lot-002), existencias 113,751 kg, previsto 84,474 kg,
  sobra 29,277 kg.
- Sin conexión: «Actualizar datos desde Drive» abre el selector, aplica el archivo
  elegido y queda conectado; cancelar tras elegir desconecta sin escribir.
- El aviso «Recalcular diferencias de los cuadres» sobre los datos del 30 dic sin
  corregir deja el 21 dic en +39,365 kg y la existencia en 113,751 kg.

Capturas (datos reales del 30 dic, app 1.59.0) en `v159/capturas/`: tarjeta de Drive con
«Actualizar datos desde Drive», vista previa de la corrección, aviso de cuadre
desfasado, tarjeta «Cuánto falta por lote para terminar la etapa» e Inventario después
de aplicar.

### 6.3 Construcción y firma

- Dos builds sin firmar dan el mismo sha256:
  `ff7e11b7ba2cbc1a444ffa9cd14c7e53147986d31c4fcb940d04df08a6d93dd9` (416.297 B).
- Dos builds firmados con la llave original dan el mismo sha256:
  `999002ffb75304b37f2c062d4b45c0a50ef84ced41f2194378fb39a44ad64e49` (423.617 B),
  firma v2 verificada, certificado `054869c3…cb05`.
- La llave y el txt de contraseñas se descargaron temporalmente de la carpeta privada de
  Drive, se usaron solo en variables de entorno y se borraron; las contraseñas no se
  guardaron en notas, commits, MEMORY ni mensajes.

---

## 7. Publicación

- `Finca_San_Nicolas_Android_1_59_0.apk` (firmado, 423.617 B, sha256 `999002ff…64e49`)
  en la raíz de `main`; la 1.58.0 pasa al Release `v1.58.0`.
- `version.json`: `versionName 1.59.0`, `versionCode 202612068`, `sha256
  999002ff…64e49`, `apkUrl` a
  `https://raw.githubusercontent.com/juanpp0129-max/Finca-san-nicolas/main/Finca_San_Nicolas_Android_1_59_0.apk`
  y `notes` en español.
- `src/js/capas/ui154.js` `NOTAS154` y `src/js/capas/ui156.js` `P156_VERSION = '1.59.0'`.
- **Actualizador comprobado** con los assets reales de la 1.58.0 y `main` publicado:
  «Buscar actualizaciones» ofrece «Nueva versión 1.59.0» con sus notas y la descarga
  coincide en sha256 con `version.json`
  (`v159/capturas/Verificación - el actualizador de la 1.58.0 ofrece la 1.59.0.png`).
- CI de `main` en verde: build doble, equivalencia byte a byte con el APK publicado y
  10 suites.

## 8. Pendientes

- **Paso de Juan:** instalar la 1.59.0 y aplicar la corrección desde Drive (sección 5),
  y comprar el bulto del lote 1 antes del 6 de enero si el lote sigue.
- La «caja por lote con ahorro» quedó para otra entrega (en la 1.59.0 cada lote ya
  muestra su costo acumulado y su deuda con el otro lote en Compensaciones).
- Siguen de antes: Drive con dos teléfonos y la llave fuera de Drive (segundo custodio).
