export interface Capability {
  id: string;
  description: string;
}

export interface Plugin {
  name: string;
  version?: string;
  category?: string;
  description: string;
  path?: string;
  source?: string | { path?: string };
  capabilities?: Array<string | Capability>;
}

export interface Catalogue {
  plugins: Plugin[];
}

export interface CatalogueSource {
  fetchCatalogue(): Promise<Catalogue>;
}

export interface Platform {
  name: string;
  dir: string;
}

export interface TargetOptions {
  dest?: string;
  claude?: boolean;
  links?: boolean;
  /** Injection de test : remplace les plateformes résolues. */
  _platformDirs?: Platform[];
}
