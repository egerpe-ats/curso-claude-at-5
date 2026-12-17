---
name: owasp-audit
description: Método de auditoría OWASP Top 10 (2021) para el monorepo Resttek. Define qué buscar en cada categoría A01–A10 en esta arquitectura, el criterio de severidad y las plantillas del hallazgo y del informe owasptop10.md. Úsala cuando haya que auditar la seguridad de un paquete (por defecto packages/api), revisar unas categorías OWASP concretas o redactar/actualizar owasptop10.md.
argument-hint: [paquete] [categorías, p. ej. A01-A05]
allowed-tools: Read, Glob, Grep, Bash(npm audit:*)
---

# Auditoría OWASP Top 10 (2021)

Método y plantillas para auditar la seguridad de un paquete de Resttek. **Esta skill es de solo lectura sobre el código auditado: no lo modifiques, no ejecutes el seed ni instales dependencias.** El único fichero que se escribe es el informe (ver "Informe final").

## Petición

$ARGUMENTS

Si no se indica paquete, audita `packages/api`. Si no se indican categorías, cubre las diez. Si se pide otra edición del estándar (por ejemplo la 2025), úsala y reclasifica las categorías.

## Plantillas

- Hallazgo individual: [assets/hallazgo.md](assets/hallazgo.md), en `.claude/skills/owasp-audit/assets/hallazgo.md`.
- Informe final: [assets/informe.md](assets/informe.md), en `.claude/skills/owasp-audit/assets/informe.md`.

Léelas antes de redactar y respeta su estructura. Elimina todos los marcadores `{{...}}` y las notas que sean solo instrucciones.

## Preparación

1. Lee `CLAUDE.md` y `docs/arquitectura/arquitectura-api.md`. En la API conviven dos estilos:
   - Hexagonal en `src/contexts/employee/` (domain, application, infrastructure).
   - Por capas en `restaurant`, `dish`, `ingredient` y `order` (models, repositories, services, controllers, routes).
   - `src/contexts/shared/` guarda los middlewares (`authenticate`, `authorize`) y el `errorHandler`.
2. Incluye en el alcance `config/`, `package.json`, el `package-lock.json` de la raíz y `scripts/seed.ts`.
3. Si algo depende de un fichero que no puedes leer (por ejemplo `.env`, que un hook del proyecto bloquea), anótalo como limitación; no lo des por existente ni por inexistente.

## Qué buscar por categoría

### A01 Broken Access Control
- Rutas sin `authenticate` o sin `authorize([...roles])`.
- IDOR: recursos buscados solo por `id`, sin comprobar propietario.
- Multi-tenant: el `:restaurantId` de la URL nunca se compara con `req.user.restaurantId` (admin exceptuado), y las consultas no filtran por `restaurant_id`.
- Rutas públicas (`/public/...`) que devuelven más datos de los necesarios.
- Escalado de privilegios y CORS.

### A02 Cryptographic Failures
- Hash de contraseñas (algoritmo y coste).
- Secretos hardcodeados o con valor por defecto (`process.env.X || 'literal'`) y si `dotenv` se carga de verdad.
- Datos sensibles en respuestas (`passwordHash`).
- HTTPS/HSTS.
- Contraseñas por defecto en el seed.

### A03 Injection
- SQL concatenado en **cada** repositorio SQLite, en `config/database.ts` y en el seed: comprueba que todo valor externo va por `?`.
- `eval`, `child_process`, plantillas.
- XSS almacenado hacia los frontends: campos que se guardan sin sanear y cómo los consume Angular.

### A04 Insecure Design
- Falta de rate limiting.
- Lógica de negocio abusable: cantidades sin tope, transiciones de estado libres, precios sin histórico.
- Registro público que permita elegir rol.
- Operaciones multi-paso sin transacción.
- Listados sin paginación ni tope.

### A05 Security Misconfiguration
- `helmet` y `X-Powered-By`.
- Configuración de CORS.
- Stack traces o `error.message` crudos en las respuestas.
- Límites de body explícitos.
- Endpoints de debug, valores por defecto y `.gitignore` (`.env`, `*.db`).

### A06 Vulnerable and Outdated Components
- Versiones de `package.json` y del lockfile.
- `npm audit --omit=dev` (producción) y `npm audit` (completo).
- Dependencias declaradas pero sin uso.
- Separa lo que afecta al paquete auditado de lo que es de otros paquetes (el árbol de Angular domina el resultado global).

### A07 Identification and Authentication Failures
- Política de contraseñas, incluida la contraseña vacía.
- Fuerza bruta.
- Algoritmo, caducidad y revocación del JWT, y si `verify` fija `algorithms`.
- Enumeración de usuarios por mensajes y por tiempos de respuesta.
- Normalización de emails.
- Credenciales por defecto.

### A08 Software and Data Integrity Failures
- Deserialización insegura.
- Mass assignment: el body se persiste sin filtrar campos.
- Confianza en datos del cliente (`role`, precio, ids de otro restaurante).
- Validación de tipos y rangos.
- Operaciones sin transacción.
- URLs almacenadas sin validar.

### A09 Security Logging and Monitoring Failures
- Falta de registro de logins (ok y fallidos), 401/403 y cambios sensibles.
- `catch {}` que traga errores.
- Datos sensibles en logs, incluida la salida del seed.

### A10 Server-Side Request Forgery
- Busca con Grep `fetch(`, `axios`, `http.request`, `https.`, `got(`, `node-fetch`.
- Comprueba si alguna URL controlada por el usuario se resuelve en el servidor.
- Si no hay peticiones salientes, dilo explícitamente.

## Reglas para dar un hallazgo por bueno

- **Verifica leyendo el código.** Nada de especular ni de inventar: si no puedes comprobarlo, va a las limitaciones.
- Cada hallazgo debe poder explotarse con un escenario concreto y realista.
- Si una categoría no tiene hallazgos, dilo e indica qué comprobaste.
- Cuando lo que está bien merece constancia (bcrypt, consultas parametrizadas...), anótalo en "Verificado y correcto".

## Criterio de severidad

| Severidad | Criterio |
|---|---|
| **Crítica** | Compromiso total sin credenciales o con muy poco esfuerzo |
| **Alta** | Acceso o modificación de datos ajenos, DoS sin autenticar o escalada de privilegios |
| **Media** | Requiere condiciones adicionales o tiene impacto limitado |
| **Baja** | Endurecimiento o riesgo latente |

## Consolidación

Cuando varios revisores han cubierto categorías distintas:

1. **Fusiona duplicados.** Un mismo fallo suele aparecer en varias categorías (el secreto JWT en A02 y A07, la falta de rate limit en A04 y A07). Deja un solo hallazgo y lista todas las categorías que afecta.
2. **Unifica la severidad** con un único criterio, aplicando la tabla anterior.
3. Si dos revisores dan líneas distintas para el mismo código, cita solo el fichero y avisa de que las líneas son orientativas.
4. No añadas hallazgos propios ni agrandes los de los revisores. Si dudas de uno, léelo tú en el código antes de incluirlo.
5. **Ordena** de más a menos crítico: por severidad y, dentro de cada una, por impacto.

## Informe final

Se escribe a partir de `assets/informe.md`, en `owasptop10.md` en la raíz del repo (o en la ruta que pida el usuario). Si el fichero ya existe, léelo antes y avisa de que lo reemplazas.
