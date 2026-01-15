export interface WebDAVFile {
  id: string;
  name: string;
  path: string;
  size: number;
  mimeType: string;
  createdAt: Date;
  webdavName: string;
}

export function xmlEncode(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function formatHttpDate(date: Date): string {
  return date.toUTCString();
}

export function buildOptionsResponse(): string {
  return [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<d:options-response xmlns:d="DAV:">',
    '  <d:DAV>1, 2</d:DAV>',
    '  <d:methods>OPTIONS, GET, HEAD, PROPFIND</d:methods>',
    '</d:options-response>'
  ].join('\n');
}

export function buildPropFindResponse(
  basePath: string,
  files: WebDAVFile[],
  depth: 0 | 1 | 'infinity'
): string {
  const responses: string[] = [];

  responses.push([
    '<?xml version="1.0" encoding="utf-8"?>',
    '<d:multistatus xmlns:d="DAV:" xmlns:b="urn:uuid:b72c6d11-9d47-4799-a69e-92a495ef8783">',
    buildCollectionResponse(basePath),
  ].join('\n'));

  if (depth === 1 || depth === 'infinity') {
    const processedPaths = new Set<string>();
    const processedFiles = new Set<string>();

    for (const file of files) {
      if (isHiddenFile(file.name)) {
        continue;
      }

      if (processedFiles.has(file.id)) {
        continue;
      }
      processedFiles.add(file.id);

      responses.push(buildFileResponse(basePath, file));
    }
  }

  responses.push('</d:multistatus>');

  return responses.join('\n');
}

function isHiddenFile(name: string): boolean {
  return name.startsWith('.');
}

function buildCollectionResponse(basePath: string): string {
  const href = basePath.endsWith('/') ? basePath : basePath + '/';

  return [
    '  <d:response>',
    `    <d:href>${xmlEncode(href)}</d:href>`,
    '    <d:propstat>',
    '      <d:prop>',
    '        <d:displayname>WebDAV</d:displayname>',
    '        <d:resourcetype><d:collection/></d:resourcetype>',
    '      </d:prop>',
    '      <d:status>HTTP/1.1 200 OK</d:status>',
    '    </d:propstat>',
    '  </d:response>',
  ].join('\n');
}

function buildFileResponse(basePath: string, file: WebDAVFile): string {
  const originalHref = basePath.endsWith('/')
    ? basePath + file.name
    : basePath + '/' + file.name;

  const contentType = file.mimeType || 'application/octet-stream';
  const lastModified = formatHttpDate(new Date(file.createdAt));

  return [
    '  <d:response>',
    `    <d:href>${xmlEncode(originalHref)}</d:href>`,
    '    <d:propstat>',
    '      <d:prop>',
    `        <d:displayname>${xmlEncode(file.name)}</d:displayname>`,
    `        <d:getcontentlength>${file.size}</d:getcontentlength>`,
    `        <d:getcontenttype>${xmlEncode(contentType)}</d:getcontenttype>`,
    `        <d:getlastmodified>${xmlEncode(lastModified)}</d:getlastmodified>`,
    '        <d:resourcetype/>',
    '      </d:prop>',
    '      <d:status>HTTP/1.1 200 OK</d:status>',
    '    </d:propstat>',
    '  </d:response>',
  ].join('\n');
}

export function buildErrorResponse(
  status: number,
  message: string,
  specificCondition?: string
): string {
  return [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<d:error xmlns:d="DAV:">',
    specificCondition
      ? `  <d:specific-condition>${xmlEncode(specificCondition)}</d:specific-condition>`
      : '',
    `  <d:message>${xmlEncode(message)}</d:message>`,
    '</d:error>',
  ].filter(Boolean).join('\n');
}

export function getStatusText(status: number): string {
  const texts: Record<number, string> = {
    400: 'Bad Request',
    401: 'Unauthorized',
    403: 'Forbidden',
    404: 'Not Found',
    405: 'Method Not Allowed',
    409: 'Conflict',
    423: 'Locked',
    500: 'Internal Server Error',
    502: 'Bad Gateway',
    503: 'Service Unavailable',
  };
  return texts[status] || 'Error';
}
