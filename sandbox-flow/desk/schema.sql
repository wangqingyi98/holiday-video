CREATE TABLE `desk_orders` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`request` text NOT NULL,
	`state` text NOT NULL,
	`version` integer NOT NULL,
	`created` integer NOT NULL,
	`due` integer NOT NULL,
	`purge` integer NOT NULL,
	`record` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `desk_once` ON `desk_orders` (`owner`,`request`);--> statement-breakpoint
CREATE INDEX `desk_list` ON `desk_orders` (`owner`,`created`);--> statement-breakpoint
CREATE INDEX `desk_due` ON `desk_orders` (`owner`,`state`,`due`);--> statement-breakpoint
CREATE INDEX `desk_cleanup` ON `desk_orders` (`owner`,`purge`);