-- CreateTable
CREATE TABLE "CardPhoto" (
    "cardId" TEXT NOT NULL PRIMARY KEY,
    "data" BLOB NOT NULL,
    "mime" TEXT NOT NULL,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "CardPhoto_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "Card" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
