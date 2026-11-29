FROM node:24-alpine

WORKDIR /app

# Build arg: this branch's store (see .dockerignore)
ARG ENV_FILE=.env.ramorn-stationery

COPY package.json .
COPY package-lock.json .
# legacy-peer-deps: the MUI v4/v5 peer conflict (see .npmrc)
COPY .npmrc .

RUN npm install

RUN npm i -g serve

COPY . .

# Replace .env with selected env file
COPY ${ENV_FILE} .env

RUN npm run build

EXPOSE 3000

CMD ["npm", "run", "serve"]