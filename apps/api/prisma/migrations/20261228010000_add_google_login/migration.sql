-- Login dengan Google: akun khusus Google tidak punya password,
-- dan google_id (sub) unik untuk mengenali akun yang sama.
ALTER TABLE `users` MODIFY `password_hash` VARCHAR(255) NULL;
ALTER TABLE `users` ADD COLUMN `google_id` VARCHAR(255) NULL;

-- CreateIndex
CREATE UNIQUE INDEX `users_google_id_key` ON `users`(`google_id`);
