-- Existing installations: run before deploying the multilingual chat API.

SET @ddl = IF(EXISTS(
  SELECT 1 FROM information_schema.columns
  WHERE table_schema=DATABASE() AND table_name='support_conversations' AND column_name='language_explicit'
), 'SELECT 1', 'ALTER TABLE support_conversations ADD COLUMN language_explicit tinyint NOT NULL DEFAULT 0');
PREPARE migration FROM @ddl;
EXECUTE migration;
DEALLOCATE PREPARE migration;

SET @ddl = IF(EXISTS(
  SELECT 1 FROM information_schema.columns
  WHERE table_schema=DATABASE() AND table_name='support_knowledge' AND column_name='translations'
), 'SELECT 1', 'ALTER TABLE support_knowledge ADD COLUMN translations mediumtext NULL');
PREPARE migration FROM @ddl;
EXECUTE migration;
DEALLOCATE PREPARE migration;
