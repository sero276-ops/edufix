# mirror.gcr.io: копия Docker Hub у Google. Так сборка в Cloud Shell не упирается в лимит скачиваний.
FROM --platform=$BUILDPLATFORM mirror.gcr.io/library/node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build

FROM mirror.gcr.io/library/nginx:stable-alpine
# Значения по умолчанию. В Cloud Run их переопределяет Terraform
ENV API_SCHEME=https API_PORT=443 API_RATE=20 API_BURST=40 AI_RATE=2 AI_BURST=5
# Подставлять только эти переменные: остальные знаки доллара в настройках принадлежат nginx.
# NGINX_LOCAL_RESOLVERS образ берёт из /etc/resolv.conf сам
ENV NGINX_ENTRYPOINT_LOCAL_RESOLVERS=1 NGINX_ENVSUBST_FILTER="^(API|AI|NGINX_LOCAL)_"
COPY nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
