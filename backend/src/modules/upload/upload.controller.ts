import {
  BadRequestException,
  Controller,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';

import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '../../common/enums';
import { imageDiskStorage, type UploadedImageInfo } from './disk-storage.util';

/** 单图大小上限：5MB。 */
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
/** 允许的图片 MIME 类型。 */
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/** 图片上传路由（全局前缀 /api 下），仅 admin 可上传。 */
@Controller('upload')
export class UploadController {
  @Post('image')
  @Roles(UserRole.ADMIN)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: imageDiskStorage,
      limits: { fileSize: MAX_IMAGE_SIZE },
      fileFilter: (_req, file, cb) => {
        if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
          cb(new BadRequestException('仅支持 jpg/png/webp 格式图片'), false);
          return;
        }
        cb(null, true);
      },
    }),
  )
  uploadImage(@UploadedFile() file?: UploadedImageInfo): { url: string } {
    if (!file || !file.filename) {
      throw new BadRequestException('请选择要上传的图片');
    }
    return { url: `/uploads/${file.filename}` };
  }
}
