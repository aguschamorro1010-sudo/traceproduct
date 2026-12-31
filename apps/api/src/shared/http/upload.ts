import { UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { DomainError } from '@traceproduct/domain';

export interface UploadedFileData {
  buffer: Buffer;
  originalname: string;
  mimetype: string;
  size: number;
}

export const AcceptFile = (maximumBytes: number) =>
  UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: maximumBytes, files: 1, fields: 10 } }),
  );

export function requireFile(file: UploadedFileData | undefined): UploadedFileData {
  if (!file || file.size === 0) {
    throw new DomainError('bad_request', 'file_required', 'Adjunta un archivo que no esté vacío.');
  }
  // Multer reads file names as latin1; browsers send UTF-8.
  const originalname = Buffer.from(file.originalname, 'latin1')
    .toString('utf8')
    .replace(/[^\p{L}\p{N}._ -]/gu, '_')
    .slice(-150);
  return { ...file, originalname };
}
