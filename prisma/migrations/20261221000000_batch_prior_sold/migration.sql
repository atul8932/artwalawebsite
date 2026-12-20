-- Students who enrolled offline before the website: counted as sold seats in the public numbers and
-- in seat availability. Defaults to 0, so nothing changes until an admin enters real numbers.
ALTER TABLE "Batch" ADD COLUMN "priorBasicSold" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Batch" ADD COLUMN "priorProSold" INTEGER NOT NULL DEFAULT 0;
