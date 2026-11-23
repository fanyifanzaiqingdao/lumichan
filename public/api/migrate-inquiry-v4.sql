-- Run once before deploying the v4 inquiry API. Existing counts are preserved.
ALTER TABLE inquiries MODIFY travelers SMALLINT UNSIGNED NULL DEFAULT NULL;
