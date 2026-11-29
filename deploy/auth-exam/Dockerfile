# syntax=docker/dockerfile:1

FROM maven:3.9.9-eclipse-temurin-21-alpine AS build
WORKDIR /build

COPY auth-service/pom.xml ./auth-service/pom.xml
COPY exam-service/pom.xml ./exam-service/pom.xml
RUN (mvn -B -f auth-service/pom.xml dependency:go-offline || true) && \
    (mvn -B -f exam-service/pom.xml dependency:go-offline || true)

COPY auth-service/src ./auth-service/src
COPY exam-service/src ./exam-service/src
RUN mvn -B -f auth-service/pom.xml package -DskipTests && \
    mvn -B -f exam-service/pom.xml package -DskipTests

FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
COPY --from=build /build/auth-service/target/*.jar auth-service.jar
COPY --from=build /build/exam-service/target/*.jar exam-service.jar
COPY deploy/auth-exam/start.sh /app/start.sh
RUN sed -i 's/\r$//' /app/start.sh && chmod +x /app/start.sh

EXPOSE 8001 8002
ENTRYPOINT ["/app/start.sh"]
