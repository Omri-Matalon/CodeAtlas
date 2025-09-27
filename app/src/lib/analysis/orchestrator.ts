import { GraphData, AnalysisResult, NodeType, EdgeType } from '@/types/graph';
import { JSAnalyzer } from './js-analyzer';
import { PythonAnalyzer } from './python-analyzer';
import { ConflictDetector } from './conflicts';
import { SecurityAnalyzer } from '../security/security-analyzer';
import { readdirSync, statSync } from 'fs';
import { join } from 'path';

export class AnalysisOrchestrator {
  private runId: string;
  private repoPath: string;
  private status: 'pending' | 'running' | 'completed' | 'failed' = 'pending';
  private progress = 0;
  private error?: string;

  constructor(runId: string, repoPath: string) {
    this.runId = runId;
    this.repoPath = repoPath;
  }

  async analyze(): Promise<AnalysisResult> {
    try {
      this.status = 'running';
      this.progress = 0;

      console.log(`Starting analysis for run ${this.runId} in ${this.repoPath}`);

      // Step 1: Analyze code structure
      this.progress = 10;
      const graphData = await this.analyzeCodeStructure();

      // Step 2: Detect conflicts
      this.progress = 60;
      const conflicts = await this.detectConflicts(graphData);

      // Step 3: Security analysis
      this.progress = 80;
      const security = await this.analyzeSecurity();

      this.progress = 100;
      this.status = 'completed';

      console.log(`Analysis completed for run ${this.runId}`);

      return {
        runId: this.runId,
        status: this.status,
        progress: this.progress,
        graph: graphData,
        security,
        conflicts,
      };
    } catch (error) {
      this.status = 'failed';
      this.error = error instanceof Error ? error.message : 'Unknown error';
      console.error(`Analysis failed for run ${this.runId}:`, error);

      return {
        runId: this.runId,
        status: this.status,
        progress: this.progress,
        error: this.error,
      };
    }
  }

  private async analyzeCodeStructure(): Promise<GraphData> {
    const nodes: any[] = [];
    const edges: any[] = [];
    let totalFiles = 0;
    let totalLines = 0;
    const languages = new Set<string>();

    // Detect project type and run appropriate analyzers
    const projectType = this.detectProjectType();
    console.log(`Detected project types: ${projectType.join(', ')}`);

    if (projectType.includes('javascript') || projectType.includes('typescript')) {
      try {
        console.log('Running JS/TS analyzer...');
        const jsAnalyzer = new JSAnalyzer(this.repoPath);
        const jsResult = await jsAnalyzer.analyze();
        nodes.push(...jsResult.nodes);
        edges.push(...jsResult.edges);
        languages.add('JavaScript/TypeScript');
        console.log(`JS/TS analysis complete: ${jsResult.nodes.length} nodes, ${jsResult.edges.length} edges`);
      } catch (error) {
        console.warn('JS/TS analysis failed:', error);
        // Continue with other analyzers
      }
    }

    if (projectType.includes('python')) {
      try {
        console.log('Running Python analyzer...');
        const pythonAnalyzer = new PythonAnalyzer(this.repoPath);
        const pythonResult = await pythonAnalyzer.analyze();
        nodes.push(...pythonResult.nodes);
        edges.push(...pythonResult.edges);
        languages.add('Python');
        console.log(`Python analysis complete: ${pythonResult.nodes.length} nodes, ${pythonResult.edges.length} edges`);
      } catch (error) {
        console.warn('Python analysis failed:', error);
        // Continue with other analyzers
      }
    }

    // Add repository root node
    const repoName = this.repoPath.split('/').pop() || 'repository';
    const repoNode = {
      id: 'repo:root',
      type: 'Repository' as NodeType,
      label: repoName,
      data: {
        path: '.',
        totalFiles,
        totalLines,
      },
    };
    nodes.unshift(repoNode);

    // Calculate totals
    totalFiles = nodes.filter(n => n.type === 'File').length;
    totalLines = nodes.reduce((sum, n) => sum + (n.data.loc || 0), 0);

    // Add edges from repo to main directories
    const directories = new Set<string>();
    for (const node of nodes) {
      if (node.type === 'File' && node.data.path) {
        const dir = node.data.path.split('/')[0];
        if (dir && dir !== node.data.path) {
          directories.add(dir);
        }
      }
    }

    for (const dir of directories) {
      const dirNode = {
        id: `dir:${dir}`,
        type: 'Directory' as NodeType,
        label: dir,
        data: { path: dir },
      };
      nodes.push(dirNode);

      edges.push({
        id: `contains:repo:${dir}`,
        source: 'repo:root',
        target: `dir:${dir}`,
        type: 'CONTAINS' as EdgeType,
        data: {},
      });
    }

    return {
      nodes,
      edges,
      metadata: {
        totalFiles,
        totalLines,
        languages: Array.from(languages),
        createdAt: new Date().toISOString(),
        runId: this.runId,
      },
    };
  }

  private async detectConflicts(graphData: GraphData) {
    const conflictDetector = new ConflictDetector();
    return await conflictDetector.detectConflicts(graphData);
  }

  private async analyzeSecurity() {
    const securityAnalyzer = new SecurityAnalyzer(this.repoPath);
    return await securityAnalyzer.analyze();
  }

  private detectProjectType(): string[] {
    const types: string[] = [];
    
    try {
      const files = readdirSync(this.repoPath);
      
      // Check for JavaScript/TypeScript
      if (files.includes('package.json') || 
          files.includes('tsconfig.json') ||
          files.some(f => f.endsWith('.js') || f.endsWith('.ts'))) {
        types.push('javascript', 'typescript');
      }
      
      // Check for Python
      if (files.includes('requirements.txt') || 
          files.includes('pyproject.toml') ||
          files.includes('setup.py') ||
          files.some(f => f.endsWith('.py'))) {
        types.push('python');
      }
      
      // Check for other languages
      if (files.some(f => f.endsWith('.java'))) types.push('java');
      if (files.some(f => f.endsWith('.go'))) types.push('go');
      if (files.some(f => f.endsWith('.rs'))) types.push('rust');
      if (files.some(f => f.endsWith('.rb'))) types.push('ruby');
      
    } catch (error) {
      console.warn('Failed to detect project type:', error);
    }
    
    return types.length > 0 ? types : ['unknown'];
  }

  getStatus(): AnalysisResult {
    return {
      runId: this.runId,
      status: this.status,
      progress: this.progress,
      error: this.error,
    };
  }
}
