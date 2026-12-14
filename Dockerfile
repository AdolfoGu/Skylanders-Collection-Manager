FROM rust:1-bookworm AS build
WORKDIR /app
COPY Cargo.toml ./
COPY src ./src
COPY web ./web
RUN cargo build --release
FROM debian:bookworm-slim
WORKDIR /app
RUN useradd --system --uid 10001 --create-home skylanders && mkdir -p /app/data && chown skylanders /app/data
COPY --from=build /app/target/release/skylanders-collection-manager /usr/local/bin/skylanders
COPY web ./web
USER skylanders
ENV DATA_DIR=/app/data BIND_ADDR=0.0.0.0:8080
EXPOSE 8080
ENTRYPOINT ["skylanders"]
