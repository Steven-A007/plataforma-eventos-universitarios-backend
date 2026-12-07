# Plataforma de Eventos Universitarios — Backend

API REST del proyecto final de **Tecnologías Emergentes** para gestionar eventos universitarios, inscripciones y asistencia.

> Este README es un esqueleto: las secciones se completan a medida que avanza el proyecto.

## Tecnologías

- Node.js + Express
- PostgreSQL
- JSON Web Token y bcryptjs

## Instalación y ejecución

_Pendiente de completar._

## Variables de entorno

| Variable | Descripción |
|---|---|
| `PORT` | Puerto del servidor |
| `DATABASE_URL` | Cadena de conexión de PostgreSQL |
| `JWT_SECRET` | Clave para firmar los tokens JWT |

## Usuarios de prueba

`database/seed.sql` crea un usuario por rol. La contraseña de ambos es `123456`.

| Rol | Nombre | Correo | Contraseña | Carrera |
|---|---|---|---|---|
| Estudiante | Ana Mamani | `ana@correo.com` | `123456` | Sistemas |
| Organizador | Organizador Demo | `organizador@correo.com` | `123456` | Administración |

## Regla de negocio

Cupos limitados: no se permite inscribirse a un evento lleno ni dos veces al mismo evento, y al cancelar una inscripción el cupo se libera.

## Documentación

- [Acuerdos de la API](docs/acuerdos-api.md)
- [Backlog e historias de usuario](docs/backlog.md)
- [Guía de Git](docs/guia-git.md)

## Repositorio del frontend

[plataforma-eventos-universitarios-frontend](https://github.com/Steven-A007/plataforma-eventos-universitarios-frontend)
