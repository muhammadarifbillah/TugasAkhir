-- AlterTable
ALTER TABLE "ai_recommendations" ADD COLUMN     "basis" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "feedback" INTEGER;

-- AlterTable
ALTER TABLE "projects" ADD COLUMN     "designPrefs" JSONB,
ADD COLUMN     "idea" JSONB,
ADD COLUMN     "needs" JSONB,
ADD COLUMN     "security" JSONB,
ADD COLUMN     "uxPrefs" JSONB;
