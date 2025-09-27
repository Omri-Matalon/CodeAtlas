import { Project } from 'ts-morph';
import { GraphNode, GraphEdge, NodeType, EdgeType } from '@/types/graph';
import { readFileSync, readdirSync, statSync, existsSync, writeFileSync } from 'fs';
import { join, extname } from 'path';

export class JSAnalyzer {
  private project: Project;
  private nodes: GraphNode[] = [];
  private edges: GraphEdge[] = [];
  private fileMap = new Map<string, string>();

  constructor(private repoPath: string) {
    // Check if tsconfig.json exists, if not create a basic one
    const tsConfigPath = join(repoPath, 'tsconfig.json');
    if (!existsSync(tsConfigPath)) {
      // Create a basic tsconfig.json for projects without one
      const basicTsConfig = {
        compilerOptions: {
          target: "ES2020",
          module: "commonjs",
          strict: false,
          esModuleInterop: true,
          skipLibCheck: true,
          forceConsistentCasingInFileNames: true
        },
        include: ["**/*"],
        exclude: ["node_modules", "dist", "build"]
      };
      writeFileSync(tsConfigPath, JSON.stringify(basicTsConfig, null, 2));
    }
    
    this.project = new Project({
      tsConfigFilePath: tsConfigPath,
      skipAddingFilesFromTsConfig: true,
    });
  }

  async analyze(): Promise<{ nodes: GraphNode[]; edges: GraphEdge[] }> {
    console.log('Starting JS/TS analysis...');
    
    // Add all TypeScript and JavaScript files
    await this.addSourceFiles();
    
    // Analyze dependencies
    await this.analyzeDependencies();
    
    // Analyze code structure
    await this.analyzeCodeStructure();
    
    console.log(`JS/TS analysis complete: ${this.nodes.length} nodes, ${this.edges.length} edges`);
    
    return {
      nodes: this.nodes,
      edges: this.edges,
    };
  }

  private async addSourceFiles(): Promise<void> {
    const files = this.getSourceFiles(this.repoPath);
    
    for (const file of files) {
      const relativePath = file.replace(this.repoPath + '/', '');
      const ext = extname(file);
      
      if (['.ts', '.tsx', '.js', '.jsx'].includes(ext)) {
        try {
          this.project.addSourceFileAtPath(file);
          this.fileMap.set(relativePath, file);
          
          // Create file node
          const node: GraphNode = {
            id: `file:${relativePath}`,
            type: 'File',
            label: relativePath.split('/').pop() || relativePath,
            data: {
              path: relativePath,
              loc: this.getLineCount(file),
              modified: this.getModifiedDate(file),
            },
          };
          
          this.nodes.push(node);
        } catch (error) {
          console.warn(`Failed to add file ${file}:`, error);
        }
      }
    }
  }

  private async analyzeDependencies(): Promise<void> {
    // Use manual import analysis instead of madge to avoid dependency issues
    await this.analyzeImportsManually();
  }

  private async analyzeImportsManually(): Promise<void> {
    // Fallback method to analyze imports without madge
    for (const [relativePath, filePath] of this.fileMap) {
      try {
        const content = readFileSync(filePath, 'utf-8');
        const lines = content.split('\n');
        
        for (let i = 0; i < lines.length; i++) {
          const line = lines[i].trim();
          
          // Match ES6 imports
          const es6ImportMatch = line.match(/^import\s+.*?\s+from\s+['"]([^'"]+)['"]/);
          if (es6ImportMatch) {
            const importPath = es6ImportMatch[1];
            if (!importPath.startsWith('.') && !importPath.startsWith('/')) {
              // External dependency - skip
              continue;
            }
            
            // Check if the target file exists
            const targetFile = this.findTargetFile(importPath, relativePath);
            if (targetFile) {
              const edge: GraphEdge = {
                id: `import:${relativePath}:${importPath}`,
                source: `file:${relativePath}`,
                target: `file:${targetFile}`,
                type: 'IMPORTS',
                data: {
                  weight: 1,
                },
              };
              
              this.edges.push(edge);
            }
          }
          
          // Match CommonJS requires
          const requireMatch = line.match(/require\(['"]([^'"]+)['"]\)/);
          if (requireMatch) {
            const importPath = requireMatch[1];
            if (!importPath.startsWith('.') && !importPath.startsWith('/')) {
              // External dependency - skip
              continue;
            }
            
            // Check if the target file exists
            const targetFile = this.findTargetFile(importPath, relativePath);
            if (targetFile) {
              const edge: GraphEdge = {
                id: `require:${relativePath}:${importPath}`,
                source: `file:${relativePath}`,
                target: `file:${targetFile}`,
                type: 'IMPORTS',
                data: {
                  weight: 1,
                },
              };
              
              this.edges.push(edge);
            }
          }
        }
      } catch (error) {
        console.warn(`Failed to analyze imports for ${relativePath}:`, error);
      }
    }
  }

  private async analyzeCodeStructure(): Promise<void> {
    const sourceFiles = this.project.getSourceFiles();
    
    for (const sourceFile of sourceFiles) {
      const filePath = sourceFile.getFilePath();
      const relativePath = filePath.replace(this.repoPath + '/', '');
      
      try {
        // Analyze classes
        const classes = sourceFile.getClasses();
        for (const cls of classes) {
          const className = cls.getName();
          if (className) {
            const node: GraphNode = {
              id: `class:${relativePath}:${className}`,
              type: 'Class',
              label: className,
              data: {
                path: relativePath,
                loc: cls.getEndLineNumber() - cls.getStartLineNumber() + 1,
              },
            };
            
            this.nodes.push(node);
            
            // Connect class to file
            const edge: GraphEdge = {
              id: `defines:${relativePath}:${className}`,
              source: `file:${relativePath}`,
              target: `class:${relativePath}:${className}`,
              type: 'DEFINES',
              data: {},
            };
            
            this.edges.push(edge);
          }
        }
        
        // Analyze functions
        const functions = sourceFile.getFunctions();
        for (const func of functions) {
          const funcName = func.getName();
          if (funcName) {
            const node: GraphNode = {
              id: `function:${relativePath}:${funcName}`,
              type: 'Function',
              label: funcName,
              data: {
                path: relativePath,
                loc: func.getEndLineNumber() - func.getStartLineNumber() + 1,
              },
            };
            
            this.nodes.push(node);
            
            // Connect function to file
            const edge: GraphEdge = {
              id: `defines:${relativePath}:${funcName}`,
              source: `file:${relativePath}`,
              target: `function:${relativePath}:${funcName}`,
              type: 'DEFINES',
              data: {},
            };
            
            this.edges.push(edge);
          }
        }
      } catch (error) {
        console.warn(`Failed to analyze structure for ${relativePath}:`, error);
      }
    }
  }

  private getSourceFiles(dir: string): string[] {
    const files: string[] = [];
    
    try {
      const items = readdirSync(dir);
      
      for (const item of items) {
        const fullPath = join(dir, item);
        const stat = statSync(fullPath);
        
        if (stat.isDirectory() && !item.startsWith('.') && item !== 'node_modules') {
          files.push(...this.getSourceFiles(fullPath));
        } else if (stat.isFile()) {
          files.push(fullPath);
        }
      }
    } catch (error) {
      console.warn(`Failed to read directory ${dir}:`, error);
    }
    
    return files;
  }

  private getLineCount(filePath: string): number {
    try {
      const content = readFileSync(filePath, 'utf-8');
      return content.split('\n').length;
    } catch {
      return 0;
    }
  }

  private getModifiedDate(filePath: string): string {
    try {
      const stat = statSync(filePath);
      return stat.mtime.toISOString();
    } catch {
      return new Date().toISOString();
    }
  }

  private findTargetFile(importPath: string, sourceFile: string): string | null {
    // Handle relative imports
    if (importPath.startsWith('.')) {
      const sourceDir = sourceFile.substring(0, sourceFile.lastIndexOf('/'));
      const resolvedPath = this.resolveRelativePath(importPath, sourceDir);
      
      // Try different possible extensions
      const possibleFiles = [
        resolvedPath,
        `${resolvedPath}.js`,
        `${resolvedPath}.ts`,
        `${resolvedPath}.jsx`,
        `${resolvedPath}.tsx`,
        `${resolvedPath}/index.js`,
        `${resolvedPath}/index.ts`,
        `${resolvedPath}/index.jsx`,
        `${resolvedPath}/index.tsx`
      ];

      for (const fileName of possibleFiles) {
        if (this.fileMap.has(fileName)) {
          return fileName;
        }
      }
    }

    return null;
  }

  private resolveRelativePath(importPath: string, sourceDir: string): string {
    const parts = importPath.split('/');
    const sourceParts = sourceDir.split('/');
    
    for (const part of parts) {
      if (part === '..') {
        sourceParts.pop();
      } else if (part !== '.') {
        sourceParts.push(part);
      }
    }
    
    return sourceParts.join('/');
  }
}
