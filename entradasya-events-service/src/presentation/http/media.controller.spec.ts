import { BadRequestException } from '@nestjs/common';
import type { Response } from 'express';
import { resolve } from 'node:path';

import { MediaController } from './media.controller';

describe('MediaController', () => {
  const controller = new MediaController();
  const sendFile =
    jest.fn<(filename: string, options: { root: string }) => void>();
  const response = { sendFile } as unknown as Response;

  beforeEach(() => sendFile.mockClear());

  it('permite nombres descriptivos seguros', () => {
    controller.eventImage('noche-andina.jpeg', response);

    expect(sendFile).toHaveBeenCalledWith('noche-andina.jpeg', {
      root: resolve(
        process.cwd(),
        process.env.EVENT_IMAGES_PATH ?? '../../storage/event-images',
      ),
    });
  });

  it.each(['../secreto.jpeg', 'portada.svg', 'archivo con espacios.jpeg'])(
    'rechaza el nombre inválido %s',
    (filename) => {
      expect(() => controller.eventImage(filename, response)).toThrow(
        BadRequestException,
      );
    },
  );
});
