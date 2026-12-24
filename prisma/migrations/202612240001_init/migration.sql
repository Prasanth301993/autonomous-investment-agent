CREATE TABLE "User" (
"id" TEXT NOT NULL, "email" TEXT NOT NULL, "passwordHash" TEXT NOT NULL,
"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "User_pkey" PRIMARY KEY ("id"));
CREATE TABLE "Asset" (
"id" TEXT NOT NULL, "symbol" TEXT NOT NULL, "name" TEXT NOT NULL, "assetType" TEXT NOT NULL,
"externalId" TEXT, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
CONSTRAINT "Asset_pkey" PRIMARY KEY ("id"));
CREATE TABLE "Trade" (
"id" TEXT NOT NULL, "userId" TEXT NOT NULL, "assetId" TEXT NOT NULL, "side" TEXT NOT NULL,
"quantity" DECIMAL(30,12) NOT NULL, "price" DECIMAL(24,8) NOT NULL,
"fees" DECIMAL(24,8) NOT NULL DEFAULT 0, "mode" TEXT NOT NULL DEFAULT 'PAPER',
"status" TEXT NOT NULL DEFAULT 'FILLED', "orderRef" TEXT, "notes" TEXT,
"executedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "Trade_pkey" PRIMARY KEY ("id"));
CREATE TABLE "ResearchReport" (
"id" TEXT NOT NULL, "userId" TEXT NOT NULL, "assetId" TEXT, "title" TEXT NOT NULL, "score" INTEGER NOT NULL,
"thesis" TEXT NOT NULL, "bullCase" TEXT NOT NULL, "baseCase" TEXT NOT NULL, "bearCase" TEXT NOT NULL,
"risks" TEXT NOT NULL, "sources" JSONB NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
CONSTRAINT "ResearchReport_pkey" PRIMARY KEY ("id"));
CREATE TABLE "ScanRun" (
"id" TEXT NOT NULL, "source" TEXT NOT NULL, "status" TEXT NOT NULL, "candidates" INTEGER NOT NULL DEFAULT 0,
"summary" TEXT, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "ScanRun_pkey" PRIMARY KEY ("id"));
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE UNIQUE INDEX "Asset_symbol_assetType_key" ON "Asset"("symbol","assetType");
CREATE INDEX "Trade_userId_executedAt_idx" ON "Trade"("userId","executedAt");
CREATE INDEX "ResearchReport_userId_createdAt_idx" ON "ResearchReport"("userId","createdAt");
ALTER TABLE "Trade" ADD CONSTRAINT "Trade_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Trade" ADD CONSTRAINT "Trade_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "Asset"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ResearchReport" ADD CONSTRAINT "ResearchReport_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ResearchReport" ADD CONSTRAINT "ResearchReport_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "Asset"("id") ON DELETE SET NULL ON UPDATE CASCADE;