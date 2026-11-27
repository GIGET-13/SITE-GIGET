FROM node:22-alpine
ARG APP_VERSION=dev
ENV NODE_ENV=production APP_VERSION=${APP_VERSION}
WORKDIR /app

COPY package*.json ./
RUN node -e "const fs=require('fs'),p=JSON.parse(fs.readFileSync('package.json')); \
    if(p.dependencies){delete p.dependencies['node-windows']; delete p.dependencies['viae-domo-backend'];} \
    fs.writeFileSync('package.json',JSON.stringify(p,null,2));" \
    && npm install --omit=dev

COPY --chown=node:node src ./src
USER node

CMD ["node", "--env-file=/run/secrets/app_env", "src/app.js"]