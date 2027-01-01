# Stage 1: Multi-stage Maven build with JDK 21
FROM maven:3.9.9-eclipse-temurin-21 AS build

WORKDIR /app

# Prefer IPv4 inside container build networks to avoid IPv6 unreachable errors
ENV MAVEN_OPTS="-Djava.net.preferIPv4Stack=true"

COPY pom.xml .
COPY src ./src

RUN --mount=type=cache,target=/root/.m2 mvn clean package -DskipTests -B

# Stage 2: Minimal Java 21 runtime image
FROM eclipse-temurin:21-jre

WORKDIR /app

COPY --from=build /app/target/ecommerce-app.jar app.jar

EXPOSE 8080

ENTRYPOINT ["java", "-jar", "app.jar"]
