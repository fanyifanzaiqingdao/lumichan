-- Additive migration. Queue is isolated per site's configured public URL.
CREATE TABLE IF NOT EXISTS support_notifications (
 site_key char(64) NOT NULL,
 conversation_id char(32) NOT NULL,
 version bigint unsigned NOT NULL DEFAULT 1,
 sent_version bigint unsigned NOT NULL DEFAULT 0,
 reason varchar(16) NOT NULL,
 status varchar(16) NOT NULL DEFAULT 'pending',
 attempts int NOT NULL DEFAULT 0,
 due_at datetime NOT NULL,
 last_sent_at datetime DEFAULT NULL,
 lease_token char(32) DEFAULT NULL,
 lease_until datetime DEFAULT NULL,
 PRIMARY KEY (site_key,conversation_id),
 INDEX support_notification_due(site_key,due_at),
 FOREIGN KEY (conversation_id) REFERENCES support_conversations(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
