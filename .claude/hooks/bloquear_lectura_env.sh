#!/usr/bin/env bash
# Hook PreToolUse: impide que Claude lea archivos de entorno (.env, .env.local,
# .env.development, .env.production...) con Read, Grep, Glob o Bash.
#
# Recibe el JSON del evento por stdin. Si detecta un archivo protegido responde
# con exit 2 y un mensaje por stderr (Claude Code bloquea la llamada y le
# muestra el mensaje a Claude). En cualquier otro caso sale con 0.
#
# Se permiten las plantillas sin secretos: .env.example, .env.sample,
# .env.template y .env.dist.
#
# No depende de jq: los campos se extraen con sed.

entrada=$(cat)

extraer_campo() {
  printf '%s' "$entrada" | sed -n 's/.*"'"$1"'"[[:space:]]*:[[:space:]]*"\(\([^"\\]\|\\.\)*\)".*/\1/p' | head -n 1
}

# Devuelve 0 si el nombre (o ruta) apunta a un archivo .env protegido.
es_archivo_env_protegido() {
  local nombre="${1##*/}"
  nombre="${nombre,,}"
  if [[ "$nombre" =~ ^\.env(\..+)?$ ]] && [[ ! "$nombre" =~ \.(example|sample|template|dist)$ ]]
  then
    return 0
  fi
  return 1
}

# Devuelve 0 si algún "token" del texto (ruta, argumento de un comando...)
# apunta a un archivo .env protegido.
hay_archivo_env_en_texto() {
  local token
  while IFS= read -r token
  do
    if [ -n "$token" ] && es_archivo_env_protegido "$token"
    then
      return 0
    fi
  done < <(printf '%s\n' "$1" | sed 's/\\\\/\//g; s/\\"/"/g' | tr -c 'A-Za-z0-9_./-' '\n')
  return 1
}

herramienta=$(extraer_campo tool_name)

if [ "$herramienta" = "Read" ]
then
  objetivos=$(extraer_campo file_path)
elif [ "$herramienta" = "Grep" ]
then
  objetivos="$(extraer_campo path) $(extraer_campo glob)"
elif [ "$herramienta" = "Glob" ]
then
  objetivos="$(extraer_campo pattern) $(extraer_campo path)"
elif [ "$herramienta" = "Bash" ]
then
  objetivos=$(extraer_campo command)
else
  exit 0
fi

if hay_archivo_env_en_texto "$objetivos"
then
  echo "Bloqueado por el hook bloquear_lectura_env.sh: no se pueden leer archivos .env (pueden contener secretos como JWT_SECRET). Usa .env.example para consultar las variables necesarias." >&2
  exit 2
fi

exit 0
