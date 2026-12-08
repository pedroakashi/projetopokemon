-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "username" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "LoginAttempt" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "ip" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "success" BOOLEAN NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "Card" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "numberRaw" TEXT NOT NULL,
    "number" TEXT,
    "setTotal" TEXT,
    "language" TEXT NOT NULL DEFAULT 'JP',
    "setCode" TEXT,
    "setName" TEXT,
    "tcgdexId" TEXT,
    "tcgdexLang" TEXT,
    "imageUrl" TEXT,
    "imageIsIllustrative" BOOLEAN NOT NULL DEFAULT false,
    "customImagePath" TEXT,
    "ligaUrl" TEXT,
    "ligaEd" TEXT,
    "ligaNum" TEXT,
    "condition" TEXT,
    "notes" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDENTE',
    "statusReason" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "CardCandidate" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "cardId" TEXT NOT NULL,
    "tcgdexId" TEXT NOT NULL,
    "tcgdexLang" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "setCode" TEXT,
    "setName" TEXT,
    "setTotal" TEXT,
    "imageUrl" TEXT,
    "imageIsIllustrative" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "CardCandidate_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "Card" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Purchase" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "paidTotalCents" INTEGER NOT NULL,
    "purchaseDate" DATETIME NOT NULL,
    "notes" TEXT,
    "rawLine" TEXT,
    "sourceLine" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "PurchaseItem" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "purchaseId" TEXT NOT NULL,
    "cardId" TEXT,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "allocatedCents" INTEGER,
    "rawText" TEXT,
    CONSTRAINT "PurchaseItem_purchaseId_fkey" FOREIGN KEY ("purchaseId") REFERENCES "Purchase" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "PurchaseItem_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "Card" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "PriceHistory" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "cardId" TEXT NOT NULL,
    "valueCents" INTEGER NOT NULL,
    "source" TEXT NOT NULL,
    "originalValue" REAL,
    "currency" TEXT,
    "fxRate" REAL,
    "fetchedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PriceHistory_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "Card" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "LotValueHistory" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "purchaseId" TEXT NOT NULL,
    "valueCents" INTEGER NOT NULL,
    "source" TEXT NOT NULL,
    "date" DATETIME NOT NULL,
    CONSTRAINT "LotValueHistory_purchaseId_fkey" FOREIGN KEY ("purchaseId") REFERENCES "Purchase" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");

-- CreateIndex
CREATE INDEX "LoginAttempt_ip_createdAt_idx" ON "LoginAttempt"("ip", "createdAt");

-- CreateIndex
CREATE INDEX "LoginAttempt_username_createdAt_idx" ON "LoginAttempt"("username", "createdAt");

-- CreateIndex
CREATE INDEX "Card_status_idx" ON "Card"("status");

-- CreateIndex
CREATE UNIQUE INDEX "Card_name_numberRaw_language_key" ON "Card"("name", "numberRaw", "language");

-- CreateIndex
CREATE INDEX "CardCandidate_cardId_idx" ON "CardCandidate"("cardId");

-- CreateIndex
CREATE INDEX "PurchaseItem_purchaseId_idx" ON "PurchaseItem"("purchaseId");

-- CreateIndex
CREATE INDEX "PurchaseItem_cardId_idx" ON "PurchaseItem"("cardId");

-- CreateIndex
CREATE INDEX "PriceHistory_cardId_source_fetchedAt_idx" ON "PriceHistory"("cardId", "source", "fetchedAt");

-- CreateIndex
CREATE INDEX "LotValueHistory_purchaseId_date_idx" ON "LotValueHistory"("purchaseId", "date");
