# mirror.gcr.io: копия Docker Hub у Google. Так сборка в Cloud Shell не упирается в лимит скачиваний.
FROM --platform=$BUILDPLATFORM mirror.gcr.io/library/eclipse-temurin:21-jdk AS build
WORKDIR /app
COPY .mvn .mvn
COPY mvnw pom.xml ./
# Библиотеки отдельным слоем: при правке кода они не скачиваются заново
RUN ./mvnw -B -q dependency:go-offline
COPY src src
RUN ./mvnw -B -q -DskipTests package \
 && java -Djarmode=tools -jar target/prjctEdufix-*.jar extract --destination out --application-filename app.jar

FROM mirror.gcr.io/library/eclipse-temurin:21-jre
RUN useradd --system --uid 10001 edufix
WORKDIR /app
COPY --from=build /app/out/lib lib
COPY --from=build /app/out/app.jar app.jar
# Пробный запуск без базы: Java записывает загруженные классы в app.jsa и потом стартует быстрее.
# Если он не удался, образ всё равно рабочий, просто старт дольше
RUN SPRING_PROFILES_ACTIVE=cloud java -XX:ArchiveClassesAtExit=app.jsa -Dspring.context.exit=onRefresh -jar app.jar > /dev/null 2>&1 || true
USER edufix
EXPOSE 8080
ENTRYPOINT ["java", "-XX:SharedArchiveFile=app.jsa", "-XX:+UseSerialGC", "-XX:TieredStopAtLevel=1", "-XX:MaxRAMPercentage=70", "-jar", "app.jar"]
