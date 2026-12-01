FROM golang:1.23-alpine AS builder
WORKDIR /app
COPY go.mod ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -o /ivoirepro-api ./cmd/api

FROM alpine:3.20
RUN apk add --no-cache ca-certificates tzdata
ENV TZ=Africa/Abidjan
WORKDIR /app
COPY --from=builder /ivoirepro-api /app/ivoirepro-api
EXPOSE 8080
USER nobody:nobody
ENTRYPOINT ["/app/ivoirepro-api"]
