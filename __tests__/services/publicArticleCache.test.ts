import { beforeEach, expect, jest, test } from '@jest/globals';
import { articleId, rootId } from '@/__tests__/helpers/ids';
import { publicArticleCache } from '@/services/publicArticleCache';
import { isKnownOffline } from '@/utils/network';

const mockFiles = new Map<string, string>();
jest.mock('@/utils/network', () => ({ isKnownOffline: jest.fn() }));
jest.mock('expo-file-system', () => ({
  Paths: { cache: 'file:///cache' },
  Directory: class {
    exists = true;
    create() {}
    list() {
      return [];
    }
    delete() {
      mockFiles.clear();
    }
  },
  File: class {
    name: string;
    constructor(...parts: string[]) {
      this.name = parts.at(-1)!;
    }
    get exists() {
      return mockFiles.has(this.name);
    }
    async text() {
      return mockFiles.get(this.name);
    }
    write(data: string) {
      mockFiles.set(this.name, data);
    }
  },
}));

beforeEach(() => {
  mockFiles.clear();
  jest.mocked(isKnownOffline).mockResolvedValue(false);
});

test('public root IDs survive a relaunch and refresh after expiry or clearing the cache', async () => {
  const fetchIndex = jest.fn(async () => ({ 1: [rootId(4)] }));
  await publicArticleCache.rootIndex(fetchIndex, 1000);
  expect(await publicArticleCache.rootIndex(fetchIndex, 1000)).toEqual({ 1: [4] });
  expect(fetchIndex).toHaveBeenCalledTimes(1);
  jest.advanceTimersByTime(1001);
  await publicArticleCache.rootIndex(fetchIndex, 1000);
  expect(fetchIndex).toHaveBeenCalledTimes(2);
  publicArticleCache.clear();
  await publicArticleCache.rootIndex(fetchIndex, 1000);
  expect(fetchIndex).toHaveBeenCalledTimes(3);
});

test('an offline reader can use an expired index without renewing it', async () => {
  const fetchIndex = jest.fn(async () => ({ 1: [rootId(4)] }));
  await publicArticleCache.rootIndex(fetchIndex, 1000);
  jest.advanceTimersByTime(1001);
  jest.mocked(isKnownOffline).mockResolvedValue(true);
  expect(await publicArticleCache.rootIndex(fetchIndex, 1000)).toEqual({ 1: [4] });
  expect(fetchIndex).toHaveBeenCalledTimes(1);
  jest.mocked(isKnownOffline).mockResolvedValue(false);
  await publicArticleCache.rootIndex(fetchIndex, 1000);
  expect(fetchIndex).toHaveBeenCalledTimes(2);
});

describe('a text already on the device', () => {
  const read = (fetchOnline: () => Promise<string>) =>
    publicArticleCache.article(articleId(1), fetchOnline);
  const noAnswer = () => Promise.withResolvers<string>().promise;

  test('opens after a short wait when the network never answers', async () => {
    await read(async () => 'saved');
    const opened = read(noAnswer);
    await jest.advanceTimersByTimeAsync(3000);
    await expect(opened).resolves.toBe('saved');
  });

  test('opens when the request fails without an answer', async () => {
    await read(async () => 'saved');
    await expect(read(() => Promise.reject(new Error('Network request failed')))).resolves.toBe(
      'saved',
    );
  });

  test('gives way to a newer one, and to an answer that it is gone', async () => {
    await read(async () => 'saved');
    await expect(read(async () => 'newer')).resolves.toBe('newer');
    const gone = Object.assign(new Error('Not found'), { status: 406 });
    await expect(read(() => Promise.reject(gone))).rejects.toBe(gone);
  });

  test('a text that is not saved waits for the network', async () => {
    const answer = Promise.withResolvers<string>();
    const opened = read(() => answer.promise);
    await jest.advanceTimersByTimeAsync(3000);
    answer.resolve('fetched');
    await expect(opened).resolves.toBe('fetched');
  });
});
