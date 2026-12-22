FROM mcr.microsoft.com/dotnet/sdk:9.0 AS build
WORKDIR /src

COPY backend/LinguaCoach/LinguaCoach.sln ./
COPY backend/LinguaCoach/LinguaCoach.Api/LinguaCoach.Api.csproj LinguaCoach.Api/
COPY backend/LinguaCoach/LinguaCoach.Domain/LinguaCoach.Domain.csproj LinguaCoach.Domain/
COPY backend/LinguaCoach/LinguaCoach.Infrastructure/LinguaCoach.Infrastructure.csproj LinguaCoach.Infrastructure/
RUN dotnet restore LinguaCoach.sln

COPY backend/LinguaCoach/ ./
RUN dotnet publish LinguaCoach.Api/LinguaCoach.Api.csproj \
    --configuration Release \
    --no-restore \
    --output /app/publish

FROM mcr.microsoft.com/dotnet/aspnet:9.0 AS runtime
RUN apt-get update \
    && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY --from=build /app/publish ./

ENV ASPNETCORE_URLS=http://+:8080
EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=5 \
    CMD curl --fail http://localhost:8080/healthz || exit 1

ENTRYPOINT ["dotnet", "LinguaCoach.Api.dll"]
