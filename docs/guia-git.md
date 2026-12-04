# Guía de Git y GitHub para el equipo

Proyecto: **Plataforma de eventos universitarios** (React + Node.js/Express)

| Repositorio | Enlace |
|---|---|
| Backend | https://github.com/Steven-A007/plataforma-eventos-universitarios-backend |
| Frontend | https://github.com/Steven-A007/plataforma-eventos-universitarios-frontend |

El proyecto está dividido en **dos repositorios**. Cada integrante trabaja en el de su parte (ver punto 10), pero todos deben poder levantar los dos para probar el sistema completo.

Usen **Git Bash** para todos los comandos, así no hay diferencias entre Windows, Linux y Mac.

---

## 1. Instalar lo necesario (una sola vez)

| Programa | Dónde | Para qué |
|---|---|---|
| Git (incluye Git Bash) | https://git-scm.com | Control de versiones |
| Node.js (versión LTS reciente) | https://nodejs.org | Ejecutar backend y frontend |
| VS Code | https://code.visualstudio.com | Editor de código |

Comprueben que quedaron instalados:

```bash
git --version
node --version
npm --version
```

---

## 2. Aceptar las invitaciones

Hay **dos invitaciones**, una por repositorio. Revisen el correo de GitHub o entren a https://github.com/notifications y acepten las dos. Sin aceptarlas no podrán subir nada (les saldrá `403` o `Permission denied`).

---

## 3. Configurar Git (una sola vez)

El correo debe ser **el mismo de su cuenta de GitHub**. Si no coincide, sus commits no quedan a su nombre y se revisa que los 5 tengan commits.

```bash
git config --global user.name "Tu Nombre"
git config --global user.email "correo-de-github@ejemplo.com"
```

---

## 4. Clonar e instalar (una sola vez)

Clonen los dos repositorios en la misma carpeta de su PC:

```bash
git clone https://github.com/Steven-A007/plataforma-eventos-universitarios-backend.git
git clone https://github.com/Steven-A007/plataforma-eventos-universitarios-frontend.git
```

### Backend

```bash
cd plataforma-eventos-universitarios-backend
npm install
cp .env.example .env
```

Abran `.env` y completen los valores (la cadena de conexión de la base de datos se las pasa el jefe de grupo por mensaje privado).

```bash
npm run dev
# Abrir http://localhost:3000/api/health  -> debe mostrar {"ok":true}
# Ctrl + C para detener
```

### Frontend

```bash
cd ../plataforma-eventos-universitarios-frontend
npm install
cp .env.example .env
npm run dev
# Abrir la dirección que muestre (normalmente http://localhost:5173)
# Ctrl + C para detener
```

- El archivo `.env` es **local**: nunca se sube a GitHub (ya está ignorado).
- Para usar el sistema completo hay que tener el **backend corriendo** y luego el frontend.
- Abran cada proyecto en VS Code con `code .` desde su carpeta.

---

## 5. Qué es una rama

- `main` es la versión buena y estable. **Nadie trabaja directamente en `main`**: está protegida y un push directo será rechazado.
- Cada tarea se hace en **su propia rama**.
- Cuando la tarea termina, se une a `main` mediante un **Pull Request (PR)**, que revisa el jefe de grupo.

Nombres de ramas:

| Prefijo | Uso | Ejemplo |
|---|---|---|
| `feature/` | Funcionalidad nueva | `feature/login-jwt` |
| `fix/` | Corrección de un error | `fix/error-cupo` |
| `docs/` | Documentación | `docs/readme` |

---

## 6. Flujo de trabajo para cada tarea

Repitan estos pasos con **cada tarea nueva**, dentro del repositorio donde van a trabajar:

```bash
# 1. Ir a main y traer lo último
git checkout main
git pull origin main

# 2. Crear su rama
git checkout -b feature/nombre-de-la-tarea

# 3. Trabajar: editar archivos en VS Code y guardar

# 4. Ver qué cambió
git status

# 5. Preparar y guardar los cambios (commit)
git add .
git commit -m "feat: descripción corta de lo que hiciste"

# 6. Subir la rama a GitHub
git push origin feature/nombre-de-la-tarea
```

### Mensajes de commit

Formato: `tipo: descripción corta en acción`

| Tipo | Uso | Ejemplo |
|---|---|---|
| `feat` | Funcionalidad nueva | `feat: agrega formulario de login` |
| `fix` | Corrección de un error | `fix: corrige validación del cupo` |
| `docs` | Documentación | `docs: agrega usuarios de prueba` |
| `style` | Formato, sin cambiar la lógica | `style: ordena imports` |
| `refactor` | Reorganizar código | `refactor: separa la lógica de auth` |
| `test` | Pruebas | `test: prueba de inscripción duplicada` |
| `chore` | Mantenimiento, dependencias | `chore: instala react-router-dom` |

Reglas:
- Commits pequeños y frecuentes, no uno gigante al final.
- Nada de mensajes como "cambios" o "asdf".
- Antes de `git add .`, revisen con `git status` que no se cuele nada raro (`.env`, `node_modules`).

---

## 7. Abrir un Pull Request

1. Entren al repositorio en GitHub. Aparece un banner amarillo **Compare & pull request**. Hagan clic.
2. Pongan un **título claro y en acción** (por ejemplo "Agrega pantalla de login"). Ese título pasa a ser el mensaje del commit en `main`.
3. En la descripción expliquen qué hicieron y cómo probarlo.
4. Si la tarea tiene un Issue, escriban `Closes #número` (por ejemplo `Closes #4`). Al hacer merge, el Issue se cierra solo y la tarjeta pasa a **Hecho** en el tablero.
5. En **Reviewers**, elijan al jefe de grupo.
6. Hagan clic en **Create pull request**.

Reglas del PR:
- **Un PR por tarea.** No mezclen login, registro y rutas en un solo PR.
- **PR chicos**: que se puedan revisar en 10 o 15 minutos (menos de unos 10 archivos). Si la tarea es grande, divídanla.
- Las ramas duran poco: abran el PR en 1 o 2 días como máximo.

### Revisión y merge

- **Todos los PR los revisa y aprueba el jefe de grupo.** Sin su aprobación no se puede hacer merge.
- Los demás pueden comentar en los PR, pero su aprobación no cuenta.
- Si el jefe pide cambios (**Request changes**), corrijan en la misma rama, hagan nuevos commits, súbanlos con `git push` y vuelvan a pedir revisión.
- El merge se hace con **Squash and merge** y solo después de la aprobación.
- Después del merge, presionen **Delete branch**.

---

## 8. Después del merge

Todos actualizan su copia local, en el repositorio que cambió:

```bash
git checkout main
git pull origin main
```

Si el cambio agregó librerías, ejecuten también:

```bash
npm install
```

Y para la siguiente tarea empiecen de nuevo desde el paso 1 del punto 6.

---

## 9. Conflictos

Un conflicto aparece cuando dos personas editaron las mismas líneas del mismo archivo. Para resolverlo:

```bash
git checkout feature/mi-rama
git pull origin main
```

Si hay conflicto, VS Code marca las zonas así:

```
<<<<<<< HEAD
tu código
=======
código que viene de main
>>>>>>> main
```

Sobre cada zona aparecen botones: **Accept Current Change**, **Accept Incoming Change**, **Accept Both Changes**. Elijan qué se queda, guarden el archivo y terminen con:

```bash
git add .
git commit -m "fix: resuelve conflicto con main"
git push origin feature/mi-rama
```

**Si no están seguros, pregunten en el grupo antes de borrar código de otra persona.**

Para evitar conflictos:
- Trabajen en sus propias carpetas y archivos.
- Si van a tocar un archivo compartido (`App.jsx`, rutas, `index.js`, `package.json`), avisen antes en el grupo.
- Hagan `git pull origin main` al empezar cada día.

---

## 10. Estructura y responsables

### Backend (`plataforma-eventos-universitarios-backend`)

```
plataforma-eventos-universitarios-backend/
├── src/
│   ├── config/        <- conexión a la base de datos
│   ├── routes/
│   ├── controllers/
│   ├── middlewares/   <- JWT y roles
│   ├── models/
│   └── index.js
├── database/          <- schema.sql, seed.sql (Backend A)
├── docs/              <- backlog, acuerdos de API, dailies, retrospectiva (Product Owner)
├── .env.example
├── REGLAS.md
└── README.md
```

Responsables: Backend A, Backend B y Product Owner.

### Frontend (`plataforma-eventos-universitarios-frontend`)

```
plataforma-eventos-universitarios-frontend/
├── src/
│   ├── api/
│   ├── components/
│   ├── context/
│   ├── pages/
│   └── routes/
├── .env.example
├── REGLAS.md
└── README.md
```

Responsables: Frontend A y Frontend B.

---

## 11. Agregar una librería

Instálenla **sin `-g`** y dentro del repositorio correcto:

```bash
npm install nombre-de-la-libreria
```

- Suban `package.json` y `package-lock.json` en el mismo commit: `chore: instala nombre-de-la-libreria`.
- Avisen en el grupo. Quien reciba el cambio hace `git pull origin main` y luego `npm install`.
- Si hay conflicto en `package-lock.json`, no lo editen a mano: acepten la versión de `main`, corran `npm install` y suban el resultado.

Librerías previstas:

| Repo | Librería | Para qué |
|---|---|---|
| Backend | `express`, `cors`, `dotenv`, `jsonwebtoken`, `bcryptjs`, `nodemon` | Ya instaladas |
| Backend | `pg` | Conectar con PostgreSQL (si usan Supabase o PostgreSQL) |
| Frontend | `react`, `react-dom`, `vite` | Ya instaladas |
| Frontend | `react-router-dom` | Rutas y rutas protegidas |

---

## 12. Errores comunes

| Error | Qué hacer |
|---|---|
| `Permission denied` o `403` al hacer push | No aceptaron la invitación de ese repositorio o no iniciaron sesión en GitHub. |
| `Updates were rejected` en un push | Hacer `git pull origin nombre-de-su-rama` y volver a subir. |
| Push a `main` rechazado | Es lo esperado. Crear una rama y abrir un Pull Request. |
| `Please tell me who you are` | Falta el `git config` de nombre y correo (punto 3). |
| `npm: command not found` | Node no está instalado, o hay que cerrar y volver a abrir la terminal. |
| `Cannot find module ...` | Falta ejecutar `npm install` en ese repositorio. |
| El frontend no se conecta a la API | Revisen que el backend esté corriendo y que `VITE_API_URL` en el `.env` del frontend apunte a `http://localhost:3000/api`. |
| `destination path ... already exists` al clonar | Ya clonaron ese repositorio. Entren a la carpeta y hagan `git pull origin main`. |
| Subí un `.env` o una contraseña por error | Avisar en el grupo de inmediato y **cambiar las contraseñas**. |
| Estoy en la rama equivocada | `git status` muestra la rama actual. Cambien con `git checkout nombre-rama`. |

---

## 13. Reglas de oro

1. Nunca hacer push directo a `main`: siempre rama + Pull Request.
2. Una rama, un PR y un Issue por tarea.
3. `git pull origin main` antes de empezar a trabajar.
4. Nunca subir `.env`, contraseñas ni `node_modules`.
5. Commits pequeños, con mensaje claro y con el prefijo (`feat:`, `fix:`...). **Los 5 deben tener commits y tareas asignadas.**
6. Daily de 10 minutos, rotando quién la modera cada semana.
7. Un bloqueo se avisa el mismo día, no se espera a la daily.
8. Todos deben entender todo el sistema, backend y frontend: la defensa oral es individual y pueden preguntar a cualquiera sobre cualquier parte.
