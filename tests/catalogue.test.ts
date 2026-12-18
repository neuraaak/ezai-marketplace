import { fetchCatalogue, filterPlugins, MAX_CATALOGUE_BYTES } from '../src/catalogue';

function mockFetchBody(body: string): void {
  globalThis.fetch = jest.fn().mockResolvedValue(new Response(body));
}

describe('fetchCatalogue', () => {
  const originalEnv = process.env.EZAI_CATALOGUE_URL;

  afterEach(() => {
    process.env.EZAI_CATALOGUE_URL = originalEnv || '';
    if (!originalEnv) delete process.env.EZAI_CATALOGUE_URL;
    jest.resetAllMocks();
  });

  it('lit le catalogue local bundlé par défaut', async () => {
    delete process.env.EZAI_CATALOGUE_URL;

    const result = await fetchCatalogue();

    expect(result).toHaveProperty('plugins');
    expect(Array.isArray(result.plugins)).toBe(true);
    expect(result.plugins.length).toBeGreaterThan(0);
  });

  it('utilise EZAI_CATALOGUE_URL si défini', async () => {
    process.env.EZAI_CATALOGUE_URL = 'https://example.com/catalogue.json';
    const mockData = { plugins: [{ name: 'ezai-test', description: 'test', category: 'dev' }] };
    mockFetchBody(JSON.stringify(mockData));

    const result = await fetchCatalogue();

    expect(result).toEqual(mockData);
    expect(globalThis.fetch).toHaveBeenCalledWith(
      'https://example.com/catalogue.json',
      expect.objectContaining({ signal: expect.any(Object) })
    );
  });

  it('lève une erreur si EZAI_CATALOGUE_URL retourne une erreur HTTP', async () => {
    process.env.EZAI_CATALOGUE_URL = 'https://example.com/catalogue.json';
    globalThis.fetch = jest.fn().mockResolvedValue({ ok: false, status: 404 });

    await expect(fetchCatalogue()).rejects.toThrow(
      'Impossible de récupérer le catalogue (HTTP 404)'
    );
  });
});

describe('fetchCatalogue — validation du catalogue distant', () => {
  const originalEnv = process.env.EZAI_CATALOGUE_URL;

  afterEach(() => {
    if (originalEnv) process.env.EZAI_CATALOGUE_URL = originalEnv;
    else delete process.env.EZAI_CATALOGUE_URL;
    jest.resetAllMocks();
  });

  function useRemote(plugins: unknown[], url = 'https://example.com/catalogue.json'): void {
    process.env.EZAI_CATALOGUE_URL = url;
    mockFetchBody(JSON.stringify({ plugins }));
  }

  it('refuse une URL http:// sans contacter le serveur', async () => {
    useRemote([], 'http://example.com/catalogue.json');

    await expect(fetchCatalogue()).rejects.toThrow('doit utiliser https://');
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it('accepte http:// vers le loopback', async () => {
    useRemote([{ name: 'ezai-test', description: 'test' }], 'http://localhost:8080/c.json');

    await expect(fetchCatalogue()).resolves.toHaveProperty('plugins');
  });

  it('refuse une URL illisible', async () => {
    useRemote([], 'pas une url');

    await expect(fetchCatalogue()).rejects.toThrow('EZAI_CATALOGUE_URL invalide');
  });

  it('rejette une entrée sans description', async () => {
    useRemote([{ name: 'ezai-test' }]);

    await expect(fetchCatalogue()).rejects.toThrow('champ "description" manquant');
  });

  it('rejette un nom de plugin invalide', async () => {
    useRemote([{ name: '../evil', description: 'x' }]);

    await expect(fetchCatalogue()).rejects.toThrow('nom de plugin invalide');
  });

  it('rejette une catégorie non textuelle', async () => {
    useRemote([{ name: 'ezai-test', description: 'x', category: 42 }]);

    await expect(fetchCatalogue()).rejects.toThrow('"category" non textuel');
  });

  it("rejette une entrée qui n'est pas un objet", async () => {
    useRemote([null]);

    await expect(fetchCatalogue()).rejects.toThrow("n'est pas un objet");
  });

  it('rejette un corps plus grand que la limite', async () => {
    process.env.EZAI_CATALOGUE_URL = 'https://example.com/catalogue.json';
    mockFetchBody(' '.repeat(MAX_CATALOGUE_BYTES + 1));

    await expect(fetchCatalogue()).rejects.toThrow('trop volumineux');
  });

  it('rejette un Content-Length annoncé au-delà de la limite', async () => {
    process.env.EZAI_CATALOGUE_URL = 'https://example.com/catalogue.json';
    globalThis.fetch = jest
      .fn()
      .mockResolvedValue(
        new Response('{}', { headers: { 'content-length': String(MAX_CATALOGUE_BYTES + 1) } })
      );

    await expect(fetchCatalogue()).rejects.toThrow('trop volumineux');
  });
});

describe('filterPlugins', () => {
  const plugins = [
    { name: 'skill-seo', description: 'Expert SEO', category: 'marketing' },
    { name: 'skill-code', description: 'Code reviewer', category: 'dev' },
    { name: 'skill-data', description: 'Data analyst', category: 'dev' },
  ];

  it('filtre par nom', () => {
    const result = filterPlugins(plugins, 'seo');
    expect(result).toHaveLength(1);
    expect(result[0].name).toBe('skill-seo');
  });

  it('filtre par catégorie', () => {
    const result = filterPlugins(plugins, 'dev');
    expect(result).toHaveLength(2);
  });

  it('retourne tous les plugins si terme vide', () => {
    const result = filterPlugins(plugins, '');
    expect(result).toHaveLength(3);
  });

  it('est insensible à la casse', () => {
    const result = filterPlugins(plugins, 'SEO');
    expect(result).toHaveLength(1);
  });
});
