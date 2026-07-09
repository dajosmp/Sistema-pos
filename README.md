# POS Restaurante — Versión 2

Sistema de Punto de Venta para restaurante construido con Next.js 14 (App Router),
TypeScript, Prisma + PostgreSQL (Supabase), Tailwind CSS y shadcn/ui.

## Estado actual — Versión 2 completa ✅

- ✅ **Login con roles** — Administrador (acceso completo) y Cajero (solo POS)
- ✅ **Punto de venta** (`/pos`) — mesas, carrito, cobro, cambio, impresión de recibo/comanda
- ✅ **Productos** (`/dashboard/productos`) — CRUD completo
- ✅ **Mesas** (`/dashboard/mesas`) — gestión visual, selector de mesa en el POS
- ✅ **Caja** (`/dashboard/caja`) — turnos y arqueo
- ✅ **Órdenes** (`/dashboard/ordenes`) — historial y reimpresión
- ✅ **Reportes** (`/dashboard/reportes`) — ventas por fecha, gráfico, top productos
- ✅ **Usuarios** (`/dashboard/usuarios`) — gestión de accesos (solo admin)
- ✅ Montos en **pesos colombianos** (formato `$ 15.000`, sin decimales)
- ✅ Logo del negocio configurable

## Requisitos previos

- Node.js 18.17+
- Una base de datos PostgreSQL (ya tienes una en Supabase configurada en `.env`)

## Instalación

1. Instala las dependencias:
   ```bash
   npm install
   ```
2. El archivo `.env` **ya tiene tu conexión real de Supabase configurada** — no necesitas
   tocarlo. Solo revisa `.env.example` si algún día necesitas apuntar a otra base de datos.

3. Sincroniza el nuevo schema con tu base de datos (agrega usuarios, mesas y sesiones):
   ```bash
   npx prisma db push
   ```

4. **Crea tu primer usuario administrador:**
   ```bash
   npm run db:seed
   ```
   Esto crea un usuario con:
   - Usuario: `admin`
   - Contraseña: `admin123`

   ⚠️ **Cambia esta contraseña la primera vez que inicies sesión**, desde
   Dashboard → Usuarios → editar tu usuario.

5. Levanta el servidor:
   ```bash
   npm run dev
   ```
   O usa `iniciar.bat` con doble clic (ver sección más abajo).

6. Abre `http://localhost:3000` — te llevará automáticamente a la pantalla de login.

## Primeros pasos recomendados

1. Inicia sesión con `admin` / `admin123`.
2. Ve a **Dashboard → Usuarios** y cambia tu contraseña (y crea un usuario tipo "Cajero"
   para tu personal, si no quieres que vean productos/reportes/caja).
3. Ve a **Dashboard → Mesas** y crea las mesas de tu restaurante (opcional — si no
   configuras ninguna, el POS solo mostrará "Para llevar").
4. Ve a **Dashboard → Productos** y da de alta tu menú.
5. Ve a **/pos**, abre tu turno de caja, y ya puedes vender.

## Roles

- **Administrador**: acceso a todo el Dashboard (productos, mesas, caja, órdenes,
  reportes, usuarios) y al POS.
- **Cajero**: acceso únicamente al POS. Puede abrir/cerrar su propio turno de caja y
  vender, pero no ve productos, reportes ni otros usuarios.

## Componentes de shadcn/ui

Ya vienen incluidos y listos en `components/ui/` (button, card, input, label,
textarea, dialog, select, tabs, badge, separator, table). No necesitas correr
`npx shadcn add` — solo `npm install` para traer sus dependencias de Radix UI.

## Estructura del proyecto

```
mi-pos-restaurante/
├── prisma/
│   ├── schema.prisma       # Product, Order, OrderItem, CashShift, User, Session, RestaurantTable
│   └── seed.ts             # Crea el primer usuario administrador
├── lib/
│   ├── prisma.ts           # Cliente singleton de Prisma
│   ├── auth.ts             # Sesiones, hash de contraseñas, requireUser/requireAdmin
│   ├── types.ts            # Tipos compartidos
│   ├── currency.ts         # Formato de pesos colombianos
│   ├── config.ts           # Nombre/dirección/logo del negocio
│   └── utils.ts            # Función cn() para shadcn/ui
├── actions/
│   ├── auth.ts             # login, logout
│   ├── orders.ts           # createOrder, cancelOrder
│   ├── products.ts         # CRUD de productos
│   ├── cash-shifts.ts      # abrir/cerrar turno
│   ├── tables.ts           # CRUD de mesas, liberar mesa
│   └── users.ts            # CRUD de usuarios (solo admin)
├── middleware.ts           # Protege /pos y /dashboard (redirige a /login)
├── app/
│   ├── login/page.tsx
│   ├── pos/page.tsx
│   └── dashboard/
│       ├── productos/, mesas/, caja/, ordenes/, reportes/, usuarios/
└── components/
    ├── ui/                  # shadcn/ui
    ├── auth/                # LoginForm, LogoutButton
    ├── pos/                 # PosClient, Cart, PrintTicket, TableSelector, OpenShiftForm
    └── dashboard/           # Managers de cada sección + Reportes
```

## Logo del negocio

1. Coloca tu imagen en `public/logo.png` (crea la carpeta `public` si no existe).
2. Edita `lib/config.ts` con el nombre, dirección y teléfono reales de tu restaurante.
3. Aparece automáticamente en el header del POS, del Dashboard, y en los tickets impresos.

## Impresión de comandas y recibos

Después de cobrar en `/pos` aparecen dos botones: **Imprimir recibo** (con precios,
para el cliente) e **Imprimir comanda** (solo productos y cantidades, para cocina).
También puedes reimprimir cualquier orden pasada desde **Dashboard → Órdenes**.
Están formateados para rollos térmicos de 80mm vía la impresión nativa del navegador.

## Mesas

Configura tus mesas en **Dashboard → Mesas**. En el POS aparecerán como chips
seleccionables antes del menú — toca una para asociar la orden a esa mesa (o deja
"Para llevar" si no aplica). Al cobrar, la mesa queda marcada como "Ocupada"; tócala
de nuevo y confirma para liberarla cuando los clientes se hayan ido.

## Reportes

En **Dashboard → Reportes**, filtra por rango de fechas para ver: ventas totales,
número de órdenes, ticket promedio, gráfico de ventas por día, desglose por método
de pago, y los productos más vendidos.

## ¿Necesito VS Code para usarlo siempre?

No. VS Code solo lo necesitas para **editar el código**. Para **correr la aplicación**
día a día tienes estas opciones, de más simple a más robusta:

1. **Doble clic en `iniciar.bat`** — abre una terminal, instala dependencias si hace
   falta, levanta el servidor y abre el navegador solo.
2. **Build de producción** (más rápido y estable):
   ```powershell
   npm run build
   npm start
   ```
3. **Desplegarlo en Vercel** (recomendado a futuro) — la app queda disponible en una
   URL pública 24/7 sin depender de que tu PC esté encendida. Gratis para este tipo
   de proyecto: conecta el repositorio en vercel.com y agrega `DATABASE_URL` en su panel.

Convertirlo en un `.exe` de escritorio real (con Electron) es posible pero es un
proyecto aparte bastante más grande.

## Notas importantes

- Todos los montos usan `Decimal` de Prisma (nunca `number`), evitando errores de
  redondeo — y se muestran formateados en pesos colombianos.
- `createOrder` valida stock y recalcula precios desde la base de datos — nunca
  confía en los precios enviados desde el cliente.
- Regla de negocio: solo puede existir **un turno de caja abierto a la vez**.
- Las sesiones se guardan en base de datos (no JWT), así que desactivar un usuario
  invalida su sesión al instante.
- El `.env` incluido tiene tu contraseña real de Supabase. Guarda este proyecto en un
  lugar privado y evita compartir el zip; si lo compartes, cambia la contraseña de tu
  base de datos después desde Supabase → Database → Reset database password.
