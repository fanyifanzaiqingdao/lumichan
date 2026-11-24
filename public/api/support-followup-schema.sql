-- Additive migration; import before deploying follow-up code.
CREATE TABLE IF NOT EXISTS support_followups (
 site_key char(64) NOT NULL,
 conversation_id char(32) NOT NULL,
 message_id bigint unsigned NOT NULL DEFAULT 0,
 seen_id bigint unsigned NOT NULL DEFAULT 0,
 sent_id bigint unsigned NOT NULL DEFAULT 0,
 status varchar(16) NOT NULL DEFAULT 'none',
 attempts int NOT NULL DEFAULT 0,
 due_at datetime DEFAULT NULL,
 last_sent_at datetime DEFAULT NULL,
 lease_token char(32) DEFAULT NULL,
 lease_until datetime DEFAULT NULL,
 PRIMARY KEY (site_key,conversation_id),
 INDEX support_followup_due(site_key,status,due_at),
 FOREIGN KEY (conversation_id) REFERENCES support_conversations(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
