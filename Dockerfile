FROM node:20-bookworm

RUN apt-get update \
  && apt-get install -y --no-install-recommends bash ca-certificates curl git \
  && rm -rf /var/lib/apt/lists/*

RUN corepack enable && corepack prepare pnpm@10.33.2 --activate

# Foundry is needed only for the full local Anvil/MockUSDC proof.
RUN curl -L https://foundry.paradigm.xyz | bash
ENV PATH="/root/.foundry/bin:${PATH}"
RUN foundryup

WORKDIR /app
COPY . .

RUN pnpm install --frozen-lockfile

CMD ["pnpm", "doctor"]
