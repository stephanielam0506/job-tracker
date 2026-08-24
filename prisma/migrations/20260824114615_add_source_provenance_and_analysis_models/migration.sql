-- CreateTable
CREATE TABLE "SearchProfile" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "boardToken" TEXT NOT NULL,
    "company" TEXT NOT NULL,
    "filtersJson" TEXT NOT NULL DEFAULT '{}',
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "SearchProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SearchRun" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "searchProfileId" TEXT,
    "source" TEXT NOT NULL,
    "triggeredBy" TEXT NOT NULL,
    "queryJson" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "received" INTEGER NOT NULL DEFAULT 0,
    "valid" INTEGER NOT NULL DEFAULT 0,
    "rejected" INTEGER NOT NULL DEFAULT 0,
    "newListings" INTEGER NOT NULL DEFAULT 0,
    "newSnapshots" INTEGER NOT NULL DEFAULT 0,
    "unchanged" INTEGER NOT NULL DEFAULT 0,
    "errorSummary" TEXT,
    "startedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" DATETIME,
    CONSTRAINT "SearchRun_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "SearchRun_searchProfileId_fkey" FOREIGN KEY ("searchProfileId") REFERENCES "SearchProfile" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CandidateDocument" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "resumeDocumentId" TEXT,
    "fileName" TEXT NOT NULL,
    "storageKey" TEXT NOT NULL,
    "documentType" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "extractedText" TEXT,
    "extractionStatus" TEXT NOT NULL DEFAULT 'PENDING',
    "parserVersion" TEXT,
    "uploadedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "approvedAt" DATETIME,
    CONSTRAINT "CandidateDocument_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CandidateDocument_resumeDocumentId_fkey" FOREIGN KEY ("resumeDocumentId") REFERENCES "ResumeDocument" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CandidateEvidence" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "candidateDocumentId" TEXT,
    "category" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "skillsJson" TEXT NOT NULL DEFAULT '[]',
    "roleFamiliesJson" TEXT NOT NULL DEFAULT '[]',
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "CandidateEvidence_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CandidateEvidence_candidateDocumentId_fkey" FOREIGN KEY ("candidateDocumentId") REFERENCES "CandidateDocument" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "JobRequirement" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "snapshotId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "sourceText" TEXT NOT NULL,
    "normalizedText" TEXT NOT NULL,
    "sourceSection" TEXT,
    "sourceOffset" INTEGER,
    "skillsJson" TEXT NOT NULL DEFAULT '[]',
    "activitiesJson" TEXT NOT NULL DEFAULT '[]',
    "extractorVersion" TEXT,
    "reviewStatus" TEXT NOT NULL DEFAULT 'PENDING',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "JobRequirement_snapshotId_fkey" FOREIGN KEY ("snapshotId") REFERENCES "JobSnapshot" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "JobAnalysis" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "snapshotId" TEXT NOT NULL,
    "analyzerVersion" TEXT NOT NULL,
    "fitLabel" TEXT NOT NULL DEFAULT 'INSUFFICIENT_EVIDENCE',
    "fitScore" REAL,
    "ruleResultsJson" TEXT NOT NULL DEFAULT '{}',
    "scoreComponentsJson" TEXT NOT NULL DEFAULT '{}',
    "evidenceJson" TEXT NOT NULL DEFAULT '[]',
    "gapsJson" TEXT NOT NULL DEFAULT '[]',
    "provider" TEXT,
    "model" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "JobAnalysis_snapshotId_fkey" FOREIGN KEY ("snapshotId") REFERENCES "JobSnapshot" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "SearchProfile_userId_source_idx" ON "SearchProfile"("userId", "source");

-- CreateIndex
CREATE UNIQUE INDEX "SearchProfile_userId_source_boardToken_key" ON "SearchProfile"("userId", "source", "boardToken");

-- CreateIndex
CREATE INDEX "SearchRun_userId_startedAt_idx" ON "SearchRun"("userId", "startedAt");

-- CreateIndex
CREATE INDEX "SearchRun_searchProfileId_startedAt_idx" ON "SearchRun"("searchProfileId", "startedAt");

-- CreateIndex
CREATE UNIQUE INDEX "CandidateDocument_resumeDocumentId_key" ON "CandidateDocument"("resumeDocumentId");

-- CreateIndex
CREATE INDEX "CandidateDocument_userId_uploadedAt_idx" ON "CandidateDocument"("userId", "uploadedAt");

-- CreateIndex
CREATE INDEX "CandidateEvidence_userId_status_active_idx" ON "CandidateEvidence"("userId", "status", "active");

-- CreateIndex
CREATE INDEX "CandidateEvidence_candidateDocumentId_idx" ON "CandidateEvidence"("candidateDocumentId");

-- CreateIndex
CREATE INDEX "JobRequirement_snapshotId_kind_idx" ON "JobRequirement"("snapshotId", "kind");

-- CreateIndex
CREATE UNIQUE INDEX "JobAnalysis_snapshotId_key" ON "JobAnalysis"("snapshotId");
