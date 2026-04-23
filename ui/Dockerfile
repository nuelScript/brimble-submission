# Build stage
FROM node:20-alpine as build
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
RUN npm run build

# Production stage
FROM alpine
COPY --from=build /app/dist /dist
CMD ["cp", "-rv", "/dist/.", "/shared/"]
