CREATE TABLE `books` (
	`id` text PRIMARY KEY NOT NULL,
	`chapters` integer NOT NULL,
	`bible` text,
	`beats` text,
	`threads` text,
	`metrics` text,
	FOREIGN KEY (`id`) REFERENCES `jobs`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `chapters` (
	`book_id` text NOT NULL,
	`index` integer NOT NULL,
	`title` text NOT NULL,
	`text` text NOT NULL,
	`summary` text NOT NULL,
	`entities` text NOT NULL,
	`target` real NOT NULL,
	`tension` real NOT NULL,
	`claims` integer NOT NULL,
	`contradictions` integer NOT NULL,
	`closed` text NOT NULL,
	PRIMARY KEY(`book_id`, `index`),
	FOREIGN KEY (`book_id`) REFERENCES `books`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `facts` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`book_id` text NOT NULL,
	`chapter` integer NOT NULL,
	`subject` text NOT NULL,
	`predicate` text NOT NULL,
	`object` text NOT NULL,
	FOREIGN KEY (`book_id`) REFERENCES `books`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `jobs` (
	`id` text PRIMARY KEY NOT NULL,
	`kind` text NOT NULL,
	`status` text DEFAULT 'queued' NOT NULL,
	`prompt` text NOT NULL,
	`options` text NOT NULL,
	`title` text,
	`step` text,
	`progress` real DEFAULT 0 NOT NULL,
	`cost_usd` real DEFAULT 0 NOT NULL,
	`error` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `shorts` (
	`id` text PRIMARY KEY NOT NULL,
	`style` text NOT NULL,
	`script` text,
	`video` text,
	`duration` real,
	FOREIGN KEY (`id`) REFERENCES `jobs`(`id`) ON UPDATE no action ON DELETE cascade
);
