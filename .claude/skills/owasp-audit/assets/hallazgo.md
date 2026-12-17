<!--
PLANTILLA DE HALLAZGO (owasp-audit)
Un bloque por hallazgo. Sustituye cada {{...}} y borra estas notas.
- ID: <categoría OWASP principal>-<n>, por ejemplo A01-1. En el informe final se renumera de forma correlativa.
- Severidad: Crítica | Alta | Media | Baja (criterio en SKILL.md).
- Ficheros: rutas relativas a packages/<paquete>/src/ con línea (ruta:línea). Si la línea es dudosa, solo el fichero.
- Un hallazgo = un fallo. Si afecta a varias categorías, ponlas todas en "OWASP".
-->

### {{ID}} · {{Severidad}} · {{Título corto del fallo}}
- **OWASP:** {{A0X Nombre de la categoría principal}}{{, A0Y otras categorías afectadas}}
- **Ficheros:**
  - `{{ruta:línea}}`: {{qué hay en ese punto}}
- **Problema:** {{Qué falla y por qué. Describe el comportamiento real del código, no una suposición.}}
- **Explotación:** {{Escenario concreto y realista: quién ataca, con qué petición o dato, y qué consigue.}}
- **Recomendación:** {{Arreglo concreto y accionable, con el cambio a hacer en el código o la configuración.}}
