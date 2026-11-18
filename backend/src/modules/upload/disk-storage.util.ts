import { randomBytes } from 'crypto';
import { createWriteStream, existsSync, mkdirSync, unlink } from 'fs';
import { extname, join } from 'path';

/** 上传文件落盘目录（进程工作目录下 uploads/）。 */
export const UPLOAD_DIR = join(process.cwd(), 'uploads');

/** 允许的图片 MIME → 扩展名映射。 */
const MIME_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

/** 落盘后的文件元信息（与 multer DiskStorage 返回结构对齐，避免引入 @types/multer）。 */
export interface UploadedImageInfo {
  fieldname: string;
  originalname: string;
  encoding: string;
  mimetype: string;
  size: number;
  destination: string;
  filename: string;
  path: string;
}

/** multer 磁盘存储引擎回调传入的文件流结构（仅取所需字段）。 */
interface MulterFileStream {
  stream: NodeJS.ReadableStream;
  fieldname?: string;
  originalname: string;
  encoding?: string;
  mimetype: string;
}

/** 确保 uploads 目录存在并返回其绝对路径。 */
export function ensureUploadDir(): string {
  if (!existsSync(UPLOAD_DIR)) {
    mkdirSync(UPLOAD_DIR, { recursive: true });
  }
  return UPLOAD_DIR;
}

/**
 * 自研磁盘存储引擎（实现 multer storage engine 协议）。
 * 随机文件名 + 依据 MIME 推导扩展名，避免用户文件名冲突与路径穿越。
 * 不依赖 @types/multer，保持项目零额外类型依赖。
 */
export const imageDiskStorage = {
  _handleFile(
    _req: unknown,
    file: MulterFileStream,
    cb: (error: Error | null, info?: Partial<UploadedImageInfo>) => void,
  ): void {
    const dir = ensureUploadDir();
    const ext = MIME_EXT[file.mimetype] ?? extname(file.originalname).toLowerCase();
    const filename = `${Date.now()}-${randomBytes(8).toString('hex')}${ext}`;
    const outPath = join(dir, filename);
    const out = createWriteStream(outPath);

    file.stream.pipe(out);
    out.on('error', (err: Error) => cb(err));
    out.on('finish', () => {
      cb(null, {
        fieldname: file.fieldname ?? 'file',
        originalname: file.originalname,
        encoding: file.encoding ?? '7bit',
        mimetype: file.mimetype,
        size: out.bytesWritten,
        destination: dir,
        filename,
        path: outPath,
      });
    });
  },

  _removeFile(_req: unknown, file: { path?: string }, cb: (error: Error | null) => void): void {
    if (file.path) {
      unlink(file.path, () => cb(null));
    } else {
      cb(null);
    }
  },
};
