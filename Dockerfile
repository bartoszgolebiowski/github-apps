FROM node:20-alpine

WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm install --omit=dev

COPY src ./src
COPY .env.example ./
COPY resources ./resources

EXPOSE 3001

CMD ["npm", "start"]
