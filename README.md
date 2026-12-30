<div align="center">
  <img src="./public/icon-192.png" alt="Logo de Peso" width="92" />
  <h1>Peso — Control Financiero Personal</h1>
  <p>
    <strong>Tu dinero bajo control: ingresos, gastos, presupuestos, ahorros, tarjetas, préstamos y cobros en un solo lugar.</strong><br/>
    100% gratis · Sin registro · Sin anuncios · Privado (local en tu dispositivo) · PC, iPhone y Android (PWA).
  </p>

  <p>
    <a href="https://levybryan4.github.io/Peso/">
      <img src="https://img.shields.io/badge/Abrir_App_Gratis-levybryan4.github.io%2FPeso-10b981?style=for-the-badge&logo=googlechrome&logoColor=white" alt="Abrir Peso" />
    </a>
    <img src="https://img.shields.io/badge/Licencia-MIT-0f172a?style=for-the-badge" alt="Licencia MIT" />
    <img src="https://img.shields.io/badge/PWA-PC_%7C_iPhone_%7C_Android-2563eb?style=for-the-badge" alt="PWA Multiplataforma" />
  </p>
</div>

---

## Video Demostrativo

<div align="center">
  <img src="./docs/media/peso-promo.gif" alt="Demostración animada de Peso en PC, iPhone y Android" width="840" />
  <br/>
  <sub>
    ¿Quieres ver o compartir el video completo en HD (720p H.264) por WhatsApp o redes sociales?
    <a href="./docs/media/peso-promo.mp4"><strong>Descargar / Ver <code>peso-promo.mp4</code></strong></a>
  </sub>
</div>

---

## ¿Qué hace Peso?

**Peso** es una aplicación web progresiva (**PWA**) de código abierto diseñada para darte **todas las herramientas financieras por las que otras apps cobran entre $60 y $109 USD al año**, pero **100% gratis, sin cuentas en servidores externos y funcionando incluso sin internet**.

- **Privacidad absoluta:** tus datos se guardan exclusivamente en tu navegador o teléfono (`localStorage`), con respaldo y restauración en **JSON** y exportación directa a **Excel / CSV**.
- **Para cualquier país (1 o 2 monedas):** elige **1 sola moneda** (ej. MXN, USD, EUR, COP, ARS, PEN, CRC...) o activa el **modo bimonetario** (ej. **C$ Córdobas + USD**, ARS + USD, etc.) con **tipo de cambio opcional** (puedes convertir totales o mantener ambas monedas separadas).
- **3 estilos visuales intercambiables en 1 clic:** *Obsidian Wealth* (oscuro premium), *Editorial Calm* (claro minimalista) y *Botanical Sage* (verde bosque, arena y oro).

---

## Recorrido por cada sección (PC)

### 1. Resumen, Multimoneda y Temas Visuales
Visualiza tu **balance neto**, ingresos, gastos, ahorro acumulado y deudas en una sola pantalla. Incluye alertas automáticas de pagos y cobros próximos o vencidos, gráficas de los últimos 6 meses, distribución de gastos por categoría y una frase financiera sutil (desactivable en Ajustes).

<img src="./docs/media/pc-resumen.png" alt="Peso en PC - Resumen tema Obsidian" width="100%" />

Cambia al instante entre los **3 temas incluidos** (*Obsidian*, *Editorial* y *Botanical*):

<img src="./docs/media/pc-botanical.png" alt="Peso en PC - Tema Botanical Sage" width="100%" />

---

### 2. Ingresos y Gastos + Excel / CSV
Registra movimientos en 1 o 2 monedas, busca por descripción o categoría, filtra por tipo o moneda, crea **categorías personalizadas ilimitadas** y descarga tu historial listo para abrir en **Microsoft Excel** (`.csv` con soporte de tildes y ñ).

<img src="./docs/media/pc-movimientos.png" alt="Peso en PC - Ingresos y Gastos" width="100%" />

---

### 3. Presupuestos Mensuales con Alertas
Define límites mensuales por categoría sin restricciones. **Peso** te muestra un semáforo visual (verde, amarillo al 80% y rojo al exceder el 100%) y calcula automáticamente **cuánto puedes gastar por día** en lo que resta del mes.

<img src="./docs/media/pc-presupuestos.png" alt="Peso en PC - Presupuestos Mensuales" width="100%" />

---

### 4. Metas de Ahorro con Simulador Semanal
Crea metas para tu fondo de emergencia, un viaje o cambiar de teléfono. Cada meta incluye un **simulador interactivo de ahorro semanal** que te dice en cuántos meses lograrás tu objetivo si aumentas tu aporte cada semana, además de aceptar aportes en cualquiera de tus monedas activas.

<img src="./docs/media/pc-ahorros.png" alt="Peso en PC - Metas de Ahorro con Simulador" width="100%" />

---

### 5. Deudas y Tarjetas de Crédito (Intereses Reales + Calendario)
Controla por separado tus **Tarjetas de Crédito** (día de corte mensual, fecha límite de pago, límite de crédito y % de uso) y **Préstamos**:
- **Tabla de amortización real** (capital + intereses) y alerta si tu cuota no cubre el interés mensual.
- **Simulador de abono extra:** mueve el deslizador y descubre cuántos meses e intereses te ahorras al sumar más a tu cuota.
- **Comparador Avalancha vs. Bola de Nieve:** te recomienda qué deuda atacar primero según quieras ahorrar más intereses o ganar motivación rápida.
- **Calendario universal:** agrega fechas de pago y corte a **Google Calendar** en 1 clic o descarga un archivo **`.ics`** compatible con **iPhone/Apple Calendar, Windows Calendar y Outlook**.

<img src="./docs/media/pc-deudas.png" alt="Peso en PC - Deudas y Tarjetas de Crédito" width="100%" />

---

### 6. Cobros (Préstamos Otorgados y Artículos al Crédito)
Un módulo pensado para quienes prestan dinero o venden artículos al crédito (celulares, PCs, consolas, motos, etc.):
- **Categorías claras:** *Efectivo prestado* o *Artículo vendido al crédito* (con costo de capital opcional y prima/adelanto inicial).
- **Modalidad de interés:** *Deuda fija (0%)*, *% Mensual* o *% Anual*, con cobros semanales, quincenales, mensuales o pago único.
- **Ganancia neta real (restado el capital):** separa cuánto llevas recuperado de tu capital invertido, cuánto es **ganancia libre de capital** y cuál es tu ganancia total proyectada.
- **Tablero de cumplimiento por persona:** identifica de un vistazo quién **Paga a tiempo**, quién tiene **Pagos con retraso** y quién está **Atrasado / En mora**.
- **WhatsApp, Notificaciones y Calendario:** envía recordatorios de cobro o comprobantes de abono en 1 toque por **WhatsApp**, recibe notificaciones en Android/iPhone/PC y guarda las fechas en tu calendario.

<img src="./docs/media/pc-cobros.png" alt="Peso en PC - Módulo de Cobros y Cumplimiento" width="100%" />

---

## Experiencia en iPhone y Android (PWA Instalable)

**Peso** se adapta de forma nativa a pantallas móviles con barra de navegación inferior, soporte de *safe area* y funcionamiento **100% offline**.

| iPhone — Resumen (Editorial) | Android — Cobros (Obsidian) | Android — Deudas (Botanical) |
| :---: | :---: | :---: |
| <img src="./docs/media/iphone-resumen.png" alt="Peso en iPhone" width="260" /> | <img src="./docs/media/android-cobros.png" alt="Peso en Android Cobros" width="260" /> | <img src="./docs/media/android-deudas.png" alt="Peso en Android Deudas" width="260" /> |

### Cómo instalarla en tu celular (sin App Store ni Play Store)
- **iPhone (Safari):** abre [https://levybryan4.github.io/Peso/](https://levybryan4.github.io/Peso/) → toca **Compartir** (cuadro con flecha) → **"Agregar a inicio"**.
- **Android (Chrome):** abre el mismo enlace → toca **"Instalar app"** (o menú `⋮` → *"Agregar a pantalla principal"*).
- **PC (Chrome / Edge):** abre el enlace y haz clic en el botón **"Instalar App (PWA)"** del menú lateral.

---

## Comparativa: Peso vs. Apps de Pago

Lo que las apps más populares bloquean detrás de suscripciones o pagos, **Peso** lo ofrece gratis y con código abierto:

| Característica | **Peso (Open Source)** | Monefy | Wallet (BudgetBakers) | Spendee | YNAB / Monarch | Treinta / AbonaYa |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Precio** | **Gratis ($0)** | ~$60 Premium | Suscripción / Lifetime | Suscripción Plus/Pro | **$99–$109 / año** | Freemium / Planes |
| **Sin anuncios ni registro obligatorio** | **Sí (100% local)** | No (anuncios gratis) | No (cuenta obligatoria) | No | No | No |
| **1 o 2 monedas configurables (cualquier país)** | **Sí (tasa opcional)** | Parcial | De pago | De pago | Limitado | Limitado |
| **Presupuestos y categorías ilimitadas** | **Gratis** | De pago | De pago | De pago | De pago | Parcial |
| **Exportar a Excel / CSV + Respaldo JSON** | **Gratis** | Limitado | De pago | De pago | De pago | Parcial |
| **Tarjetas (corte/pago) + Simulador de intereses** | **Gratis** | No | Básico | No | De pago | No |
| **Avalancha vs. Bola de Nieve** | **Gratis** | No | No | No | De pago | No |
| **Calendario Google + `.ics` (iPhone/Windows)** | **Gratis** | No | Solo recordatorios Pro | No | No | No |
| **Cobros (efectivo + artículos) + Ganancia − Capital** | **Gratis** | No | No | No | No | Especializado |
| **Recordatorio y recibo por WhatsApp** | **Gratis** | No | No | No | No | Sí |
| **Instalable Offline (PC, iPhone y Android)** | **Sí (PWA)** | Solo móvil | Móvil + Web | Móvil + Web | Móvil + Web | Móvil / Web |

---

## Cómo ejecutar el proyecto en tu PC

Si quieres modificar el código o correrlo en desarrollo local:

1. Instala [Node.js (LTS)](https://nodejs.org/).
2. Clona el repositorio e instala dependencias:
   ```bash
   git clone https://github.com/levybryan4/Peso.git
   cd Peso
   npm install
   npm run dev
   ```
3. Abre `http://localhost:5173` en tu navegador.

### Compilar para producción
```bash
npm run build
```

---

## Licencia

Distribuido bajo licencia **MIT**. Consulta [LICENSE](./LICENSE) para más detalles. Puedes usarla, modificarla y compartirla libremente.
