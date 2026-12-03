import { downloadProtectedMedia } from './download-protected-media';

describe('downloadProtectedMedia', () => {
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

  it('downloads only supplied authorized bytes, uses a safe filename, and revokes its temporary URL', () => {
    vi.useFakeTimers();
    const url = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:authorized-media');
    const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    let downloadedName = '';
    let downloadedUrl = '';
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      downloadedName = this.download;
      downloadedUrl = this.href;
    });

    downloadProtectedMedia(new ArrayBuffer(4), 'folder\\agenda.pdf', 'application/pdf');

    expect(url).toHaveBeenCalledWith(expect.any(Blob));
    expect(downloadedName).toBe('agenda.pdf');
    expect(downloadedUrl).toBe('blob:authorized-media');
    expect(document.querySelector('a[download="agenda.pdf"]')).toBeNull();
    expect(revoke).not.toHaveBeenCalled();
    vi.advanceTimersByTime(60_000);
    expect(revoke).toHaveBeenCalledWith('blob:authorized-media');
    vi.useRealTimers();
  });
});
