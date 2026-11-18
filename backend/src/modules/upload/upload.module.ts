import { Module } from '@nestjs/common';

import { UploadController } from './upload.controller';

/** 文件上传模块：图片上传（jpg/png/webp，≤5MB），静态文件经 main.ts 挂载 /uploads。 */
@Module({
  controllers: [UploadController],
})
export class UploadModule {}
