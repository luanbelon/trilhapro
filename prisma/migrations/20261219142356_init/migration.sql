-- CreateEnum
CREATE TYPE "ThemePreference" AS ENUM ('LIGHT', 'DARK', 'SYSTEM');

-- CreateEnum
CREATE TYPE "NoticeProcessingStatus" AS ENUM ('UPLOADED', 'QUEUED', 'PROCESSING', 'COMPLETED', 'FAILED', 'CANCELLED', 'NOT_A_NOTICE');

-- CreateEnum
CREATE TYPE "AnalysisJobStage" AS ENUM ('UPLOADING', 'PREPARING', 'GENERAL_INFO', 'POSITIONS', 'DATES', 'EXAM_STRUCTURE', 'SYLLABUS', 'VALIDATING', 'FINALIZING', 'DONE');

-- CreateEnum
CREATE TYPE "AnalysisJobStatus" AS ENUM ('QUEUED', 'RUNNING', 'COMPLETED', 'FAILED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "InterestStatus" AS ENUM ('UNDECIDED', 'INTERESTED', 'DECIDE_LATER', 'NOT_INTERESTED');

-- CreateEnum
CREATE TYPE "RegistrationStatus" AS ENUM ('WAITING_OPENING', 'OPEN', 'SUBMITTED', 'CONFIRMED', 'NOT_SUBMITTED', 'CLOSED');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('NOT_APPLICABLE', 'PENDING', 'PAID', 'WAIVER_REQUESTED', 'WAIVER_GRANTED', 'WAIVER_DENIED');

-- CreateEnum
CREATE TYPE "DateKind" AS ENUM ('NOTICE_PUBLICATION', 'REGISTRATION_START', 'REGISTRATION_END', 'FEE_WAIVER_START', 'FEE_WAIVER_END', 'FEE_WAIVER_RESULT', 'APPEAL_DEADLINE', 'PAYMENT_DEADLINE', 'EXAM_LOCATION', 'OBJECTIVE_EXAM', 'ESSAY_EXAM', 'ANSWER_KEY', 'PRELIMINARY_RESULT', 'FINAL_RESULT', 'PHYSICAL_TEST', 'PSYCHOLOGICAL', 'TITLE_EXAM', 'CUSTOM', 'OTHER');

-- CreateEnum
CREATE TYPE "DateCertainty" AS ENUM ('CONFIRMED', 'EXPECTED');

-- CreateEnum
CREATE TYPE "KnowledgeLevel" AS ENUM ('NEVER_STUDIED', 'BASIC', 'INTERMEDIATE', 'ADVANCED', 'MASTERY');

-- CreateEnum
CREATE TYPE "PriorityLevel" AS ENUM ('VERY_HIGH', 'HIGH', 'MEDIUM', 'LOW');

-- CreateEnum
CREATE TYPE "TopicStatus" AS ENUM ('NOT_STARTED', 'IN_PROGRESS', 'COMPLETED', 'IN_REVIEW', 'NEEDS_REINFORCEMENT');

-- CreateEnum
CREATE TYPE "ActivityType" AS ENUM ('THEORY', 'QUESTIONS', 'REVIEW', 'ESSAY', 'CUSTOM');

-- CreateEnum
CREATE TYPE "ActivityStatus" AS ENUM ('PENDING', 'IN_PROGRESS', 'COMPLETED', 'SKIPPED', 'OVERDUE');

-- CreateEnum
CREATE TYPE "SessionStatus" AS ENUM ('RUNNING', 'PAUSED', 'COMPLETED', 'ABANDONED');

-- CreateEnum
CREATE TYPE "ReviewRating" AS ENUM ('VERY_EASY', 'EASY', 'REGULAR', 'HARD', 'FORGOT');

-- CreateEnum
CREATE TYPE "ReviewStatus" AS ENUM ('PENDING', 'COMPLETED', 'SKIPPED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('REGISTRATION_OPENING', 'REGISTRATION_CLOSING', 'PAYMENT_DEADLINE', 'EXAM', 'REVIEW', 'STUDY', 'SYSTEM');

-- CreateEnum
CREATE TYPE "NotificationChannel" AS ENUM ('IN_APP', 'EMAIL', 'PUSH', 'WHATSAPP');

-- CreateEnum
CREATE TYPE "VacancyModality" AS ENUM ('BROAD', 'PCD', 'RACIAL', 'INDIGENOUS', 'OTHER');

-- CreateEnum
CREATE TYPE "ManualChangeEntity" AS ENUM ('CONTEST', 'POSITION', 'IMPORTANT_DATE', 'EXAM_STAGE', 'SYLLABUS_ITEM', 'ATTENTION_POINT');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserSettings" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "timezone" TEXT NOT NULL DEFAULT 'America/Sao_Paulo',
    "theme" "ThemePreference" NOT NULL DEFAULT 'SYSTEM',
    "defaultDailyHours" DECIMAL(5,2) NOT NULL DEFAULT 3,
    "preferredSessionMinutes" INTEGER NOT NULL DEFAULT 50,
    "reviewOnWeekends" BOOLEAN NOT NULL DEFAULT true,
    "reviewOffsetsDays" INTEGER[] DEFAULT ARRAY[1, 7, 30]::INTEGER[],
    "alertLeadTimes" JSONB NOT NULL,
    "demoBannerDismissed" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UserSettings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Contest" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "agency" TEXT,
    "acronym" TEXT,
    "noticeNumber" TEXT,
    "year" INTEGER,
    "examBoard" TEXT,
    "contestType" TEXT,
    "geographicScope" TEXT,
    "states" TEXT[],
    "municipalities" TEXT[],
    "officialSite" TEXT,
    "registrationLink" TEXT,
    "publicationDate" DATE,
    "validityPeriod" TEXT,
    "extensionPossibility" TEXT,
    "hiringRegime" TEXT,
    "executiveSummary" TEXT,
    "totalImmediateVacancies" INTEGER,
    "salaryMin" DECIMAL(12,2),
    "salaryMax" DECIMAL(12,2),
    "educationSummary" TEXT,
    "processingStatus" "NoticeProcessingStatus" NOT NULL DEFAULT 'UPLOADED',
    "interestStatus" "InterestStatus" NOT NULL DEFAULT 'UNDECIDED',
    "archivedAt" TIMESTAMP(3),
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "analysisSource" TEXT NOT NULL DEFAULT 'pending',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Contest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NoticeDocument" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "contestId" TEXT NOT NULL,
    "originalName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "byteSize" INTEGER NOT NULL,
    "pageCount" INTEGER,
    "sha256" TEXT NOT NULL,
    "storageKey" TEXT NOT NULL,
    "storageDriver" TEXT NOT NULL DEFAULT 'local',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "NoticeDocument_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NoticeAnalysis" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "contestId" TEXT NOT NULL,
    "documentId" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "source" TEXT NOT NULL,
    "promptVersion" TEXT NOT NULL,
    "model" TEXT,
    "rawJson" JSONB NOT NULL,
    "validatedJson" JSONB NOT NULL,
    "inconsistencies" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "NoticeAnalysis_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AnalysisJob" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "contestId" TEXT NOT NULL,
    "documentId" TEXT,
    "status" "AnalysisJobStatus" NOT NULL DEFAULT 'QUEUED',
    "stage" "AnalysisJobStage" NOT NULL DEFAULT 'UPLOADING',
    "stageMessage" TEXT,
    "errorCode" TEXT,
    "errorMessage" TEXT,
    "retryCount" INTEGER NOT NULL DEFAULT 0,
    "cancelRequested" BOOLEAN NOT NULL DEFAULT false,
    "startedAt" TIMESTAMP(3),
    "finishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AnalysisJob_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Position" (
    "id" TEXT NOT NULL,
    "contestId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT,
    "area" TEXT,
    "specialty" TEXT,
    "education" TEXT,
    "requiredTraining" TEXT,
    "additionalRequirements" TEXT,
    "requiredExperience" TEXT,
    "professionalCouncil" TEXT,
    "workHours" TEXT,
    "initialPay" DECIMAL(12,2),
    "maximumPay" DECIMAL(12,2),
    "totalCompensation" DECIMAL(12,2),
    "bonuses" TEXT,
    "benefits" TEXT,
    "immediateVacancies" INTEGER,
    "reserveList" INTEGER,
    "broadCompetitionVacancies" INTEGER,
    "assignmentLocation" TEXT,
    "duties" TEXT,
    "registrationFee" DECIMAL(10,2),
    "sourcePage" INTEGER,
    "sourceItem" TEXT,
    "originalExtracted" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Position_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PositionLocation" (
    "id" TEXT NOT NULL,
    "positionId" TEXT NOT NULL,
    "city" TEXT,
    "state" TEXT,
    "notes" TEXT,

    CONSTRAINT "PositionLocation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Vacancy" (
    "id" TEXT NOT NULL,
    "positionId" TEXT NOT NULL,
    "modality" "VacancyModality" NOT NULL,
    "quantity" INTEGER,
    "includedInTotal" BOOLEAN NOT NULL DEFAULT true,
    "notes" TEXT,

    CONSTRAINT "Vacancy_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ImportantDate" (
    "id" TEXT NOT NULL,
    "contestId" TEXT NOT NULL,
    "positionId" TEXT,
    "kind" "DateKind" NOT NULL,
    "title" TEXT NOT NULL,
    "date" DATE,
    "localTime" TEXT,
    "timezone" TEXT,
    "timezoneAssumed" BOOLEAN NOT NULL DEFAULT false,
    "timeInformed" BOOLEAN NOT NULL DEFAULT false,
    "certainty" "DateCertainty" NOT NULL DEFAULT 'CONFIRMED',
    "location" TEXT,
    "stageName" TEXT,
    "sourcePage" INTEGER,
    "sourceItem" TEXT,
    "originalExtracted" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ImportantDate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExamStage" (
    "id" TEXT NOT NULL,
    "contestId" TEXT NOT NULL,
    "positionId" TEXT,
    "name" TEXT NOT NULL,
    "examType" TEXT,
    "questionCount" INTEGER,
    "maximumScore" DECIMAL(8,2),
    "minimumScore" DECIMAL(8,2),
    "approvalCriteria" TEXT,
    "eliminationCriteria" TEXT,
    "wrongAnswerPenalty" TEXT,
    "tieBreakCriteria" TEXT,
    "durationMinutes" INTEGER,
    "shift" TEXT,
    "essayContent" TEXT,
    "gradingCriteria" TEXT,
    "sourcePage" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ExamStage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExamSubject" (
    "id" TEXT NOT NULL,
    "stageId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "questionCount" INTEGER,
    "weight" DECIMAL(6,2),
    "minimumScore" DECIMAL(8,2),
    "sourcePage" INTEGER,

    CONSTRAINT "ExamSubject_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SyllabusItem" (
    "id" TEXT NOT NULL,
    "contestId" TEXT NOT NULL,
    "positionId" TEXT,
    "knowledgeGroup" TEXT,
    "subject" TEXT NOT NULL,
    "topic" TEXT NOT NULL,
    "subtopic" TEXT,
    "legislation" TEXT,
    "bibliography" TEXT,
    "originalWording" TEXT NOT NULL,
    "hierarchyPath" TEXT NOT NULL,
    "sourcePage" INTEGER,
    "sourceItem" TEXT,
    "originalExtracted" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SyllabusItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AttentionPoint" (
    "id" TEXT NOT NULL,
    "contestId" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "severity" TEXT NOT NULL,
    "sourcePage" INTEGER,
    "sourceItem" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AttentionPoint_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ContestParticipation" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "contestId" TEXT NOT NULL,
    "positionId" TEXT,
    "interestStatus" "InterestStatus" NOT NULL,
    "selectedArea" TEXT,
    "selectedSpecialty" TEXT,
    "selectedLocation" TEXT,
    "requirementsConfirmed" BOOLEAN NOT NULL DEFAULT false,
    "trailConfirmed" BOOLEAN NOT NULL DEFAULT false,
    "decidedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ContestParticipation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Registration" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "contestId" TEXT NOT NULL,
    "status" "RegistrationStatus" NOT NULL DEFAULT 'WAITING_OPENING',
    "paymentStatus" "PaymentStatus" NOT NULL DEFAULT 'NOT_APPLICABLE',
    "registrationNumber" TEXT,
    "registrationDate" DATE,
    "amountPaid" DECIMAL(10,2),
    "paymentDate" DATE,
    "candidateAreaUrl" TEXT,
    "examLocation" TEXT,
    "address" TEXT,
    "room" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Registration_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StudyAvailability" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "contestId" TEXT NOT NULL,
    "hoursPerDay" DECIMAL(5,2) NOT NULL,
    "weekdays" INTEGER[],
    "dayStartTime" TEXT,
    "dayEndTime" TEXT,
    "preferredSessionMinutes" INTEGER NOT NULL,
    "studyOnWeekends" BOOLEAN NOT NULL,
    "knowledgeBySubject" JSONB NOT NULL,
    "reserveReviewMinutes" INTEGER NOT NULL DEFAULT 30,
    "reserveQuestionMinutes" INTEGER NOT NULL DEFAULT 40,
    "targetFinishDate" DATE,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StudyAvailability_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StudyTrail" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "contestId" TEXT NOT NULL,
    "positionId" TEXT NOT NULL,
    "generationSource" TEXT NOT NULL,
    "coveragePercent" DECIMAL(5,2) NOT NULL,
    "estimatedHours" DECIMAL(8,2),
    "viabilityPercent" DECIMAL(5,2),
    "infeasibleContent" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StudyTrail_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StudySubject" (
    "id" TEXT NOT NULL,
    "trailId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "knowledgeGroup" TEXT,
    "examWeight" DECIMAL(6,2),
    "priority" "PriorityLevel" NOT NULL DEFAULT 'MEDIUM',
    "knowledgeLevel" "KnowledgeLevel" NOT NULL DEFAULT 'BASIC',
    "estimatedMinutes" INTEGER NOT NULL DEFAULT 0,
    "spentMinutes" INTEGER NOT NULL DEFAULT 0,
    "color" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StudySubject_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StudyModule" (
    "id" TEXT NOT NULL,
    "subjectId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "StudyModule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StudyTopic" (
    "id" TEXT NOT NULL,
    "moduleId" TEXT NOT NULL,
    "syllabusItemId" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "originalNoticeText" TEXT,
    "noticeReference" TEXT,
    "learningObjective" TEXT,
    "whatToStudy" TEXT,
    "fundamentalConcepts" TEXT,
    "prerequisites" TEXT,
    "estimatedMinutes" INTEGER NOT NULL DEFAULT 45,
    "difficulty" TEXT,
    "priority" "PriorityLevel" NOT NULL DEFAULT 'MEDIUM',
    "suggestedOrder" INTEGER NOT NULL DEFAULT 0,
    "status" "TopicStatus" NOT NULL DEFAULT 'NOT_STARTED',
    "isPedagogicalSuggestion" BOOLEAN NOT NULL DEFAULT false,
    "theoryDone" BOOLEAN NOT NULL DEFAULT false,
    "questionsDone" BOOLEAN NOT NULL DEFAULT false,
    "review24hDone" BOOLEAN NOT NULL DEFAULT false,
    "review7dDone" BOOLEAN NOT NULL DEFAULT false,
    "review30dDone" BOOLEAN NOT NULL DEFAULT false,
    "masteryPercent" INTEGER NOT NULL DEFAULT 0,
    "notes" TEXT,
    "completedAt" TIMESTAMP(3),
    "nextReviewAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StudyTopic_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StudyActivity" (
    "id" TEXT NOT NULL,
    "topicId" TEXT,
    "scheduleId" TEXT,
    "title" TEXT NOT NULL,
    "type" "ActivityType" NOT NULL,
    "estimatedMinutes" INTEGER NOT NULL,
    "status" "ActivityStatus" NOT NULL DEFAULT 'PENDING',
    "scheduledDate" DATE,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StudyActivity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StudySession" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "topicId" TEXT,
    "activityId" TEXT,
    "status" "SessionStatus" NOT NULL DEFAULT 'RUNNING',
    "startedAt" TIMESTAMP(3) NOT NULL,
    "pausedAt" TIMESTAMP(3),
    "endedAt" TIMESTAMP(3),
    "accumulatedSeconds" INTEGER NOT NULL DEFAULT 0,
    "lastHeartbeatAt" TIMESTAMP(3),
    "questionsSolved" INTEGER,
    "questionsCorrect" INTEGER,
    "questionsWrong" INTEGER,
    "perceivedDifficulty" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StudySession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StudySchedule" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "contestId" TEXT NOT NULL,
    "trailId" TEXT NOT NULL,
    "generatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cycleWeeks" INTEGER,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StudySchedule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Review" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "topicId" TEXT NOT NULL,
    "dueAt" TIMESTAMP(3) NOT NULL,
    "offsetDays" INTEGER NOT NULL,
    "status" "ReviewStatus" NOT NULL DEFAULT 'PENDING',
    "rating" "ReviewRating",
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Review_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Notification" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "contestId" TEXT,
    "type" "NotificationType" NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "eventKey" TEXT NOT NULL,
    "href" TEXT,
    "actionLabel" TEXT,
    "dueAt" TIMESTAMP(3),
    "readAt" TIMESTAMP(3),
    "dismissedUntil" TIMESTAMP(3),
    "critical" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NotificationPreference" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "channel" "NotificationChannel" NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "config" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "NotificationPreference_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PersonalNote" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "contestId" TEXT,
    "topicId" TEXT,
    "title" TEXT,
    "body" TEXT NOT NULL,
    "links" TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PersonalNote_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QuestionPerformance" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "topicId" TEXT,
    "subjectName" TEXT,
    "solved" INTEGER NOT NULL,
    "correct" INTEGER NOT NULL,
    "wrong" INTEGER NOT NULL,
    "accuracy" DECIMAL(5,2) NOT NULL,
    "studiedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "QuestionPerformance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AIUsageLog" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "contestId" TEXT,
    "provider" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "promptVersion" TEXT NOT NULL,
    "operation" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "durationMs" INTEGER,
    "inputTokens" INTEGER,
    "outputTokens" INTEGER,
    "errorMessage" TEXT,
    "resultJson" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AIUsageLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ManualChange" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "contestId" TEXT NOT NULL,
    "entity" "ManualChangeEntity" NOT NULL,
    "entityId" TEXT NOT NULL,
    "field" TEXT NOT NULL,
    "originalValue" JSONB,
    "newValue" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ManualChange_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CalendarEvent" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "contestId" TEXT,
    "title" TEXT NOT NULL,
    "kind" "DateKind" NOT NULL,
    "date" DATE NOT NULL,
    "localTime" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CalendarEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "UserSettings_userId_key" ON "UserSettings"("userId");

-- CreateIndex
CREATE INDEX "Contest_userId_interestStatus_idx" ON "Contest"("userId", "interestStatus");

-- CreateIndex
CREATE INDEX "Contest_userId_archivedAt_idx" ON "Contest"("userId", "archivedAt");

-- CreateIndex
CREATE INDEX "Contest_userId_processingStatus_idx" ON "Contest"("userId", "processingStatus");

-- CreateIndex
CREATE INDEX "NoticeDocument_contestId_idx" ON "NoticeDocument"("contestId");

-- CreateIndex
CREATE UNIQUE INDEX "NoticeDocument_userId_sha256_key" ON "NoticeDocument"("userId", "sha256");

-- CreateIndex
CREATE INDEX "NoticeAnalysis_contestId_version_idx" ON "NoticeAnalysis"("contestId", "version");

-- CreateIndex
CREATE INDEX "NoticeAnalysis_userId_idx" ON "NoticeAnalysis"("userId");

-- CreateIndex
CREATE INDEX "AnalysisJob_userId_status_idx" ON "AnalysisJob"("userId", "status");

-- CreateIndex
CREATE INDEX "AnalysisJob_contestId_idx" ON "AnalysisJob"("contestId");

-- CreateIndex
CREATE INDEX "Position_contestId_idx" ON "Position"("contestId");

-- CreateIndex
CREATE INDEX "PositionLocation_positionId_idx" ON "PositionLocation"("positionId");

-- CreateIndex
CREATE INDEX "Vacancy_positionId_idx" ON "Vacancy"("positionId");

-- CreateIndex
CREATE INDEX "ImportantDate_contestId_kind_idx" ON "ImportantDate"("contestId", "kind");

-- CreateIndex
CREATE INDEX "ImportantDate_contestId_date_idx" ON "ImportantDate"("contestId", "date");

-- CreateIndex
CREATE INDEX "ExamStage_contestId_idx" ON "ExamStage"("contestId");

-- CreateIndex
CREATE INDEX "ExamSubject_stageId_idx" ON "ExamSubject"("stageId");

-- CreateIndex
CREATE INDEX "SyllabusItem_contestId_positionId_idx" ON "SyllabusItem"("contestId", "positionId");

-- CreateIndex
CREATE INDEX "SyllabusItem_contestId_subject_idx" ON "SyllabusItem"("contestId", "subject");

-- CreateIndex
CREATE INDEX "AttentionPoint_contestId_idx" ON "AttentionPoint"("contestId");

-- CreateIndex
CREATE UNIQUE INDEX "ContestParticipation_contestId_key" ON "ContestParticipation"("contestId");

-- CreateIndex
CREATE INDEX "ContestParticipation_userId_interestStatus_idx" ON "ContestParticipation"("userId", "interestStatus");

-- CreateIndex
CREATE UNIQUE INDEX "Registration_contestId_key" ON "Registration"("contestId");

-- CreateIndex
CREATE UNIQUE INDEX "StudyAvailability_contestId_key" ON "StudyAvailability"("contestId");

-- CreateIndex
CREATE INDEX "StudyTrail_userId_idx" ON "StudyTrail"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "StudyTrail_contestId_positionId_key" ON "StudyTrail"("contestId", "positionId");

-- CreateIndex
CREATE INDEX "StudySubject_trailId_idx" ON "StudySubject"("trailId");

-- CreateIndex
CREATE INDEX "StudyModule_subjectId_idx" ON "StudyModule"("subjectId");

-- CreateIndex
CREATE INDEX "StudyTopic_moduleId_status_idx" ON "StudyTopic"("moduleId", "status");

-- CreateIndex
CREATE INDEX "StudyTopic_syllabusItemId_idx" ON "StudyTopic"("syllabusItemId");

-- CreateIndex
CREATE INDEX "StudyActivity_scheduleId_scheduledDate_idx" ON "StudyActivity"("scheduleId", "scheduledDate");

-- CreateIndex
CREATE INDEX "StudyActivity_topicId_idx" ON "StudyActivity"("topicId");

-- CreateIndex
CREATE INDEX "StudySession_userId_status_idx" ON "StudySession"("userId", "status");

-- CreateIndex
CREATE INDEX "StudySession_topicId_idx" ON "StudySession"("topicId");

-- CreateIndex
CREATE INDEX "StudySchedule_userId_idx" ON "StudySchedule"("userId");

-- CreateIndex
CREATE INDEX "StudySchedule_trailId_idx" ON "StudySchedule"("trailId");

-- CreateIndex
CREATE INDEX "Review_userId_status_dueAt_idx" ON "Review"("userId", "status", "dueAt");

-- CreateIndex
CREATE INDEX "Review_topicId_idx" ON "Review"("topicId");

-- CreateIndex
CREATE INDEX "Notification_userId_readAt_idx" ON "Notification"("userId", "readAt");

-- CreateIndex
CREATE UNIQUE INDEX "Notification_userId_eventKey_key" ON "Notification"("userId", "eventKey");

-- CreateIndex
CREATE UNIQUE INDEX "NotificationPreference_userId_channel_key" ON "NotificationPreference"("userId", "channel");

-- CreateIndex
CREATE INDEX "PersonalNote_userId_idx" ON "PersonalNote"("userId");

-- CreateIndex
CREATE INDEX "PersonalNote_topicId_idx" ON "PersonalNote"("topicId");

-- CreateIndex
CREATE INDEX "QuestionPerformance_userId_studiedAt_idx" ON "QuestionPerformance"("userId", "studiedAt");

-- CreateIndex
CREATE INDEX "AIUsageLog_userId_createdAt_idx" ON "AIUsageLog"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "AIUsageLog_contestId_idx" ON "AIUsageLog"("contestId");

-- CreateIndex
CREATE INDEX "ManualChange_contestId_entity_entityId_idx" ON "ManualChange"("contestId", "entity", "entityId");

-- CreateIndex
CREATE INDEX "CalendarEvent_userId_date_idx" ON "CalendarEvent"("userId", "date");

-- AddForeignKey
ALTER TABLE "UserSettings" ADD CONSTRAINT "UserSettings_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Contest" ADD CONSTRAINT "Contest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NoticeDocument" ADD CONSTRAINT "NoticeDocument_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NoticeDocument" ADD CONSTRAINT "NoticeDocument_contestId_fkey" FOREIGN KEY ("contestId") REFERENCES "Contest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NoticeAnalysis" ADD CONSTRAINT "NoticeAnalysis_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NoticeAnalysis" ADD CONSTRAINT "NoticeAnalysis_contestId_fkey" FOREIGN KEY ("contestId") REFERENCES "Contest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NoticeAnalysis" ADD CONSTRAINT "NoticeAnalysis_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "NoticeDocument"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AnalysisJob" ADD CONSTRAINT "AnalysisJob_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AnalysisJob" ADD CONSTRAINT "AnalysisJob_contestId_fkey" FOREIGN KEY ("contestId") REFERENCES "Contest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Position" ADD CONSTRAINT "Position_contestId_fkey" FOREIGN KEY ("contestId") REFERENCES "Contest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PositionLocation" ADD CONSTRAINT "PositionLocation_positionId_fkey" FOREIGN KEY ("positionId") REFERENCES "Position"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Vacancy" ADD CONSTRAINT "Vacancy_positionId_fkey" FOREIGN KEY ("positionId") REFERENCES "Position"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ImportantDate" ADD CONSTRAINT "ImportantDate_contestId_fkey" FOREIGN KEY ("contestId") REFERENCES "Contest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExamStage" ADD CONSTRAINT "ExamStage_contestId_fkey" FOREIGN KEY ("contestId") REFERENCES "Contest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExamStage" ADD CONSTRAINT "ExamStage_positionId_fkey" FOREIGN KEY ("positionId") REFERENCES "Position"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExamSubject" ADD CONSTRAINT "ExamSubject_stageId_fkey" FOREIGN KEY ("stageId") REFERENCES "ExamStage"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SyllabusItem" ADD CONSTRAINT "SyllabusItem_contestId_fkey" FOREIGN KEY ("contestId") REFERENCES "Contest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SyllabusItem" ADD CONSTRAINT "SyllabusItem_positionId_fkey" FOREIGN KEY ("positionId") REFERENCES "Position"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AttentionPoint" ADD CONSTRAINT "AttentionPoint_contestId_fkey" FOREIGN KEY ("contestId") REFERENCES "Contest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContestParticipation" ADD CONSTRAINT "ContestParticipation_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContestParticipation" ADD CONSTRAINT "ContestParticipation_contestId_fkey" FOREIGN KEY ("contestId") REFERENCES "Contest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContestParticipation" ADD CONSTRAINT "ContestParticipation_positionId_fkey" FOREIGN KEY ("positionId") REFERENCES "Position"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Registration" ADD CONSTRAINT "Registration_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Registration" ADD CONSTRAINT "Registration_contestId_fkey" FOREIGN KEY ("contestId") REFERENCES "Contest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudyAvailability" ADD CONSTRAINT "StudyAvailability_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudyAvailability" ADD CONSTRAINT "StudyAvailability_contestId_fkey" FOREIGN KEY ("contestId") REFERENCES "Contest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudyTrail" ADD CONSTRAINT "StudyTrail_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudyTrail" ADD CONSTRAINT "StudyTrail_contestId_fkey" FOREIGN KEY ("contestId") REFERENCES "Contest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudyTrail" ADD CONSTRAINT "StudyTrail_positionId_fkey" FOREIGN KEY ("positionId") REFERENCES "Position"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudySubject" ADD CONSTRAINT "StudySubject_trailId_fkey" FOREIGN KEY ("trailId") REFERENCES "StudyTrail"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudyModule" ADD CONSTRAINT "StudyModule_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "StudySubject"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudyTopic" ADD CONSTRAINT "StudyTopic_moduleId_fkey" FOREIGN KEY ("moduleId") REFERENCES "StudyModule"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudyTopic" ADD CONSTRAINT "StudyTopic_syllabusItemId_fkey" FOREIGN KEY ("syllabusItemId") REFERENCES "SyllabusItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudyActivity" ADD CONSTRAINT "StudyActivity_topicId_fkey" FOREIGN KEY ("topicId") REFERENCES "StudyTopic"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudyActivity" ADD CONSTRAINT "StudyActivity_scheduleId_fkey" FOREIGN KEY ("scheduleId") REFERENCES "StudySchedule"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudySession" ADD CONSTRAINT "StudySession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudySession" ADD CONSTRAINT "StudySession_topicId_fkey" FOREIGN KEY ("topicId") REFERENCES "StudyTopic"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudySession" ADD CONSTRAINT "StudySession_activityId_fkey" FOREIGN KEY ("activityId") REFERENCES "StudyActivity"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudySchedule" ADD CONSTRAINT "StudySchedule_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudySchedule" ADD CONSTRAINT "StudySchedule_contestId_fkey" FOREIGN KEY ("contestId") REFERENCES "Contest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudySchedule" ADD CONSTRAINT "StudySchedule_trailId_fkey" FOREIGN KEY ("trailId") REFERENCES "StudyTrail"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Review" ADD CONSTRAINT "Review_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Review" ADD CONSTRAINT "Review_topicId_fkey" FOREIGN KEY ("topicId") REFERENCES "StudyTopic"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_contestId_fkey" FOREIGN KEY ("contestId") REFERENCES "Contest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NotificationPreference" ADD CONSTRAINT "NotificationPreference_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PersonalNote" ADD CONSTRAINT "PersonalNote_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PersonalNote" ADD CONSTRAINT "PersonalNote_contestId_fkey" FOREIGN KEY ("contestId") REFERENCES "Contest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PersonalNote" ADD CONSTRAINT "PersonalNote_topicId_fkey" FOREIGN KEY ("topicId") REFERENCES "StudyTopic"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuestionPerformance" ADD CONSTRAINT "QuestionPerformance_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuestionPerformance" ADD CONSTRAINT "QuestionPerformance_topicId_fkey" FOREIGN KEY ("topicId") REFERENCES "StudyTopic"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AIUsageLog" ADD CONSTRAINT "AIUsageLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ManualChange" ADD CONSTRAINT "ManualChange_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CalendarEvent" ADD CONSTRAINT "CalendarEvent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CalendarEvent" ADD CONSTRAINT "CalendarEvent_contestId_fkey" FOREIGN KEY ("contestId") REFERENCES "Contest"("id") ON DELETE CASCADE ON UPDATE CASCADE;
