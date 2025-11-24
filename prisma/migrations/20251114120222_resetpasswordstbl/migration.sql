-- DropForeignKey
ALTER TABLE `passwordReset` DROP FOREIGN KEY `passwordReset_user_id_fkey`;

-- AddForeignKey
ALTER TABLE `passwordReset` ADD CONSTRAINT `passwordReset_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `user`(`user_id`) ON DELETE RESTRICT ON UPDATE CASCADE;
