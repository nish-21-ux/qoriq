CREATE TABLE "GuardianAccessToken" (
    "id" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "guardianId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "GuardianAccessToken_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "GuardianAccessToken_tokenHash_key" ON "GuardianAccessToken"("tokenHash");
CREATE INDEX "GuardianAccessToken_guardianId_idx" ON "GuardianAccessToken"("guardianId");
ALTER TABLE "GuardianAccessToken" ADD CONSTRAINT "GuardianAccessToken_guardianId_fkey" FOREIGN KEY ("guardianId") REFERENCES "Guardian"("id") ON DELETE CASCADE ON UPDATE CASCADE;
