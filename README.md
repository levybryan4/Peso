# MiFinanza — Control Financiero Personal (Open Source)

Aplicación web progresiva (**PWA**) 100% gratuita, privada y de código abierto para administrar tus finanzas personales **sin cuentas, sin anuncios y sin suscripciones**. Todos tus datos se guardan localmente en tu navegador (`localStorage`).

## Características incluidas gratis
- **3 estilos visuales intercambiables:** *Editorial Calm* (claro minimalista), *Obsidian Wealth* (oscuro premium) y *Botanical Sage* (bosque y oro).
- **1 o 2 monedas para cualquier país:** configura 1 sola moneda o un modo bimonetario (NIO, USD, MXN, EUR, COP, ARS, PEN, CRC, GTQ, HNL, DOP, CLP, BRL y más), con **tipo de cambio opcional** (puedes activarlo para consolidar totales o desactivarlo para mantener ambas monedas separadas).
- **Dashboard con citas financieras aleatorias:** frases célebres de referentes financieros (Warren Buffett, Benjamin Franklin, Morgan Housel, Dave Ramsey, etc.) que cambian en cada apertura, junto con alertas de vencimientos y gráficas mensuales.
- **Presupuestos mensuales ilimitados y categorías personalizadas:** barras de progreso con alertas al 80% y 100% y cálculo de gasto disponible por día.
- **Metas de ahorro con simulador semanal:** recomendaciones dinámicas para alcanzar objetivos antes (ej. cuánto ahorrar cada semana para cambiar de teléfono o crear tu fondo de emergencia).
- **Tarjetas de crédito y préstamos con intereses reales:**
  - Fechas de **corte** y **límite de pago**, porcentaje de uso de línea y tasa de interés anual.
  - Tabla de amortización (capital + intereses), alerta de cuota insuficiente y **simulador interactivo de abono extra** (cuántos meses e intereses ahorras al sumar más a tu cuota).
  - Comparador de estrategias **Método Avalancha vs. Bola de Nieve**.
- **Cobros (Cuentas por cobrar, préstamos otorgados y ventas al crédito):**
  - Registra **efectivo prestado** o **artículos vendidos al crédito** (celular, PC, consola, moto, etc.) con prima/adelanto y costo de capital opcional.
  - Modalidad **deuda fija (0%)**, **interés % mensual** o **interés % anual** con frecuencia semanal, quincenal, mensual o pago único.
  - **Tablero de cumplimiento por persona** (quién paga a tiempo, quién paga con retraso y quién está en mora) y cálculo exacto de **dinero ganado restando el capital invertido**.
  - Recordatorios y recibos digitales en 1 toque por **WhatsApp**, notificaciones del navegador y eventos de calendario (**Google Calendar** y **`.ics`**).
- **Notificaciones y Calendario universal:** alertas en el navegador (compatible con Android Chrome PWA, iPhone y PC), enlaces directos a **Google Calendar** y exportación **`.ics`** compatible con **Android, iPhone/Apple Calendar, Windows Calendar y Outlook**.
- **Exportación a Excel/CSV y respaldo JSON:** exporta movimientos, deudas, ahorros y cobros a CSV compatible con Excel o respalda/restaura toda tu información en JSON.
- **Instalable como PWA en Android, iPhone y PC:** con íconos PNG 192/512, soporte offline y pantalla completa nativa.

## Cómo ejecutarla en tu PC
1. Instala [Node.js (LTS)](https://nodejs.org/).
2. Clona el repositorio e instala dependencias:
   ```bash
   git clone https://github.com/TU_USUARIO/mifinanza-app.git
   cd mifinanza-app
   npm install
   npm run dev
   ```
3. Abre en tu navegador `http://localhost:5173`.

## Compilar para producción / GitHub Pages
```bash
npm run build
```
Los archivos listos para publicar quedarán en la carpeta `dist/`.

## Licencia
Distribuido bajo licencia **MIT**. Consulta [LICENSE](./LICENSE) para más detalles.
