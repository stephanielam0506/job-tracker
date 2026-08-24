-- CreateTable
CREATE TABLE "JobListing" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "sourceKey" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "company" TEXT NOT NULL,
    "companyNormalized" TEXT NOT NULL,
    "roleNormalized" TEXT NOT NULL,
    "location" TEXT,
    "originalUrl" TEXT NOT NULL,
    "decision" TEXT NOT NULL DEFAULT 'SAVED',
    "note" TEXT,
    "linkedApplicationId" TEXT,
    "firstSeen" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeen" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "JobListing_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "JobListing_linkedApplicationId_fkey" FOREIGN KEY ("linkedApplicationId") REFERENCES "Application" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "JobSnapshot" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "listingId" TEXT NOT NULL,
    "collectedAt" DATETIME NOT NULL,
    "rawTitle" TEXT NOT NULL,
    "rawCompany" TEXT NOT NULL,
    "rawLocation" TEXT,
    "rawSalary" TEXT,
    "description" TEXT,
    "contentHash" TEXT NOT NULL,
    "rawPayload" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "JobSnapshot_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "JobListing" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "JobListing_userId_decision_lastSeen_idx" ON "JobListing"("userId", "decision", "lastSeen");

-- CreateIndex
CREATE INDEX "JobListing_userId_companyNormalized_roleNormalized_idx" ON "JobListing"("userId", "companyNormalized", "roleNormalized");

-- CreateIndex
CREATE UNIQUE INDEX "JobListing_userId_source_sourceKey_key" ON "JobListing"("userId", "source", "sourceKey");

-- CreateIndex
CREATE INDEX "JobSnapshot_listingId_collectedAt_idx" ON "JobSnapshot"("listingId", "collectedAt");

-- CreateIndex
CREATE UNIQUE INDEX "JobSnapshot_listingId_contentHash_key" ON "JobSnapshot"("listingId", "contentHash");
