FROM node:18-alpine

WORKDIR /app

COPY package*.json ./

RUN npm install --production

COPY . .

# Koyeb (and most platforms) inject PORT at runtime — no hardcoded value needed
EXPOSE 8000

CMD ["node", "server.js"]
