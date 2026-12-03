/** Starts a browser download from bytes already retrieved through an authorized media request. */
export function downloadProtectedMedia(data: ArrayBuffer, filename: string, mimeType: string | null): void {
  const safeFilename = filename.split(/[\\/]/).pop()?.replace(/[\u0000-\u001f\u007f]/g, '').trim() || 'download';
  const objectUrl = URL.createObjectURL(new Blob([data], { type: mimeType || 'application/octet-stream' }));
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = safeFilename;
  link.rel = 'noopener noreferrer';
  link.hidden = true;
  document.body.append(link);
  try {
    link.click();
  } catch (error) {
    URL.revokeObjectURL(objectUrl);
    throw error;
  } finally {
    link.remove();
  }
  // Keep the temporary URL alive long enough for the browser to consume the download.
  setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
}
