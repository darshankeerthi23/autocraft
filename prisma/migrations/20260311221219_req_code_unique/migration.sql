/*
  Warnings:

  - A unique constraint covering the columns `[projectId,code]` on the table `Requirement` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateIndex
CREATE UNIQUE INDEX "Requirement_projectId_code_key" ON "Requirement"("projectId", "code");
