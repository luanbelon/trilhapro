-- AlterTable
ALTER TABLE "AnalysisJob" ADD COLUMN     "completedStages" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "heartbeatAt" TIMESTAMP(3),
ADD COLUMN     "partialJson" JSONB;
