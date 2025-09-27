import { GraphData, ConflictReport, CircularDependency, VersionConflict, NameCollision, LicenseConflict } from '@/types/graph';

export class ConflictDetector {
  async detectConflicts(graph: GraphData): Promise<ConflictReport> {
    console.log('Detecting conflicts...');
    
    const circularDependencies = await this.detectCircularDependencies(graph);
    const versionConflicts = await this.detectVersionConflicts(graph);
    const nameCollisions = await this.detectNameCollisions(graph);
    const licenseConflicts = await this.detectLicenseConflicts(graph);
    
    console.log(`Conflict detection complete: ${circularDependencies.length} circular deps, ${versionConflicts.length} version conflicts`);
    
    return {
      circularDependencies,
      versionConflicts,
      nameCollisions,
      licenseConflicts,
    };
  }

  private async detectCircularDependencies(graph: GraphData): Promise<CircularDependency[]> {
    const circularDeps: CircularDependency[] = [];
    const visited = new Set<string>();
    const recursionStack = new Set<string>();
    
    // Build adjacency list
    const adjacencyList = new Map<string, string[]>();
    
    for (const edge of graph.edges) {
      if (edge.type === 'IMPORTS' || edge.type === 'DEPENDS_ON') {
        if (!adjacencyList.has(edge.source)) {
          adjacencyList.set(edge.source, []);
        }
        adjacencyList.get(edge.source)!.push(edge.target);
      }
    }
    
    // DFS to detect cycles
    const dfs = (node: string, path: string[]): void => {
      if (recursionStack.has(node)) {
        // Found a cycle
        const cycleStart = path.indexOf(node);
        const cycle = path.slice(cycleStart);
        cycle.push(node);
        
        circularDeps.push({
          path: cycle,
          files: cycle.map(nodeId => this.extractFilePath(nodeId)),
          severity: this.calculateCircularSeverity(cycle),
        });
        return;
      }
      
      if (visited.has(node)) {
        return;
      }
      
      visited.add(node);
      recursionStack.add(node);
      
      const neighbors = adjacencyList.get(node) || [];
      for (const neighbor of neighbors) {
        dfs(neighbor, [...path, node]);
      }
      
      recursionStack.delete(node);
    };
    
    // Check all nodes
    for (const node of graph.nodes) {
      if (!visited.has(node.id)) {
        dfs(node.id, []);
      }
    }
    
    return circularDeps;
  }

  private async detectVersionConflicts(graph: GraphData): Promise<VersionConflict[]> {
    const versionConflicts: VersionConflict[] = [];
    const packageVersions = new Map<string, Set<string>>();
    
    // Find package.json and requirements.txt files
    for (const node of graph.nodes) {
      if (node.type === 'File' && node.data.path) {
        const fileName = node.data.path.split('/').pop() || '';
        
        if (fileName === 'package.json' || fileName === 'package-lock.json') {
          // This would need to be implemented to parse package.json
          // For now, we'll create a placeholder
        } else if (fileName === 'requirements.txt' || fileName === 'pyproject.toml') {
          // This would need to be implemented to parse Python requirements
          // For now, we'll create a placeholder
        }
      }
    }
    
    // Check for version conflicts
    for (const [packageName, versions] of packageVersions) {
      if (versions.size > 1) {
        versionConflicts.push({
          package: packageName,
          versions: Array.from(versions),
          files: [], // Would be populated by actual parsing
          severity: this.calculateVersionSeverity(versions.size),
        });
      }
    }
    
    return versionConflicts;
  }

  private async detectNameCollisions(graph: GraphData): Promise<NameCollision[]> {
    const nameCollisions: NameCollision[] = [];
    const nameMap = new Map<string, string[]>();
    
    // Group functions and classes by name
    for (const node of graph.nodes) {
      if (node.type === 'Function' || node.type === 'Class') {
        const name = node.label;
        if (!nameMap.has(name)) {
          nameMap.set(name, []);
        }
        nameMap.get(name)!.push(node.id);
      }
    }
    
    // Find collisions
    for (const [name, nodeIds] of nameMap) {
      if (nodeIds.length > 1) {
        const files = nodeIds.map(nodeId => this.extractFilePath(nodeId));
        const uniqueFiles = [...new Set(files)];
        
        if (uniqueFiles.length > 1) {
          nameCollisions.push({
            name,
            files: uniqueFiles,
            type: this.getNodeTypeFromId(nodeIds[0]),
            severity: this.calculateNameCollisionSeverity(uniqueFiles.length),
          });
        }
      }
    }
    
    return nameCollisions;
  }

  private async detectLicenseConflicts(graph: GraphData): Promise<LicenseConflict[]> {
    const licenseConflicts: LicenseConflict[] = [];
    
    // This would need to be implemented to actually parse license files
    // For now, we'll return an empty array
    // In a real implementation, you would:
    // 1. Parse LICENSE files, package.json licenses, etc.
    // 2. Check for incompatible licenses (e.g., GPL vs MIT)
    // 3. Return conflicts with severity levels
    
    return licenseConflicts;
  }

  private extractFilePath(nodeId: string): string {
    // Extract file path from node ID
    // Format: "type:path:name" or "file:path"
    const parts = nodeId.split(':');
    if (parts.length >= 2) {
      return parts[1];
    }
    return nodeId;
  }

  private getNodeTypeFromId(nodeId: string): 'function' | 'class' | 'variable' {
    if (nodeId.startsWith('function:')) return 'function';
    if (nodeId.startsWith('class:')) return 'class';
    return 'variable';
  }

  private calculateCircularSeverity(cycle: string[]): 'high' | 'medium' | 'low' {
    if (cycle.length <= 3) return 'high';
    if (cycle.length <= 5) return 'medium';
    return 'low';
  }

  private calculateVersionSeverity(versionCount: number): 'high' | 'medium' | 'low' {
    if (versionCount > 3) return 'high';
    if (versionCount > 2) return 'medium';
    return 'low';
  }

  private calculateNameCollisionSeverity(fileCount: number): 'high' | 'medium' | 'low' {
    if (fileCount > 5) return 'high';
    if (fileCount > 3) return 'medium';
    return 'low';
  }
}
