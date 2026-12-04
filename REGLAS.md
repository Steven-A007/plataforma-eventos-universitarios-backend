# Reglas del equipo

Proyecto: Plataforma de eventos universitarios (React + Node.js/Express)

| Repositorio | Enlace |
|---|---|
| Backend | https://github.com/Steven-A007/plataforma-eventos-universitarios-backend |
| Frontend | https://github.com/Steven-A007/plataforma-eventos-universitarios-frontend |

Este archivo es el mismo en los dos repositorios. La guía paso a paso con todos los comandos está en `docs/guia-git.md` del repositorio de backend.

## 1. Dos repositorios, quién trabaja en cada uno

| Repositorio | Contenido | Responsables |
|---|---|---|
| `plataforma-eventos-universitarios-backend` | API Express, base de datos (`database/`) y documentación (`docs/`) | Backend A, Backend B, Product Owner |
| `plataforma-eventos-universitarios-frontend` | Aplicación React (Vite) | Frontend A, Frontend B |

- Cada integrante clona el repositorio de su parte. Para probar la integración completa se clonan los dos.
- Dentro del backend: `src/` (Backend A y B), `database/` (Backend A), `docs/` (Product Owner).
- Si vas a tocar un archivo compartido (`App.jsx`, rutas, `index.js`, `package.json`), avisa antes en el grupo.
- Si cambias el esquema de la base de datos o un endpoint, actualiza `docs/acuerdos-api.md` (repo backend) y avisa a los de frontend.

## 2. Ramas

- Prohibido hacer push directo a `main`. Todo cambio entra por Pull Request, en cualquiera de los dos repositorios.
- Una rama por tarea del tablero. Nombres:
  - `feature/nombre` para funcionalidad nueva
  - `fix/nombre` para corregir un error
  - `docs/nombre` para documentación
- Antes de empezar una tarea:

```bash
git checkout main
git pull origin main
git checkout -b feature/nombre-de-la-tarea
```

- Cada persona trabaja en su propia rama. Nadie sube commits a la rama de otro.
- Las ramas son cortas: se abre el PR en 1 o 2 días como máximo.

## 3. Commits

Formato: `tipo: descripción corta en acción`

| Tipo | Uso |
|---|---|
| `feat` | Funcionalidad nueva |
| `fix` | Corrección de un error |
| `docs` | Documentación |
| `style` | Formato, sin cambiar la lógica |
| `refactor` | Reorganizar código sin cambiar lo que hace |
| `test` | Pruebas |
| `chore` | Mantenimiento (dependencias, configuración) |

Ejemplos:
- `feat: agrega pantalla de registro`
- `fix: corrige validación del cupo`
- `docs: agrega usuarios de prueba al README`

Reglas:
- Commits pequeños y frecuentes, no uno gigante al final.
- Nada de mensajes como "cambios" o "arreglo".
- Antes de `git add .`, revisar con `git status` que no se cuele ningún `.env` ni `node_modules`.
- Configurar `git config` con el mismo correo de la cuenta de GitHub, para que los commits queden a su nombre.

## 4. Pull Requests

- Un PR por tarea del tablero.
- PR pequeños: que se puedan revisar en 10 o 15 minutos (como referencia, menos de unos 10 archivos). Si una tarea es grande, se divide en varios PR.
- El título del PR debe ser claro y en acción, porque pasa a ser el mensaje del commit en `main` (ej: "Agrega pantalla de login").
- En la descripción: qué se hizo y cómo probarlo.
- Enlazar la tarea con `Closes #número` para que el Issue se cierre al hacer merge.
- En **Reviewers** se elige al jefe de grupo.
- **Todos los PR, de los dos repositorios, los revisa y aprueba el jefe de grupo.** Sin su aprobación no se puede hacer merge.
- Los demás integrantes pueden comentar en los PR, pero su aprobación no habilita el merge.
- Si el jefe pide cambios (**Request changes**), se corrigen en la misma rama con nuevos commits y se vuelve a pedir revisión.
- El merge se hace con **Squash and merge** (un commit por tarea) y solo después de la aprobación del jefe. Luego se borra la rama.
- Después de cada merge, todos actualizan su copia:

```bash
git checkout main
git pull origin main
```

- Si el cambio agregó dependencias, además se ejecuta `npm install`.

## 5. Dependencias

- Instalar siempre **sin** `-g` y dentro del repositorio correcto.
- Subir `package.json` y `package-lock.json` en el mismo commit (`chore: instala react-router-dom`).
- Avisar en el grupo cuando se agregue una librería nueva.
- Si un archivo `package-lock.json` da conflicto, no se edita a mano: se acepta la versión de `main`, se corre `npm install` y se sube el resultado.

## 6. Seguridad y archivos que nunca se suben

- Nunca subir `.env`, contraseñas, tokens ni cadenas de conexión. Los repositorios son públicos.
- Las variables de entorno van en `.env` (local). En el repo solo se sube `.env.example`, sin datos reales.
- Las credenciales de la base de datos se comparten por mensaje privado, nunca en commits, Issues ni PR.
- Si se sube algo sensible por error: avisar en el grupo de inmediato y cambiar la contraseña.
- No subir `node_modules/` ni `dist/`.

## 7. Scrum

- Daily de 10 minutos, rotando quién la modera cada semana. Se anota en `docs/dailies.md` (repo backend).
- Toda tarea está en el tablero, con responsable asignado. Hay un solo tablero para los dos repositorios.
- Cada tarea es un Issue en el repositorio que le corresponde (backend o frontend).
- Columnas: Backlog, En progreso, En revisión, Hecho.
  - Al empezar una tarea, se pasa a *En progreso* y se asigna a quien la hace.
  - Al abrir el PR, pasa a *En revisión*.
  - Al hacer merge, pasa a *Hecho*.
- Al terminar el proyecto se escribe la retrospectiva en `docs/retrospectiva.md` (qué salió bien, qué mejorar).

## 8. Comunicación

- Un bloqueo se avisa el mismo día, no se espera a la daily.
- Si no estás seguro de algo (un conflicto, un cambio que afecta a otros), pregunta en el grupo antes de borrar o cambiar código de otra persona.
- Si dos personas editaron las mismas líneas y hay conflicto, se resuelve en la propia rama con `git pull origin main`.

## 9. Importante para la nota

- Los 5 integrantes deben tener commits y tareas asignadas en el tablero. Se revisa el historial.
- Todos deben entender todo el sistema, tanto el backend como el frontend: la defensa oral es individual y pueden preguntar a cualquiera sobre cualquier parte, incluso código que no escribió.
- Preguntas típicas de la defensa: cómo se resolvió la regla de negocio, qué pasa si dos usuarios hacen lo mismo a la vez, qué pasa si alguien modifica el token o el ID en la URL, por qué se valida en el backend y no solo en el front, y qué cambiaría si piden un tercer rol.
