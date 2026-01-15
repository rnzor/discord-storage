import { Router, Request, Response, NextFunction } from 'express';
import { query, tx } from '../db';
import { discordStorage } from '../discord/DiscordStorage';
import { webdavAuth } from '../middleware/basicAuth';
import { config } from '../config/env';
import {
  buildPropFindResponse,
  buildErrorResponse,
  WebDAVFile,
  xmlEncode
} from '../utils/webdavXml';
import crypto from 'crypto';

const router = Router();

const CHUNK_SIZE = 5 * 1024 * 1024;

function makeWebDAVName(path: string, id: string, name: string): string {
  const safeName = name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const safePath = path.replace(/[^a-zA-Z0-9._/-]/g, '_');
  const normalizedPath = safePath.endsWith('/') ? safePath : (safePath ? safePath + '/' : '');
  return `${normalizedPath}${id}__${safeName}`;
}

function parseWebDAVName(webdavName: string): { path: string; id: string; name: string } | null {
  const davUnderscorePos = webdavName.indexOf('__/');

  if (davUnderscorePos !== -1) {
    const pathPart = webdavName.substring(0, davUnderscorePos);
    const rest = webdavName.substring(davUnderscorePos + 3);

    const idEndIndex = rest.indexOf('__');
    if (idEndIndex === -1) {
      return null;
    }

    const id = rest.substring(0, idEndIndex);
    const name = rest.substring(idEndIndex + 2);
    const normalizedPath = pathPart.endsWith('/') ? pathPart : (pathPart ? pathPart + '/' : '');

    return { path: normalizedPath, id, name };
  }

  const lastUnderscorePos = webdavName.lastIndexOf('__');
  if (lastUnderscorePos === -1) {
    return null;
  }

  const id = webdavName.substring(0, lastUnderscorePos);
  const name = webdavName.substring(lastUnderscorePos + 2);
  const slashPos = id.indexOf('/');

  if (slashPos !== -1) {
    const pathPart = id.substring(0, slashPos);
    const actualId = id.substring(slashPos + 1);
    const normalizedPath = pathPart.endsWith('/') ? pathPart : pathPart + '/';
    return { path: normalizedPath, id: actualId, name };
  }

  return { path: '', id, name };
}

function normalizeDAVPath(path: string): string {
  if (path === config.webdavAuth.basePath) {
    return config.webdavAuth.basePath + '/';
  }
  if (path.startsWith(config.webdavAuth.basePath)) {
    const remainder = path.slice(config.webdavAuth.basePath.length);
    if (remainder === '' || remainder === '/') {
      return config.webdavAuth.basePath + '/';
    }
    return path;
  }
  return path;
}

function parseDepthHeader(depthHeader: string | undefined): 0 | 1 | 'infinity' {
  if (!depthHeader) {
    return 1;
  }
  if (depthHeader === '0') {
    return 0;
  }
  if (depthHeader === 'infinity') {
    return 'infinity';
  }
  return 1;
}

function isHiddenFile(name: string): boolean {
  return name.startsWith('.');
}

function generateFileId(): string {
  return crypto.randomUUID();
}

async function getCompleteFiles(): Promise<WebDAVFile[]> {
  const res = await query(`
    SELECT id, name, size, mime_type, path, created_at
    FROM files
    WHERE status = 'completed'
    ORDER BY path ASC, name ASC
  `);

  return res.rows.map(row => ({
    id: row.id,
    name: row.name,
    size: parseInt(row.size, 10),
    mimeType: row.mime_type || 'application/octet-stream',
    createdAt: row.created_at,
    path: row.path || '',
    webdavName: makeWebDAVName(row.path || '', row.id, row.name)
  }));
}

async function getFileByWebDAVName(webdavName: string): Promise<WebDAVFile | null> {
  const parsed = parseWebDAVName(webdavName);

  let file: WebDAVFile | null = null;

  if (parsed && parsed.id) {
    const res = await query(`
      SELECT id, name, size, mime_type, path, created_at
      FROM files
      WHERE id = $1 AND status = 'completed'
    `, [parsed.id]);

    if (res.rows.length > 0) {
      const row = res.rows[0];
      file = {
        id: row.id,
        name: row.name,
        size: parseInt(row.size, 10),
        mimeType: row.mime_type || 'application/octet-stream',
        createdAt: row.created_at,
        path: row.path || '',
        webdavName: makeWebDAVName(row.path || '', row.id, row.name)
      };
    }
  }

  if (!file && !parsed?.id) {
    const lastSlashIndex = webdavName.lastIndexOf('/');
    const path = lastSlashIndex > 0 ? webdavName.substring(0, lastSlashIndex) : '';
    const name = lastSlashIndex > 0 ? webdavName.substring(lastSlashIndex + 1) : webdavName;

    if (name) {
      const res = await query(`
        SELECT id, name, size, mime_type, path, created_at
        FROM files
        WHERE path = $1 AND name = $2 AND status = 'completed'
        ORDER BY created_at DESC
        LIMIT 1
      `, [path, name]);

      if (res.rows.length > 0) {
        const row = res.rows[0];
        file = {
          id: row.id,
          name: row.name,
          size: parseInt(row.size, 10),
          mimeType: row.mime_type || 'application/octet-stream',
          createdAt: row.created_at,
          path: row.path || '',
          webdavName: makeWebDAVName(row.path || '', row.id, row.name)
        };
      }
    }
  }

  return file;
}

async function getFilesInPath(requestedPath: string): Promise<WebDAVFile[]> {
  const normalizedPath = requestedPath.endsWith('/') ? requestedPath : requestedPath + '/';
  const pathPrefix = normalizedPath;

  const res = await query(`
    SELECT id, name, size, mime_type, path, created_at
    FROM files
    WHERE status = 'completed'
      AND (path = $1 OR path LIKE $2)
    ORDER BY path ASC, name ASC
  `, [requestedPath, pathPrefix + '%']);

  return res.rows.map(row => ({
    id: row.id,
    name: row.name,
    size: parseInt(row.size, 10),
    mimeType: row.mime_type || 'application/octet-stream',
    createdAt: row.created_at,
    path: row.path || '',
    webdavName: makeWebDAVName(row.path || '', row.id, row.name)
  }));
}

async function deleteFileById(fileId: string): Promise<boolean> {
  const chunksRes = await query('SELECT discord_message_id FROM chunks WHERE file_id = $1', [fileId]);

  for (const chunk of chunksRes.rows) {
    try {
      await discordStorage.deleteChunk(chunk.discord_message_id);
    } catch (err) {
      console.warn(`[WebDAV] Failed to delete chunk ${chunk.discord_message_id}:`, (err as Error).message);
    }
  }

  const result = await query('DELETE FROM files WHERE id = $1', [fileId]);
  return (result.rowCount ?? 0) > 0;
}

function sendWebDAVError(
  res: Response,
  status: number,
  message: string,
  specificCondition?: string
): void {
  if (res.headersSent) {
    return;
  }
  res.setHeader('Content-Type', 'text/xml; charset="utf-8"');
  res.status(status).send(buildErrorResponse(status, message, specificCondition));
}

router.options('/', (req: Request, res: Response) => {
  res.setHeader('DAV', '1,2');
  res.setHeader('Allow', 'OPTIONS, PROPFIND, GET, HEAD, PUT, DELETE, MOVE');
  res.setHeader('MS-Author-Via', 'DAV');
  res.status(200).end();
});

router.options('/*', (req: Request, res: Response) => {
  res.setHeader('DAV', '1,2');
  res.setHeader('Allow', 'OPTIONS, PROPFIND, GET, HEAD, PUT, DELETE, MOVE');
  res.setHeader('MS-Author-Via', 'DAV');
  res.status(200).end();
});

router.use(webdavAuth);

router.propfind('/', (async (req: Request, res: Response, next: NextFunction) => {
  try {
    const reqAny = req as any;
    const requestId = reqAny.id || 'unknown';
    const depth = parseDepthHeader(req.headers.depth as string);
    const basePath = config.webdavAuth.basePath;

    console.log(`[WebDAV:${requestId}] PROPFIND depth=${depth} on ${basePath}/`);

    const files = await getCompleteFiles();
    const xml = buildPropFindResponse(basePath, files, depth);

    res.setHeader('Content-Type', 'text/xml; charset="utf-8"');
    res.setHeader('DAV', '1, 2');
    res.status(207).send(xml);
  } catch (err) {
    next(err);
  }
}) as any);

router.get('/', (async (req: Request, res: Response, next: NextFunction) => {
  try {
    const reqAny = req as any;
    const requestId = reqAny.id || 'unknown';
    const depth = parseDepthHeader(req.headers.depth as string);
    const basePath = config.webdavAuth.basePath;

    console.log(`[WebDAV:${requestId}] GET on ${basePath}/ (treating as PROPFIND)`);

    const files = await getCompleteFiles();
    const xml = buildPropFindResponse(basePath, files, depth);

    res.setHeader('Content-Type', 'text/xml; charset="utf-8"');
    res.setHeader('DAV', '1, 2');
    res.status(207).send(xml);
  } catch (err) {
    next(err);
  }
}) as any);

router.put('/*', (async (req: Request, res: Response, next: NextFunction) => {
  try {
    const reqAny = req as any;
    const requestId = reqAny.id || 'unknown';
    const originalUrl = reqAny.originalUrl || reqAny.url || 'unknown';
    const reqPath = reqAny.path || 'unknown';
    console.log(`[WebDAV:${requestId}] PUT originalUrl="${originalUrl}", reqPath="${reqPath}"`);

    let webdavName = reqPath;
    if (webdavName.startsWith('/')) {
      webdavName = webdavName.slice(1);
    }

    try {
      webdavName = decodeURIComponent(webdavName);
    } catch (e) {
      console.error(`[WebDAV:${requestId}] Failed to decode webdavName: ${webdavName}`, e);
    }

    console.log(`[WebDAV:${requestId}] PUT reqPath="${reqPath}", webdavName="${webdavName}"`);

    if (!webdavName) {
      return sendWebDAVError(res, 400, 'Missing filename', '400 Bad Request');
    }

    if (!discordStorage.isReady()) {
      return sendWebDAVError(res, 503, 'Storage service unavailable', '503 Service Unavailable');
    }

    const contentLength = parseInt(req.headers['content-length'] as string, 10);
    if (contentLength && contentLength > config.maxUploadSizeBytes) {
      return sendWebDAVError(res, 413, 'File too large', '413 Payload Too Large');
    }

    const expectHeader = req.headers.expect;

    let path = '';
    let name = '';
    let id = '';
    let fileId: string = crypto.randomUUID();

    const parsed = parseWebDAVName(webdavName);
    if (parsed) {
      path = parsed.path;
      name = parsed.name;
      id = parsed.id;
      fileId = id || fileId;
    } else {
      const lastSlashIndex = webdavName.lastIndexOf('/');
      if (lastSlashIndex > 0) {
        path = webdavName.substring(0, lastSlashIndex);
        name = webdavName.substring(lastSlashIndex + 1);
      } else {
        path = '';
        name = webdavName;
      }
    }

    if (!name) {
      console.log(`[WebDAV:${requestId}] Invalid filename: path="${path}", name="${name}"`);
      return sendWebDAVError(res, 400, 'Invalid filename', '400 Bad Request');
    }

    const existingFileRes = await query(
      'SELECT id FROM files WHERE path = $1 AND name = $2 AND status = $3',
      [path, name, 'completed']
    );

    if (existingFileRes.rows.length > 0) {
      fileId = existingFileRes.rows[0].id;
      console.log(`[WebDAV:${requestId}] Updating existing file ${fileId} (path="${path}", name="${name}")`);
    } else {
      fileId = crypto.randomUUID();
      console.log(`[WebDAV:${requestId}] Creating new file ${fileId} (path="${path}", name="${name}")`);
    }

    if (isHiddenFile(name)) {
      console.log(`[WebDAV:${requestId}] Ignoring hidden file ${name}`);
      const davResponse = `<?xml version="1.0" encoding="utf-8"?>
<d:response xmlns:d="DAV:">
  <d:href>${xmlEncode(config.webdavAuth.basePath + '/' + name)}</d:href>
  <d:propstat>
    <d:prop>
      <d:displayname>${xmlEncode(name)}</d:displayname>
    </d:prop>
    <d:status>HTTP/1.1 201 Created</d:status>
  </d:propstat>
</d:response>`;
      res.setHeader('Content-Type', 'text/xml; charset="utf-8"');
      res.setHeader('Location', `${config.webdavAuth.basePath}/${name}`);
      res.setHeader('Content-Location', `${config.webdavAuth.basePath}/${name}`);
      res.setHeader('ETag', `"${fileId}"`);
      res.setHeader('Last-Modified', new Date().toUTCString());
      res.setHeader('DAV', '1, 2');
      res.status(201).send(davResponse);
      return;
    }

    let chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => {
      chunks.push(chunk);
    });

    req.on('end', async () => {
      try {
        const fullBuffer = Buffer.concat(chunks);
        let offset = 0;
        let chunkIndex = 0;

        await tx(async (client) => {
          const existingFileRes = await client.query(
            'SELECT id FROM files WHERE id = $1',
            [fileId]
          );

          if (existingFileRes.rows.length > 0) {
            console.log(`[WebDAV:${requestId}] Replacing existing file ${fileId}`);
            await client.query('DELETE FROM chunks WHERE file_id = $1', [fileId]);
            await client.query(
              'UPDATE files SET status = $1, size = $2, mime_type = $3, path = $4, name = $5, updated_at = CURRENT_TIMESTAMP WHERE id = $6',
              ['pending', fullBuffer.length, 'application/octet-stream', path, name, fileId]
            );
          } else {
            await client.query(
              'INSERT INTO files (id, name, size, mime_type, path, status) VALUES ($1, $2, $3, $4, $5, $6)',
              [fileId, name, fullBuffer.length, 'application/octet-stream', path, 'pending']
            );
          }

          while (offset < fullBuffer.length) {
            const chunk = fullBuffer.subarray(offset, offset + CHUNK_SIZE);
            offset += chunk.length;

            const result = await discordStorage.uploadChunk(fileId, chunkIndex, chunk, name);

            await client.query(
              'INSERT INTO chunks (file_id, idx, discord_message_id, size, checksum) VALUES ($1, $2, $3, $4, $5)',
              [fileId, chunkIndex, result.messageId, result.size, result.checksum]
            );

            chunkIndex++;
            console.log(`[WebDAV:${requestId}] Chunk ${chunkIndex} uploaded (${result.size} bytes)`);
          }

          await client.query(
            'UPDATE files SET status = $1 WHERE id = $2',
            ['completed', fileId]
          );
        });

        console.log(`[WebDAV:${requestId}] Upload complete: ${fileId} (${fullBuffer.length} bytes, ${chunkIndex} chunks)`);

        if (res.headersSent) {
          console.log(`[WebDAV:${requestId}] Headers already sent, skipping response`);
          return;
        }

        const originalFileName = name;
        const davResponse = `<?xml version="1.0" encoding="utf-8"?>
<d:response xmlns:d="DAV:">
  <d:href>${xmlEncode(config.webdavAuth.basePath + '/' + originalFileName)}</d:href>
  <d:propstat>
    <d:prop>
      <d:displayname>${xmlEncode(originalFileName)}</d:displayname>
    </d:prop>
    <d:status>HTTP/1.1 201 Created</d:status>
  </d:propstat>
</d:response>`;

        res.setHeader('Content-Type', 'text/xml; charset="utf-8"');
        res.setHeader('Location', `${config.webdavAuth.basePath}/${originalFileName}`);
        res.setHeader('Content-Location', `${config.webdavAuth.basePath}/${originalFileName}`);
        res.setHeader('ETag', `"${fileId}"`);
        res.setHeader('Last-Modified', new Date().toUTCString());
        res.setHeader('DAV', '1, 2');
        console.log(`[WebDAV:${requestId}] Sending 201 response`);
        res.status(201).send(davResponse);
      } catch (err) {
        console.error(`[WebDAV:${requestId}] Upload error:`, err);
        if (!res.headersSent) {
          sendWebDAVError(res, 500, 'Upload failed', '500 Internal Server Error');
        }
      }
    });

    req.on('error', (err) => {
      console.error(`[WebDAV:${requestId}] Request error:`, err);
      if (!res.headersSent) {
        sendWebDAVError(res, 500, 'Upload failed', '500 Internal Server Error');
      }
    });
  } catch (err) {
    next(err);
  }
}) as any);

router.delete('/*', (async (req: Request, res: Response, next: NextFunction) => {
  try {
    const reqAny = req as any;
    const requestId = reqAny.id || 'unknown';
    const reqPath = reqAny.path || '';

    let webdavName = reqPath;
    if (webdavName.startsWith('/')) {
      webdavName = webdavName.slice(1);
    }

    try {
      webdavName = decodeURIComponent(webdavName);
    } catch (e) {
      console.error(`[WebDAV:${requestId}] Failed to decode webdavName: ${webdavName}`, e);
    }

    if (!webdavName) {
      return sendWebDAVError(res, 400, 'Missing filename', '400 Bad Request');
    }

    console.log(`[WebDAV:${requestId}] DELETE ${webdavName}`);

    let fileId: string | null = null;

    const parsed = parseWebDAVName(webdavName);
    if (parsed?.id) {
      fileId = parsed.id;
    } else {
      const lastSlashIndex = webdavName.lastIndexOf('/');
      const path = lastSlashIndex > 0 ? webdavName.substring(0, lastSlashIndex) : '';
      const name = lastSlashIndex > 0 ? webdavName.substring(lastSlashIndex + 1) : webdavName;

      const existingFileRes = await query(
        'SELECT id FROM files WHERE path = $1 AND name = $2 AND status = $3 LIMIT 1',
        [path, name, 'completed']
      );

      if (existingFileRes.rows.length > 0) {
        fileId = existingFileRes.rows[0].id;
      }
    }

    if (!fileId) {
      return sendWebDAVError(res, 404, 'File not found', '404 Not Found');
    }

    const deleted = await deleteFileById(fileId);

    if (!deleted) {
      return sendWebDAVError(res, 404, 'File not found', '404 Not Found');
    }

    console.log(`[WebDAV:${requestId}] Deleted file ${fileId}`);

    res.status(204).end();
  } catch (err) {
    next(err);
  }
}) as any);

async function prepareFileHeaders(res: Response, file: WebDAVFile): Promise<{ hasContent: boolean; chunksRes: any[] }> {
  const chunksRes = await query(
    'SELECT * FROM chunks WHERE file_id = $1 ORDER BY idx ASC',
    [file.id]
  );

  if (chunksRes.rows.length === 0) {
    return { hasContent: false, chunksRes: [] };
  }

  res.setHeader('Content-Type', file.mimeType || 'application/octet-stream');
  res.setHeader('Content-Disposition', `attachment; filename="${file.name}"`);
  res.setHeader('Content-Length', file.size);
  res.setHeader('Last-Modified', new Date(file.createdAt).toUTCString());
  res.setHeader('Accept-Ranges', 'bytes');

  return { hasContent: true, chunksRes: chunksRes.rows };
}

router.head('/*', (async (req: Request, res: Response, next: NextFunction) => {
  try {
    const reqAny = req as any;
    const requestId = reqAny.id || 'unknown';
    const reqPath = reqAny.path || '';

    let webdavName = reqPath;
    if (webdavName.startsWith('/')) {
      webdavName = webdavName.slice(1);
    }

    try {
      webdavName = decodeURIComponent(webdavName);
    } catch (e) {
      console.error(`[WebDAV:${requestId}] Failed to decode webdavName: ${webdavName}`, e);
    }

    if (!webdavName) {
      return sendWebDAVError(res, 400, 'Missing filename', '400 Bad Request');
    }

    const file = await getFileByWebDAVName(webdavName);

    if (!file) {
      return sendWebDAVError(res, 404, 'File not found', '404 Not Found');
    }

    const { hasContent } = await prepareFileHeaders(res, file);

    if (!hasContent) {
      return sendWebDAVError(res, 404, 'File content not found', '404 Not Found');
    }

    res.setHeader('Content-Length', file.size);
    res.status(200).end();
  } catch (err) {
    next(err);
  }
}) as any);

router.get('/*', (async (req: Request, res: Response, next: NextFunction) => {
  try {
    const reqAny = req as any;
    const requestId = reqAny.id || 'unknown';
    const reqPath = reqAny.path || '';

    let webdavName = reqPath;
    if (webdavName.startsWith('/')) {
      webdavName = webdavName.slice(1);
    }

    try {
      webdavName = decodeURIComponent(webdavName);
    } catch (e) {
      console.error(`[WebDAV:${requestId}] Failed to decode webdavName: ${webdavName}`, e);
    }

    if (!webdavName) {
      return sendWebDAVError(res, 400, 'Missing filename', '400 Bad Request');
    }

    const file = await getFileByWebDAVName(webdavName);

    if (!file) {
      return sendWebDAVError(res, 404, 'File not found', '404 Not Found');
    }

    const { hasContent, chunksRes } = await prepareFileHeaders(res, file);

    if (!hasContent) {
      return sendWebDAVError(res, 404, 'File content not found', '404 Not Found');
    }

    if (!discordStorage.isReady()) {
      return sendWebDAVError(res, 503, 'Storage service unavailable', '503 Service Unavailable');
    }

    console.log(`[WebDAV:${requestId}] Streaming ${file.name} (${file.size} bytes, ${chunksRes.length} chunks)`);

    for (const chunk of chunksRes) {
      try {
        const buffer = await discordStorage.downloadChunk(chunk.discord_message_id);
        res.write(buffer);
      } catch (err) {
        console.error(`[WebDAV:${requestId}] Error chunk ${chunk.idx}:`, (err as Error).message);
        if (!res.headersSent) {
          return sendWebDAVError(res, 502, 'Failed to retrieve file chunk from storage', '502 Bad Gateway');
        } else {
          res.end();
          return;
        }
      }
    }

    console.log(`[WebDAV:${requestId}] Complete: ${file.name}`);
    res.end();
  } catch (err) {
    next(err);
  }
}) as any);

export default router;
