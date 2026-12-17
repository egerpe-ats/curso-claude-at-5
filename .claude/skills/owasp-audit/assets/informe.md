<!--
PLANTILLA DEL INFORME FINAL (owasp-audit) -> owasptop10.md
Sustituye cada {{...}}, repite los bloques que haga falta y borra estas notas.
Los hallazgos van ordenados de más a menos crítico y numerados de forma correlativa (#1, #2...).
El bloque de cada hallazgo sigue assets/hallazgo.md.
-->

# Auditoría OWASP Top 10 ({{edición, p. ej. 2021}}) — `{{paquete}}`

{{Una o dos frases: qué se auditó, cómo (análisis estático, revisores en paralelo) y que los hallazgos duplicados entre categorías se han fusionado.}}

- **Fecha:** {{yyyy-MM-dd}}
- **Versión del estándar:** OWASP Top 10 {{edición}}
- **Alcance:** {{ficheros y carpetas revisados}}
- **Limitaciones:**
  - {{Por ejemplo: análisis estático, no se explotó nada en una instancia en ejecución.}}
  - {{Por ejemplo: un fichero bloqueado por un hook, o líneas orientativas.}}

## Resumen

| Severidad | Nº |
|---|---|
| Crítica | {{n}} |
| Alta | {{n}} |
| Media | {{n}} |
| Baja | {{n}} |

| Categoría | Resultado |
|---|---|
| A01 Broken Access Control | {{Hallazgos (#n, #m) / Sin hallazgos}} |
| A02 Cryptographic Failures | {{...}} |
| A03 Injection | {{...}} |
| A04 Insecure Design | {{...}} |
| A05 Security Misconfiguration | {{...}} |
| A06 Vulnerable Components | {{...}} |
| A07 Identification & Authentication Failures | {{...}} |
| A08 Software & Data Integrity Failures | {{...}} |
| A09 Logging & Monitoring Failures | {{...}} |
| A10 SSRF | {{...}} |

## Índice (de más a menos crítico)

| # | Severidad | Hallazgo | OWASP |
|---|---|---|---|
| {{1}} | {{Crítica}} | {{Título}} | {{A02, A07}} |

---

## Crítica

{{Hallazgos con la plantilla assets/hallazgo.md, con "### {{n}}. {{Título}}" como encabezado. Si un grupo no tiene hallazgos, omite su sección.}}

## Alta

{{...}}

## Media

{{...}}

## Baja

{{...}}

---

## Verificado y correcto

- {{Lo que se revisó y está bien: por ejemplo consultas parametrizadas, bcrypt, SSRF sin peticiones salientes.}}

## Orden de arreglo sugerido

1. {{#n}} ({{motivo en una frase}}).
2. {{...}}
