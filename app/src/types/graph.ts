export interface GraphNode {
  id: string;
  type: NodeType;
  label: string;
  data: {
    path?: string;
    loc?: number;
    imports?: string[];
    calls?: string[];
    modified?: string;
    risk?: 'low' | 'medium' | 'high';
    [key: string]: any;
  };
  position?: { x: number; y: number };
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  type: EdgeType;
  data: {
    weight?: number;
    description?: string;
    conflict?: boolean;
    [key: string]: any;
  };
}

export interface GraphData {
  nodes: GraphNode[];
  edges: GraphEdge[];
  metadata: {
    totalFiles: number;
    totalLines: number;
    languages: string[];
    createdAt: string;
    runId: string;
  };
}

export type NodeType = 
  | 'Repository'
  | 'Directory' 
  | 'File'
  | 'Module'
  | 'Class'
  | 'Function'
  | 'Test'
  | 'Config'
  | 'Package'
  | 'Endpoint'
  | 'Database'
  | 'ExternalService'
  | 'SecretCandidate';

export type EdgeType =
  | 'IMPORTS'
  | 'CALLS'
  | 'DEFINES'
  | 'USES'
  | 'DEPENDS_ON'
  | 'TESTS'
  | 'CONFIGURES'
  | 'QUERIES_DB'
  | 'CALLS_HTTP'
  | 'CIRCULAR'
  | 'CONFLICTS_WITH'
  | 'VULN';

export interface AnalysisResult {
  runId: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  progress: number;
  graph?: GraphData;
  security?: SecurityReport;
  conflicts?: ConflictReport;
  error?: string;
}

export interface SecurityReport {
  findings: SecurityFinding[];
  summary: {
    total: number;
    critical: number;
    high: number;
    medium: number;
    low: number;
  };
  categories: {
    inputValidation: SecurityFinding[];
    auth: SecurityFinding[];
    secrets: SecurityFinding[];
    supplyChain: SecurityFinding[];
    config: SecurityFinding[];
    dataProtection: SecurityFinding[];
  };
}

export interface SecurityFinding {
  id: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  cwe?: string;
  file: string;
  line: number;
  message: string;
  tool: 'semgrep' | 'trufflehog' | 'audit' | 'custom';
  category: string;
}

export interface ConflictReport {
  circularDependencies: CircularDependency[];
  versionConflicts: VersionConflict[];
  nameCollisions: NameCollision[];
  licenseConflicts: LicenseConflict[];
}

export interface CircularDependency {
  path: string[];
  files: string[];
  severity: 'high' | 'medium' | 'low';
}

export interface VersionConflict {
  package: string;
  versions: string[];
  files: string[];
  severity: 'high' | 'medium' | 'low';
}

export interface NameCollision {
  name: string;
  files: string[];
  type: 'function' | 'class' | 'variable';
  severity: 'high' | 'medium' | 'low';
}

export interface LicenseConflict {
  packages: string[];
  licenses: string[];
  conflict: string;
  severity: 'high' | 'medium' | 'low';
}
