-- CreateTable
CREATE TABLE `passwordReset` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `user_id` INTEGER NOT NULL,
  `codeHash` VARCHAR(191) NOT NULL,
  `expiresAt` DATETIME(3) NOT NULL,
  `used` BOOLEAN NOT NULL DEFAULT false,
  `usedAt` DATETIME(3) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

  PRIMARY KEY (`id`)
);

-- AddForeignKey
ALTER TABLE `passwordReset`
ADD CONSTRAINT `passwordReset_user_id_fkey`
FOREIGN KEY (`user_id`) REFERENCES `user`(`user_id`) ON DELETE CASCADE ON UPDATE CASCADE;

CREATE INDEX `passwordReset_user_id_idx` ON `passwordReset`(`user_id`);
CREATE INDEX `passwordReset_expiresAt_idx` ON `passwordReset`(`expiresAt`);
CREATE INDEX `passwordReset_used_idx` ON `passwordReset`(`used`);

