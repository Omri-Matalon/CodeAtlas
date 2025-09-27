import { exec } from 'child_process';
import { promisify } from 'util';
import { readFileSync, readdirSync, statSync } from 'fs';
import { join, extname } from 'path';
import { GraphNode, GraphEdge } from '@/types/graph';

const execAsync = promisify(exec);

export class PythonAnalyzer {
  private nodes: GraphNode[] = [];
  private edges: GraphEdge[] = [];
  private fileMap = new Map<string, string>();

  constructor(private repoPath: string) {}

  async analyze(): Promise<{ nodes: GraphNode[]; edges: GraphEdge[] }> {
    console.log('Starting Python analysis...');
    
    // Add all Python files
    await this.addSourceFiles();
    
    // Analyze imports and dependencies
    await this.analyzeImports();
    
    // Analyze code structure using AST
    await this.analyzeCodeStructure();
    
    console.log(`Python analysis complete: ${this.nodes.length} nodes, ${this.edges.length} edges`);
    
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
      
      if (ext === '.py') {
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
      }
    }
  }

  private async analyzeImports(): Promise<void> {
    for (const [relativePath, filePath] of this.fileMap) {
      try {
        const content = readFileSync(filePath, 'utf-8');
        const lines = content.split('\n');
        
        for (let i = 0; i < lines.length; i++) {
          const line = lines[i].trim();
          
          // Match import statements
          const importMatch = line.match(/^(?:from\s+(\S+)\s+)?import\s+(.+)$/);
          if (importMatch) {
            const fromModule = importMatch[1];
            const imports = importMatch[2].split(',').map(imp => imp.trim().split(' as ')[0].split('.')[0]);
            
            for (const importName of imports) {
              if (fromModule) {
                // from module import name - only if it's a local module
                if (this.isLocalModule(fromModule)) {
                  const targetFile = this.findModuleFile(fromModule);
                  if (targetFile) {
                    const edge: GraphEdge = {
                      id: `import:${relativePath}:${fromModule}:${importName}`,
                      source: `file:${relativePath}`,
                      target: `file:${targetFile}`,
                      type: 'IMPORTS',
                      data: {
                        weight: 1,
                        importName,
                      },
                    };
                    
                    this.edges.push(edge);
                  }
                }
              } else {
                // import name - only if it's a local module
                if (this.isLocalModule(importName)) {
                  const targetFile = this.findModuleFile(importName);
                  if (targetFile) {
                    const edge: GraphEdge = {
                      id: `import:${relativePath}:${importName}`,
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
            }
          }
        }
      } catch (error) {
        console.warn(`Failed to analyze imports for ${relativePath}:`, error);
      }
    }
  }

  private async analyzeCodeStructure(): Promise<void> {
    for (const [relativePath, filePath] of this.fileMap) {
      try {
        const content = readFileSync(filePath, 'utf-8');
        const lines = content.split('\n');
        
        for (let i = 0; i < lines.length; i++) {
          const line = lines[i].trim();
          
          // Match class definitions
          const classMatch = line.match(/^class\s+(\w+)/);
          if (classMatch) {
            const className = classMatch[1];
            const node: GraphNode = {
              id: `class:${relativePath}:${className}`,
              type: 'Class',
              label: className,
              data: {
                path: relativePath,
                line: i + 1,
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
          
          // Match function definitions
          const functionMatch = line.match(/^def\s+(\w+)/);
          if (functionMatch) {
            const functionName = functionMatch[1];
            const node: GraphNode = {
              id: `function:${relativePath}:${functionName}`,
              type: 'Function',
              label: functionName,
              data: {
                path: relativePath,
                line: i + 1,
              },
            };
            
            this.nodes.push(node);
            
            // Connect function to file
            const edge: GraphEdge = {
              id: `defines:${relativePath}:${functionName}`,
              source: `file:${relativePath}`,
              target: `function:${relativePath}:${functionName}`,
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
        
        if (stat.isDirectory() && !item.startsWith('.') && item !== '__pycache__' && item !== 'venv' && item !== '.venv') {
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

  private isLocalModule(moduleName: string): boolean {
    // Check if it's a standard library module
    const standardLibModules = [
      'os', 'sys', 'json', 'datetime', 'time', 'random', 'math', 're', 'collections',
      'itertools', 'functools', 'operator', 'pathlib', 'urllib', 'http', 'socket',
      'threading', 'multiprocessing', 'subprocess', 'logging', 'unittest', 'pytest',
      'numpy', 'pandas', 'matplotlib', 'requests', 'flask', 'django', 'fastapi',
      'asyncio', 'typing', 'dataclasses', 'enum', 'abc', 'contextlib', 'copy',
      'pickle', 'sqlite3', 'csv', 'xml', 'html', 'email', 'base64', 'hashlib',
      'uuid', 'secrets', 'statistics', 'decimal', 'fractions', 'cmath', 'array',
      'struct', 'wave', 'audioop', 'sunau', 'aifc', 'chunk', 'colorsys', 'imghdr',
      'sndhdr', 'ossaudiodev', 'gettext', 'locale', 'calendar', 'cmd', 'shlex',
      'configparser', 'fileinput', 'linecache', 'tempfile', 'glob', 'fnmatch',
      'shutil', 'zipfile', 'tarfile', 'gzip', 'bz2', 'lzma', 'zlib', 'codecs',
      'io', 'stringio', 'textwrap', 'unicodedata', 'stringprep', 'readline',
      'rlcompleter', 'difflib', 'pprint', 'reprlib', 'enum', 'numbers', 'math',
      'cmath', 'decimal', 'fractions', 'random', 'statistics', 'itertools',
      'functools', 'operator', 'pathlib', 'os', 'io', 'time', 'argparse',
      'getopt', 'logging', 'getpass', 'curses', 'platform', 'errno', 'ctypes',
      'threading', 'multiprocessing', 'concurrent', 'subprocess', 'sched',
      'queue', 'contextvars', '_thread', 'dummy_threading', 'trace', 'tracemalloc',
      'gc', 'inspect', 'site', 'sysconfig', 'builtins', 'warnings', 'dataclasses',
      'contextlib', 'abc', 'atexit', 'traceback', 'future_builtins', 'gc',
      'inspect', 'site', 'sysconfig', 'builtins', 'warnings', 'dataclasses',
      'contextlib', 'abc', 'atexit', 'traceback', 'future_builtins', 'importlib',
      'pkgutil', 'modulefinder', 'runpy', 'importlib', 'pkgutil', 'modulefinder',
      'runpy', 'zipimport', 'pkgutil', 'modulefinder', 'runpy', 'zipimport'
    ];

    if (standardLibModules.includes(moduleName)) {
      return false;
    }

    // Check if it's a relative import (starts with .)
    if (moduleName.startsWith('.')) {
      return true;
    }

    // Check if it exists as a file in our fileMap
    return this.findModuleFile(moduleName) !== null;
  }

  private findModuleFile(moduleName: string): string | null {
    // Try different possible file names for the module
    const possibleFiles = [
      `${moduleName}.py`,
      `${moduleName}/__init__.py`,
      `${moduleName}/main.py`,
      `${moduleName}/index.py`
    ];

    for (const fileName of possibleFiles) {
      if (this.fileMap.has(fileName)) {
        return fileName;
      }
    }

    return null;
  }
}
