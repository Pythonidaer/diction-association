-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "SourceType" AS ENUM ('DICTIONARY', 'ASSOCIATION', 'PRONUNCIATION', 'FREQUENCY', 'ETYMOLOGY', 'KNOWLEDGE_GRAPH', 'OTHER');

-- CreateEnum
CREATE TYPE "ContentOrigin" AS ENUM ('HUMAN_CURATED', 'HUMAN_ELICITED', 'AI_GENERATED', 'STATISTICALLY_DERIVED', 'MIXED', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "EditorialStatus" AS ENUM ('PROTOTYPE', 'AUTHORITATIVE', 'EXPERIMENTAL', 'DEPRECATED', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "ImportStatus" AS ENUM ('PENDING', 'RUNNING', 'COMPLETED', 'FAILED', 'PARTIAL');

-- CreateEnum
CREATE TYPE "LexicalRelationType" AS ENUM ('SYNONYM', 'ANTONYM', 'INFLECTION', 'DERIVED_FORM', 'BROADER', 'NARROWER');

-- CreateEnum
CREATE TYPE "AssociationRelationType" AS ENUM ('FREE_ASSOCIATION', 'CUE_RESPONSE', 'RESPONSE_CUE', 'TOPICAL', 'CO_OCCURRENCE', 'ENTITY_LINK', 'SEMANTIC_SIMILARITY');

-- CreateEnum
CREATE TYPE "AssociationDirection" AS ENUM ('CUE_TO_RESPONSE', 'RESPONSE_TO_CUE', 'UNDIRECTED');

-- CreateEnum
CREATE TYPE "AttributeType" AS ENUM ('SYLLABLE_COUNT', 'LEMMA', 'PRONUNCIATION', 'ETYMOLOGY', 'USAGE_NOTE', 'OTHER');

-- CreateTable
CREATE TABLE "Source" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "sourceType" "SourceType" NOT NULL,
    "homepageUrl" TEXT,
    "repositoryUrl" TEXT,
    "licenseName" TEXT,
    "licenseUrl" TEXT,
    "attributionText" TEXT,
    "contentOrigin" "ContentOrigin" NOT NULL,
    "editorialStatus" "EditorialStatus" NOT NULL DEFAULT 'UNKNOWN',
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Source_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ImportBatch" (
    "id" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),
    "status" "ImportStatus" NOT NULL DEFAULT 'PENDING',
    "sourceVersion" TEXT,
    "sourceCommit" TEXT,
    "sourceChecksum" TEXT,
    "recordCountRead" INTEGER NOT NULL DEFAULT 0,
    "recordCountAccepted" INTEGER NOT NULL DEFAULT 0,
    "recordCountRejected" INTEGER NOT NULL DEFAULT 0,
    "recordCountCreated" INTEGER NOT NULL DEFAULT 0,
    "recordCountUpdated" INTEGER NOT NULL DEFAULT 0,
    "recordCountSkipped" INTEGER NOT NULL DEFAULT 0,
    "errorReportPath" TEXT,
    "notes" TEXT,

    CONSTRAINT "ImportBatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Word" (
    "id" TEXT NOT NULL,
    "normalizedText" TEXT NOT NULL,
    "displayText" TEXT NOT NULL,
    "isMultiword" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Word_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PartOfSpeech" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "description" TEXT,

    CONSTRAINT "PartOfSpeech_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Sense" (
    "id" TEXT NOT NULL,
    "wordId" TEXT NOT NULL,
    "partOfSpeechId" TEXT,
    "definition" TEXT NOT NULL,
    "example" TEXT,
    "sourceId" TEXT NOT NULL,
    "importBatchId" TEXT NOT NULL,
    "sourceRecordId" TEXT,
    "sourceSenseId" TEXT,
    "sourceOrder" INTEGER NOT NULL DEFAULT 0,
    "originalPartOfSpeech" TEXT,
    "editorialStatus" "EditorialStatus" NOT NULL DEFAULT 'PROTOTYPE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Sense_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WordAttribute" (
    "id" TEXT NOT NULL,
    "wordId" TEXT NOT NULL,
    "attributeType" "AttributeType" NOT NULL,
    "textValue" TEXT,
    "numericValue" DOUBLE PRECISION,
    "sourceId" TEXT NOT NULL,
    "importBatchId" TEXT NOT NULL,
    "sourceRecordId" TEXT,

    CONSTRAINT "WordAttribute_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LexicalRelation" (
    "id" TEXT NOT NULL,
    "sourceWordId" TEXT NOT NULL,
    "targetWordId" TEXT NOT NULL,
    "sourceSenseId" TEXT,
    "targetSenseId" TEXT,
    "relationType" "LexicalRelationType" NOT NULL,
    "sourceId" TEXT NOT NULL,
    "importBatchId" TEXT NOT NULL,
    "sourceRecordId" TEXT,
    "weight" DOUBLE PRECISION,
    "confidence" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LexicalRelation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AssociationRelation" (
    "id" TEXT NOT NULL,
    "sourceWordId" TEXT NOT NULL,
    "targetWordId" TEXT,
    "targetKey" TEXT NOT NULL,
    "unresolvedTargetText" TEXT,
    "relationType" "AssociationRelationType" NOT NULL,
    "sourceId" TEXT NOT NULL,
    "importBatchId" TEXT NOT NULL,
    "sourceRecordId" TEXT,
    "direction" "AssociationDirection" NOT NULL DEFAULT 'CUE_TO_RESPONSE',
    "weight" DOUBLE PRECISION,
    "responseCount" INTEGER,
    "rank" INTEGER,
    "confidence" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AssociationRelation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Source_slug_key" ON "Source"("slug");

-- CreateIndex
CREATE INDEX "ImportBatch_sourceId_idx" ON "ImportBatch"("sourceId");

-- CreateIndex
CREATE UNIQUE INDEX "Word_normalizedText_key" ON "Word"("normalizedText");

-- CreateIndex
CREATE INDEX "Word_displayText_idx" ON "Word"("displayText");

-- CreateIndex
CREATE UNIQUE INDEX "PartOfSpeech_name_key" ON "PartOfSpeech"("name");

-- CreateIndex
CREATE UNIQUE INDEX "PartOfSpeech_code_key" ON "PartOfSpeech"("code");

-- CreateIndex
CREATE INDEX "Sense_wordId_idx" ON "Sense"("wordId");

-- CreateIndex
CREATE INDEX "Sense_definition_idx" ON "Sense"("definition");

-- CreateIndex
CREATE INDEX "Sense_partOfSpeechId_idx" ON "Sense"("partOfSpeechId");

-- CreateIndex
CREATE UNIQUE INDEX "Sense_sourceId_sourceRecordId_sourceSenseId_sourceOrder_key" ON "Sense"("sourceId", "sourceRecordId", "sourceSenseId", "sourceOrder");

-- CreateIndex
CREATE INDEX "WordAttribute_attributeType_numericValue_idx" ON "WordAttribute"("attributeType", "numericValue");

-- CreateIndex
CREATE INDEX "WordAttribute_attributeType_textValue_idx" ON "WordAttribute"("attributeType", "textValue");

-- CreateIndex
CREATE UNIQUE INDEX "WordAttribute_wordId_attributeType_sourceId_sourceRecordId_key" ON "WordAttribute"("wordId", "attributeType", "sourceId", "sourceRecordId");

-- CreateIndex
CREATE INDEX "LexicalRelation_sourceWordId_relationType_idx" ON "LexicalRelation"("sourceWordId", "relationType");

-- CreateIndex
CREATE INDEX "LexicalRelation_targetWordId_relationType_idx" ON "LexicalRelation"("targetWordId", "relationType");

-- CreateIndex
CREATE UNIQUE INDEX "LexicalRelation_sourceId_sourceWordId_targetWordId_relation_key" ON "LexicalRelation"("sourceId", "sourceWordId", "targetWordId", "relationType", "sourceRecordId");

-- CreateIndex
CREATE INDEX "AssociationRelation_sourceWordId_idx" ON "AssociationRelation"("sourceWordId");

-- CreateIndex
CREATE INDEX "AssociationRelation_targetWordId_idx" ON "AssociationRelation"("targetWordId");

-- CreateIndex
CREATE INDEX "AssociationRelation_unresolvedTargetText_idx" ON "AssociationRelation"("unresolvedTargetText");

-- CreateIndex
CREATE UNIQUE INDEX "AssociationRelation_sourceId_sourceWordId_targetKey_relatio_key" ON "AssociationRelation"("sourceId", "sourceWordId", "targetKey", "relationType", "direction");

-- AddForeignKey
ALTER TABLE "ImportBatch" ADD CONSTRAINT "ImportBatch_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "Source"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Sense" ADD CONSTRAINT "Sense_wordId_fkey" FOREIGN KEY ("wordId") REFERENCES "Word"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Sense" ADD CONSTRAINT "Sense_partOfSpeechId_fkey" FOREIGN KEY ("partOfSpeechId") REFERENCES "PartOfSpeech"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Sense" ADD CONSTRAINT "Sense_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "Source"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Sense" ADD CONSTRAINT "Sense_importBatchId_fkey" FOREIGN KEY ("importBatchId") REFERENCES "ImportBatch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WordAttribute" ADD CONSTRAINT "WordAttribute_wordId_fkey" FOREIGN KEY ("wordId") REFERENCES "Word"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WordAttribute" ADD CONSTRAINT "WordAttribute_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "Source"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WordAttribute" ADD CONSTRAINT "WordAttribute_importBatchId_fkey" FOREIGN KEY ("importBatchId") REFERENCES "ImportBatch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LexicalRelation" ADD CONSTRAINT "LexicalRelation_sourceWordId_fkey" FOREIGN KEY ("sourceWordId") REFERENCES "Word"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LexicalRelation" ADD CONSTRAINT "LexicalRelation_targetWordId_fkey" FOREIGN KEY ("targetWordId") REFERENCES "Word"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LexicalRelation" ADD CONSTRAINT "LexicalRelation_sourceSenseId_fkey" FOREIGN KEY ("sourceSenseId") REFERENCES "Sense"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LexicalRelation" ADD CONSTRAINT "LexicalRelation_targetSenseId_fkey" FOREIGN KEY ("targetSenseId") REFERENCES "Sense"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LexicalRelation" ADD CONSTRAINT "LexicalRelation_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "Source"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LexicalRelation" ADD CONSTRAINT "LexicalRelation_importBatchId_fkey" FOREIGN KEY ("importBatchId") REFERENCES "ImportBatch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssociationRelation" ADD CONSTRAINT "AssociationRelation_sourceWordId_fkey" FOREIGN KEY ("sourceWordId") REFERENCES "Word"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssociationRelation" ADD CONSTRAINT "AssociationRelation_targetWordId_fkey" FOREIGN KEY ("targetWordId") REFERENCES "Word"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssociationRelation" ADD CONSTRAINT "AssociationRelation_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "Source"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssociationRelation" ADD CONSTRAINT "AssociationRelation_importBatchId_fkey" FOREIGN KEY ("importBatchId") REFERENCES "ImportBatch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

