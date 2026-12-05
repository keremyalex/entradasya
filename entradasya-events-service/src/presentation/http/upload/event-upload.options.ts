import { BadRequestException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { extname, resolve } from 'node:path';
import { diskStorage } from 'multer';
import type { MulterOptions } from '@nestjs/platform-express/multer/interfaces/multer-options.interface';

const allowedMimeTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);

export const eventUploadOptions: MulterOptions = {
  storage: diskStorage({
    destination: (_request, file, callback) => {
      const configuredPath =
        file.fieldname === 'cover'
          ? (process.env.EVENT_IMAGES_PATH ?? '../../storage/event-images')
          : (process.env.VENUE_MAPS_PATH ?? '../../storage/venue-maps');
      const destination = resolve(process.cwd(), configuredPath);
      mkdirSync(destination, { recursive: true });
      callback(null, destination);
    },
    filename: (_request, file, callback) => {
      callback(
        null,
        `${randomUUID()}${extname(file.originalname).toLowerCase()}`,
      );
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024, files: 2 },
  fileFilter: (_request, file, callback) => {
    if (!allowedMimeTypes.has(file.mimetype)) {
      callback(
        new BadRequestException('Solo se permiten imágenes JPG, PNG o WebP.'),
        false,
      );
      return;
    }
    callback(null, true);
  },
};
