-- Incubated startups from the incubation records (IMS), shown in the public directory
CREATE TABLE "PortfolioStartup" (
    "id" TEXT NOT NULL,
    "imsId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "founderName" TEXT,
    "email" TEXT,
    "category" TEXT NOT NULL,
    "sector" TEXT NOT NULL,
    "stage" TEXT NOT NULL,
    "programme" TEXT NOT NULL DEFAULT 'Incubation',
    "brief" TEXT NOT NULL,
    "sdgs" INTEGER[],
    "website" TEXT,
    "isPublic" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PortfolioStartup_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "PortfolioStartup_imsId_key" ON "PortfolioStartup"("imsId");
CREATE INDEX "PortfolioStartup_isPublic_idx" ON "PortfolioStartup"("isPublic");
