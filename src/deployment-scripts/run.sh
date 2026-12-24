#!/bin/sh
# Точка входа Lambda. Адаптер запускает этот файл и ждёт ответа на /api/ping.
# preferIPv6Addresses=system: в VPC выход в интернет есть только по IPv6.
exec java -XX:+UseSerialGC -XX:TieredStopAtLevel=1 -XX:MaxRAMPercentage=75 \
  -Djava.net.preferIPv6Addresses=system \
  -jar app.jar
