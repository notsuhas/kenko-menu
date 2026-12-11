CREATE TABLE `corrections` (
	`date` text NOT NULL,
	`slot` text NOT NULL,
	`status` text NOT NULL,
	PRIMARY KEY(`date`, `slot`)
);
--> statement-breakpoint
CREATE TABLE `weeks` (
	`start` text PRIMARY KEY NOT NULL,
	`updated_at` integer NOT NULL,
	`named` integer NOT NULL,
	`snapshot` text NOT NULL
);
