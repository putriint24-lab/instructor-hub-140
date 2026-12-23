FROM node:20-alpine AS build
WORKDIR /src
COPY frontend/package.json frontend/yarn.lock ./
RUN yarn install --frozen-lockfile --network-timeout 600000
COPY frontend/ ./
ARG REACT_APP_BACKEND_URL=""
RUN printf "REACT_APP_BACKEND_URL=%s\nGENERATE_SOURCEMAP=false\n" "$REACT_APP_BACKEND_URL" > .env && yarn build

FROM nginx:1.27-alpine
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /src/build /usr/share/nginx/html
EXPOSE 80
