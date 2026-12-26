ALTER TABLE "card" ALTER COLUMN "reminderMinutes" SET DATA TYPE integer[] USING CASE WHEN "reminderMinutes" IS NULL THEN NULL ELSE ARRAY["reminderMinutes"] END;
