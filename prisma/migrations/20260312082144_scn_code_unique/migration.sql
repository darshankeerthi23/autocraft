/*
  Warnings:

  - A unique constraint covering the columns `[projectId,code]` on the table `Scenario` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateIndex
CREATE UNIQUE INDEX "Scenario_projectId_code_key" ON "Scenario"("projectId", "code");
