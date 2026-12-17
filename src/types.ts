export interface ModFile {
  name: string;
  path: string;
  content: string;
  size: number;
}

export interface ModInfo {
  id: string;
  name: string;
  version: string;
  supportedVersion: string;
  tags: string[];
  dependencies: string[];
  path: string;
  files: ModFile[];
  descriptor: ModDescriptor;
}

export interface ModDescriptor {
  name: string;
  version: string;
  supported_version: string;
  tags: string[];
  dependencies: string[];
  path: string;
  remote_file_id: string;
  picture: string;
  [key: string]: any;
}

export interface ValidationError {
  id: string;
  modId: string;
  modName: string;
  type: 'error' | 'warning' | 'info';
  category: ErrorCategory;
  message: string;
  file?: string;
  line?: number;
  suggestion?: string;
}

export type ErrorCategory =
  | 'syntax'
  | 'missing_field'
  | 'version'
  | 'conflict'
  | 'dependency'
  | 'structure'
  | 'performance'
  | 'deprecated';

export interface ConflictInfo {
  mods: string[];
  files: string[];
  severity: 'high' | 'medium' | 'low';
}

export interface AnalysisResult {
  mods: ModInfo[];
  errors: ValidationError[];
  conflicts: ConflictInfo[];
  stats: {
    totalMods: number;
    totalFiles: number;
    errors: number;
    warnings: number;
    infos: number;
  };
}
