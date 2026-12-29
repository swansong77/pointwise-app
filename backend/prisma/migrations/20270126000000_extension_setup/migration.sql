-- An extension token may be limited to one household member: it then reads and writes only their cards, points and offers
ALTER TABLE "PersonalAccessToken" ADD COLUMN "profileId" TEXT;
ALTER TABLE "PersonalAccessToken" ADD CONSTRAINT "PersonalAccessToken_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "Profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- One-time links that connect a browser to PointWise without typing an address or a token
CREATE TABLE "ExtensionSetup" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "profileId" TEXT,
    "selfService" BOOLEAN NOT NULL DEFAULT false,
    "codeHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ExtensionSetup_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ExtensionSetup_codeHash_key" ON "ExtensionSetup"("codeHash");
CREATE INDEX "ExtensionSetup_userId_idx" ON "ExtensionSetup"("userId");
ALTER TABLE "ExtensionSetup" ADD CONSTRAINT "ExtensionSetup_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ExtensionSetup" ADD CONSTRAINT "ExtensionSetup_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "Profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
