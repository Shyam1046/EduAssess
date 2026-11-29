# syntax=docker/dockerfile:1

FROM maven:3.9.9-eclipse-temurin-21-alpine AS build
WORKDIR /build

COPY eureka-server/pom.xml ./eureka-server/pom.xml
COPY api-gateway/pom.xml ./api-gateway/pom.xml
RUN (mvn -B -f eureka-server/pom.xml dependency:go-offline || true) && \
    (mvn -B -f api-gateway/pom.xml dependency:go-offline || true)

COPY eureka-server/src ./eureka-server/src
COPY api-gateway/src ./api-gateway/src
RUN mvn -B -f eureka-server/pom.xml package -DskipTests && \
    mvn -B -f api-gateway/pom.xml package -DskipTests

FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
COPY --from=build /build/eureka-server/target/*.jar eureka-server.jar
COPY --from=build /build/api-gateway/target/*.jar api-gateway.jar
COPY deploy/gateway-eureka/start.sh /app/start.sh
RUN sed -i 's/\r$//' /app/start.sh && chmod +x /app/start.sh

EXPOSE 8000 8761
ENTRYPOINT ["/app/start.sh"]
