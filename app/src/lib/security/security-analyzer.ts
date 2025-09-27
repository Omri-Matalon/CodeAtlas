import { exec } from 'child_process';
import { promisify } from 'util';
import { readFileSync, existsSync } from 'fs';
import { join } from 'path';
import { SecurityReport, SecurityFinding } from '@/types/graph';

const execAsync = promisify(exec);

export class SecurityAnalyzer {
  constructor(private repoPath: string) {}

  async analyze(): Promise<SecurityReport> {
    console.log('Starting security analysis...');
    
    const findings: SecurityFinding[] = [];
    
    // Run Semgrep
    const semgrepFindings = await this.runSemgrep();
    findings.push(...semgrepFindings);
    
    // Run TruffleHog for secrets
    const secretFindings = await this.runTruffleHog();
    findings.push(...secretFindings);
    
    // Run package audits
    const auditFindings = await this.runPackageAudits();
    findings.push(...auditFindings);
    
    // Categorize findings
    const categorized = this.categorizeFindings(findings);
    
    // Generate summary
    const summary = this.generateSummary(findings);
    
    console.log(`Security analysis complete: ${findings.length} findings`);
    
    return {
      findings,
      summary,
      categories: categorized,
    };
  }

  private async runSemgrep(): Promise<SecurityFinding[]> {
    const findings: SecurityFinding[] = [];
    
    try {
      console.log('Running Semgrep...');
      const { stdout } = await execAsync(`semgrep --config=auto --json ${this.repoPath}`, {
        timeout: 60000, // 1 minute timeout
      });
      
      const result = JSON.parse(stdout);
      
      if (result.results) {
        for (const finding of result.results) {
          findings.push({
            id: `semgrep-${finding.check_id}-${finding.path}-${finding.start.line}`,
            severity: this.mapSemgrepSeverity(finding.extra.severity),
            cwe: finding.extra.metadata?.cwe?.[0],
            file: finding.path.replace(this.repoPath + '/', ''),
            line: finding.start.line,
            message: finding.extra.message,
            tool: 'semgrep',
            category: this.categorizeSemgrepFinding(finding),
          });
        }
      }
    } catch (error) {
      console.warn('Semgrep analysis failed:', error);
    }
    
    return findings;
  }

  private async runTruffleHog(): Promise<SecurityFinding[]> {
    const findings: SecurityFinding[] = [];
    
    try {
      console.log('Running TruffleHog...');
      const { stdout } = await execAsync(`trufflehog filesystem ${this.repoPath} --json`, {
        timeout: 30000, // 30 second timeout
      });
      
      const lines = stdout.trim().split('\n');
      
      for (const line of lines) {
        if (line.trim()) {
          try {
            const result = JSON.parse(line);
            
            findings.push({
              id: `trufflehog-${result.DetectorName}-${result.SourceMetadata.Data.Filesystem.file}`,
              severity: 'high', // Secrets are always high severity
              file: result.SourceMetadata.Data.Filesystem.file.replace(this.repoPath + '/', ''),
              line: result.SourceMetadata.Data.Filesystem.line,
              message: `Potential secret detected: ${result.DetectorName}`,
              tool: 'trufflehog',
              category: 'secrets',
            });
          } catch (parseError) {
            console.warn('Failed to parse TruffleHog output:', parseError);
          }
        }
      }
    } catch (error) {
      console.warn('TruffleHog analysis failed:', error);
    }
    
    return findings;
  }

  private async runPackageAudits(): Promise<SecurityFinding[]> {
    const findings: SecurityFinding[] = [];
    
    // Check for Node.js projects
    if (existsSync(join(this.repoPath, 'package.json'))) {
      const nodeFindings = await this.runNpmAudit();
      findings.push(...nodeFindings);
    }
    
    // Check for Python projects
    if (existsSync(join(this.repoPath, 'requirements.txt')) || 
        existsSync(join(this.repoPath, 'pyproject.toml'))) {
      const pythonFindings = await this.runPipAudit();
      findings.push(...pythonFindings);
    }
    
    return findings;
  }

  private async runNpmAudit(): Promise<SecurityFinding[]> {
    const findings: SecurityFinding[] = [];
    
    try {
      console.log('Running npm audit...');
      const { stdout } = await execAsync('npm audit --json', {
        cwd: this.repoPath,
        timeout: 30000,
      });
      
      const result = JSON.parse(stdout);
      
      if (result.vulnerabilities) {
        for (const [packageName, vuln] of Object.entries(result.vulnerabilities)) {
          const vulnerability = vuln as any;
          
          findings.push({
            id: `npm-audit-${packageName}-${vulnerability.id}`,
            severity: this.mapNpmSeverity(vulnerability.severity),
            file: 'package.json',
            line: 0,
            message: `${vulnerability.title}: ${vulnerability.overview}`,
            tool: 'audit',
            category: 'supplyChain',
          });
        }
      }
    } catch (error) {
      console.warn('npm audit failed:', error);
    }
    
    return findings;
  }

  private async runPipAudit(): Promise<SecurityFinding[]> {
    const findings: SecurityFinding[] = [];
    
    try {
      console.log('Running pip-audit...');
      
      // Create virtual environment if it doesn't exist
      const venvPath = join(this.repoPath, '.venv');
      if (!existsSync(venvPath)) {
        await execAsync('python3 -m venv .venv', { cwd: this.repoPath });
      }
      
      // Install pip-audit in the virtual environment
      await execAsync('.venv/bin/pip install -U pip pip-audit', { cwd: this.repoPath });
      
      // Run pip-audit
      const { stdout } = await execAsync('.venv/bin/pip-audit --format=json', {
        cwd: this.repoPath,
        timeout: 30000,
      });
      
      const result = JSON.parse(stdout);
      
      if (result.vulnerabilities) {
        for (const vuln of result.vulnerabilities) {
          findings.push({
            id: `pip-audit-${vuln.package}-${vuln.id}`,
            severity: this.mapPipSeverity(vuln.severity),
            file: 'requirements.txt',
            line: 0,
            message: `${vuln.description}`,
            tool: 'audit',
            category: 'supplyChain',
          });
        }
      }
    } catch (error) {
      console.warn('pip-audit failed:', error);
    }
    
    return findings;
  }

  private categorizeFindings(findings: SecurityFinding[]) {
    return {
      inputValidation: findings.filter(f => f.category === 'inputValidation'),
      auth: findings.filter(f => f.category === 'auth'),
      secrets: findings.filter(f => f.category === 'secrets'),
      supplyChain: findings.filter(f => f.category === 'supplyChain'),
      config: findings.filter(f => f.category === 'config'),
      dataProtection: findings.filter(f => f.category === 'dataProtection'),
    };
  }

  private generateSummary(findings: SecurityFinding[]) {
    const summary = {
      total: findings.length,
      critical: 0,
      high: 0,
      medium: 0,
      low: 0,
    };
    
    for (const finding of findings) {
      summary[finding.severity]++;
    }
    
    return summary;
  }

  private mapSemgrepSeverity(severity: string): 'critical' | 'high' | 'medium' | 'low' {
    switch (severity?.toLowerCase()) {
      case 'error':
      case 'critical':
        return 'critical';
      case 'warning':
      case 'high':
        return 'high';
      case 'info':
      case 'medium':
        return 'medium';
      default:
        return 'low';
    }
  }

  private mapNpmSeverity(severity: string): 'critical' | 'high' | 'medium' | 'low' {
    switch (severity?.toLowerCase()) {
      case 'critical':
        return 'critical';
      case 'high':
        return 'high';
      case 'moderate':
      case 'medium':
        return 'medium';
      default:
        return 'low';
    }
  }

  private mapPipSeverity(severity: string): 'critical' | 'high' | 'medium' | 'low' {
    switch (severity?.toLowerCase()) {
      case 'critical':
        return 'critical';
      case 'high':
        return 'high';
      case 'medium':
        return 'medium';
      default:
        return 'low';
    }
  }

  private categorizeSemgrepFinding(finding: any): string {
    const checkId = finding.check_id?.toLowerCase() || '';
    
    if (checkId.includes('sql') || checkId.includes('injection')) {
      return 'inputValidation';
    }
    if (checkId.includes('auth') || checkId.includes('jwt') || checkId.includes('session')) {
      return 'auth';
    }
    if (checkId.includes('secret') || checkId.includes('password') || checkId.includes('key')) {
      return 'secrets';
    }
    if (checkId.includes('config') || checkId.includes('env')) {
      return 'config';
    }
    if (checkId.includes('crypto') || checkId.includes('encrypt')) {
      return 'dataProtection';
    }
    
    return 'inputValidation'; // Default category
  }
}
