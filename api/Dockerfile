FROM node:20-slim

# Install dependencies
RUN apt-get update && apt-get install -y \
    curl \
    git \
    && curl -fsSL https://get.docker.com | sh \
    && rm -rf /var/lib/apt/lists/*

# Install Railpack
RUN curl -sSL https://railpack.com/install.sh | sh

WORKDIR /app

# Copy package files
COPY package*.json ./
RUN npm install

# Copy prisma schema and generate client
COPY prisma ./prisma/
RUN npx prisma generate

# Copy source code
COPY . .

# Create directory for SQLite and builds
RUN mkdir -p data builds

EXPOSE 3000

# Ensure the database is initialized on startup
CMD ["sh", "-c", "npx prisma db push && npm start"]
