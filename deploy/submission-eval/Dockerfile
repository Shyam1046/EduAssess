# syntax=docker/dockerfile:1

FROM maven:3.9.9-eclipse-temurin-21-alpine AS build
WORKDIR /build

COPY submission-service/pom.xml ./submission-service/pom.xml
COPY evaluation-service/pom.xml ./evaluation-service/pom.xml
RUN (mvn -B -f submission-service/pom.xml dependency:go-offline || true) && \
    (mvn -B -f evaluation-service/pom.xml dependency:go-offline || true)

COPY submission-service/src ./submission-service/src
COPY evaluation-service/src ./evaluation-service/src
RUN mvn -B -f submission-service/pom.xml package -DskipTests && \
    mvn -B -f evaluation-service/pom.xml package -DskipTests

FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
COPY --from=build /build/submission-service/target/*.jar submission-service.jar
COPY --from=build /build/evaluation-service/target/*.jar evaluation-service.jar
COPY deploy/submission-eval/start.sh /app/start.sh
RUN sed -i 's/\r$//' /app/start.sh && chmod +x /app/start.sh

EXPOSE 8003 8004
ENTRYPOINT ["/app/start.sh"]
