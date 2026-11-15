FROM maven:3.9.9-eclipse-temurin-21 AS build

WORKDIR /workspace
COPY pom.xml ./
COPY src ./src
RUN mvn -B -ntp -DskipTests package

FROM eclipse-temurin:21-jre-jammy AS runtime

WORKDIR /app
RUN groupadd --system --gid 10001 astrohealth \
    && useradd --system --uid 10001 --gid astrohealth --home-dir /app astrohealth
COPY --from=build --chown=10001:10001 /workspace/target/astro-health-0.0.1-SNAPSHOT.jar /app/app.jar

USER 10001:10001
ENV SPRING_PROFILES_ACTIVE=render
EXPOSE 8080
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75.0", "-XX:+ExitOnOutOfMemoryError", "-jar", "/app/app.jar"]
