FROM node:22-alpine
WORKDIR /app
# Contenedor mínimo para el pre-calentamiento horario.
# Requiere la variable de entorno WARMUP_URL con el endpoint y el token.
CMD ["node", "-e", "fetch(process.env.WARMUP_URL).then(r => r.text()).then(t => console.log(t)).catch(e => { console.error(e); process.exit(1); })"]
